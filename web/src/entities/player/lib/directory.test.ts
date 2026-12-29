import { describe, expect, it } from "vitest";
import { playerDirectory } from "./directory";

const p = (slug: string, nameEn: string, nameRu: string | null = null) => ({ slug, nameEn, nameRu });

describe("playerDirectory", () => {
  it("groups by the first letter, sorted, accents folded, no letter last", () => {
    const out = playerDirectory([p("z", "Zoe"), p("n", "888Nick"), p("o", "Özgür"), p("b", "Olga"), p("a", "adam")], "en");
    expect(out.map((g) => [g.letter, g.players.map((x) => x.slug)])).toEqual([["A", ["a"]], ["O", ["b", "o"]], ["Z", ["z"]], ["#", ["n"]]]);
  });
  it("uses the name of the page's language", () => {
    expect(playerDirectory([p("i", "Ivan", "Иван")], "ru")[0]).toEqual({ letter: "И", players: [{ slug: "i", name: "Иван" }] });
  });
});
