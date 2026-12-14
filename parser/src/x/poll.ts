// parser/src/x/poll.ts — one poll of the X reader: read the accounts' new posts within the budget, card them.
//
// Cost rules (why it is built this way):
// - every post is read once: each poll reads the time window since the previous poll's end (x:window-end), never more;
//   a parser that was down catches up at most MAX_CATCH_UP_MS back — older posts are stale for the feed anyway;
// - the spend is counted before anything else happens with the response and checked before every request; a request
//   never asks for more posts than the budget has left (max_results), and below X's minimum page (10) the poll stops;
// - account ids are looked up once and kept (x:user-ids): the search's "author" expansion would bill every author again;
//   the same lookup brings the profile picture, which becomes the avatar of a media source that has none; a source
//   whose id is already known is looked up again for its avatar, at most AVATAR_TRIES times (x:avatar-tried: handle →
//   attempts; a failure, e.g. the api not deployed yet, leaves room for another try), never on every poll;
// - the post id carded last (x:last-id) makes a repeated window (after a crash) create no duplicate cards.
import { buildQueries } from "./query";
import { allowance, dayKey, monthKey, USER_UNITS, type Usage } from "./budget";
import { XApiError, type XApi } from "./client";
import { idGreater, skipReason, tweetMedia, tweetText, type TweetFile, type XMedia, type XTweet } from "./tweet";

/** Tries per file URL (a video's smaller variants are tried after its best one). */
export const MEDIA_TRIES = 2;

/** Stores one file: each URL (best first, then the smaller variants) up to MEDIA_TRIES times; null when none worked. */
async function storeWithRetry(
  deps: Pick<PollDeps, "storeMedia">, f: TweetFile, handle: string, name: string, log: (m: string) => void,
): Promise<string | null> {
  for (const url of [f.url, ...(f.alt ?? [])]) {
    for (let i = 1; i <= MEDIA_TRIES; i++) {
      try {
        return await deps.storeMedia(url, handle, name);
      } catch (err) {
        log(`media ${name} failed (${i}/${MEDIA_TRIES}, ${url.split("?")[0].split("/").pop()}): ${(err as Error).message}`);
      }
    }
  }
  return null;
}

export interface XAccount {
  handle: string;
  playerSlug?: string;
  mediaSourceSlug?: string;
  /** A media source without an avatar: its X profile picture becomes one (setAvatar). */
  needsAvatar?: boolean;
}

export interface XStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export interface XCard {
  postId: string;
  handle: string;
  playerSlug?: string;
  mediaSourceSlug?: string;
  text: string;
  mediaUrls: string[];
  date: Date;
  url: string;
  reviewReason?: string;
}

export interface PollDeps {
  api: XApi;
  store: XStore;
  accounts: XAccount[];
  /** Monthly budget in post-read units (budget.ts) */
  monthlyUnits: number;
  /** Count returned media objects as billed resources too (conservative until the console shows they are free). */
  billMedia: boolean;
  /** Stores one media file in our S3 and returns its URL (throws on failure). */
  storeMedia(url: string, handle: string, name: string): Promise<string>;
  createCard(card: XCard): Promise<void>;
  /** Makes an X profile picture the media source's avatar (throws on failure). Absent = avatars are not taken. */
  setAvatar?(account: XAccount, imageUrl: string): Promise<void>;
  now?: () => Date;
  log?: (msg: string) => void;
}

export const KEYS = {
  windowEnd: "x:window-end",
  lastId: "x:last-id",
  userIds: "x:user-ids",
  avatarTried: "x:avatar-tried",
  month: (d: Date) => `x:usage:${monthKey(d)}`,
  day: (d: Date) => `x:usage:${dayKey(d)}`,
} as const;

export const MIN_PAGE = 10;
/** Paid lookups per media source for its avatar, failures included. */
export const AVATAR_TRIES = 3;
export const MAX_PAGES_PER_QUERY = 5;
export const FIRST_WINDOW_MS = 60 * 60 * 1000;
export const MAX_CATCH_UP_MS = 24 * 60 * 60 * 1000;
/** X wants end_time at least 10 s in the past. */
const END_LAG_MS = 30 * 1000;

export interface PollResult {
  spent: number;
  read: number;
  carded: number;
  skipped: number;
  stoppedBy: "done" | "budget" | "error" | null;
}

export async function pollX(deps: PollDeps): Promise<PollResult> {
  const now = (deps.now ?? (() => new Date()))();
  const log = deps.log ?? ((m: string) => console.log(`[x] ${m}`));
  const result: PollResult = { spent: 0, read: 0, carded: 0, skipped: 0, stoppedBy: null };
  if (!deps.accounts.length) {
    log("no accounts with an X handle");
    return result;
  }

  const usage: Usage = {
    month: Number(await deps.store.get(KEYS.month(now))) || 0,
    today: Number(await deps.store.get(KEYS.day(now))) || 0,
  };
  const left = () => allowance(deps.monthlyUnits, usage, now);
  const charge = async (units: number) => {
    if (!units) return;
    usage.month += units;
    usage.today += units;
    result.spent += units;
    await deps.store.set(KEYS.month(now), String(usage.month));
    await deps.store.set(KEYS.day(now), String(usage.today));
  };

  // ── account ids (once per account) and missing avatars (once per source) ─
  const ids: Record<string, string> = JSON.parse((await deps.store.get(KEYS.userIds)) || "{}");
  const tried: Record<string, number> = deps.setAvatar ? JSON.parse((await deps.store.get(KEYS.avatarTried)) || "{}") : {};
  const wantsAvatar = (a: XAccount) => Boolean(deps.setAvatar && a.needsAvatar && (tried[a.handle] ?? 0) < AVATAR_TRIES);
  const lookup = deps.accounts.filter((a) => !ids[a.handle] || wantsAvatar(a));
  for (let i = 0; i < lookup.length; i += 100) {
    const batch = lookup.slice(i, i + 100);
    if (left() < batch.length * USER_UNITS) {
      log(`budget too low to look up ${lookup.length - i} account(s); they wait`);
      break;
    }
    const handles = batch.map((a) => a.handle);
    const users = await deps.api.usersByUsernames(handles);
    await charge(users.length * USER_UNITS);
    for (const u of users) ids[u.username.toLowerCase()] = u.id;
    const notFound = handles.filter((h) => !users.some((u) => u.username.toLowerCase() === h));
    if (notFound.length) log(`not found on X: ${notFound.join(", ")}`);
    await deps.store.set(KEYS.userIds, JSON.stringify(ids));

    for (const a of batch.filter(wantsAvatar)) {
      const picture = users.find((u) => u.username.toLowerCase() === a.handle)?.profile_image_url;
      if (!picture) {
        tried[a.handle] = AVATAR_TRIES; // not on X or no picture: nothing to retry
        continue;
      }
      try {
        await deps.setAvatar!(a, picture);
        tried[a.handle] = AVATAR_TRIES;
        log(`avatar set for ${a.mediaSourceSlug ?? a.handle}`);
      } catch (err) {
        tried[a.handle] = (tried[a.handle] ?? 0) + 1;
        log(`avatar of ${a.handle} failed (${tried[a.handle]}/${AVATAR_TRIES}): ${(err as Error).message}`);
      }
    }
    if (deps.setAvatar) await deps.store.set(KEYS.avatarTried, JSON.stringify(tried));
  }
  const byId = new Map<string, XAccount>();
  for (const a of deps.accounts) if (ids[a.handle]) byId.set(ids[a.handle], a);
  const readable = deps.accounts.filter((a) => ids[a.handle]);

  // ── the window ───────────────────────────────────────────────────────────
  const endTime = new Date(now.getTime() - END_LAG_MS);
  const stored = await deps.store.get(KEYS.windowEnd);
  let startTime = stored ? new Date(stored) : new Date(endTime.getTime() - FIRST_WINDOW_MS);
  if (Number.isNaN(startTime.getTime()) || endTime.getTime() - startTime.getTime() > MAX_CATCH_UP_MS) {
    startTime = new Date(endTime.getTime() - MAX_CATCH_UP_MS);
  }
  if (startTime >= endTime) return result;

  // ── read ─────────────────────────────────────────────────────────────────
  const tweets: XTweet[] = [];
  const media: XMedia[] = [];
  let complete = true;
  outer: for (const query of buildQueries(readable.map((a) => a.handle))) {
    let nextToken: string | undefined;
    for (let page = 0; page < MAX_PAGES_PER_QUERY; page++) {
      const budget = left();
      if (budget < MIN_PAGE) {
        result.stoppedBy = "budget";
        log(`budget for today is used up (${usage.today} units today, ${usage.month} this month); the rest of this window is skipped`);
        break outer;
      }
      let res;
      try {
        res = await deps.api.searchRecent({ query, startTime, endTime, maxResults: Math.min(100, budget), nextToken });
      } catch (err) {
        complete = false;
        result.stoppedBy = "error";
        log(err instanceof XApiError && err.status === 429
          ? `rate limited until ${err.resetAt?.toISOString() ?? "?"}; the window is read again next poll`
          : `search failed: ${(err as Error).message}`);
        break outer;
      }
      await charge(res.tweets.length + (deps.billMedia ? res.media.length : 0));
      tweets.push(...res.tweets);
      media.push(...res.media);
      if (!res.nextToken) break;
      nextToken = res.nextToken;
    }
  }
  result.read = tweets.length;

  // ── card ─────────────────────────────────────────────────────────────────
  let lastId = (await deps.store.get(KEYS.lastId)) || "0";
  const fresh = [...new Map(tweets.map((t) => [t.id, t])).values()]
    .filter((t) => idGreater(t.id, lastId))
    .sort((a, b) => (idGreater(a.id, b.id) ? 1 : -1));
  for (const t of fresh) {
    const account = t.author_id ? byId.get(t.author_id) : undefined;
    if (account) {
      const text = tweetText(t);
      const files = tweetMedia(t, media);
      const reason = skipReason(text, files.length);
      if (reason) {
        result.skipped++;
      } else {
        const mediaUrls: string[] = [];
        let failed = 0;
        for (const [i, f] of files.entries()) {
          const stored = await storeWithRetry(deps, f, account.handle, `${t.id}-${i}`, log);
          if (stored) mediaUrls.push(stored);
          else failed++;
        }
        // owner 14.12: media that still fails after the retries is dropped — the post goes on without it, not to review
        if (failed) log(`${t.id}: ${failed} media file(s) dropped after ${MEDIA_TRIES} tries — carded without them`);
        await deps.createCard({
          postId: t.id,
          handle: account.handle,
          playerSlug: account.playerSlug,
          mediaSourceSlug: account.mediaSourceSlug,
          text,
          mediaUrls,
          date: t.created_at ? new Date(t.created_at) : now,
          url: `https://x.com/${account.handle}/status/${t.id}`,
        });
        result.carded++;
      }
    }
    lastId = t.id;
    await deps.store.set(KEYS.lastId, lastId);
  }

  // a failed request leaves the window where it was: the next poll reads it again (the same day's reads are not billed
  // twice, and x:last-id keeps the cards from doubling); a budget stop moves on — today's money is spent
  if (complete) await deps.store.set(KEYS.windowEnd, endTime.toISOString());
  if (!result.stoppedBy) result.stoppedBy = "done";
  log(`read ${result.read}, carded ${result.carded}, skipped ${result.skipped}; spent ${result.spent} units ($${(result.spent * 0.005).toFixed(3)}); today ${usage.today}, month ${usage.month}/${deps.monthlyUnits}`);
  return result;
}
