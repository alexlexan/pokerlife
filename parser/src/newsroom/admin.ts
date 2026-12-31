// parser/src/newsroom/admin.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NotionHttp } from "./notion/http";
import type { CardsRepo } from "./cards";
import { Card, CATEGORIES, FLOWS, HEADLINES, P, STATUSES, Status, statusClock } from "./card";

/** Desired non-title properties and their Notion type config. */
export const DESK_PROPERTIES: Record<string, any> = {
  [P.titleEn]: { rich_text: {} },
  [P.brief]: { rich_text: {} },
  [P.briefEn]: { rich_text: {} },
  [P.status]: { select: { options: STATUSES.map((name) => ({ name })) } },
  [P.flow]: { select: { options: FLOWS.map((name) => ({ name })) } },
  [P.category]: { select: { options: CATEGORIES.map((name) => ({ name })) } },
  [P.players]: { multi_select: { options: [] } },
  [P.festival]: { rich_text: {} },
  [P.priority]: { number: {} },
  [P.source]: { url: {} },
  [P.image]: { url: {} },
  [P.reviewReason]: { rich_text: {} },
  [P.postSlug]: { rich_text: {} },
  [P.lockedBy]: { rich_text: {} },
  [P.lockedAt]: { date: {} },
  [P.attempts]: { number: {} },
  [P.tgMessageId]: { rich_text: {} },
  [P.tgChannelId]: { rich_text: {} },
  [P.playerSlug]: { rich_text: {} },
  [P.mediaSourceSlug]: { rich_text: {} },
  [P.mediaUrls]: { rich_text: {} },
  [P.tgDate]: { date: {} },
  [P.statusChangedAt]: { date: {} },
  [P.claims]: { number: {} },
  [P.stampedStatus]: { rich_text: {} },
  [P.unknownPlayers]: { rich_text: {} },
  // required, not optional: a write without it would silently lose the moderator's decision
  [P.headline]: { select: { options: HEADLINES.map((name) => ({ name })) } },
  [P.tgSeries]: { rich_text: {} },
  [P.mediaHiddenEn]: { rich_text: {} },
  [P.hideEn]: { checkbox: {} },
};

/** PATCH /databases body (properties part) that brings `db` to the desk schema. Empty = nothing to do. */
export function planSchemaPatch(db: { properties: Record<string, any> }): Record<string, any> {
  const patch: Record<string, any> = {};
  const props = db.properties;
  const [titleName] = Object.entries(props).find(([, v]) => v.type === "title") ?? [];
  if (titleName && titleName !== P.title) patch[titleName] = { name: P.title };
  if (props.Published) patch.Published = null;

  for (const [name, config] of Object.entries(DESK_PROPERTIES)) {
    const existing = props[name];
    const type = Object.keys(config)[0];
    if (!existing) {
      patch[name] = config;
      continue;
    }
    if (type === "select") {
      const have: { name: string }[] = existing.select?.options ?? [];
      const missing = config.select.options.filter((o: any) => !have.some((h) => h.name === o.name));
      if (missing.length) patch[name] = { select: { options: [...have.map((o: any) => ({ name: o.name, ...(o.color ? { color: o.color } : {}) })), ...missing] } };
    }
  }
  return patch;
}

export async function setupNotion(http: NotionHttp, dbId: string): Promise<{ changed: string[]; migratedPublished: number }> {
  const db = await http.request("GET", `/databases/${dbId}`);
  const { Published: dropPublished, ...schema } = planSchemaPatch(db);
  // 1. schema first (adds the "published" Status option the migration needs)
  if (Object.keys(schema).length) await http.request("PATCH", `/databases/${dbId}`, { properties: schema });
  // 2. cards already synced via the old checkbox become status=published
  let migratedPublished = 0;
  if (db.properties.Published) {
    let cursor: string | undefined;
    do {
      const res = await http.request("POST", `/databases/${dbId}/query`, {
        filter: { property: "Published", checkbox: { equals: true } },
        page_size: 100,
        ...(cursor ? { start_cursor: cursor } : {}),
      });
      for (const page of res.results) {
        await http.request("PATCH", `/pages/${page.id}`, { properties: { [P.status]: { select: { name: "published" } } } });
        migratedPublished++;
      }
      cursor = res.has_more ? res.next_cursor : undefined;
    } while (cursor);
    // 3. only now drop the checkbox
    if (dropPublished === null) await http.request("PATCH", `/databases/${dbId}`, { properties: { Published: null } });
  }
  return { changed: [...Object.keys(schema), ...(db.properties.Published ? ["Published"] : [])], migratedPublished };
}

/**
 * The owner's feedback database (site «Сообщить о проблеме» + /partners requests), filled by the API
 * (api/src/lib/notionFeedback.ts — keep the property names in sync).
 */
export const FEEDBACK_DB_TITLE = "Обратная связь";
export const FEEDBACK_DB_PROPERTIES: Record<string, any> = {
  Name: { title: {} },
  "Тип": { select: { options: [
    { name: "Баг", color: "red" }, { name: "Ошибка в данных", color: "orange" }, { name: "Идея", color: "blue" }, { name: "Партнёр", color: "green" },
  ] } },
  "Статус": { select: { options: [{ name: "Новое", color: "gray" }, { name: "В работе", color: "yellow" }, { name: "Готово", color: "green" }] } },
  "Контакт": { rich_text: {} },
  "Имя": { rich_text: {} },
  "Компания": { rich_text: {} },
  "Интерес": { rich_text: {} },
  "Страница": { url: {} },
  "Браузер": { rich_text: {} },
  "Пользователь": { rich_text: {} },
  "Скриншот": { url: {} },
  "Создано": { date: {} },
};

/** Creates the feedback database under `parentPageId` (operator: `nr-admin notion setup-feedback`); returns its id. */
export async function setupFeedbackDb(http: NotionHttp, parentPageId: string): Promise<{ databaseId: string; url: string | null; env: string }> {
  const db = await http.request("POST", "/databases", {
    parent: { type: "page_id", page_id: parentPageId },
    title: [{ type: "text", text: { content: FEEDBACK_DB_TITLE } }],
    properties: FEEDBACK_DB_PROPERTIES,
  });
  return { databaseId: db.id, url: db.url ?? null, env: `NOTION_FEEDBACK_DB_ID=${db.id}` };
}

const FINISHED: Status[] = ["published", "rejected"];
/** Not taken into work: untouched for `stuckHours` → rejected (the news is stale by then). */
const NOT_STARTED: Status[] = ["draft", "found"];
/** Work in progress: never archived; untouched for `stuckHours` → sent to review. `ready` (hold mode) and `review` are excluded. */
const IN_PROGRESS: Status[] = ["assigned", "written", "illustrated", "approved", "translated"];

/** Claimed this many times without a status change → the card is looping between agents → review. */
export const MAX_CLAIMS = 3;

export function selectForCleanup(cards: Card[], now: Date, opts: { retentionDays: number; reviewTimeoutHours: number; stuckHours: number }) {
  const retentionCut = now.getTime() - opts.retentionDays * 86400_000;
  const reviewCut = now.getTime() - opts.reviewTimeoutHours * 3600_000;
  const stuckCut = now.getTime() - opts.stuckHours * 3600_000;
  const timeoutReview: string[] = [];
  const archive: string[] = [];
  const expired: string[] = [];
  const stuck: string[] = [];
  const overclaimed: string[] = [];
  for (const c of cards) {
    const edited = Date.parse(c.lastEditedAt);
    // not lastEditedAt: `cards claim` edits the page, so a card claimed and dropped every run would never look stuck —
    // except for a status set by hand in Notion (statusClock): then the last edit is the best estimate (re-stamped at the next CLI touch)
    const clock = statusClock(c);
    const changed = Date.parse(clock.changedAt);
    if (c.status === "review") {
      // counted from the move to review (review.md: 7 days without a decision), so a note on the card does not reset it
      if (changed < reviewCut) timeoutReview.push(c.id);
    } else if (FINISHED.includes(c.status)) {
      if (edited < retentionCut) archive.push(c.id);
    } else if (NOT_STARTED.includes(c.status) && changed <= stuckCut) {
      expired.push(c.id);
    } else if (IN_PROGRESS.includes(c.status) && changed <= stuckCut) {
      stuck.push(c.id);
    } else if ((NOT_STARTED.includes(c.status) || IN_PROGRESS.includes(c.status)) && clock.claims >= MAX_CLAIMS) {
      overclaimed.push(c.id);
    }
  }
  return { timeoutReview, archive, expired, stuck, overclaimed };
}

export async function cleanupNotion(
  repo: Pick<CardsRepo, "listAll" | "getCard" | "update" | "updateInternal" | "archive">,
  opts: { now?: Date; retentionDays: number; reviewTimeoutHours: number; stuckHours: number; dryRun: boolean; maxArchive: number; yes: boolean },
) {
  const now = opts.now ?? new Date();
  const cards = await repo.listAll();
  const plan = selectForCleanup(cards, now, opts);
  if (plan.archive.length > opts.maxArchive && !opts.yes && !opts.dryRun) {
    throw new Error(`cleanup would delete ${plan.archive.length} cards (> ${opts.maxArchive}); re-run with --yes after checking with --dry-run`);
  }
  const errors: { id: string; error: string }[] = [];
  let skipped = 0;
  const listed = new Map(cards.map((c) => [c.id, c]));
  /** Re-reads the card and runs `write` only if nobody touched it since listAll; a failure is recorded, not thrown. */
  const safely = async (id: string, write: (c: Card) => Promise<unknown>) => {
    try {
      const was = listed.get(id)!;
      const fresh = await repo.getCard(id);
      if (fresh.status !== was.status || fresh.lastEditedAt !== was.lastEditedAt) {
        skipped++;
        return;
      }
      await write(fresh);
    } catch (err) {
      errors.push({ id, error: err instanceof Error ? err.message : String(err) });
    }
  };
  if (!opts.dryRun) {
    for (const id of plan.timeoutReview) await safely(id, () => repo.update(id, { status: "rejected", reviewReason: "нет решения" }, "cleanup", "review истёк"));
    for (const id of plan.expired) {
      await safely(id, () => repo.updateInternal(id, { status: "rejected", reviewReason: `устарела: не взяли в работу за ${opts.stuckHours} ч` }, "cleanup", "устарела"));
    }
    // updateInternal still runs nextStatus (found/draft may go → rejected, every IN_PROGRESS status → review); it only skips agent key validation
    // (reviewReason is agent-settable anyway) and the lock check — a card untouched for stuckHours has no live lock.
    for (const id of plan.stuck) {
      await safely(id, (c) => repo.updateInternal(id, { status: "review", reviewReason: `застряла в ${c.status} больше ${opts.stuckHours} ч` }, "cleanup", "застряла"));
    }
    for (const id of plan.overclaimed) {
      await safely(id, (c) => repo.updateInternal(id, { status: "review", reviewReason: `захватов без смены статуса: ${c.claims} (${c.status})` }, "cleanup", "зациклилась"));
    }
    for (const id of plan.archive) await safely(id, () => repo.archive(id));
  }
  return { dryRun: opts.dryRun, timedOutReview: plan.timeoutReview.length, expired: plan.expired.length, stuck: plan.stuck.length, overclaimed: plan.overclaimed.length, archived: plan.archive.length, skipped, errors };
}
