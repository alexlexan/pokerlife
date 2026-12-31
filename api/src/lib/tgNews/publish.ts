// api/src/lib/tgNews/publish.ts — «Новости» of the site → digests in our Telegram channels (design: docs/superpowers/specs/
// 2026-12-31-tg-news-digest-design.md). One pass per channel: repeat edits and removals, then send the digest that is due.
import { createHash } from "node:crypto";
import { prisma } from "../prisma";
import { NEWS_FEED_WHERE } from "../postDto";
import { telegramBotToken } from "../telegram/verify";
import type { Locale } from "../notify/texts";
import { deleteMessage, editMessage, sendMessage, type BotResult } from "./bot";
import { digestMessage, isReady, orderNews } from "./digest";
import { messageHash, newsMessage } from "./message";
import { dueSlot, type DigestPart } from "./slots";

const MIN = 60_000;
export const RETRY_MS = 5 * MIN;
export const MAX_ATTEMPTS = 5;
/** Older news is not news any more. Above 24 h: a single post waits for one more digest. */
export const MAX_AGE_MS = 36 * 60 * MIN;
/** How long a sent message follows the edits of its post. */
export const SYNC_MS = 30 * 24 * 60 * MIN;
/** After «the bot cannot post here» the channel rests this long. */
export const UNAVAILABLE_MS = 10 * MIN;
/** Edits per pass: Telegram allows about 20 messages a minute in one chat. */
export const SYNC_BATCH = 10;

export type NewsChannel = { lang: Locale; chat: string };

/** TELEGRAM_NEWS_RU / TELEGRAM_NEWS_EN; no bot token = none. */
export function newsChannels(): NewsChannel[] {
  if (!telegramBotToken()) return [];
  return (["ru", "en"] as const).flatMap((lang) => {
    const chat = process.env[`TELEGRAM_NEWS_${lang.toUpperCase()}`]?.trim();
    return chat ? [{ lang, chat }] : [];
  });
}

const POST_SELECT = {
  id: true, slug: true, title: true, titleEn: true, text: true, textEn: true, brief: true, briefEn: true, priority: true,
  mediaUrls: true, mediaHiddenEn: true, insertedAt: true, updatedAt: true,
} as const;

const restUntil = new Map<Locale, number>();
/** For tests. */
export const resetNewsState = () => restUntil.clear();

function unavailable(c: NewsChannel, error: string) {
  restUntil.set(c.lang, Date.now() + UNAVAILABLE_MS);
  console.warn(`[tg-news] ${c.chat}: the bot cannot post (is it an admin of the channel?): ${error}`);
}

/** Now on the channel's first run, the stored time afterwards. */
async function startedAt(lang: Locale, now: Date): Promise<Date> {
  const key = `tgnews:since:${lang}`;
  const row = await prisma.config.upsert({ where: { key }, create: { key, value: now.toISOString() }, update: {} });
  return new Date(row.value);
}

/** The one-post messages sent before the digests (2026-12) follow their posts until SYNC_MS runs out. */
async function syncPosts(token: string, c: NewsChannel, now: Date): Promise<void> {
  const rows = await prisma.channelPost.findMany({
    where: {
      lang: c.lang, digestId: null, state: "SENT", messageId: { not: null }, sentAt: { gte: new Date(now.getTime() - SYNC_MS) },
      OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
    },
    select: { id: true, postId: true, chat: true, messageId: true, hash: true, postUpdatedAt: true },
  });
  if (!rows.length) return;
  const heads = await prisma.post.findMany({
    where: { id: { in: rows.map((r) => r.postId) } },
    select: { id: true, published: true, hideEn: true, updatedAt: true },
  });
  const headOf = new Map(heads.map((h) => [h.id, h]));
  let calls = 0;
  for (const r of rows) {
    if (calls >= SYNC_BATCH) return;
    const head = headOf.get(r.postId);
    const hidden = !head?.published || (c.lang === "en" && head.hideEn);
    if (!hidden && r.postUpdatedAt && head.updatedAt <= r.postUpdatedAt) continue;
    const where = { id: r.id };
    let result: BotResult;
    let done: { state?: "DELETED"; hash?: string; postUpdatedAt?: Date };
    if (hidden) {
      calls++;
      result = await deleteMessage(token, r.chat, r.messageId!);
      done = { state: "DELETED" };
    } else {
      const post = await prisma.post.findUnique({ where: { id: r.postId }, select: POST_SELECT });
      if (!post) continue; // deleted this second: the next pass removes the message
      const m = newsMessage(post, c.lang);
      const hash = m && messageHash(m);
      if (!m || !hash || hash === r.hash) {
        await prisma.channelPost.update({ where, data: { postUpdatedAt: post.updatedAt } });
        continue;
      }
      calls++;
      result = await editMessage(token, r.chat, r.messageId!, m);
      done = { hash, postUpdatedAt: post.updatedAt };
    }
    if (result.status === "ok") await prisma.channelPost.update({ where, data: { ...done, nextAttemptAt: null } });
    else if (result.status === "gone") await prisma.channelPost.update({ where, data: { state: "DELETED" } });
    else {
      // repeating an edit or a removal is harmless, so «no answer» is retried too
      console.warn(`[tg-news] ${r.chat}/${r.messageId}: ${result.error}`);
      const wait = result.status === "error" ? Math.max(RETRY_MS, result.retryAfterMs) : RETRY_MS;
      await prisma.channelPost.update({ where, data: { nextAttemptAt: new Date(now.getTime() + wait) } });
    }
  }
}

type Head = { id: string; updatedAt: Date; published: boolean; hideEn: boolean };
const HEAD_SELECT = { id: true, updatedAt: true, published: true, hideEn: true } as const;
const isShown = (h: Head | undefined, lang: Locale): h is Head => !!h?.published && !(lang === "en" && h.hideEn);

/** Changes whenever a post of the digest is edited, hidden, shown or deleted. */
function stampOf(ids: string[], heads: Head[], lang: Locale): string {
  const byId = new Map(heads.map((h) => [h.id, h]));
  const parts = ids.map((id) => {
    const h = byId.get(id);
    return isShown(h, lang) ? `${id}:${h.updatedAt.getTime()}` : `${id}:-`;
  });
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

/** The digest of these posts as the site shows them now. */
async function buildDigest(ids: string[], lang: Locale, part: DigestPart) {
  const posts = await prisma.post.findMany({ where: { id: { in: ids } }, select: { ...POST_SELECT, ...HEAD_SELECT } });
  const byId = new Map(posts.map((p) => [p.id, p]));
  const shown = ids.flatMap((id) => {
    const p = byId.get(id);
    return p && isShown(p, lang) && isReady(p, lang) ? [p] : [];
  });
  return { message: digestMessage(shown, lang, part), stamp: stampOf(ids, posts, lang) };
}

const partOf = (slot: string): DigestPart => (slot.endsWith("-morning") ? "morning" : "evening");
const postIds = async (digestId: string): Promise<string[]> =>
  (await prisma.channelPost.findMany({ where: { digestId }, orderBy: { position: "asc" }, select: { postId: true } })).map((r) => r.postId);

/** Repeats edits of the site in the sent digests; one without any news left is removed. */
async function syncDigests(token: string, c: NewsChannel, now: Date): Promise<void> {
  const digests = await prisma.channelDigest.findMany({
    where: {
      lang: c.lang, state: "SENT", messageId: { not: null }, sentAt: { gte: new Date(now.getTime() - SYNC_MS) },
      OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
    },
    select: { id: true, slot: true, chat: true, messageId: true, hash: true, stamp: true },
  });
  let calls = 0;
  for (const d of digests) {
    if (calls >= SYNC_BATCH) return;
    const ids = await postIds(d.id);
    const heads = await prisma.post.findMany({ where: { id: { in: ids } }, select: HEAD_SELECT });
    if (stampOf(ids, heads, c.lang) === d.stamp) continue;
    const where = { id: d.id };
    const { message, stamp } = await buildDigest(ids, c.lang, partOf(d.slot));
    const hash = message && messageHash(message);
    if (hash && hash === d.hash) {
      await prisma.channelDigest.update({ where, data: { stamp } });
      continue;
    }
    calls++;
    const result: BotResult = message ? await editMessage(token, d.chat, d.messageId!, message) : await deleteMessage(token, d.chat, d.messageId!);
    if (result.status === "ok") {
      await prisma.channelDigest.update({ where, data: message ? { hash, stamp, nextAttemptAt: null } : { state: "DELETED", nextAttemptAt: null } });
    } else if (result.status === "gone") await prisma.channelDigest.update({ where, data: { state: "DELETED" } });
    else {
      // repeating an edit or a removal is harmless, so «no answer» is retried too
      console.warn(`[tg-news] ${d.chat}/${d.messageId}: ${result.error}`);
      const wait = result.status === "error" ? Math.max(RETRY_MS, result.retryAfterMs) : RETRY_MS;
      await prisma.channelDigest.update({ where, data: { nextAttemptAt: new Date(now.getTime() + wait) } });
    }
  }
}

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "P2002";

/** The digest will not go out: its news is free for the next one. */
async function giveUp(id: string, state: "FAILED" | "SKIPPED"): Promise<void> {
  await prisma.channelPost.deleteMany({ where: { digestId: id } });
  await prisma.channelDigest.update({ where: { id }, data: { state } });
}

/** News not yet in the channel, most important first. */
async function waitingNews(c: NewsChannel, since: Date, now: Date) {
  const posts = await prisma.post.findMany({
    where: {
      ...NEWS_FEED_WHERE, published: true, ...(c.lang === "en" ? { hideEn: false } : {}),
      // insertedAt: createdAt may be the source's date
      insertedAt: { gte: new Date(Math.max(since.getTime(), now.getTime() - MAX_AGE_MS)) },
    },
    select: { ...POST_SELECT, ...HEAD_SELECT },
  });
  const rows = await prisma.channelPost.findMany({ where: { lang: c.lang, postId: { in: posts.map((p) => p.id) } }, select: { postId: true } });
  const taken = new Set(rows.map((r) => r.postId));
  return orderNews(posts.filter((p) => !taken.has(p.id) && isReady(p, c.lang)));
}

/** Sends the digest of the current slot, once. */
async function sendDigest(token: string, c: NewsChannel, now: Date): Promise<void> {
  const since = await startedAt(c.lang, now);
  const slot = dueSlot(c.lang, now);
  if (!slot) return;
  // a digest whose retries ran out of its slot
  const stale = await prisma.channelDigest.findMany({ where: { lang: c.lang, state: "RETRY", slot: { not: slot.key } }, select: { id: true } });
  for (const d of stale) await giveUp(d.id, "FAILED");

  const row = await prisma.channelDigest.findUnique({
    where: { lang_slot: { lang: c.lang, slot: slot.key } },
    select: { id: true, state: true, attempts: true, nextAttemptAt: true },
  });
  if (row && !(row.state === "RETRY" && (!row.nextAttemptAt || row.nextAttemptAt <= now))) return;

  // claimed before the request: another instance cannot send the same digest
  let id: string;
  let built: Awaited<ReturnType<typeof buildDigest>>;
  const attempts = (row?.attempts ?? 0) + 1;
  if (row) {
    const claimed = await prisma.channelDigest.updateMany({
      where: { id: row.id, state: "RETRY", attempts: row.attempts },
      data: { state: "SENDING", attempts, chat: c.chat },
    });
    if (!claimed.count) return;
    id = row.id;
    built = await buildDigest(await postIds(id), c.lang, slot.part);
  } else {
    const news = await waitingNews(c, since, now);
    // a single post waits for one more digest
    const alone = news.length === 1 && news[0].insertedAt > slot.previous;
    const message = alone ? null : digestMessage(news, c.lang, slot.part);
    const ids = message ? news.slice(0, message.used).map((p) => p.id) : [];
    built = { message, stamp: stampOf(ids, news, c.lang) };
    try {
      id = (await prisma.channelDigest.create({
        data: {
          lang: c.lang, slot: slot.key, chat: c.chat, state: message ? "SENDING" : "SKIPPED",
          posts: { create: ids.map((postId, position) => ({ postId, position, lang: c.lang, chat: c.chat })) },
        },
        select: { id: true },
      })).id;
    } catch (e) {
      if (isUniqueViolation(e)) return;
      throw e;
    }
    if (!message) return;
  }
  const { message, stamp } = built;
  if (!message) return giveUp(id, "SKIPPED"); // every post was hidden before the retry

  const result = await sendMessage(token, c.chat, message);
  const where = { id };
  if (result.status === "ok") {
    const sentAt = new Date();
    await prisma.channelDigest.update({ where, data: { state: "SENT", messageId: result.messageId, sentAt, hash: messageHash(message), stamp, nextAttemptAt: null } });
    await prisma.channelPost.updateMany({ where: { digestId: id }, data: { state: "SENT", sentAt } });
  } else if (result.status === "unavailable") {
    // the channel's problem, not the digest's: this attempt does not count
    if (row) await prisma.channelDigest.update({ where, data: { state: "RETRY", attempts: row.attempts } });
    else await prisma.channelDigest.delete({ where }); // its ChannelPost rows go with it (cascade)
    unavailable(c, result.error);
  } else if (result.status === "error") {
    console.warn(`[tg-news] ${c.chat} digest ${slot.key}, attempt ${attempts}: ${result.error}`);
    if (attempts >= MAX_ATTEMPTS) await giveUp(id, "FAILED");
    else await prisma.channelDigest.update({ where, data: { state: "RETRY", nextAttemptAt: new Date(now.getTime() + Math.max(RETRY_MS, result.retryAfterMs)) } });
  } else {
    // stays SENDING: sending again could put the digest into the channel twice
    const error = result.status === "unknown" ? result.error : result.status;
    console.error(`[tg-news] ${c.chat} digest ${slot.key}: no answer, not repeated — check the channel: ${error}`);
  }
}

/** One pass over every configured channel; a failure of one step never stops the others. */
export async function publishNews(): Promise<void> {
  const token = telegramBotToken();
  if (!token) return;
  for (const c of newsChannels()) {
    if ((restUntil.get(c.lang) ?? 0) > Date.now()) continue;
    for (const step of [syncPosts, syncDigests, sendDigest]) {
      try {
        await step(token, c, new Date());
      } catch (e) {
        console.error(`[tg-news] ${c.chat} ${step.name} failed:`, e);
      }
    }
  }
}
