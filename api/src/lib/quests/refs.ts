// api/src/lib/quests/refs.ts — what quest marks may point at, checked cheaply:
// - live streams (a stale live flag doesn't count) and live-coverage festivals: one in-memory snapshot per process, refreshed at most once a minute
//   (2 queries a minute in all, however many marks come in; the api runs one replica — ops/DEPLOY.md);
// - published news-feed posts (lib/postDto.ts NEWS_FEED_WHERE — owner: «Читатель» counts only the news feed):
//   a batched primary-key read behind a 10-minute positive cache;
// - games and glossary terms: the static lists in learn-refs.ts (generated from the web content).
import { prisma } from "../prisma";
import { phase } from "../phase";
import { NEWS_FEED_WHERE } from "../postDto";
import { isStaleLive } from "../streams";
import { GAME_SLUGS, TERM_SLUGS } from "./learn-refs";
import type { RefContext } from "./rules";

const LIVE_TTL_MS = 60_000;
const POST_TTL_MS = 10 * 60_000;
const POST_CACHE_MAX = 20_000;
const GAMES: ReadonlySet<string> = new Set(GAME_SLUGS);
const TERMS: ReadonlySet<string> = new Set(TERM_SLUGS);
const LIVE_KEYS = new Set(["viewer", "fan-live", "night-session"]);

type Live = { at: number; streams: Map<string, number | null>; festivals: Set<string> };
let live: Live | null = null;
let loading: Promise<Live> | null = null;
const posts = new Map<string, number>(); // id → cached until (ms)

async function loadLive(now: Date): Promise<Live> {
  const [streams, festivals] = await Promise.all([
    prisma.stream.findMany({ where: { isLive: true, active: true }, select: { id: true, isLive: true, startedAt: true, lastChecked: true } }),
    prisma.festival.findMany({
      where: { liveCoverage: true },
      select: { id: true, startDate: true, endDate: true, status: true, timezone: true },
    }),
  ]);
  return {
    at: now.getTime(),
    // a live flag the checker hasn't confirmed lately reads as offline, as on the site (lib/streams.ts withFreshLive)
    streams: new Map(streams.filter((s) => !isStaleLive(s, now)).map((s) => [s.id, s.startedAt?.getTime() ?? null])),
    festivals: new Set(festivals.filter((f) => phase(f, f.timezone, now) === "ONGOING").map((f) => f.id)),
  };
}

async function liveRefs(now: Date): Promise<Live> {
  if (live && now.getTime() - live.at < LIVE_TTL_MS) return live;
  loading ??= loadLive(now)
    .then((l) => (live = l))
    .finally(() => { loading = null; });
  return loading;
}

async function newsFeedPosts(ids: string[], now: Date): Promise<Set<string>> {
  const t = now.getTime();
  const ok = new Set(ids.filter((id) => (posts.get(id) ?? 0) > t));
  const ask = [...new Set(ids.filter((id) => !ok.has(id)))];
  if (ask.length) {
    const found = await prisma.post.findMany({
      where: { id: { in: ask }, published: true, AND: [NEWS_FEED_WHERE] },
      select: { id: true },
    });
    if (posts.size + found.length > POST_CACHE_MAX) posts.clear();
    for (const p of found) {
      posts.set(p.id, t + POST_TTL_MS);
      ok.add(p.id);
    }
  }
  return ok;
}

/** Everything dedupeRef() needs for one batch of marks. */
export async function refContext(items: { key: string; ref: string }[], now: Date): Promise<RefContext> {
  const l = items.some((i) => LIVE_KEYS.has(i.key))
    ? await liveRefs(now)
    : { streams: new Map<string, number | null>(), festivals: new Set<string>() };
  const postIds = items.filter((i) => i.key === "reader").map((i) => i.ref);
  return {
    posts: postIds.length ? await newsFeedPosts(postIds, now) : new Set(),
    streams: l.streams,
    festivals: l.festivals,
    games: GAMES,
    terms: TERMS,
  };
}

/** Tests only. */
export const resetRefCaches = () => {
  live = null;
  loading = null;
  posts.clear();
};
