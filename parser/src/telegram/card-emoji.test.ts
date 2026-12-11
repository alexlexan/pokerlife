import { describe, it, expect, vi } from "vitest";
import { withCards, cardOrAlt, CARD_EMOJI } from "./card-emoji";

const ce = (offset: number, length: number, id: string) => ({ className: "MessageEntityCustomEmoji", offset, length, documentId: BigInt(id) });

describe("withCards", () => {
  it("puts the rank back in front of the suit (pcmcards)", () => {
    // K♥ Q♥ 2♠ — each card is a custom emoji whose fallback is only the suit
    const text = "Флоп ♥️♥️♠️, она чек";
    const ents = [ce(5, 2, "5314691393627634581"), ce(7, 2, "5314674299657796164"), ce(9, 2, "5314486334709054244")];
    expect(withCards(text, ents)).toBe("Флоп K♥️J♥️2♠️, она чек");
  });

  it("maps every suit and the suitless cards", () => {
    expect(CARD_EMOJI.get("5314658382508997931")).toBe("A♥️");
    expect(CARD_EMOJI.get("5314782227890977054")).toBe("A♠️");
    expect(CARD_EMOJI.get("5314312019166376321")).toBe("A♦️");
    expect(CARD_EMOJI.get("5314384685718060199")).toBe("A♣️");
    expect(CARD_EMOJI.get("5314792295294319229")).toBe("2♣️");
    expect(CARD_EMOJI.get("5314457807536274429")).toBe("4♥️");
    expect(CARD_EMOJI.get("5314767101016160940")).toBe("6♥️");
    expect(CARD_EMOJI.get("5314335190514940837")).toBe("Ax");
    expect(CARD_EMOJI.size).toBe(130);
  });

  it("GTplus_cards: suits in its own order (♦ ♠ ♥ ♣)", () => {
    expect(CARD_EMOJI.get("5449508711947087342")).toBe("A♦️");
    expect(withCards("Ривер ♠️", [ce(6, 2, "5449654650640835551")])).toMatch(/^Ривер (10|[2-9AKQJ])♠️$/);
  });

  it("keeps other custom emoji and plain text as they are", () => {
    const text = "🔥 Терн ♣️";
    expect(withCards(text, [ce(0, 2, "5220013014295532735"), { className: "MessageEntityBold", offset: 3, length: 4 } as any])).toBe(text);
    expect(withCards(text, undefined)).toBe(text);
  });

  it("warns about a suit-looking emoji from an unmapped pack and keeps its fallback", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(withCards("Ривер ♠️", [ce(6, 2, "1")], "@ch/5")).toBe("Ривер ♠️");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("unknown card emoji 1"));
    warn.mockRestore();
  });
});

describe("withCards: hidden links", () => {
  const tu = (offset: number, length: number, url: string) => ({ className: "MessageEntityTextUrl", offset, length, url });

  it("keeps a text link as markdown (the «button» of a post)", () => {
    const text = "📱 СМОТРЕТЬ НОВЫЙ ВЫПУСК\n\nдальше";
    expect(withCards(text, [tu(3, 21, "https://youtu.be/x")])).toBe("📱 [СМОТРЕТЬ НОВЫЙ ВЫПУСК](https://youtu.be/x)\n\nдальше");
  });

  it("links and card emoji together, a card inside a link, back-to-back links", () => {
    const text = "Ривер ♠️ видео тут";
    expect(withCards(text, [ce(6, 2, "5314486334709054244"), tu(9, 5, "https://a.b/1")])).toBe("Ривер 2♠️ [видео](https://a.b/1) тут");
    expect(withCards("♠️ рука", [tu(0, 7, "https://a.b/2"), ce(0, 2, "5314486334709054244")])).toBe("[2♠️ рука](https://a.b/2)");
    expect(withCards("ab", [tu(1, 1, "https://y"), tu(0, 1, "https://x")])).toBe("[a](https://x)[b](https://y)");
  });

  it("leaves a link alone when the text is blank or the url is missing", () => {
    expect(withCards("a   b", [tu(1, 3, "https://x")])).toBe("a   b");
    expect(withCards("ab", [{ className: "MessageEntityTextUrl", offset: 0, length: 2 } as any])).toBe("ab");
  });
});

describe("cardOrAlt", () => {
  it("rich-message custom emoji", () => {
    expect(cardOrAlt(BigInt("5314640193322499190"), "♥️")).toBe("7♥️");
    expect(cardOrAlt(BigInt("42"), "🔥")).toBe("🔥");
    expect(cardOrAlt(undefined, undefined)).toBe("");
  });
});
