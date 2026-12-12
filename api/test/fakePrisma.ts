// api/test/fakePrisma.ts — scripted stand-in for `prisma` in route tests (tests only; outside src, so never built).
// Each `model.method` returns its fixture (or the result of a function of the call's args); find/create/update results
// are projected through the call's `select` / `include` like Prisma does, so a route sees exactly the columns it asks
// for. `where` / `orderBy` / `take` are ignored: the fixture is what the database would answer.
/* eslint-disable @typescript-eslint/no-explicit-any */

/** Relation fields of the models (everything else in a fixture row is a column). */
// Names are global: a scalar column called like one of these would be dropped from projections.
const RELATIONS = new Set([
  "player", "players", "mediaSource", "festival", "event", "events", "results", "streams", "posts", "user", "likes", "_count",
  "outcomes", "stakes", "outcome", "market",
]);

type Fixture = unknown | ((args: any) => unknown);
export type FakeSpec = Record<string, Fixture>;

function field(row: Record<string, unknown>, key: string): unknown {
  if (!(key in row)) throw new Error(`fake prisma: fixture row has no "${key}" (keys: ${Object.keys(row).join(", ")})`);
  return row[key];
}

export function project(value: any, args: any): any {
  if (value == null || typeof value !== "object" || value instanceof Date) return value;
  if (Array.isArray(value)) return value.map((v) => project(v, args));
  const select = args?.select;
  if (select) {
    return Object.fromEntries(
      Object.entries(select)
        .filter(([, on]) => on)
        .map(([k, on]) => [k, on === true ? field(value, k) : project(field(value, k), on)]),
    );
  }
  const out: Record<string, unknown> = Object.fromEntries(Object.entries(value).filter(([k]) => !RELATIONS.has(k)));
  for (const [k, on] of Object.entries(args?.include ?? {})) {
    if (on) out[k] = on === true ? project(field(value, k), {}) : project(field(value, k), on);
  }
  return out;
}

const PROJECTED = /^(find|create|update|upsert|delete)(?!Many$)|^findMany$/;

/** `spec` keys: "post.findMany", "player.count", "$queryRaw" (gets the SQL text, then the values), "$executeRaw" (gets { sql, values }), … A call without a fixture throws. */
export function fakePrisma(spec: FakeSpec): any {
  const call = (key: string, method: string, args: any, ...extra: unknown[]) => {
    if (!(key in spec)) throw new Error(`fake prisma: no fixture for ${key}`);
    const fixture = spec[key];
    const value = typeof fixture === "function" ? (fixture as (a: any, ...x: unknown[]) => unknown)(args, ...extra) : structuredClone(fixture);
    return Promise.resolve(PROJECTED.test(method) ? project(value, args) : value);
  };
  const db: any = new Proxy(
    {},
    {
      get(_t, model: string) {
        if (model === "then") return undefined;
        if (model === "$queryRaw") return (strings: TemplateStringsArray, ...values: unknown[]) => call("$queryRaw", "$queryRaw", strings.join("?"), values);
        if (model === "$executeRaw") return (strings: TemplateStringsArray, ...values: unknown[]) => call("$executeRaw", "$executeRaw", { sql: strings.join("?"), values });
        if (model === "$transaction") return (fn: (tx: any) => unknown) => fn(db);
        return new Proxy({}, { get: (_m, method: string) => (args: any) => call(`${model}.${method}`, method, args) });
      },
    },
  );
  return db;
}
