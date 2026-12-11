// parser/src/x/query.ts — search queries that read many accounts at once.
//
// One recent-search request per group of accounts instead of one timeline request per account: X bills per post
// returned, not per request, but fewer requests mean fewer rate-limit hits and a simpler poll. Retweets, replies and
// quotes are filtered out by X itself, so we never pay for them.

/** Query length limit of recent search on the pay-per-use plan (the strictest one X documents). */
export const QUERY_MAX = 512;
export const QUERY_FILTERS = "-is:retweet -is:reply -is:quote";

/**
 * `(from:a OR from:b …) -is:retweet -is:reply -is:quote`, packed greedily up to `max` characters, in the given order
 * (players come first in the list, so they land in the first queries and get the budget first).
 */
export function buildQueries(handles: string[], max = QUERY_MAX): string[] {
  const queries: string[] = [];
  let group: string[] = [];
  const render = (g: string[]) => `(${g.map((h) => `from:${h}`).join(" OR ")}) ${QUERY_FILTERS}`;
  for (const h of handles) {
    if (!/^[A-Za-z0-9_]{1,15}$/.test(h)) continue;
    if (group.length && render([...group, h]).length > max) {
      queries.push(render(group));
      group = [];
    }
    group.push(h);
  }
  if (group.length) queries.push(render(group));
  return queries;
}
