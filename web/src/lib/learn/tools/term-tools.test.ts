// web/src/lib/learn/tools/term-tools.test.ts
import { describe, expect, it } from "vitest";
import { GLOSSARY } from "@/content/learn/glossary";
import { TERM_TOOLS } from "./term-tools";

describe("TERM_TOOLS", () => {
  it("points only at existing glossary slugs", () => {
    const slugs = new Set(GLOSSARY.map((t) => t.slug));
    for (const slug of Object.keys(TERM_TOOLS)) expect(slugs.has(slug), slug).toBe(true);
  });
});
