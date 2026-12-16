// web/src/lib/learn/tools/term-tools.test.ts
import { describe, expect, it } from "vitest";
import { GLOSSARY } from "@/content/learn/glossary";
import ru from "../../../../messages/ru.json";
import en from "../../../../messages/en.json";
import { TERM_TOOLS, TOOL_EXAMPLE, TOOL_PATH, TOOLS } from "./term-tools";

const slugs = new Set(GLOSSARY.map((t) => t.slug));

describe("TERM_TOOLS", () => {
  it("points only at existing glossary slugs", () => {
    for (const slug of Object.keys(TERM_TOOLS)) expect(slugs.has(slug), slug).toBe(true);
  });
});

describe("ranges tool", () => {
  it("ranges: a tool with its path, example and glossary terms", () => {
    expect(TOOLS).toContain("ranges");
    expect(TOOL_PATH.ranges).toBe("/learn/tools/ranges");
    expect(TOOL_EXAMPLE.ranges).toBe("/learn/tools/ranges?stack=25&sit=vsOpen&hero=BB&vs=BTN");
    for (const slug of ["range", "3-bet", "open-raise", "push-fold"]) expect(TERM_TOOLS[slug]).toBe("ranges");
  });
});

describe("learn.tools.*.notes links", () => {
  const targets = new Set([...[...slugs].map((s) => `/learn/glossary/${s}`), ...Object.values(TOOL_PATH)]);
  for (const [locale, messages] of [["ru", ru], ["en", en]] as const)
    it(`resolve to a glossary term or a tool (${locale})`, () => {
      for (const tool of TOOLS) {
        const hrefs = messages.learn.tools[tool].notes.flatMap((n) => n.links.map((link) => link[1]));
        expect(hrefs.length).toBeGreaterThan(0);
        for (const href of hrefs) expect(targets.has(href), `${locale} ${tool}: ${href}`).toBe(true);
      }
    });
});
