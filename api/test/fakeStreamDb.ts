// api/test/fakeStreamDb.ts — in-memory stand-in for `prisma.stream` (tests only; outside src, so never built): just the where/select shapes the stream code uses.
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface FakeStream {
  id: string;
  slug: string;
  kind: "PLAYER" | "TOURNAMENT" | "STREAMER";
  platform: "TWITCH" | "YOUTUBE";
  channelId: string;
  handle: string | null;
  channelName: string;
  avatarUrl: string | null;
  lang: string | null;
  playerId: string | null;
  festivalId: string | null;
  active: boolean;
  isLive: boolean;
  title: string | null;
  viewerCount: number | null;
  thumbnailUrl: string | null;
  videoId: string | null;
  startedAt: Date | null;
  lastChecked: Date | null;
  lastLiveAt: Date | null;
}

function matchValue(v: any, cond: any): boolean {
  if (cond !== null && typeof cond === "object" && !(cond instanceof Date)) {
    if ("equals" in cond) {
      return cond.mode === "insensitive" ? String(v ?? "").toLowerCase() === String(cond.equals).toLowerCase() && v != null : v === cond.equals;
    }
    if ("startsWith" in cond) return typeof v === "string" && v.startsWith(cond.startsWith);
    if ("lt" in cond) return v instanceof Date && v.getTime() < cond.lt.getTime();
    if ("not" in cond) return v !== cond.not;
    throw new Error("fake db: unsupported condition " + JSON.stringify(cond));
  }
  return v === cond;
}

function matches(row: FakeStream, where: any = {}): boolean {
  return Object.entries(where).every(([k, cond]) => {
    if (k === "OR") return (cond as any[]).some((w) => matches(row, w));
    if (k === "channelId_platform") return row.channelId === (cond as any).channelId && row.platform === (cond as any).platform;
    return matchValue((row as any)[k], cond);
  });
}

const project = (row: FakeStream, select?: Record<string, unknown>) =>
  select ? Object.fromEntries(Object.keys(select).filter((k) => k in row).map((k) => [k, (row as any)[k]])) : { ...row };

export function fakeStreamDb(initial: Partial<FakeStream>[] = []) {
  let seq = 0;
  const make = (r: Partial<FakeStream>): FakeStream => ({
    id: `s${++seq}`, slug: `slug-${seq}`, kind: "PLAYER", platform: "YOUTUBE", channelId: `ch${seq}`, handle: null,
    channelName: `ch${seq}`, avatarUrl: null, lang: null, playerId: null, festivalId: null, active: true, isLive: false,
    title: null, viewerCount: null, thumbnailUrl: null, videoId: null, startedAt: null, lastChecked: null, lastLiveAt: null, ...r,
  });
  const rows: FakeStream[] = initial.map(make);

  const checkUnique = (r: FakeStream) => {
    for (const o of rows) {
      if (o === r) continue;
      if (o.slug === r.slug) throw new Error(`fake db: duplicate slug ${r.slug}`);
      if (o.channelId === r.channelId && o.platform === r.platform) throw new Error(`fake db: duplicate channel ${r.platform}/${r.channelId}`);
    }
  };
  const one = (where: any) => rows.find((r) => matches(r, where)) ?? null;
  const must = (where: any) => {
    const r = one(where);
    if (!r) throw new Error("fake db: no row for " + JSON.stringify(where));
    return r;
  };

  const stream = {
    findMany: async ({ where, select }: any = {}) => rows.filter((r) => matches(r, where)).map((r) => project(r, select)),
    findFirst: async ({ where, select }: any) => { const r = one(where); return r && project(r, select); },
    findUnique: async ({ where, select }: any) => { const r = one(where); return r && project(r, select); },
    findUniqueOrThrow: async ({ where, select }: any) => project(must(where), select),
    update: async ({ where, data, select }: any) => {
      const r = must(where);
      Object.assign(r, data);
      checkUnique(r);
      return project(r, select);
    },
    updateMany: async ({ where, data }: any) => {
      const hit = rows.filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    },
    create: async ({ data, select }: any) => {
      const r = make(data);
      checkUnique(r);
      rows.push(r);
      return project(r, select);
    },
    delete: async ({ where }: any) => {
      const r = must(where);
      rows.splice(rows.indexOf(r), 1);
      return r;
    },
  };
  const db: any = { stream, rows, $transaction: async (fn: (tx: any) => Promise<unknown>) => fn(db) };
  return db as { stream: typeof stream; rows: FakeStream[]; $transaction: (fn: (tx: any) => Promise<unknown>) => Promise<unknown> };
}
