// web/src/lib/learn/term-seo.test.ts — title and description limits for every learn page and glossary term.
import { describe, it, expect } from "vitest";
import ru from "../../../messages/ru.json";
import en from "../../../messages/en.json";
import { GLOSSARY, glossaryTerm } from "@/content/learn/glossary";
import { TERM_SEO } from "@/content/learn/glossary-seo";
import { PAGE_SLUGS, loadHub, loadPage } from "@/content/learn/registry";
import { DESCRIPTION_MAX, TITLE_MAX, sentences, termSeo } from "./term-seo";

const LOCALES = ["ru", "en"] as const;
const MESSAGES = { ru, en };

/** Every learn page's own title and description (the quiz route's metadata lives with the quiz). */
async function allMeta() {
  const out: { id: string; title: string; description: string }[] = [];
  for (const l of LOCALES) {
    const hub = (await loadHub(l))!;
    out.push({ id: `${l} /learn`, ...hub.seo });
    const g = MESSAGES[l].learn.glossary;
    out.push({ id: `${l} /learn/glossary`, title: g.seoTitle, description: g.seoDescription });
    for (const s of PAGE_SLUGS) out.push({ id: `${l} /learn/${s}`, ...(await loadPage(l, s))!.seo });
    for (const t of GLOSSARY) out.push({ id: `${l} term ${t.slug}`, ...termSeo(t, l) });
  }
  return out;
}

describe("learn metadata", () => {
  it(`titles ≤${TITLE_MAX} chars (≤60 with " | PokerLife"), descriptions ≤${DESCRIPTION_MAX}, no «…»`, async () => {
    for (const m of await allMeta()) {
      expect(m.title.length, `${m.id}: ${m.title}`).toBeLessThanOrEqual(TITLE_MAX);
      expect(m.title.length + " | PokerLife".length, m.id).toBeLessThanOrEqual(60);
      expect(m.description.length, `${m.id}: ${m.description}`).toBeLessThanOrEqual(DESCRIPTION_MAX);
      expect(m.description.length, `${m.id}: thin description`).toBeGreaterThanOrEqual(60);
      expect(m.description, m.id).not.toMatch(/…|\.\.\./);
      expect(m.description, m.id).toMatch(/[.!?»]$/);
    }
  });
  it("titles and descriptions are unique within a locale", async () => {
    const all = await allMeta();
    for (const l of LOCALES) {
      const mine = all.filter((m) => m.id.startsWith(`${l} `));
      for (const k of ["title", "description"] as const) {
        const seen = new Map<string, string>();
        for (const m of mine) {
          expect(seen.get(m[k]), `${m.id} repeats ${k} of ${seen.get(m[k])}`).toBeUndefined();
          seen.set(m[k], m.id);
        }
      }
    }
  });
});

describe("termSeo", () => {
  it("RU title starts with the Cyrillic name", () => {
    expect(termSeo(glossaryTerm("add-on")!, "ru").title).toBe("Аддон (add-on) — что это в покере");
    expect(termSeo(glossaryTerm("ante")!, "en").title).toBe("What does ante mean in poker?");
    expect(termSeo(glossaryTerm("badugi")!, "en").title).toBe("What is Badugi in poker?");
  });
  it("RU title leads with the Latin name for acronyms and games", () => {
    expect(termSeo(glossaryTerm("vpip")!, "ru").title).toBe("VPIP (добровольный вход в банк) в покере");
    expect(termSeo(glossaryTerm("badugi")!, "ru").title).toBe("Badugi (бадуги) — что это в покере");
    expect(termSeo(glossaryTerm("2-7-triple-draw")!, "ru").title).toMatch(/^2-7 Triple Draw /);
    expect(termSeo(glossaryTerm("horse")!, "ru").title).toBe("HORSE (хорс) — что это в покере");
  });
  it("hand-written overrides win and point at real terms", () => {
    expect(termSeo(glossaryTerm("gutshot")!, "ru").title).toBe("Гатшот (gutshot) — что это в покере");
    for (const slug of Object.keys(TERM_SEO)) expect(glossaryTerm(slug), slug).toBeTruthy();
  });
  it("a description is whole sentences of the definition", () => {
    const d = termSeo(glossaryTerm("all-in")!, "ru").description;
    expect(sentences(d).length).toBeGreaterThan(0);
    expect(d.startsWith("Поставить все свои фишки.")).toBe(true);
  });
  it("splits sentences after a full stop followed by a capital", () => {
    expect(sentences("One. Two three. «Four»")).toEqual(["One.", "Two three.", "«Four»"]);
  });
});
