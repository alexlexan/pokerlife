// api/src/lib/quests/marks.ts — POST /me/quests/marks: activity marks of taken quests → progress, tiers and points
// (through lib/achievements/progress.ts applyUpdates: ledger reason ACHIEVEMENT). Every answer is final for the client
// except `too_fast` (the quest's pace bucket is empty, rules.ts paceTake; or a night mark sooner than dwellSec after its
// start, rules.ts nightStep): the site keeps that mark and resends it later. `started`: a night mark's first half.
// One short transaction per batch: lock the user row (5a lock order: the user first), read the quest rows and the refs
// already stored, insert the new refs (the dedupe), update progress, then the day counter.
import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../prisma";
import type { Tx } from "../points/ledger";
import { achievementByKey, maxTier } from "../achievements/catalog";
import { applyUpdates, lockForAchievements } from "../achievements/progress";
import { nextRow, type Row, type Update } from "../achievements/rows";
import { refContext } from "./refs";
import {
  DAILY_CAP, DWELL_SEC, dedupeRef, fanStreak, isQuestKey, nightStep, paceTake, paceWait, pendingRef, prevDay, questTarget, utcDayNumber,
  type QuestKey, type RefContext,
} from "./rules";

export type MarkStatus =
  | "counted" | "duplicate" | "capped" | "too_fast" | "not_taken" | "finished" | "invalid" | "not_live" | "not_night" | "started";
/** `start`: «Ночная сессия»'s start mark (the site sends it when the page opens); without it a mark is a final one. */
export type MarkIn = { key: string; ref: string; start?: boolean };
export type MarkOut = {
  key: string; ref: string; status: MarkStatus; progress: number; target: number; tier: number; points: number;
  /** marks of this quest counted today (UTC date), after this batch; `dailyCap` = its limit (0: not a quest) */
  today: number; dailyCap: number;
  /** too_fast: seconds until the quest's next mark slot (0 for the other statuses) */
  retryIn: number;
};

type QuestRow = Row & { key: string; takenAt: Date | null; markDay: number; markCount: number; paceAt: Date | null };

export async function applyMarks(userId: string, items: MarkIn[], now = new Date()): Promise<MarkOut[]> {
  const ctx = await refContext(items, now); // outside the transaction: memory, or one primary-key read
  return prisma.$transaction((tx) => applyMarksTx(tx, userId, items, ctx, now));
}

export async function applyMarksTx(tx: Tx, userId: string, items: MarkIn[], ctx: RefContext, now: Date): Promise<MarkOut[]> {
  const out: MarkOut[] = items.map((i) => ({
    key: i.key, ref: i.ref, status: "invalid", progress: 0, target: 0, tier: 0, points: 0,
    today: 0, dailyCap: isQuestKey(i.key) ? DAILY_CAP[i.key] : 0, retryIn: 0,
  }));
  if (!(await lockForAchievements(tx, userId))) {
    for (const o of out) o.status = "not_taken";
    return out;
  }
  const keys = [...new Set(items.map((i) => i.key).filter(isQuestKey))];
  const found: QuestRow[] = keys.length
    ? await tx.userAchievement.findMany({
        where: { userId, key: { in: keys } },
        select: { key: true, progress: true, current: true, tier: true, takenAt: true, markDay: true, markCount: true, paceAt: true },
      })
    : [];
  const rows = new Map(found.map((r) => [r.key, r]));
  const day = utcDayNumber(now);
  const usedToday = (r: QuestRow) => (r.markDay === day ? r.markCount : 0);
  const used = new Map(found.map((r) => [r.key, usedToday(r)]));
  const pace = new Map(found.map((r) => [r.key, r.paceAt]));
  /** each quest's progress / tier / target: before the batch, then after it */
  const state = new Map<string, { progress: number; tier: number; target: number }>();

  // 1. what each mark stands for
  const candidates: { i: number; key: QuestKey; dedupe: string }[] = [];
  items.forEach((it, i) => {
    if (!isQuestKey(it.key)) return; // invalid
    const a = achievementByKey(it.key)!;
    const row = rows.get(it.key);
    if (row) state.set(it.key, { progress: row.progress, tier: row.tier, target: questTarget(a, row.tier) });
    if (row && row.tier >= maxTier(a)) { out[i].status = "finished"; return; } // finishing clears takenAt
    if (!row || !row.takenAt) { out[i].status = "not_taken"; return; }
    const check = dedupeRef(it.key, it.ref, ctx, now);
    if ("status" in check) { out[i].status = check.status; return; }
    candidates.push({ i, key: it.key, dedupe: check.dedupe });
  });

  // 2. refs counted before are duplicates and take no slot of the daily cap nor of the pace (the insert below stays
  //    the real dedupe); over the cap → capped (final); no pace slot → too_fast (the site resends it later)
  //    «Ночная сессия»: the first mark of a ref this night only starts it (a pending row), the next one counts after dwell
  const pendings = candidates.filter((c) => c.key === "night-session").map((c) => pendingRef(items[c.i].ref));
  const stored = candidates.length
    ? await tx.userQuestRef.findMany({
        where: {
          userId,
          OR: [...candidates.map((c) => ({ key: c.key, ref: c.dedupe })), ...pendings.map((ref) => ({ key: "night-session", ref }))],
        },
        select: { key: true, ref: true, createdAt: true },
      })
    : [];
  const pendingSet = new Set(pendings);
  const seen = new Set(stored.filter((r) => !(r.key === "night-session" && pendingSet.has(r.ref))).map((r) => `${r.key}|${r.ref}`));
  const pendingAt = new Map(
    stored.filter((r) => r.key === "night-session" && pendingSet.has(r.ref)).map((r) => [r.ref, r.createdAt as Date | null]),
  );
  const starts: string[] = [];
  const nightWait = new Map<number, number>();
  const fresh: typeof candidates = [];
  for (const c of candidates) {
    const id = `${c.key}|${c.dedupe}`;
    if (seen.has(id)) { out[c.i].status = "duplicate"; continue; }
    if (c.key === "night-session") {
      const p = pendingRef(items[c.i].ref);
      const n = nightStep(pendingAt.get(p) ?? null, now);
      if (n.step === "start") {
        pendingAt.set(p, now);
        starts.push(p);
        // a final mark whose start got lost (or is from another night): it starts now and waits the whole dwell —
        // `started` would be final for the site and burn the night
        if (items[c.i].start) out[c.i].status = "started";
        else { nightWait.set(c.i, DWELL_SEC["night-session"]); out[c.i].status = "too_fast"; }
        continue;
      }
      if (n.step === "wait") { nightWait.set(c.i, n.retryIn); out[c.i].status = "too_fast"; continue; }
    }
    if (used.get(c.key)! >= DAILY_CAP[c.key]) { out[c.i].status = "capped"; continue; }
    const paced = paceTake(c.key, pace.get(c.key) ?? null, now);
    if (!paced) { out[c.i].status = "too_fast"; continue; }
    pace.set(c.key, paced);
    seen.add(id);
    used.set(c.key, used.get(c.key)! + 1);
    fresh.push(c);
  }

  // 2b. night starts: a pending row per ref (an old one, from another night, gets the new start)
  if (starts.length) {
    await tx.$executeRaw`
      INSERT INTO "UserQuestRef" ("userId", "key", "ref", "createdAt")
      VALUES ${Prisma.join([...new Set(starts)].map((ref) => Prisma.sql`(${userId}, ${"night-session"}, ${ref}, ${now})`))}
      ON CONFLICT ("userId", "key", "ref") DO UPDATE SET "createdAt" = EXCLUDED."createdAt"`;
  }

  // 3. store the new refs; one that is already there (a race) is a duplicate
  if (fresh.length) {
    const inserted = await tx.$queryRaw<{ key: string; ref: string }[]>`
      INSERT INTO "UserQuestRef" ("userId", "key", "ref", "createdAt")
      VALUES ${Prisma.join(fresh.map((f) => Prisma.sql`(${userId}, ${f.key}, ${f.dedupe}, ${now})`))}
      ON CONFLICT DO NOTHING
      RETURNING "key", "ref"`;
    const got = new Set(inserted.map((r) => `${r.key}|${r.ref}`));
    for (const f of fresh) {
      if (got.has(`${f.key}|${f.dedupe}`)) out[f.i].status = "counted";
      else {
        out[f.i].status = "duplicate"; // a race: give back the cap and pace slots
        used.set(f.key, used.get(f.key)! - 1);
        pace.set(f.key, new Date(pace.get(f.key)!.getTime() - DWELL_SEC[f.key] * 1000));
      }
    }
  }

  // 4. progress, tiers and points; the day counter; the last tier finishes the quest
  for (const key of keys) {
    const counted = fresh.filter((f) => f.key === key && out[f.i].status === "counted");
    if (counted.length === 0) continue;
    const a = achievementByKey(key)!;
    const row = rows.get(key)!;
    const before: Row = { progress: row.progress, current: row.current, tier: row.tier };
    const update = await questUpdate(tx, userId, key, counted.map((f) => f.dedupe), before);
    const reached = await applyUpdates(tx, userId, [update], now, new Map([[key, before]]));
    const after = nextRow(a, before, update).row;
    const finished = after.tier >= maxTier(a);
    await tx.userAchievement.update({
      where: { userId_key: { userId, key } },
      data: {
        markDay: day, markCount: usedToday(row) + counted.length, paceAt: pace.get(key),
        ...(finished ? { takenAt: null } : {}),
      },
      select: { key: true },
    });
    if (finished) await tx.$executeRaw`DELETE FROM "UserQuestRef" WHERE "userId" = ${userId} AND "key" = ${key}`;
    const points = reached.reduce((s, r) => s + a.tiers[r.tier - 1].points, 0);
    state.set(key, { progress: after.progress, tier: after.tier, target: questTarget(a, after.tier) });
    out[counted[counted.length - 1].i].points = points;
  }
  // every result of a quest carries its state after the batch (counted, duplicate, capped alike)
  out.forEach((o, i) => {
    if (!isQuestKey(o.key)) return;
    o.today = used.get(o.key) ?? 0;
    if (o.status === "too_fast") o.retryIn = nightWait.get(i) ?? paceWait(o.key, pace.get(o.key) ?? null, now);
    const st = state.get(o.key);
    if (st) Object.assign(o, st);
  });
  return out;
}

/** The progress update for the refs just counted. «Болельщик»: a 3-day streak of one festival (previous days by PK). */
async function questUpdate(tx: Tx, userId: string, key: QuestKey, dedupes: string[], before: Row): Promise<Update> {
  if (key === "night-session") return { key, set: 1 };
  if (key !== "fan-live") return { key, add: dedupes.length };
  let best = 0;
  for (const d of dedupes) {
    const cut = d.lastIndexOf(":");
    const [fest, date] = [d.slice(0, cut), d.slice(cut + 1)];
    const [y1, y2] = [`${fest}:${prevDay(date, 1)}`, `${fest}:${prevDay(date, 2)}`];
    const prev = await tx.userQuestRef.findMany({ where: { userId, key, ref: { in: [y1, y2] } }, select: { ref: true } });
    const has = new Set(prev.map((p) => p.ref));
    best = Math.max(best, fanStreak(has.has(y1), has.has(y2)));
  }
  return { key, set: best >= 3 ? 1 : 0, current: best || before.current };
}
