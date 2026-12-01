import { describe, it, expect } from "vitest";
import { parseBody, renderSection, richText, SECTION_TITLES } from "./body";

const h = (id: string, text: string) => ({ id, type: "heading_2", heading_2: { rich_text: [{ plain_text: text }] } });
const p = (id: string, text: string) => ({ id, type: "paragraph", paragraph: { rich_text: [{ plain_text: text }] } });
const li = (id: string, url: string) => ({ id, type: "bulleted_list_item", bulleted_list_item: { rich_text: [{ plain_text: url, href: url }] } });
const img = (id: string, url: string, caption: string) => ({ id, type: "image", image: { type: "external", external: { url }, caption: [{ plain_text: caption }] } });

describe("parseBody", () => {
  it("reads sections by heading", () => {
    const parsed = parseBody([
      h("h1", "RU"), p("a", "Первый абзац."), p("b", "Второй."),
      h("h2", "EN"), p("c", "First."),
      h("h3", "Источники"), li("d", "https://x.com/1"),
      h("h4", "Медиа"), img("e", "https://s3/a.jpg", "Фото: Triton"),
      h("h5", "Журнал"), p("f", "2026-11-30T10:00:00Z · scout · found · новое"),
    ]);
    expect(parsed.sections).toEqual({
      ru: "Первый абзац.\n\nВторой.",
      en: "First.",
      sources: ["https://x.com/1"],
      media: [{ url: "https://s3/a.jpg", credit: "Фото: Triton" }],
      log: ["2026-11-30T10:00:00Z · scout · found · новое"],
    });
    expect(parsed.index.ru).toEqual({ headingId: "h1", blockIds: ["a", "b"] });
    expect(parsed.index.log).toEqual({ headingId: "h5", blockIds: ["f"] });
  });

  it("treats text before any heading as legacy RU text", () => {
    const parsed = parseBody([p("a", "старый пост"), { id: "t", type: "heading_3", heading_3: { rich_text: [{ plain_text: "🎙 Транскрипция" }] } }, p("b", "расшифровка")]);
    expect(parsed.sections.ru).toBe("старый пост\n\n🎙 Транскрипция\n\nрасшифровка");
    expect(parsed.index.ru).toEqual({ headingId: null, blockIds: ["a", "t", "b"] });
  });
});

describe("renderSection", () => {
  it("renders paragraphs split on blank lines", () => {
    expect(renderSection("ru", { ru: "a\n\nb" })).toEqual([
      { object: "block", type: "paragraph", paragraph: { rich_text: [{ type: "text", text: { content: "a" } }] } },
      { object: "block", type: "paragraph", paragraph: { rich_text: [{ type: "text", text: { content: "b" } }] } },
    ]);
  });
  it("renders sources as links and media as images with caption", () => {
    expect(renderSection("sources", { sources: ["https://x.com/1"] })[0]).toEqual({
      object: "block", type: "bulleted_list_item",
      bulleted_list_item: { rich_text: [{ type: "text", text: { content: "https://x.com/1", link: { url: "https://x.com/1" } } }] },
    });
    expect(renderSection("media", { media: [{ url: "https://s3/a.jpg", credit: "Фото: X" }] })[0]).toEqual({
      object: "block", type: "image",
      image: { type: "external", external: { url: "https://s3/a.jpg" }, caption: [{ type: "text", text: { content: "Фото: X" } }] },
    });
  });
  it("exposes the fixed heading titles", () => {
    expect(SECTION_TITLES).toEqual({ ru: "RU", en: "EN", sources: "Источники", media: "Медиа", log: "Журнал" });
  });
});

describe("richText", () => {
  it("splits long text into 2000-char chunks", () => {
    const parts = richText("x".repeat(4500));
    expect(parts.map((t) => t.text.content.length)).toEqual([2000, 2000, 500]);
  });
});
