// api/src/lib/tgNews/publish.ts — «Новости» of the site → our Telegram channels (design: docs/superpowers/specs/
// 2026-12-22-tg-news-channels-design.md). One pass per channel: repeat edits and removals, then send at most one new post.
import { prisma } from "../prisma";
import { NEWS_FEED_WHERE } from "../postDto";
import { telegramBotToken } from "../telegram/verify";
import type { Locale } from "../notify/texts";
import { deleteMessage, editMessage, sendMessage, type BotResult } from "./bot";
import { messageHash, newsMessage } from "./message";

const MIN = 60_000;
export const GAP_MS = 10 * MIN;
export const RETRY_MS = 5 * MIN;
export const MAX_ATTEMPTS = 5;
/** News that waited longer (the api or the channel was down) is not news any more. */
export const MAX_AGE_MS = 24 * 60 * MIN;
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
  id: true, slug: true, title: true, titleEn: true, text: true, textEn: true, mediaUrls: true, mediaHiddenEn: true,
  imageCredit: true, updatedAt: true,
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

/** Repeats edits of the site in the channel and removes the messages of hidden posts. */
async function sync(token: string, c: NewsChannel, now: Date): Promise<void> {
  const rows = await prisma.channelPost.findMany({
    where: {
      lang: c.lang, state: "SENT", messageId: { not: null }, sentAt: { gte: new Date(now.getTime() - SYNC_MS) },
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

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "P2002";

/** Sends the oldest waiting news post, unless the previous one went out less than GAP_MS ago. */
async function sendNext(token: string, c: NewsChannel, now: Date): Promise<void> {
  const since = await startedAt(c.lang, now);
  const last = await prisma.channelPost.findFirst({
    where: { lang: c.lang, sentAt: { gt: new Date(now.getTime() - GAP_MS) } },
    select: { id: true },
  });
  if (last) return;
  const posts = await prisma.post.findMany({
    where: {
      ...NEWS_FEED_WHERE, published: true, ...(c.lang === "en" ? { hideEn: false } : {}),
      // insertedAt: createdAt may be the source's date
      insertedAt: { gte: new Date(Math.max(since.getTime(), now.getTime() - MAX_AGE_MS)) },
    },
    orderBy: [{ insertedAt: "asc" }, { id: "asc" }],
    select: POST_SELECT,
  });
  if (!posts.length) return;
  const rows = await prisma.channelPost.findMany({
    where: { lang: c.lang, postId: { in: posts.map((p) => p.id) } },
    select: { id: true, postId: true, state: true, attempts: true, nextAttemptAt: true },
  });
  const rowOf = new Map(rows.map((r) => [r.postId, r]));
  for (const post of posts) {
    const row = rowOf.get(post.id);
    if (row && !(row.state === "RETRY" && (!row.nextAttemptAt || row.nextAttemptAt <= now))) continue;
    const m = newsMessage(post, c.lang);
    if (!m) continue; // not translated yet
    // claimed before the request: another instance cannot take the same post
    let id: string;
    const attempts = (row?.attempts ?? 0) + 1;
    if (row) {
      const claimed = await prisma.channelPost.updateMany({
        where: { id: row.id, state: "RETRY", attempts: row.attempts },
        data: { state: "SENDING", attempts, chat: c.chat },
      });
      if (!claimed.count) return;
      id = row.id;
    } else {
      try {
        id = (await prisma.channelPost.create({ data: { postId: post.id, lang: c.lang, chat: c.chat }, select: { id: true } })).id;
      } catch (e) {
        if (isUniqueViolation(e)) return;
        throw e;
      }
    }
    const result = await sendMessage(token, c.chat, m);
    const where = { id };
    if (result.status === "ok") {
      await prisma.channelPost.update({
        where,
        data: { state: "SENT", messageId: result.messageId, sentAt: new Date(), hash: messageHash(m), postUpdatedAt: post.updatedAt, nextAttemptAt: null },
      });
    } else if (result.status === "unavailable") {
      // the channel's problem, not the post's: this attempt does not count
      if (row) await prisma.channelPost.update({ where, data: { state: "RETRY", attempts: row.attempts } });
      else await prisma.channelPost.delete({ where });
      unavailable(c, result.error);
    } else if (result.status === "error") {
      console.warn(`[tg-news] ${c.chat} post ${post.slug}, attempt ${attempts}: ${result.error}`);
      await prisma.channelPost.update({
        where,
        data: attempts >= MAX_ATTEMPTS
          ? { state: "FAILED" }
          : { state: "RETRY", nextAttemptAt: new Date(now.getTime() + Math.max(RETRY_MS, result.retryAfterMs)) },
      });
    } else {
      // stays SENDING: sending again could put the post into the channel twice
      const error = result.status === "unknown" ? result.error : result.status;
      console.error(`[tg-news] ${c.chat} post ${post.slug}: no answer, not repeated — check the channel: ${error}`);
    }
    return;
  }
}

/** One pass over every configured channel; a failure of one step never stops the others. */
export async function publishNews(): Promise<void> {
  const token = telegramBotToken();
  if (!token) return;
  for (const c of newsChannels()) {
    if ((restUntil.get(c.lang) ?? 0) > Date.now()) continue;
    for (const step of [sync, sendNext]) {
      try {
        await step(token, c, new Date());
      } catch (e) {
        console.error(`[tg-news] ${c.chat} ${step.name} failed:`, e);
      }
    }
  }
}
