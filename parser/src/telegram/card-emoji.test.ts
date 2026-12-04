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

describe("cardOrAlt", () => {
  it("rich-message custom emoji", () => {
    expect(cardOrAlt(BigInt("5314640193322499190"), "♥️")).toBe("7♥️");
    expect(cardOrAlt(BigInt("42"), "🔥")).toBe("🔥");
    expect(cardOrAlt(undefined, undefined)).toBe("");
  });
});
