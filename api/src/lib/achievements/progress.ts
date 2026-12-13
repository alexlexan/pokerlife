// api/src/lib/achievements/progress.ts — the only writer of UserAchievement: applies updates, credits each new tier
// through the ledger (reason ACHIEVEMENT, key ach:<user>:<key>:<tier>). Call inside a transaction,
// after lockForAchievements() (or with the user's row already locked FOR UPDATE).
import { applyPoints, type Tx } from "../points/ledger";
import { achievementByKey } from "./catalog";
import { EMPTY_ROW, nextRow, sameRow, type Row, type Update } from "./rows";

export type Rows = Map<string, Row>;
export type Reached = { key: string; tier: number };

/**
 * Locks the user's row and says whether achievements may change for them: not banned, and initialised
 * (`achievementsAt` set) unless `evenUninitialised` (the monthly job and the backfill).
 */
export async function lockForAchievements(tx: Tx, userId: string, o: { evenUninitialised?: boolean } = {}): Promise<boolean> {
  const r = await tx.$queryRaw<{ achievementsAt: Date | null; bannedAt: Date | null }[]>`
    SELECT "achievementsAt", "bannedAt" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
  const u = r[0];
  return !!u && u.bannedAt === null && (o.evenUninitialised === true || u.achievementsAt !== null);
}

/** Rows of `keys` (an empty row for each key without one): a key present in the map was read. */
export async function loadRows(tx: Tx, userId: string, keys: readonly string[]): Promise<Rows> {
  const found = await tx.userAchievement.findMany({
    where: { userId, key: { in: [...keys] } },
    select: { key: true, progress: true, current: true, tier: true },
  });
  const rows: Rows = new Map(keys.map((k) => [k, EMPTY_ROW]));
  for (const r of found) if (rows.has(r.key)) rows.set(r.key, { progress: r.progress, current: r.current, tier: r.tier });
  return rows;
}

/**
 * Applies updates in order. `known`: rows already read in this transaction (keys not in it are read here).
 * Returns the tiers reached. Achievement points never give the inviter a share (no creditReferrer here).
 */
export async function applyUpdates(tx: Tx, userId: string, updates: Update[], now: Date, known?: Rows): Promise<Reached[]> {
  const rows: Rows = new Map(known ?? []);
  const missing = [...new Set(updates.map((u) => u.key))].filter((k) => !rows.has(k));
  if (missing.length) for (const [k, r] of await loadRows(tx, userId, missing)) rows.set(k, r);

  const reached: Reached[] = [];
  for (const u of updates) {
    const a = achievementByKey(u.key);
    if (!a) throw new Error(`applyUpdates: unknown achievement ${u.key}`);
    if (a.soon) throw new Error(`applyUpdates: ${u.key} is not earnable yet`);
    const before = rows.get(u.key)!;
    const { row, newTiers } = nextRow(a, before, u);
    if (sameRow(before, row)) continue;
    // A tier counts as reached now only if its points were credited now (the ledger key is unique: an entry that is
    // already there means it was reached before, so no new tierAt and no «reached» for it).
    const credited: number[] = [];
    for (const tier of newTiers) {
      const paid = await applyPoints(tx, {
        userId, delta: a.tiers[tier - 1].points, reason: "ACHIEVEMENT", key: `ach:${userId}:${u.key}:${tier}`, note: `${u.key}:${tier}`,
      });
      if (paid) credited.push(tier);
    }
    const tierAt = credited.length ? { tierAt: now } : {};
    await tx.userAchievement.upsert({
      where: { userId_key: { userId, key: u.key } },
      create: { userId, key: u.key, progress: row.progress, current: row.current, tier: row.tier, ...tierAt },
      update: { progress: row.progress, current: row.current, tier: row.tier, ...tierAt },
    });
    rows.set(u.key, row);
    for (const tier of credited) reached.push({ key: u.key, tier });
  }
  return reached;
}
