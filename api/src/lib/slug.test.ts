// api/src/lib/slug.test.ts
import { describe, it, expect } from "vitest";
import { slugify, postSlug } from "./slug";

describe("slugify", () => {
  it("transliterates Russian", () => {
    expect(slugify("Никита Кузнецов выиграл Triton")).toBe("nikita-kuznetsov-vyigral-triton");
  });
  it("strips Latin diacritics", () => {
    expect(slugify("Négreanu")).toBe("negreanu");
  });
  it("handles Ukrainian/Belarusian and keeps й/ё", () => {
    expect(slugify("Їжак Євген")).toBe("yizhak-yevgen");
    expect(slugify("Ґанна Ўлад")).toBe("ganna-ulad");
    expect(slugify("Йоджи Ёлка")).toBe("yodzhi-yolka");
  });
  it("drops symbols and collapses dashes", () => {
    expect(slugify("  $25,000 PLO — Six-Max!  ")).toBe("25-000-plo-six-max");
  });
  it("caps length at 60 without a trailing dash", () => {
    const s = slugify("a ".repeat(80));
    expect(s.length).toBeLessThanOrEqual(60);
    expect(s.endsWith("-")).toBe(false);
  });
  it("returns empty string for nothing usable", () => {
    expect(slugify("!!!")).toBe("");
  });
});

describe("postSlug", () => {
  it("adds the last 6 chars of the Notion page id", () => {
    expect(postSlug("Кленин берёт титул", "1f2e3d4c-aaaa-bbbb-cccc-0123456789ab")).toBe("klenin-beryot-titul-6789ab");
  });
  it("prefers the English title", () => {
    expect(postSlug("Кленин берёт титул", "1f2e3d4c-aaaa-bbbb-cccc-0123456789ab", "Klenin takes the title")).toBe("klenin-takes-the-title-6789ab");
    expect(postSlug("Кленин берёт титул", "1f2e3d4c-aaaa-bbbb-cccc-0123456789ab", "  ")).toBe("klenin-beryot-titul-6789ab");
    expect(postSlug("Кленин берёт титул", "1f2e3d4c-aaaa-bbbb-cccc-0123456789ab", "🔥")).toBe("klenin-beryot-titul-6789ab");
  });
  it("falls back to 'post' when the title has no usable chars", () => {
    expect(postSlug("🔥", "1f2e3d4caaaabbbbcccc0123456789ab")).toBe("post-6789ab");
  });
});
