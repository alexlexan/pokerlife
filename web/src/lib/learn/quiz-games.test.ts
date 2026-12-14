import { describe, it, expect } from "vitest";
import { PAGE_SLUGS, loadPage } from "@/content/learn/registry";
import type { Block } from "@/content/learn/types";
import { QUIZ_GAMES, QUIZ_LINKS, QUIZ_RULES, isQuizGame, quizBannerHref, quizMark, quizPath } from "./quiz-games";

describe("quiz games", () => {
  it("knows the six games", () => {
    expect(QUIZ_GAMES).toEqual(["holdem", "omaha", "short-deck", "razz", "stud", "omaha-hi-lo"]);
    expect(isQuizGame("razz")).toBe(true);
    expect(isQuizGame("badugi")).toBe(false);
    expect(quizPath("short-deck")).toBe("/learn/quiz/short-deck");
  });
  it("links only to learn pages that exist", () => {
    for (const g of QUIZ_GAMES) {
      const rules = QUIZ_RULES[g].replace("/learn/", "");
      expect(PAGE_SLUGS as readonly string[]).toContain(rules);
      for (const s of QUIZ_LINKS[g]) expect(PAGE_SLUGS as readonly string[]).toContain(s);
    }
  });
});

describe("quiz banner link", () => {
  it("goes to its game's quiz when the banner names one, to the hub otherwise", () => {
    expect(quizBannerHref("/learn/quiz/omaha")).toBe("/learn/quiz/omaha");
    expect(quizBannerHref(undefined)).toBe("/learn/quiz");
  });

  const banners = async (locale: "ru" | "en", slug: string) =>
    (await loadPage(locale, slug))!.sections.flatMap((s) => s.blocks).filter((b): b is Extract<Block, { t: "quizBanner" }> => b.t === "quizBanner");

  it.each([
    ["omaha", "omaha"],
    ["short-deck", "short-deck"],
    ["razz", "razz"],
    ["seven-card-stud", "stud"],
    ["omaha-hi-lo", "omaha-hi-lo"],
  ] as const)("the %s page's banner opens the %s quiz, in both languages", async (slug, game) => {
    for (const locale of ["ru", "en"] as const) {
      const b = await banners(locale, slug);
      expect(b.length).toBeGreaterThan(0);
      for (const x of b) expect(quizBannerHref(x.href)).toBe(quizPath(game));
    }
  });
  it("every banner goes to the hub or to a quiz that exists", async () => {
    const ok = ["/learn/quiz", ...QUIZ_GAMES.map(quizPath)];
    for (const slug of PAGE_SLUGS) for (const x of await banners("ru", slug)) expect(ok).toContain(quizBannerHref(x.href));
  });
});

describe("hub marks", () => {
  it("«✓ 10/10» for a passed game, the bonus otherwise, nothing while loading", () => {
    expect(quizMark("razz", { loading: false, passed: ["holdem", "razz"] })).toBe("passed");
    expect(quizMark("omaha", { loading: false, passed: ["holdem", "razz"] })).toBe("bonus");
    expect(quizMark("omaha", { loading: false, passed: undefined })).toBe("bonus"); // a guest
    expect(quizMark("omaha", { loading: true, passed: undefined })).toBe("none");
  });
});
