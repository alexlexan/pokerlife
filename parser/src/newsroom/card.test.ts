import { describe, it, expect } from "vitest";
import { cardFromPage, cardPropsPatch, nextStatus, statusClock, P } from "./card";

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
    StatusChangedAt: { type: "date", date: { start: "2026-11-30T09:00:00.000Z" } },
    Claims: { type: "number", number: 2 },
    StampedStatus: { type: "rich_text", rich_text: [{ plain_text: "written" }] },
  },
};

describe("cardFromPage", () => {
  it("maps Notion properties to a Card", () => {
    expect(cardFromPage(page)).toEqual({
      id: "page-1",
      title: "Кленин берёт титул",
      brief: null, briefEn: null,
      titleEn: "Klenin wins",
      status: "written",
      flow: "web",
      category: "EVENTS",
      players: ["klenin"],
      mainPlayer: null,
      festival: "triton-cyprus-2026",
      priority: 4,
      source: "https://cardplayer.com/a",
      image: null,
      reviewReason: null,
      postSlug: null,
      lockedBy: "writer",
      lockedAt: "2026-11-30T10:30:00.000Z",
      attempts: 0,
      statusChangedAt: "2026-11-30T09:00:00.000Z",
      claims: 2,
      stampedStatus: "written",
      unknownPlayers: [],
      headline: null,
      unknownStatus: null, mediaHiddenEn: null, hideEn: false,
      tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: ["https://s3/a.jpg"], date: null, series: null },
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

describe("unknown status", () => {
  it("treats a status outside STATUSES as review and exposes it", () => {
    const c = cardFromPage({ ...page, properties: { ...page.properties, Status: { type: "select", select: { name: "Done" } } } });
    expect(c.status).toBe("review");
    expect(c.unknownStatus).toBe("Done");
  });
});

describe("transitions (review/published)", () => {
  it("allows review → approved and review → found", () => {
    expect(nextStatus({ status: "review", attempts: 1 }, "approved").status).toBe("approved");
    expect(nextStatus({ status: "review", attempts: 1 }, "found").status).toBe("found");
    expect(nextStatus({ status: "review", attempts: 1 }, "draft").status).toBe("draft");
  });
  it("resets attempts when reaching published", () => {
    expect(nextStatus({ status: "ready", attempts: 2 }, "published")).toEqual({ status: "published", attempts: 0 });
  });
  it("throws a clear error for a non-listed status", () => {
    expect(() => nextStatus({ status: "Done" as never, attempts: 0 }, "ready")).toThrow("unknown status Done");
  });
});

describe("surrogate-safe slicing", () => {
  it("does not split an emoji at position 1999 in titles", () => {
    const title = "a".repeat(1999) + "😀";
    const out = (cardPropsPatch({ title }) as any)[P.title].title[0].text.content as string;
    expect(out).toBe("a".repeat(1999));
    expect(out.charCodeAt(out.length - 1)).toBeLessThan(0xd800);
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

describe("StatusChangedAt / Claims", () => {
  it("default to null / 0 on a board without them", () => {
    const { StatusChangedAt: _a, Claims: _b, StampedStatus: _c, ...rest } = page.properties;
    const c = cardFromPage({ ...page, properties: rest });
    expect(c.statusChangedAt).toBeNull();
    expect(c.claims).toBe(0);
    expect(c.stampedStatus).toBeNull();
  });
  it("are written by cardPropsPatch", () => {
    expect(cardPropsPatch({ statusChangedAt: "2026-12-01T00:00:00.000Z", claims: 3, stampedStatus: "found" })).toEqual({
      [P.statusChangedAt]: { date: { start: "2026-12-01T00:00:00.000Z" } },
      [P.claims]: { number: 3 },
      [P.stampedStatus]: { rich_text: [{ type: "text", text: { content: "found" } }] },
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
  it("counts a translator return (illustrated → assigned)", () => {
    expect(nextStatus({ status: "illustrated", attempts: 0 }, "assigned")).toEqual({ status: "assigned", attempts: 1 });
  });
  it("turns a third translator return into rejected", () => {
    expect(nextStatus({ status: "illustrated", attempts: 2 }, "assigned")).toEqual({ status: "rejected", attempts: 2, reason: "слишком много доработок" });
  });
  it("still forbids illustrated → written", () => {
    expect(() => nextStatus({ status: "illustrated", attempts: 0 }, "written")).toThrow("illustrated → written is not allowed");
  });
  it("turns a third return into rejected", () => {
    expect(nextStatus({ status: "translated", attempts: 2 }, "written")).toEqual({
      status: "rejected",
      attempts: 2,
      reason: "слишком много доработок",
    });
  });
});

describe("hold mode and escalation transitions", () => {
  it("allows translated → ready without counting a return", () => {
    expect(nextStatus({ status: "translated", attempts: 1 }, "ready")).toEqual({ status: "ready", attempts: 1 });
  });
  it.each(["draft", "found", "assigned", "written", "illustrated", "approved", "translated"] as const)("allows %s → review (escalation, stuck-card cleanup)", (from) => {
    expect(nextStatus({ status: from, attempts: 0 }, "review")).toEqual({ status: "review", attempts: 0 });
  });
});

describe("statusClock", () => {
  const base = cardFromPage(page);
  it("trusts StatusChangedAt / Claims when the status is the one the CLI stamped", () => {
    expect(statusClock(base)).toEqual({ changedAt: "2026-11-30T09:00:00.000Z", claims: 2, external: false });
  });
  it("a status changed outside the CLI (by hand in Notion): last edit time, claims start afresh", () => {
    expect(statusClock({ ...base, status: "assigned" })).toEqual({ changedAt: "2026-11-30T11:00:00.000Z", claims: 0, external: true });
  });
  it("legacy cards without StampedStatus keep the old rule", () => {
    expect(statusClock({ ...base, stampedStatus: null, status: "assigned" })).toEqual({ changedAt: "2026-11-30T09:00:00.000Z", claims: 2, external: false });
    expect(statusClock({ ...base, stampedStatus: null, statusChangedAt: null })).toMatchObject({ changedAt: "2026-11-30T10:00:00.000Z" });
  });
});

describe("Headline", () => {
  it("reads the decision; unset or an unknown option = not decided", () => {
    expect(cardFromPage(page).headline).toBeNull();
    const withH = (name: string) => cardFromPage({ ...page, properties: { ...page.properties, Headline: { type: "select", select: { name } } } });
    expect(withH("title").headline).toBe("title");
    expect(withH("none").headline).toBe("none");
    expect(withH("maybe").headline).toBeNull();
  });
  it("is written as a select; null clears it", () => {
    expect(cardPropsPatch({ headline: "none" })).toEqual({ [P.headline]: { select: { name: "none" } } });
    expect(cardPropsPatch({ headline: null })).toEqual({ [P.headline]: { select: null } });
  });
});

describe("UnknownPlayers", () => {
  it("reads the names (one per line) and defaults to [] on a board without the property", () => {
    expect(cardFromPage(page).unknownPlayers).toEqual([]);
    const c = cardFromPage({ ...page, properties: { ...page.properties, UnknownPlayers: { type: "rich_text", rich_text: [{ plain_text: "Klemens Roiter\n Ivan Petrov \n" }] } } });
    expect(c.unknownPlayers).toEqual(["Klemens Roiter", "Ivan Petrov"]);
  });
  it("is written one name per line; [] clears it", () => {
    expect(cardPropsPatch({ unknownPlayers: ["A B", "C D"] })).toEqual({ [P.unknownPlayers]: { rich_text: [{ type: "text", text: { content: "A B\nC D" } }] } });
    expect(cardPropsPatch({ unknownPlayers: [] })).toEqual({ [P.unknownPlayers]: { rich_text: [] } });
  });
});

describe("MediaHiddenEn / HideEn", () => {
  it("null = not checked; a JSON list once checked; HideEn a checkbox", () => {
    expect(cardFromPage(page)).toMatchObject({ mediaHiddenEn: null, hideEn: false });
    const c = cardFromPage({ ...page, properties: { ...page.properties,
      MediaHiddenEn: { type: "rich_text", rich_text: [{ plain_text: '["https://s3/a.jpg"]' }] }, HideEn: { type: "checkbox", checkbox: true } } });
    expect(c).toMatchObject({ mediaHiddenEn: ["https://s3/a.jpg"], hideEn: true });
    const empty = cardFromPage({ ...page, properties: { ...page.properties, MediaHiddenEn: { type: "rich_text", rich_text: [{ plain_text: "[]" }] } } });
    expect(empty.mediaHiddenEn).toEqual([]);
  });
  it("is written as JSON; null clears", () => {
    expect(cardPropsPatch({ mediaHiddenEn: ["u"], hideEn: true })).toEqual({
      [P.mediaHiddenEn]: { rich_text: [{ type: "text", text: { content: '["u"]' } }] }, [P.hideEn]: { checkbox: true } });
    expect(cardPropsPatch({ mediaHiddenEn: null })).toEqual({ [P.mediaHiddenEn]: { rich_text: [] } });
  });
});

describe("digest paragraph", () => {
  it("is read from and written to Notion", () => {
    const text = (s: string) => ({ rich_text: [{ plain_text: s }] });
    const card = cardFromPage({ id: "1", properties: { Brief: text("Абзац."), BriefEn: text("Paragraph.") } });
    expect(card).toMatchObject({ brief: "Абзац.", briefEn: "Paragraph." });
    expect(cardPropsPatch({ brief: "Новый.", briefEn: null })).toEqual({
      Brief: { rich_text: [{ type: "text", text: { content: "Новый." } }] }, BriefEn: { rich_text: [] },
    });
  });
});
