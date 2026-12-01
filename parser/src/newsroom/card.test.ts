import { describe, it, expect } from "vitest";
import { cardFromPage, cardPropsPatch, nextStatus, P } from "./card";

const page = {
  id: "page-1",
  created_time: "2026-11-30T10:00:00.000Z",
  last_edited_time: "2026-11-30T11:00:00.000Z",
  properties: {
    Title: { type: "title", title: [{ plain_text: "Кленин " }, { plain_text: "берёт титул" }] },
    TitleEn: { type: "rich_text", rich_text: [{ plain_text: "Klenin wins" }] },
    Status: { type: "select", select: { name: "written" } },
    Flow: { type: "select", select: { name: "web" } },
    Category: { type: "select", select: { name: "EVENTS" } },
    Players: { type: "multi_select", multi_select: [{ name: "klenin" }] },
    Festival: { type: "rich_text", rich_text: [{ plain_text: "triton-cyprus-2026" }] },
    Priority: { type: "number", number: 4 },
    Source: { type: "url", url: "https://cardplayer.com/a" },
    Image: { type: "url", url: null },
    ReviewReason: { type: "rich_text", rich_text: [] },
    PostSlug: { type: "rich_text", rich_text: [] },
    LockedBy: { type: "rich_text", rich_text: [{ plain_text: "writer" }] },
    LockedAt: { type: "date", date: { start: "2026-11-30T10:30:00.000Z" } },
    Attempts: { type: "number", number: null },
    TgMessageId: { type: "rich_text", rich_text: [] },
    TgChannelId: { type: "rich_text", rich_text: [] },
    PlayerSlug: { type: "rich_text", rich_text: [] },
    MediaSourceSlug: { type: "rich_text", rich_text: [] },
    MediaUrls: { type: "rich_text", rich_text: [{ plain_text: '["https://s3/a.jpg"]' }] },
    TgDate: { type: "date", date: null },
  },
};

describe("cardFromPage", () => {
  it("maps Notion properties to a Card", () => {
    expect(cardFromPage(page)).toEqual({
      id: "page-1",
      title: "Кленин берёт титул",
      titleEn: "Klenin wins",
      status: "written",
      flow: "web",
      category: "EVENTS",
      players: ["klenin"],
      festival: "triton-cyprus-2026",
      priority: 4,
      source: "https://cardplayer.com/a",
      image: null,
      reviewReason: null,
      postSlug: null,
      lockedBy: "writer",
      lockedAt: "2026-11-30T10:30:00.000Z",
      attempts: 0,
      tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: ["https://s3/a.jpg"], date: null },
      createdAt: "2026-11-30T10:00:00.000Z",
      lastEditedAt: "2026-11-30T11:00:00.000Z",
    });
  });

  it("reads the legacy title property `Text` and legacy flow-less TG cards", () => {
    const legacy = { ...page, properties: { Text: { type: "title", title: [{ plain_text: "old" }] }, Status: { type: "select", select: { name: "draft" } }, TgMessageId: { type: "rich_text", rich_text: [{ plain_text: "5" }] } } };
    const c = cardFromPage(legacy);
    expect(c.title).toBe("old");
    expect(c.flow).toBe("tg");
    expect(c.status).toBe("draft");
  });
});

describe("cardPropsPatch", () => {
  it("builds Notion property values only for provided keys", () => {
    expect(cardPropsPatch({ status: "assigned", players: ["a", "b"], priority: 5, reviewReason: null })).toEqual({
      [P.status]: { select: { name: "assigned" } },
      [P.players]: { multi_select: [{ name: "a" }, { name: "b" }] },
      [P.priority]: { number: 5 },
      [P.reviewReason]: { rich_text: [] },
    });
  });
});

describe("nextStatus", () => {
  it("allows a forward move", () => {
    expect(nextStatus({ status: "found", attempts: 0 }, "assigned")).toEqual({ status: "assigned", attempts: 0 });
  });
  it("rejects an illegal jump", () => {
    expect(() => nextStatus({ status: "found", attempts: 0 }, "published")).toThrow("found → published is not allowed");
  });
  it("counts publisher returns", () => {
    expect(nextStatus({ status: "translated", attempts: 0 }, "assigned")).toEqual({ status: "assigned", attempts: 1 });
  });
  it("turns a third return into rejected", () => {
    expect(nextStatus({ status: "translated", attempts: 2 }, "written")).toEqual({
      status: "rejected",
      attempts: 2,
      reason: "слишком много доработок",
    });
  });
});
