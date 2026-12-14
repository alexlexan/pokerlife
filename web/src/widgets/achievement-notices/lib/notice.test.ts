import { describe, it, expect } from "vitest";
import type { UnseenAchievement } from "@/types/api";
import { kicker, nextLine, noticeId, split } from "./notice";

const n = (x: Partial<UnseenAchievement>): UnseenAchievement => ({
  key: "bullseye", tier: 1, fromTier: 0, medal: "bronze", level: "quiet", points: 40, done: "10 угаданных исходов",
  doneEn: "10 correct predictions", next: { medal: "silver", left: 40, label: null, labelEn: null }, holders: null,
  tierAt: "2026-12-14T10:00:00.000Z",
  achievement: {
    key: "bullseye", number: 2, section: "PREDICTIONS", icon: "bullseye", rarity: "standard", secret: false, quest: false,
    soon: false, dailyCap: null, title: "В точку", titleEn: "Bullseye", description: "d", descriptionEn: "d",
    tiers: [10, 50, 200].map((threshold) => ({ threshold, points: 1, label: null, labelEn: null })),
  },
  ...x,
});

describe("split", () => {
  it("moments apart; toasts up to the free places; the rest folded with their points", () => {
    const fresh = [
      n({ key: "a", points: 10 }), n({ key: "b", level: "moment" }), n({ key: "c", level: "shine", points: 20 }),
      n({ key: "d", points: 30 }), n({ key: "e", points: 5 }),
    ];
    const r = split(fresh, 1);
    expect(r.moments.map(noticeId)).toEqual(["b:1"]);
    expect(r.toasts.map(noticeId)).toEqual(["a:1", "c:1"]);
    expect(r.folded).toEqual({ count: 2, points: 35 });
  });
  it("no free places: every toast is folded", () => {
    expect(split([n({})], 3)).toMatchObject({ toasts: [], folded: { count: 1, points: 40 } });
  });
});

describe("kicker", () => {
  it("secret, special, next tier, first of several, one-step", () => {
    expect(kicker(n({ achievement: { ...n({}).achievement, secret: true, rarity: "special" } }))).toEqual({ id: "secret" });
    expect(kicker(n({ achievement: { ...n({}).achievement, rarity: "special" } }))).toEqual({ id: "special" });
    expect(kicker(n({ tier: 2, medal: "silver" }))).toEqual({ id: "tier", medal: "silver" });
    expect(kicker(n({ tier: 1, medal: "bronze" }))).toEqual({ id: "first", medal: "bronze" });
    const single = n({ medal: "gold", achievement: { ...n({}).achievement, tiers: [{ threshold: 1, points: 10, label: null, labelEn: null }] } });
    expect(kicker(single)).toEqual({ id: "single" });
  });
});

describe("nextLine", () => {
  it("count to the next medal, the label, or nothing", () => {
    expect(nextLine(n({}))).toEqual({ id: "nextSilver", n: 40 });
    expect(nextLine(n({ next: { medal: "gold", left: 150, label: null, labelEn: null } }))).toEqual({ id: "nextGold", n: 150 });
    expect(nextLine(n({ next: { medal: "special", left: null, label: "топ-10", labelEn: "top 10" } }))).toEqual({ id: "nextLabel", label: "топ-10", labelEn: "top 10" });
    expect(nextLine(n({ next: null }))).toBeNull();
  });
});
