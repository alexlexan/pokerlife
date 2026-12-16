// parser/src/newsroom/tgSeries.ts — `nr tg merge`: the approved cards of a TG series become one post.
// A series = messages a player posted in a row (parser/src/telegram/series.ts). The moderator decides every message
// on its own (an ad in the middle is rejected); the approved ones are merged here into the first of them — text in
// order, all media, all players — and the rest are rejected «склеено в <id>». Rules: newsroom/guides/tg-series.md.
import { isLockFresh, type CardFull, type CardsRepo } from "./cards";
import type { Card } from "./card";

export const MERGE_AGENT = "tg-merge";
export const MERGED_INTO = "склеено в";

const key = (c: Card) => `${c.tg.channelId ?? ""}:${c.tg.series}`;
const byMessageId = (a: Card, b: Card) => Number(a.tg.messageId) - Number(b.tg.messageId);

/** Cards of the series grouped by channel + series id (series ids are message ids: unique within a channel only). */
export function groupSeries(cards: Card[]): Map<string, Card[]> {
  const out = new Map<string, Card[]>();
  for (const c of cards) {
    if (c.flow !== "tg" || !c.tg.series) continue;
    const k = key(c);
    if (!out.has(k)) out.set(k, []);
    out.get(k)!.push(c);
  }
  for (const list of out.values()) list.sort(byMessageId);
  return out;
}

/** Why the series cannot be merged yet; null = it can. A draft (not moderated) or a card someone holds = wait. */
export function seriesWait(parts: Card[], nowMs: number): string | null {
  const draft = parts.find((c) => c.status === "draft");
  if (draft) return `ждёт модерации: ${draft.tg.messageId}`;
  const locked = parts.find((c) => c.status === "approved" && isLockFresh(c, nowMs));
  if (locked) return `карточка ${locked.tg.messageId} занята ${locked.lockedBy}`;
  return null;
}

const join = (texts: (string | null)[]) => texts.map((t) => t?.trim() ?? "").filter(Boolean).join("\n\n") || null;

/**
 * The merged main card: the first approved part plus every other approved part not already in it. A part counts as
 * merged when its text is already inside the main text and its media are in the main list — so a run that died after
 * writing the main card but before rejecting the parts does not paste them twice.
 */
export function mergeParts(main: CardFull, others: CardFull[]): { ru: string | null; en: string | null; mediaUrls: string[]; players: string[] } {
  let ru = main.sections.ru;
  let en = main.sections.en;
  const mediaUrls = [...main.card.tg.mediaUrls];
  const players = [...main.card.players];
  for (const { card, sections } of others) {
    for (const lang of ["ru", "en"] as const) {
      const part = sections[lang]?.trim();
      if (!part) continue;
      const have = lang === "ru" ? ru : en;
      // a whole paragraph, not any substring: «Шесть» must not vanish because the main text says «шесть» somewhere
      if (have && `\n\n${have.trim()}\n\n`.includes(`\n\n${part}\n\n`)) continue;
      if (lang === "ru") ru = join([ru, part]);
      else en = join([en, part]);
    }
    for (const u of card.tg.mediaUrls) if (!mediaUrls.includes(u)) mediaUrls.push(u);
    for (const p of card.players) if (!players.includes(p)) players.push(p);
  }
  return { ru, en, mediaUrls, players };
}

export interface MergeReport {
  merged: { series: string; into: string; parts: string[] }[];
  waiting: { series: string; why: string }[];
}

/** Merges every series whose parts are all decided. Safe to run again: a merged series has one approved card left. */
export async function mergeSeries(repo: Pick<CardsRepo, "listSeries" | "get" | "updateInternal">, nowMs = Date.now()): Promise<MergeReport> {
  const report: MergeReport = { merged: [], waiting: [] };
  for (const [k, parts] of groupSeries(await repo.listSeries())) {
    const approved = parts.filter((c) => c.status === "approved");
    // done (one approved card left — merged, or the rest rejected) unless a message still waits for the moderator
    if (approved.length < 2 && !parts.some((c) => c.status === "draft")) continue;
    const why = seriesWait(parts, nowMs);
    if (why) {
      report.waiting.push({ series: k, why });
      continue;
    }
    if (approved.length < 2) continue;
    const [main, ...rest] = await Promise.all(approved.map((c) => repo.get(c.id)));
    const m = mergeParts(main, rest);
    const ids = approved.map((c) => c.tg.messageId).join(", ");
    // main first: a crash before the parts are rejected leaves them approved, and the next run finds them already in
    await repo.updateInternal(main.card.id, { ru: m.ru, en: m.en, players: m.players, tgMediaUrls: m.mediaUrls }, MERGE_AGENT,
      `серия ${main.card.tg.series}: склеены сообщения ${ids}`);
    for (const { card } of rest) {
      await repo.updateInternal(card.id, { status: "rejected", reviewReason: `${MERGED_INTO} ${main.card.id}` }, MERGE_AGENT,
        `серия ${card.tg.series}: текст и медиа — в карточке ${main.card.id}`);
    }
    report.merged.push({ series: k, into: main.card.id, parts: approved.map((c) => c.id) });
  }
  return report;
}

/** A part of a series that still has other approved (not merged) parts must not be translated or published on its own. */
export function unmergedSiblings(card: Card, seriesCards: Card[]): Card[] {
  if (card.flow !== "tg" || !card.tg.series) return [];
  const parts = groupSeries(seriesCards).get(key(card)) ?? [];
  return parts.filter((c) => c.id !== card.id && (c.status === "approved" || c.status === "draft"));
}

/** `cards list --status approved` without the parts of series not merged yet (they wait for `tg merge`). */
export function withoutUnmerged(cards: Card[], seriesCards: Card[]): Card[] {
  return cards.filter((c) => unmergedSiblings(c, seriesCards).length === 0);
}
