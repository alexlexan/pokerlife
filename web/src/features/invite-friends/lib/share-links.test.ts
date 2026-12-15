import { describe, it, expect } from "vitest";
import { referralUrl, shareLinks } from "./share-links";

describe("referral links", () => {
  it("builds the link on the site", () => {
    expect(referralUrl("k7f3m2ab", "https://poker-loop.com")).toBe("https://poker-loop.com/r/k7f3m2ab");
  });
  it("a locale prefixes the link", () => {
    expect(referralUrl("k7f3m2ab", "https://poker-loop.com", "en")).toBe("https://poker-loop.com/en/r/k7f3m2ab");
    expect(referralUrl("k7f3m2ab", "https://poker-loop.com", "ru")).toBe("https://poker-loop.com/ru/r/k7f3m2ab");
  });
  it("share intents carry the encoded link and text", () => {
    const s = shareLinks("https://poker-loop.com/r/k7f3m2ab", "Прогнозы на покер");
    expect(s.telegram).toBe("https://t.me/share/url?url=https%3A%2F%2Fpoker-loop.com%2Fr%2Fk7f3m2ab&text=%D0%9F%D1%80%D0%BE%D0%B3%D0%BD%D0%BE%D0%B7%D1%8B%20%D0%BD%D0%B0%20%D0%BF%D0%BE%D0%BA%D0%B5%D1%80");
    expect(s.x).toContain("https://x.com/intent/post?text=");
    expect(s.whatsapp).toContain("https://wa.me/?text=");
    expect(decodeURIComponent(s.whatsapp)).toContain("https://poker-loop.com/r/k7f3m2ab");
  });
});
