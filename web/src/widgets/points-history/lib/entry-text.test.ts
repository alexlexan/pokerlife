import { describe, it, expect } from "vitest";
import type { PointsHistoryEntry } from "@/types/api";
import { entryText } from "./entry-text";

const e = (x: Partial<PointsHistoryEntry>): PointsHistoryEntry => ({
  id: "1", delta: 10, reason: "CHECKIN", createdAt: "2026-12-12T10:00:00Z", market: null, outcome: null, friend: null, source: null, shopItem: null, achievement: null, ...x,
});
const market = { slug: "m", question: "Кто выиграет?", questionEn: "Who wins?" };

describe("entryText", () => {
  it("check-in and quiz", () => {
    expect(entryText(e({}), "ru")).toEqual({ title: ["checkin"], sub: null });
    expect(entryText(e({ reason: "QUIZ" }), "ru")).toEqual({ title: ["quiz"], sub: null });
  });
  it("stake shows the outcome, payout and refund the question", () => {
    expect(entryText(e({ reason: "STAKE", delta: -200, market, outcome: { label: "Негреану", labelEn: "Negreanu" } }), "en"))
      .toEqual({ title: ["stake", { outcome: "Negreanu" }], sub: "Who wins?" });
    expect(entryText(e({ reason: "PAYOUT", market }), "ru")).toEqual({ title: ["payout"], sub: "Кто выиграет?" });
    expect(entryText(e({ reason: "REFUND", market }), "ru")).toEqual({ title: ["refund"], sub: "Кто выиграет?" });
  });
  it("referral names the friend and the source", () => {
    expect(entryText(e({ reason: "REFERRAL", delta: 34, friend: { name: "nutsman" }, source: "PAYOUT" }), "ru"))
      .toEqual({ title: ["referral", { name: "nutsman" }], sub: ["refSource.PAYOUT"] });
    expect(entryText(e({ reason: "REFERRAL", friend: { name: null }, source: "CHECKIN" }), "ru"))
      .toEqual({ title: ["referralAnon"], sub: ["refSource.CHECKIN"] });
  });
  it("signup, adjust, spend", () => {
    expect(entryText(e({ reason: "SIGNUP" }), "ru").title).toEqual(["signup"]);
    expect(entryText(e({ reason: "ADJUST" }), "ru").title).toEqual(["adjust"]);
    expect(entryText(e({ reason: "SPEND" }), "ru").title).toEqual(["spend"]);
  });
  it("names the shop item", () => {
    const item = { id: "ticket-5", title: "Билет или бэкинг $5", titleEn: "Ticket or backing $5" };
    expect(entryText(e({ reason: "SPEND", delta: -1500, shopItem: item }), "ru")).toEqual({ title: ["shopSpend", { item: "Билет или бэкинг $5" }], sub: null });
    expect(entryText(e({ reason: "REFUND", delta: 1500, shopItem: item }), "en")).toEqual({ title: ["shopRefund", { item: "Ticket or backing $5" }], sub: null });
    expect(entryText(e({ reason: "SPEND" }), "ru").title).toEqual(["spend"]);
  });
  it("achievement names it", () => {
    const achievement = { key: "soul", title: "Душа компании", titleEn: "Life of the party" };
    expect(entryText(e({ reason: "ACHIEVEMENT", delta: 20, achievement }), "en")).toEqual({ title: ["achievement", { title: "Life of the party" }], sub: null });
    expect(entryText(e({ reason: "ACHIEVEMENT", delta: 20, achievement }), "ru")).toEqual({ title: ["achievement", { title: "Душа компании" }], sub: null });
    expect(entryText(e({ reason: "ACHIEVEMENT", delta: 20 }), "ru")).toEqual({ title: ["achievementPlain"], sub: null });
  });
});
