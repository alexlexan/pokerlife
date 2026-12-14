// api/src/lib/achievements/on-daily.ts — check-in (+ the inviter's «Рекрутер»), quiz, first comment. Each runs inside
// the action's transaction (lib/points/checkin.ts, POST /me/quiz, POST /posts/:id/comments).
import type { Tx } from "../points/ledger";
import type { QuizGame } from "../learn/quiz-games";
import { countMixPlayer } from "./counters";
import { RECRUIT_DAYS, checkinUpdates } from "./evaluate";
import { applyUpdates, loadRows, lockForAchievements } from "./progress";
import type { Update } from "./rows";

/** A granted check-in. `yesterdayKey` = checkinKey(user, now − 1 day) (passed in: lib/points/checkin.ts owns the format). */
export async function onCheckin(tx: Tx, c: { userId: string; inviterId: string | null; yesterdayKey: string; now: Date }): Promise<void> {
  if (await lockForAchievements(tx, c.userId)) {
    const rows = await loadRows(tx, c.userId, ["regular", "early-bird"]);
    const yesterday = await tx.pointsEntry.findUnique({ where: { key: c.yesterdayKey }, select: { createdAt: true } });
    const ups = checkinUpdates({ yesterdayAt: yesterday?.createdAt ?? null, regularCurrent: rows.get("regular")!.current, at: c.now });
    await applyUpdates(tx, c.userId, ups, c.now, rows);
  }
  if (!c.inviterId) return;
  // exactly the friend's RECRUIT_DAYS-th bonus day: one +1 per friend, ever (check-ins are once a day)
  const days = await tx.pointsEntry.count({ where: { userId: c.userId, reason: "CHECKIN" } });
  if (days !== RECRUIT_DAYS || !(await lockForAchievements(tx, c.inviterId))) return;
  await applyUpdates(tx, c.inviterId, [{ key: "recruiter", add: 1 }], c.now);
}

/**
 * A 10/10 quiz run (verifyQuiz true = no mistakes), after its +10 is in the ledger: «Знаток» is the hold'em quiz,
 * «Микс-игрок» counts the games passed.
 */
export async function onQuizPassed(tx: Tx, q: { userId: string; game: QuizGame; now: Date }): Promise<void> {
  if (!(await lockForAchievements(tx, q.userId))) return;
  const updates: Update[] = [{ key: "mix-player", set: await countMixPlayer(tx, q.userId) }];
  if (q.game === "holdem") updates.unshift({ key: "quiz-master", set: 1 });
  await applyUpdates(tx, q.userId, updates, q.now);
}

export async function onCommentCreated(tx: Tx, c: { userId: string; now: Date }): Promise<void> {
  if (!(await lockForAchievements(tx, c.userId))) return;
  await applyUpdates(tx, c.userId, [{ key: "first-word", set: 1 }], c.now);
}
