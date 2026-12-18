// parser/src/newsroom/tgSeries.test.ts
import { describe, it, expect } from "vitest";
import type { Card } from "./card";
import type { CardFull, CardPatch } from "./cards";
import { groupSeries, mergeParts, mergeSeries, seriesWait, unmergedSiblings, withoutUnmerged } from "./tgSeries";

const NOW = Date.parse("2026-12-15T14:00:00Z");

const card = (id: string, msg: number, over: Partial<Card> = {}, tg: Partial<Card["tg"]> = {}): Card => ({
  id, title: "t", titleEn: null, status: "approved", flow: "tg", category: "LIFE", players: ["filatov"], mainPlayer: "filatov",
  festival: null, priority: null, source: null, image: null, reviewReason: null, postSlug: null, lockedBy: null, lockedAt: null,
  attempts: 0, statusChangedAt: null, claims: 0, stampedStatus: null, unknownPlayers: [], headline: null, unknownStatus: null, mediaHiddenEn: null, hideEn: false,
  tg: { messageId: String(msg), channelId: "777", playerSlug: "filatov", mediaSourceSlug: null, mediaUrls: [], date: null, series: "10", ...tg },
  createdAt: "2026-12-15T13:00:00.000Z", lastEditedAt: "2026-12-15T13:00:00.000Z", ...over,
});
const full = (c: Card, ru: string | null, en: string | null = null): CardFull =>
  ({ card: c, sections: { ru, en, sources: [], media: [], log: [] } });

function fakeRepo(items: CardFull[]) {
  const byId = new Map(items.map((f) => [f.card.id, f]));
  const writes: { id: string; patch: CardPatch; note: string }[] = [];
  return {
    writes,
    byId,
    async listSeries() { return [...byId.values()].map((f) => f.card); },
    async get(id: string) { return structuredClone(byId.get(id)!); },
    async updateInternal(id: string, patch: CardPatch, _agent: string, note: string) {
      writes.push({ id, patch, note });
      const f = byId.get(id)!;
      if (patch.ru !== undefined) f.sections.ru = patch.ru;
      if (patch.en !== undefined) f.sections.en = patch.en;
      if (patch.status) f.card.status = patch.status;
      if (patch.reviewReason !== undefined) f.card.reviewReason = patch.reviewReason;
      if (patch.players) f.card.players = patch.players;
      if (patch.tgMediaUrls) f.card.tg.mediaUrls = patch.tgMediaUrls;
      return f.card;
    },
  };
}

describe("groupSeries", () => {
  it("groups by channel + series id, in message order; cards without a series are left out", () => {
    const g = groupSeries([card("b", 12), card("a", 10), card("x", 10, {}, { channelId: "888" }), card("solo", 5, {}, { series: null })]);
    expect([...g.keys()]).toEqual(["777:10", "888:10"]);
    expect(g.get("777:10")!.map((c) => c.id)).toEqual(["a", "b"]);
  });
});

describe("seriesWait", () => {
  it("waits for a draft and for a card held by an agent", () => {
    expect(seriesWait([card("a", 10), card("b", 11, { status: "draft" })], NOW)).toMatch(/модерации: 11/);
    expect(seriesWait([card("a", 10, { lockedBy: "tr-1", lockedAt: "2026-12-15T13:50:00Z" })], NOW)).toMatch(/занята tr-1/);
    expect(seriesWait([card("a", 10), card("b", 11, { status: "rejected" })], NOW)).toBeNull();
  });
});

describe("mergeParts", () => {
  it("joins texts in order, media and players", () => {
    const m = mergeParts(
      full(card("a", 10, {}, { mediaUrls: ["p1"] }), "Шесть"),
      [full(card("b", 11, { players: ["filatov", "zlotnikov"] }, { mediaUrls: ["p2"] }), "6-1 я лучший"), full(card("c", 12, {}, { mediaUrls: ["p3"] }), null)],
    );
    expect(m).toEqual({ ru: "Шесть\n\n6-1 я лучший", en: null, mediaUrls: ["p1", "p2", "p3"], players: ["filatov", "zlotnikov"] });
  });

  it("a part already in the main text (a rerun) is not pasted twice; a mere substring is not «already in»", () => {
    const m = mergeParts(full(card("a", 10), "Тест\n\nшесть раз подряд"), [full(card("b", 11), "Тест"), full(card("c", 12), "шесть")]);
    expect(m.ru).toBe("Тест\n\nшесть раз подряд\n\nшесть");
  });
});

describe("mergeSeries", () => {
  it("merges the approved parts into the first, rejects the rest; skips ads and series still in moderation", async () => {
    const repo = fakeRepo([
      full(card("a", 10, { headline: "title" }), "Шесть"),
      full(card("ad", 11, { status: "rejected", reviewReason: "реклама рума" }), "Залетаем на стрим"),
      full(card("b", 12, {}, { mediaUrls: ["p.jpg"] }), "6-1 я лучший"),
      // another series of the same channel, one message still a draft
      full(card("w1", 20, {}, { series: "20" }), "Раз"),
      full(card("w2", 21, { status: "draft" }, { series: "20" }), "Два"),
    ]);
    const r = await mergeSeries(repo, NOW);
    expect(r.merged).toEqual([{ series: "777:10", into: "a", parts: ["a", "b"] }]);
    expect(r.waiting).toEqual([{ series: "777:20", why: "ждёт модерации: 21" }]);
    expect(repo.byId.get("a")!.sections.ru).toBe("Шесть\n\n6-1 я лучший");
    expect(repo.byId.get("a")!.card.tg.mediaUrls).toEqual(["p.jpg"]);
    expect(repo.byId.get("b")!.card).toMatchObject({ status: "rejected", reviewReason: "склеено в a" });
    expect(repo.byId.get("ad")!.card.reviewReason).toBe("реклама рума");

    // a second run: one approved card left — nothing to do
    repo.writes.length = 0;
    expect((await mergeSeries(repo, NOW)).merged).toEqual([]);
    expect(repo.writes).toEqual([]);
  });

  it("a run that died after writing the main card finishes without duplicating text", async () => {
    const repo = fakeRepo([full(card("a", 10), "Шесть\n\n6-1"), full(card("b", 11), "6-1")]);
    await mergeSeries(repo, NOW);
    expect(repo.byId.get("a")!.sections.ru).toBe("Шесть\n\n6-1");
    expect(repo.byId.get("b")!.card.status).toBe("rejected");
  });
});

describe("unmerged parts", () => {
  const series = [card("a", 10), card("b", 11), card("r", 12, { status: "rejected" })];
  it("a part with approved or draft siblings waits; a merged one (siblings rejected) goes on", () => {
    expect(unmergedSiblings(series[0], series).map((c) => c.id)).toEqual(["b"]);
    const merged = [card("a", 10, { status: "translated" }), card("b", 11, { status: "rejected" })];
    expect(unmergedSiblings(merged[0], merged)).toEqual([]);
    expect(unmergedSiblings(card("solo", 5, {}, { series: null }), series)).toEqual([]);
  });
  it("withoutUnmerged drops waiting parts from a list", () => {
    const solo = card("solo", 5, {}, { series: null });
    expect(withoutUnmerged([series[0], series[1], solo], series).map((c) => c.id)).toEqual(["solo"]);
  });
});
