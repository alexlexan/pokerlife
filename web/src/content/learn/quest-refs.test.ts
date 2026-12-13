// web/src/content/learn/quest-refs.test.ts — the API checks «Все правила» / «Словарь» marks against
// api/src/lib/quests/learn-refs.ts; this keeps that file equal to the content (a new game or term fails here).
// Regenerate: cd web && UPDATE_LEARN_REFS=1 npx vitest run src/content/learn/quest-refs.test.ts
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GLOSSARY } from "./glossary";
import { GAME_SLUGS } from "./registry";

const FILE = path.resolve(process.cwd(), "../api/src/lib/quests/learn-refs.ts");
const list = (xs: readonly string[]) => xs.map((x) => `  ${JSON.stringify(x)},`).join("\n");
const render = () => `// api/src/lib/quests/learn-refs.ts — GENERATED from web/src/content/learn (games, glossary terms); do not edit by hand.
// Regenerate: cd web && UPDATE_LEARN_REFS=1 npx vitest run src/content/learn/quest-refs.test.ts
export const GAME_SLUGS: readonly string[] = [
${list(GAME_SLUGS)}
];

export const TERM_SLUGS: readonly string[] = [
${list(GLOSSARY.map((t) => t.slug))}
];
`;

describe("api learn refs", () => {
  it("api/src/lib/quests/learn-refs.ts lists every game and glossary term", () => {
    const want = render();
    if (process.env.UPDATE_LEARN_REFS) {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      fs.writeFileSync(FILE, want);
    }
    expect(fs.existsSync(FILE) ? fs.readFileSync(FILE, "utf8") : "").toBe(want);
  });
});
