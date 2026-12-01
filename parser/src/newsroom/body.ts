/* eslint-disable @typescript-eslint/no-explicit-any */
export type SectionKey = "ru" | "en" | "sources" | "media" | "log";
export const SECTION_ORDER: SectionKey[] = ["ru", "en", "sources", "media", "log"];
export const SECTION_TITLES: Record<SectionKey, string> = { ru: "RU", en: "EN", sources: "Источники", media: "Медиа", log: "Журнал" };

export interface MediaItem { url: string; credit?: string }
export interface Sections {
  ru: string | null;
  en: string | null;
  sources: string[];
  media: MediaItem[];
  log: string[];
}
export interface SectionIndex { headingId: string | null; blockIds: string[] }

const plain = (arr: any[] | undefined) => (arr ?? []).map((t) => t.plain_text ?? t.text?.content ?? "").join("");
const blockText = (b: any) => plain(b[b.type]?.rich_text);

export function richText(text: string, link?: string) {
  const out: { type: "text"; text: { content: string; link?: { url: string } } }[] = [];
  for (let i = 0; i < text.length || (i === 0 && text.length === 0); i += 2000) {
    out.push({ type: "text", text: { content: text.slice(i, i + 2000), ...(link ? { link: { url: link } } : {}) } });
    if (text.length === 0) break;
  }
  return out;
}

export function parseBody(blocks: any[]): { sections: Sections; index: Partial<Record<SectionKey, SectionIndex>> } {
  const titleToKey = new Map(Object.entries(SECTION_TITLES).map(([k, t]) => [t, k as SectionKey]));
  const sections: Sections = { ru: null, en: null, sources: [], media: [], log: [] };
  const index: Partial<Record<SectionKey, SectionIndex>> = {};
  const texts: Record<"ru" | "en", string[]> = { ru: [], en: [] };
  let current: SectionKey | null = null;

  for (const b of blocks) {
    if (b.type === "heading_2" && titleToKey.has(blockText(b).trim())) {
      current = titleToKey.get(blockText(b).trim())!;
      index[current] = { headingId: b.id, blockIds: [] };
      continue;
    }
    const key: SectionKey = current ?? "ru"; // legacy cards: body without headings is the RU text
    if (!index[key]) index[key] = { headingId: null, blockIds: [] };
    index[key]!.blockIds.push(b.id);

    if (key === "ru" || key === "en") {
      const t = blockText(b);
      if (t) texts[key].push(t);
    } else if (key === "sources") {
      const rich = b[b.type]?.rich_text ?? [];
      const url = rich.find((t: any) => t.href)?.href ?? plain(rich).trim();
      if (url) sections.sources.push(url);
    } else if (key === "media" && b.type === "image") {
      const url = b.image?.external?.url ?? b.image?.file?.url;
      const credit = plain(b.image?.caption).trim();
      if (url) sections.media.push(credit ? { url, credit } : { url });
    } else if (key === "log") {
      const t = blockText(b).trim();
      if (t) sections.log.push(t);
    }
  }
  sections.ru = texts.ru.length ? texts.ru.join("\n\n") : null;
  sections.en = texts.en.length ? texts.en.join("\n\n") : null;
  return { sections, index };
}

const para = (text: string) => ({ object: "block", type: "paragraph", paragraph: { rich_text: richText(text) } });

export function headingBlock(key: SectionKey) {
  return { object: "block", type: "heading_2", heading_2: { rich_text: richText(SECTION_TITLES[key]) } };
}

export function renderSection(key: SectionKey, s: Partial<Sections>): any[] {
  switch (key) {
    case "ru":
    case "en": {
      const text = s[key] ?? "";
      return text.split(/\n{2,}/).map((t) => t.trim()).filter(Boolean).map(para);
    }
    case "sources":
      return (s.sources ?? []).map((url) => ({
        object: "block", type: "bulleted_list_item", bulleted_list_item: { rich_text: richText(url, url) },
      }));
    case "media":
      return (s.media ?? []).map((m) => ({
        object: "block", type: "image",
        image: { type: "external", external: { url: m.url }, caption: m.credit ? richText(m.credit) : [] },
      }));
    case "log":
      return (s.log ?? []).map(para);
  }
}
