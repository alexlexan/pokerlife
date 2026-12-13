// api/src/lib/notionFeedback.ts — mirrors a saved Feedback row to the owner's Notion database (NOTION_FEEDBACK_DB_ID).
// A minimal client: POST https://api.notion.com/v1/pages (new report) and PATCH /v1/pages/<id> (status, from
// `nr-admin feedback done` → routes/agent/feedback.ts), same Notion-Version as the parser
// (parser/src/newsroom/notion/http.ts). The database itself is created by `parser/bin/nr-admin notion setup-feedback`.

export const NOTION_VERSION = "2022-06-28";

/** Database property names (exactly as in the Notion database). */
export const FEEDBACK_PROPS = {
  name: "Name",
  kind: "Тип",
  status: "Статус",
  contact: "Контакт",
  person: "Имя",
  company: "Компания",
  interest: "Интерес",
  page: "Страница",
  browser: "Браузер",
  user: "Пользователь",
  screenshot: "Скриншот",
  created: "Создано",
} as const;

export const KIND_LABELS = { BUG: "Баг", DATA: "Ошибка в данных", IDEA: "Идея", PARTNER: "Партнёр" } as const;
export const STATUS_LABELS = { NEW: "Новое", IN_PROGRESS: "В работе", DONE: "Готово" } as const;
export const INTEREST_LABELS: Record<string, string> = {
  series: "Серия",
  special: "Спецпроект",
  streams: "Стримы",
  channel: "Канал",
  other: "Другое",
};

export interface FeedbackForNotion {
  id: string;
  kind: keyof typeof KIND_LABELS;
  status: keyof typeof STATUS_LABELS;
  text: string;
  contact: string | null;
  name: string | null;
  company: string | null;
  interest: string[];
  pageUrl: string | null;
  userAgent: string | null;
  viewport: string | null;
  screenshotUrl: string | null;
  createdAt: Date;
  /** email is null for a Telegram-only user. */
  user: { email: string | null; name: string | null } | null;
}

/** Notion caps one rich-text object at 2000 characters. */
const CHUNK = 2000;
const richText = (s: string) => [{ type: "text", text: { content: s.slice(0, CHUNK) } }];

/** Title: the first line of the text, ~80 characters. */
export function feedbackTitle(text: string): string {
  const line = text.split("\n").find((l) => l.trim())?.trim() ?? "";
  return line.length > 80 ? `${line.slice(0, 79).trimEnd()}…` : line;
}

/** The POST /v1/pages body for one feedback row. Empty fields are left out. */
export function buildFeedbackPage(fb: FeedbackForNotion, databaseId: string) {
  const P = FEEDBACK_PROPS;
  const text = (key: string, value: string | null | undefined) => (value ? { [key]: { rich_text: richText(value) } } : {});
  const url = (key: string, value: string | null) => (value ? { [key]: { url: value } } : {});
  const browser = [fb.userAgent, fb.viewport].filter(Boolean).join(" · ");
  const user = !fb.user ? null : fb.user.name && fb.user.email ? `${fb.user.name} <${fb.user.email}>` : fb.user.name || fb.user.email;
  const paragraphs: string[] = [];
  for (let i = 0; i < fb.text.length; i += CHUNK) paragraphs.push(fb.text.slice(i, i + CHUNK));

  return {
    parent: { database_id: databaseId },
    properties: {
      [P.name]: { title: richText(feedbackTitle(fb.text) || KIND_LABELS[fb.kind]) },
      [P.kind]: { select: { name: KIND_LABELS[fb.kind] } },
      [P.status]: { select: { name: STATUS_LABELS[fb.status] } },
      ...text(P.contact, fb.contact),
      ...text(P.person, fb.name),
      ...text(P.company, fb.company),
      ...text(P.interest, fb.interest.map((i) => INTEREST_LABELS[i] ?? i).join(", ")),
      ...url(P.page, fb.pageUrl),
      ...text(P.browser, browser),
      ...text(P.user, user),
      ...url(P.screenshot, fb.screenshotUrl),
      [P.created]: { date: { start: fb.createdAt.toISOString() } },
    },
    children: [
      ...paragraphs.map((p) => ({ object: "block", type: "paragraph", paragraph: { rich_text: richText(p) } })),
      ...(fb.screenshotUrl
        ? [{ object: "block", type: "image", image: { type: "external", external: { url: fb.screenshotUrl } } }]
        : []),
    ],
  };
}

let warnedUnset = false;

/** Test hook: forget that the "not configured" line was logged. */
export function resetNotionFeedbackWarning() {
  warnedUnset = false;
}

/**
 * Creates the Notion page; returns its id, or null when Notion is not configured (NOTION_TOKEN / NOTION_FEEDBACK_DB_ID
 * unset — logged once) or the call failed (logged). Never throws: the visitor's request must not depend on Notion.
 */
export async function createFeedbackPage(
  fb: FeedbackForNotion,
  deps: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch } = {},
): Promise<string | null> {
  const env = deps.env ?? process.env;
  const token = env.NOTION_TOKEN;
  const databaseId = env.NOTION_FEEDBACK_DB_ID;
  if (!token || !databaseId) {
    if (!warnedUnset) {
      warnedUnset = true;
      console.log("[feedback] NOTION_TOKEN / NOTION_FEEDBACK_DB_ID not set: feedback is kept in the DB only");
    }
    return null;
  }
  try {
    const res = await (deps.fetchImpl ?? fetch)("https://api.notion.com/v1/pages", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Notion-Version": NOTION_VERSION,
      },
      body: JSON.stringify(buildFeedbackPage(fb, databaseId)),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!res.ok || !body?.id) {
      console.error(`[feedback] Notion page for ${fb.id} failed: ${res.status} ${body?.message ?? ""}`.trim());
      return null;
    }
    return body.id;
  } catch (e) {
    console.error(`[feedback] Notion page for ${fb.id} failed: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  }
}

export type NotionStatusResult = "updated" | "not_configured" | "failed";

/**
 * Sets «Статус» of the report's Notion page (the page createFeedbackPage made). Needs only NOTION_TOKEN.
 * Never throws: the DB is the source of truth, a Notion failure is logged and reported to the caller.
 */
export async function setFeedbackPageStatus(
  pageId: string,
  status: keyof typeof STATUS_LABELS,
  deps: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch } = {},
): Promise<NotionStatusResult> {
  const token = (deps.env ?? process.env).NOTION_TOKEN;
  if (!token) return "not_configured";
  try {
    const res = await (deps.fetchImpl ?? fetch)(`https://api.notion.com/v1/pages/${encodeURIComponent(pageId)}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Notion-Version": NOTION_VERSION },
      body: JSON.stringify({ properties: { [FEEDBACK_PROPS.status]: { select: { name: STATUS_LABELS[status] } } } }),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return "updated";
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    console.error(`[feedback] Notion status of page ${pageId} failed: ${res.status} ${body?.message ?? ""}`.trim());
    return "failed";
  } catch (e) {
    console.error(`[feedback] Notion status of page ${pageId} failed: ${e instanceof Error ? e.message : String(e)}`);
    return "failed";
  }
}
