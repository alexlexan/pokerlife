import { describe, it, expect } from "vitest";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";
import { onCheckin, onCommentCreated, onQuizPassed } from "./on-daily";

const now = new Date("2026-12-13T07:00:00Z"); // before 08:00 UTC
function db(spec: FakeSpec, active: Record<string, boolean> = { u1: true, inv: true }) {
  const saved: [string, string, Record<string, unknown>][] = [];
  const tx = fakePrisma({
    $queryRaw: (_sql: string, values: unknown[]) => [{ achievementsAt: active[values[0] as string] ? new Date() : null, bannedAt: null }],
    "userAchievement.findMany": [],
    "userAchievement.upsert": (a: { where: { userId_key: { userId: string; key: string } }; update: Record<string, unknown> }) => {
      saved.push([a.where.userId_key.userId, a.where.userId_key.key, a.update]);
      return {};
    },
    $executeRaw: 1,
    ...spec,
  });
  return { tx, saved };
}

describe("onCheckin", () => {
  it("extends the run after yesterday's bonus and counts an early morning", async () => {
    const { tx, saved } = db({
      "userAchievement.findMany": [{ key: "regular", progress: 6, current: 6, tier: 0 }],
      "pointsEntry.findUnique": { createdAt: new Date("2026-12-12T10:00:00Z") },
    });
    await onCheckin(tx, { userId: "u1", inviterId: null, yesterdayKey: "checkin:u1:2026-12-12", now });
    expect(saved.map(([, k, u]) => [k, u.progress, u.current])).toEqual([["regular", 7, 7], ["early-bird", 1, 0]]);
  });
  it("the friend's third bonus day counts for the inviter", async () => {
    const { tx, saved } = db({ "pointsEntry.findUnique": null, "pointsEntry.count": 3 });
    await onCheckin(tx, { userId: "u1", inviterId: "inv", yesterdayKey: "k", now });
    expect(saved.filter(([u]) => u === "inv").map(([, k, u]) => [k, u.progress])).toEqual([["recruiter", 1]]);
  });
  it("not on the fourth; an uninitialised friend still counts for an initialised inviter", async () => {
    const a = db({ "pointsEntry.findUnique": null, "pointsEntry.count": 4 });
    await onCheckin(a.tx, { userId: "u1", inviterId: "inv", yesterdayKey: "k", now });
    expect(a.saved.filter(([u]) => u === "inv")).toEqual([]);
    const b = db({ "pointsEntry.findUnique": null, "pointsEntry.count": 3 }, { u1: false, inv: true });
    await onCheckin(b.tx, { userId: "u1", inviterId: "inv", yesterdayKey: "k", now });
    expect(b.saved.map(([u, k]) => [u, k])).toEqual([["inv", "recruiter"]]);
  });
});

describe("onCheckin early bird", () => {
  it("a bonus at 08:00 UTC or later is not an early morning", async () => {
    const { tx, saved } = db({
      "userAchievement.findMany": [{ key: "regular", progress: 1, current: 1, tier: 0 }],
      "pointsEntry.findUnique": { createdAt: new Date("2026-12-12T23:00:00Z") },
    });
    await onCheckin(tx, { userId: "u1", inviterId: null, yesterdayKey: "checkin:u1:2026-12-12", now: new Date("2026-12-13T08:00:00Z") });
    expect(saved.map(([, k]) => k)).toEqual(["regular"]);
  });
});

describe("quiz and comment", () => {
  it("set their single tier once", async () => {
    const { tx, saved } = db({ "pointsEntry.count": 1 });
    await onQuizPassed(tx, { userId: "u1", game: "holdem", now });
    await onCommentCreated(tx, { userId: "u1", now });
    expect(saved.map(([, k]) => k)).toEqual(["quiz-master", "mix-player", "first-word"]);
  });
  it("«Микс-игрок» counts the user's QUIZ ledger entries; «Знаток» is hold'em only", async () => {
    let where: unknown;
    const { tx, saved } = db({ "pointsEntry.count": (a: { where: unknown }) => { where = a.where; return 3; } });
    await onQuizPassed(tx, { userId: "u1", game: "razz", now });
    expect(where).toEqual({ userId: "u1", reason: "QUIZ" });
    expect(saved.map(([, k, u]) => [k, u.progress, u.tier])).toEqual([["mix-player", 3, 1]]);
  });
  it("hold'em sets both", async () => {
    const { tx, saved } = db({ "pointsEntry.count": 2 });
    await onQuizPassed(tx, { userId: "u1", game: "holdem", now });
    expect(saved.map(([, k, u]) => [k, u.progress])).toEqual([["quiz-master", 1], ["mix-player", 2]]);
  });
  it("an uncounted user is left to the backfill", async () => {
    const { tx, saved } = db({}, { u1: false });
    await onQuizPassed(tx, { userId: "u1", game: "omaha", now });
    expect(saved).toEqual([]);
  });
});
