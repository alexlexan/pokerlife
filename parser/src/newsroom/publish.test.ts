// parser/src/newsroom/publish.test.ts
import { describe, it, expect, vi } from "vitest";
import { buildPostPayload, publishCard } from "./publish";
import { ApiError } from "./agentApi";
import { NotionError } from "./notion/http";
import type { CardFull } from "./cards";
import type { Card } from "./card";

/** GET /agent/posts?notionPageId → []: no post for this card yet. */
const notFound = () => vi.fn(async () => []);
const LOOKUP = `/agent/posts?notionPageId=${encodeURIComponent("1f2e3d4c-aaaa-bbbb-cccc-0123456789ab")}`;

const baseCard: Card = {
  id: "1f2e3d4c-aaaa-bbbb-cccc-0123456789ab", title: "Кленин берёт титул", titleEn: "Klenin wins", brief: null, briefEn: null, status: "translated",
  flow: "web", category: "EVENTS", players: ["klenin"], mainPlayer: null, festival: "triton-cyprus-2026", priority: 4,
  source: "https://cardplayer.com/a", image: "https://s3/a.jpg", reviewReason: null, postSlug: null,
  lockedBy: null, lockedAt: null, attempts: 0, statusChangedAt: null, claims: 0, stampedStatus: null, unknownStatus: null, mediaHiddenEn: null, hideEn: false, unknownPlayers: [], headline: null,
  tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: [], date: null },
  createdAt: "2026-11-30T10:00:00.000Z", lastEditedAt: "2026-11-30T10:00:00.000Z",
};
const web: CardFull = {
  card: baseCard,
  sections: { ru: "Текст", en: "Text", sources: ["https://cardplayer.com/a", "https://triton.com/b"], media: [{ url: "https://s3/a.jpg", credit: "Фото: Triton" }], log: [] },
};

describe("buildPostPayload", () => {
  it("maps a WEB card", () => {
    expect(buildPostPayload(web)).toEqual({
      notionPageId: baseCard.id, origin: "WEB", title: "Кленин берёт титул", titleEn: "Klenin wins",
      text: "Текст", textEn: "Text", category: "EVENTS", mediaUrls: ["https://s3/a.jpg"],
      sourceUrls: ["https://cardplayer.com/a", "https://triton.com/b"], imageCredit: "Triton",
      priority: 4, playerSlugs: ["klenin"], mainPlayerSlug: null, festivalSlug: "triton-cyprus-2026",
    });
  });

  it("sends the digest paragraph of a WEB card, and leaves an empty one out", () => {
    expect(buildPostPayload({ ...web, card: { ...baseCard, brief: "Абзац.", briefEn: "Paragraph." } })).toMatchObject({ brief: "Абзац.", briefEn: "Paragraph.", priority: 4 });
    const p = buildPostPayload({ ...web, card: { ...baseCard, brief: null, briefEn: null, priority: null } });
    expect(Object.keys(p)).not.toEqual(expect.arrayContaining(["brief"]));
    expect(Object.keys(p)).not.toEqual(expect.arrayContaining(["priority"]));
  });

  it("sends the main person and keeps them among the players", () => {
    const p = buildPostPayload({ ...web, card: { ...baseCard, players: ["ivey"], mainPlayer: "klenin" } });
    expect(p).toMatchObject({ mainPlayerSlug: "klenin", playerSlugs: ["ivey", "klenin"] });
  });

  it("maps a TG card with its own media and ids", () => {
    const tg: CardFull = {
      card: { ...baseCard, flow: "tg", title: "пост", titleEn: null, image: null, festival: null, players: ["inner"],
        tg: { messageId: "45", channelId: "123", playerSlug: "inner", mediaSourceSlug: null, mediaUrls: ["https://s3/m.jpg"], date: "2026-11-29T08:00:00.000Z" } },
      sections: { ru: "привет", en: "hi", sources: [], media: [], log: [] },
    };
    expect(buildPostPayload(tg)).toEqual({
      notionPageId: baseCard.id, origin: "TG", text: "привет", textEn: "hi", category: "EVENTS",
      mediaUrls: ["https://s3/m.jpg"], sourceUrls: [], playerSlugs: ["inner"], mainPlayerSlug: "inner",
      tgChannelId: "123", tgMessageId: "45", date: "2026-11-29T08:00:00.000Z",
    });
  });

  describe("TG post without its own media", () => {
    const card = { ...baseCard, flow: "tg" as const, title: "пост", titleEn: null, festival: null, players: ["inner"],
      tg: { messageId: "45", channelId: "123", playerSlug: "inner", mediaSourceSlug: null, mediaUrls: [] as string[], date: null } };
    const sections = (media: { url: string; credit?: string }[]) => ({ ru: "привет", en: "hi", sources: [], media, log: [] });

    it("gets the card's image with its credit (source only)", () => {
      const p = buildPostPayload({ card: { ...card, image: "https://s3/cover.jpg" }, sections: sections([{ url: "https://s3/cover.jpg", credit: "Фото: WSOP" }]) });
      expect(p).toMatchObject({ origin: "TG", mediaUrls: ["https://s3/cover.jpg"], imageCredit: "WSOP" });
    });

    it("keeps a generated credit as is", () => {
      const p = buildPostPayload({ card: { ...card, image: "https://s3/gen.webp" }, sections: sections([{ url: "https://s3/gen.webp", credit: "Иллюстрация: PokerLife" }]) });
      expect(p).toMatchObject({ mediaUrls: ["https://s3/gen.webp"], imageCredit: "Иллюстрация: PokerLife" });
    });

    it("no image → no media, no credit", () => {
      const p = buildPostPayload({ card: { ...card, image: null }, sections: sections([]) });
      expect(p.mediaUrls).toEqual([]);
      expect(p).not.toHaveProperty("imageCredit");
    });

    it("an image without a credit is refused", () => {
      expect(() => buildPostPayload({ card: { ...card, image: "https://s3/cover.jpg" }, sections: sections([]) })).toThrow(/credit/);
    });

    it("video-only channel media: the videos stay, the image becomes the cover", () => {
      const p = buildPostPayload({
        card: { ...card, image: "https://s3/cover.jpg", tg: { ...card.tg, mediaUrls: ["https://s3/v.mp4", "https://s3/w.MOV"] } },
        sections: sections([{ url: "https://s3/cover.jpg", credit: "Фото: WSOP" }]),
      });
      expect(p).toMatchObject({ mediaUrls: ["https://s3/v.mp4", "https://s3/w.MOV"], posterUrl: "https://s3/cover.jpg", imageCredit: "WSOP" });
    });

    it("video-only without an image: no cover", () => {
      const p = buildPostPayload({ card: { ...card, image: null, tg: { ...card.tg, mediaUrls: ["https://s3/v.mp4"] } }, sections: sections([]) });
      expect(p.mediaUrls).toEqual(["https://s3/v.mp4"]);
      expect(p).not.toHaveProperty("posterUrl");
    });

    it("the channel's own media wins: the card image is ignored", () => {
      const p = buildPostPayload({
        card: { ...card, image: "https://s3/cover.jpg", tg: { ...card.tg, mediaUrls: ["https://s3/m.jpg"] } },
        sections: sections([{ url: "https://s3/cover.jpg", credit: "WSOP" }]),
      });
      expect(p.mediaUrls).toEqual(["https://s3/m.jpg"]);
      expect(p).not.toHaveProperty("imageCredit");
      expect(p).not.toHaveProperty("posterUrl");
    });
  });

  it("TG headline decision: a chosen title goes with its translation, none → untitled, undecided → nothing", () => {
    const card = { ...baseCard, flow: "tg" as const, image: null, title: "Злотников подписал команду по Dota 2", titleEn: "Zlotnikov signs a Dota 2 team",
      tg: { messageId: "45", channelId: "123", playerSlug: "inner", mediaSourceSlug: null, mediaUrls: [], date: null } };
    const sections = { ru: "И еще важная инфа я подписал стак по доте 2", en: "One more thing", sources: [], media: [], log: [] };
    expect(buildPostPayload({ card: { ...card, headline: "title" }, sections })).toMatchObject({
      title: "Злотников подписал команду по Dota 2", titleEn: "Zlotnikov signs a Dota 2 team", text: sections.ru,
    });
    const none = buildPostPayload({ card: { ...card, headline: "none" }, sections });
    expect(none).toMatchObject({ untitled: true, text: sections.ru });
    expect(none).not.toHaveProperty("title");
    const legacy = buildPostPayload({ card: { ...card, headline: null }, sections });
    expect(legacy).not.toHaveProperty("title");
    expect(legacy).not.toHaveProperty("untitled");
    expect(() => buildPostPayload({ card: { ...card, headline: "title", titleEn: null }, sections })).toThrow("needs Title and TitleEn");
  });

  it.each([
    [{ ...web, sections: { ...web.sections, en: null } }, "EN text is missing"],
    [{ ...web, sections: { ...web.sections, ru: null } }, "RU text is missing"],
    [{ ...web, sections: { ...web.sections, media: [] }, card: { ...baseCard, image: null } }, "WEB/DATA post needs an image"],
    [{ ...web, card: { ...baseCard, titleEn: null } }, "WEB/DATA post needs TitleEn"],
  ])("refuses an incomplete card (%#)", (full, msg) => {
    expect(() => buildPostPayload(full as CardFull)).toThrow(msg);
  });
});

describe("publishCard", () => {
  it("posts to the API, then marks the card published with the slug", async () => {
    const repo = { get: vi.fn(async () => web), updateInternal: vi.fn(async () => ({})) };
    const api = { get: notFound(), post: vi.fn(async () => ({ slug: "klenin-beryot-titul-6789ab", created: true })) };
    const res = await publishCard(repo as never, api as never, baseCard.id, "publisher");
    expect(api.post).toHaveBeenCalledWith("/agent/posts", expect.objectContaining({ origin: "WEB" }));
    expect(repo.updateInternal).toHaveBeenCalledWith(baseCard.id, { status: "published", postSlug: "klenin-beryot-titul-6789ab", reviewReason: null }, "publisher", "опубликовано (новый пост)");
    expect(res).toEqual({ slug: "klenin-beryot-titul-6789ab", created: true });
  });

  it.each(["review", "found", "rejected", "written"] as const)("refuses a card in %s without calling the API", async (status) => {
    const repo = { get: vi.fn(async () => ({ ...web, card: { ...baseCard, status } })), updateInternal: vi.fn() };
    const api = { post: vi.fn() };
    await expect(publishCard(repo as never, api as never, baseCard.id, "p")).rejects.toThrow(`card is ${status}; only translated/ready can be published`);
    expect(api.post).not.toHaveBeenCalled();
    expect(repo.updateInternal).not.toHaveBeenCalled();
  });
});

describe("publishCard is idempotent (NR-5)", () => {
  const sleep = async () => {};

  it("a post already made from this card (earlier run died before Notion) → only the card status is set, the body is not resent", async () => {
    const repo = { get: vi.fn(async () => web), updateInternal: vi.fn(async () => ({})) };
    // the slug does not follow the current title (title edited since the first publish): looked up by the page id
    const api = { get: vi.fn(async () => [{ slug: "old-title-6789ab", published: true, origin: "WEB" }]), post: vi.fn() };
    const res = await publishCard(repo as never, api as never, baseCard.id, "publisher", { publish: true, sleep });
    expect(api.get).toHaveBeenCalledWith(LOOKUP);
    expect(api.post).not.toHaveBeenCalled();
    expect(repo.updateInternal).toHaveBeenCalledWith(baseCard.id, { status: "published", postSlug: "old-title-6789ab", reviewReason: null }, "publisher", "уже опубликовано ранее: только статус");
    expect(res).toEqual({ slug: "old-title-6789ab", created: false, alreadyPublished: true });
  });

  it("no post for this card yet → the body is posted", async () => {
    const repo = { get: vi.fn(async () => web), updateInternal: vi.fn(async () => ({})) };
    const api = { get: notFound(), post: vi.fn(async () => ({ slug: "x", created: true })) };
    await publishCard(repo as never, api as never, baseCard.id, "publisher", { publish: true, sleep });
    expect(api.get).toHaveBeenCalledWith(LOOKUP);
    expect(api.post).toHaveBeenCalled();
  });

  it("a card returned for a republish (has PostSlug) resends the body without a lookup", async () => {
    const repo = { get: vi.fn(async () => ({ ...web, card: { ...baseCard, status: "ready" as const, postSlug: "old" } })), updateInternal: vi.fn(async () => ({})) };
    const api = { get: vi.fn(), post: vi.fn(async () => ({ slug: "old", created: false })) };
    await publishCard(repo as never, api as never, baseCard.id, "publisher", { publish: true, sleep });
    expect(api.get).not.toHaveBeenCalled();
    expect(api.post).toHaveBeenCalled();
  });

  it("a failed lookup (API down) stops before posting", async () => {
    const repo = { get: vi.fn(async () => web), updateInternal: vi.fn() };
    const api = { get: vi.fn(async () => { throw new ApiError(502, "Bad Gateway"); }), post: vi.fn() };
    await expect(publishCard(repo as never, api as never, baseCard.id, "publisher", { publish: true, sleep })).rejects.toThrow("Bad Gateway");
    expect(api.post).not.toHaveBeenCalled();
  });

  it("retries the Notion update on 5xx / network errors", async () => {
    let n = 0;
    const repo = { get: vi.fn(async () => web), updateInternal: vi.fn(async () => {
      if (++n < 3) throw new NotionError(n === 1 ? 502 : 0, "boom");
      return {};
    }) };
    const api = { get: notFound(), post: vi.fn(async () => ({ slug: "s", created: true })) };
    await expect(publishCard(repo as never, api as never, baseCard.id, "publisher", { publish: true, sleep })).resolves.toEqual({ slug: "s", created: true });
    expect(repo.updateInternal).toHaveBeenCalledTimes(3);
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it("does not retry a 4xx from Notion", async () => {
    const repo = { get: vi.fn(async () => web), updateInternal: vi.fn(async () => { throw new NotionError(400, "validation"); }) };
    const api = { get: notFound(), post: vi.fn(async () => ({ slug: "s", created: true })) };
    await expect(publishCard(repo as never, api as never, baseCard.id, "publisher", { publish: true, sleep })).rejects.toThrow("validation");
    expect(repo.updateInternal).toHaveBeenCalledTimes(1);
  });
});

describe("publishCard and locks", () => {
  const lockedNow = (by: string) => ({ ...web, card: { ...baseCard, lockedBy: by, lockedAt: new Date().toISOString() } });
  it("refuses a card freshly locked by another agent", async () => {
    const repo = { get: vi.fn(async () => lockedNow("translator-1")), updateInternal: vi.fn() };
    const api = { post: vi.fn() };
    await expect(publishCard(repo as never, api as never, baseCard.id, "publisher")).rejects.toThrow("locked by translator-1");
    expect(api.post).not.toHaveBeenCalled();
    expect(repo.updateInternal).not.toHaveBeenCalled();
  });
  it("lets the lock owner publish", async () => {
    const repo = { get: vi.fn(async () => lockedNow("publisher")), updateInternal: vi.fn(async () => ({})) };
    const api = { get: notFound(), post: vi.fn(async () => ({ slug: "s", created: true })) };
    await expect(publishCard(repo as never, api as never, baseCard.id, "publisher")).resolves.toEqual({ slug: "s", created: true });
  });
  it("ignores an expired lock (older than 2 h)", async () => {
    const stale = { ...web, card: { ...baseCard, lockedBy: "translator-1", lockedAt: new Date(Date.now() - 3 * 3600_000).toISOString() } };
    const repo = { get: vi.fn(async () => stale), updateInternal: vi.fn(async () => ({})) };
    const api = { get: notFound(), post: vi.fn(async () => ({ slug: "s", created: true })) };
    await expect(publishCard(repo as never, api as never, baseCard.id, "publisher")).resolves.toBeTruthy();
  });
});

describe("publishCard in hold mode", () => {
  it("parks a translated card in ready and never calls the API", async () => {
    const repo = { get: vi.fn(async () => web), updateInternal: vi.fn(async () => ({})) };
    const api = { post: vi.fn() };
    const res = await publishCard(repo as never, api as never, baseCard.id, "publisher-1", { publish: false });
    expect(api.post).not.toHaveBeenCalled();
    expect(repo.updateInternal).toHaveBeenCalledWith(baseCard.id, { status: "ready" }, "publisher-1", "hold: publish=false в newsroom/config.json");
    expect(res).toEqual({ held: true });
  });
  it("releases the lock of a card that is already ready", async () => {
    const repo = { get: vi.fn(async () => ({ ...web, card: { ...baseCard, status: "ready" } })), updateInternal: vi.fn(async () => ({})) };
    const res = await publishCard(repo as never, { post: vi.fn() } as never, baseCard.id, "publisher-1", { publish: false });
    expect(repo.updateInternal).toHaveBeenCalledWith(baseCard.id, {}, "publisher-1", "hold: ждёт publish=true");
    expect(res).toEqual({ held: true });
  });
  it("still refuses a card that may not be published", async () => {
    const repo = { get: vi.fn(async () => ({ ...web, card: { ...baseCard, status: "review" } })), updateInternal: vi.fn() };
    await expect(publishCard(repo as never, { post: vi.fn() } as never, baseCard.id, "p", { publish: false })).rejects.toThrow("only translated/ready can be published");
  });
  it("still refuses an incomplete card", async () => {
    const repo = { get: vi.fn(async () => ({ ...web, sections: { ...web.sections, en: null } })), updateInternal: vi.fn() };
    await expect(publishCard(repo as never, { post: vi.fn() } as never, baseCard.id, "p", { publish: false })).rejects.toThrow("EN text is missing");
    expect(repo.updateInternal).not.toHaveBeenCalled();
  });
});

describe("buildPostPayload: the English-site image check", () => {
  const tgCard: CardFull = {
    card: { ...baseCard, flow: "tg", title: "пост", titleEn: null, image: null, festival: null,
      tg: { messageId: "5", channelId: "-100", playerSlug: null, mediaSourceSlug: null, mediaUrls: ["https://s3/a.jpg", "https://s3/b.jpg"], date: null } },
    sections: { ru: "Текст", en: "Text", sources: [], media: [], log: [] },
  };
  it("a card never checked sends neither field (a republish keeps the post's own)", () => {
    const p = buildPostPayload(tgCard);
    expect(p).not.toHaveProperty("mediaHiddenEn");
    expect(p).not.toHaveProperty("hideEn");
  });
  it("a checked card sends its list, limited to the post's media, and hideEn only while every image is hidden", () => {
    const p = buildPostPayload({ ...tgCard, card: { ...tgCard.card, mediaHiddenEn: ["https://s3/b.jpg", "https://s3/gone.jpg"], hideEn: true } });
    expect(p).toMatchObject({ mediaUrls: ["https://s3/a.jpg", "https://s3/b.jpg"], mediaHiddenEn: ["https://s3/b.jpg"], hideEn: false });
    const all = buildPostPayload({ ...tgCard, card: { ...tgCard.card, mediaHiddenEn: ["https://s3/a.jpg", "https://s3/b.jpg"], hideEn: true } });
    expect(all).toMatchObject({ hideEn: true });
    expect(buildPostPayload({ ...tgCard, card: { ...tgCard.card, mediaHiddenEn: [] } })).toMatchObject({ mediaHiddenEn: [], hideEn: false });
  });
  it("a WEB card: its image may be hidden too", () => {
    const p = buildPostPayload({ ...web, card: { ...baseCard, mediaHiddenEn: ["https://s3/a.jpg"] } });
    expect(p).toMatchObject({ mediaUrls: ["https://s3/a.jpg"], mediaHiddenEn: ["https://s3/a.jpg"], hideEn: false });
  });
});
