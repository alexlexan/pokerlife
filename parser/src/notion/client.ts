import { Client } from "@notionhq/client";

export const notion = new Client({
  auth: process.env.NOTION_TOKEN!,
});

export const NOTION_DB_ID = process.env.NOTION_DATABASE_ID!;

function safeParseJsonArray(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    console.warn("[notion] Failed to parse MediaUrls:", raw);
    return [];
  }
}

export interface CreatePostParams {
  tgMessageId: string;
  tgChannelId: string;
  playerSlug?: string;
  mediaSourceSlug?: string;
  text: string;
  transcription?: string;
  mediaUrls: string[];
  date: Date;
}

/**
 * Creates a new page in the Notion content database.
 * Editor fills in: TitleRu/En, BodyRu/En, Category, Status=ready
 */
export async function createNotionPost(params: CreatePostParams): Promise<string> {
  const { tgMessageId, tgChannelId, playerSlug, mediaSourceSlug, text, transcription, mediaUrls, date } = params;

  const response = await notion.pages.create({
    parent: { database_id: NOTION_DB_ID },
    properties: {
      Text: {
        title: [{ text: { content: text.slice(0, 2000) || `Post ${tgMessageId}` } }],
      },
      TgMessageId: {
        rich_text: [{ text: { content: tgMessageId } }],
      },
      TgChannelId: {
        rich_text: [{ text: { content: tgChannelId } }],
      },
      PlayerSlug: {
        rich_text: [{ text: { content: playerSlug ?? "" } }],
      },
      MediaSourceSlug: {
        rich_text: [{ text: { content: mediaSourceSlug ?? "" } }],
      },
      MediaUrls: {
        rich_text: [{ text: { content: JSON.stringify(mediaUrls) } }],
      },
      TgDate: {
        date: { start: date.toISOString() },
      },
      Status: {
        select: { name: "draft" },
      },
      Category: {
        select: { name: "LIFE" },
      },
      Published: { checkbox: false },
    },
    children: [
      ...(text ? [{
        object: "block" as const,
        type: "paragraph" as const,
        paragraph: { rich_text: [{ text: { content: text.slice(0, 2000) } }] },
      }] : []),
      ...(transcription ? [
        {
          object: "block" as const,
          type: "heading_3" as const,
          heading_3: { rich_text: [{ text: { content: "🎙 Транскрипция" } }] },
        },
        {
          object: "block" as const,
          type: "paragraph" as const,
          paragraph: { rich_text: [{ text: { content: transcription.slice(0, 2000) } }] },
        },
      ] : []),
    ],
  });

  return response.id;
}

/**
 * Fetches pages with Status=ready and Published=false.
 * Uses raw fetch because databases.query was removed in Notion SDK v5.
 */
export async function getReadyPosts() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  const res = await fetch(`https://api.notion.com/v1/databases/${NOTION_DB_ID}/query`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.NOTION_TOKEN}`,
      "Content-Type": "application/json",
      "Notion-Version": "2022-06-28",
    },
    body: JSON.stringify({
      filter: {
        and: [
          { property: "Status", select: { equals: "ready" } },
          { property: "Published", checkbox: { equals: false } },
        ],
      },
    }),
    signal: controller.signal,
  }).finally(() => clearTimeout(timeout));

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Notion query failed: ${res.status} ${err}`);
  }

  const response = await res.json() as { results: unknown[] };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return response.results.map((page: any) => {
    const props = page.properties;
    return {
      notionPageId: page.id as string,
      tgMessageId: (props.TgMessageId?.rich_text?.[0]?.text?.content ?? "") as string,
      tgChannelId: (props.TgChannelId?.rich_text?.[0]?.text?.content ?? "") as string,
      playerSlug: (props.PlayerSlug?.rich_text?.[0]?.text?.content || null) as string | null,
      mediaSourceSlug: (props.MediaSourceSlug?.rich_text?.[0]?.text?.content || null) as string | null,
      text: (props.Text?.title?.[0]?.text?.content || null) as string | null,
      category: (props.Category?.select?.name ?? "LIFE") as string,
      mediaUrls: safeParseJsonArray(props.MediaUrls?.rich_text?.[0]?.text?.content),
    };
  });
}

/**
 * Marks a Notion page as Published after syncing to DB
 */
export async function markAsPublished(pageId: string) {
  await notion.pages.update({
    page_id: pageId,
    properties: {
      Published: { checkbox: true },
    },
  });
}
