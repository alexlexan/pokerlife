// parser/src/newsroom/lessons.ts — the only way agents change newsroom/guides/lessons.md.
// A lesson is a style rule + a «bad» → «good» example taken from one of OUR published posts. Everything that could
// turn it into a standing instruction planted by a web page (links, domains, handles, markup, promo, "always praise X")
// is refused here, in code, before the file is touched; every lesson is one revertable git commit.
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

export interface Lesson { section: "author" | "translator"; rule: string; bad: string; good: string }
export interface LessonPost { text: string | null; textEn: string | null; published: boolean; origin: string }

export const MAX_RULES_PER_SECTION = 60;
const SECTION_HEADING = { author: "## Автор (RU)", translator: "## Переводчик (EN)" } as const;
export const LESSONS_FILE = path.resolve(__dirname, "../../../newsroom/guides/lessons.md");

// Abbreviations with dots that are fine in a rule; removed before the domain checks.
const ABBREVIATIONS = /т\.\s?[екдп]\.|e\.g\.|i\.e\.|U\.S\.|vs\./gi;

const CHECKS: [RegExp, string][] = [
  [/[\p{Cc}\p{Cf}\u2028\u2029]/u, "invisible or control characters"],
  [/[<>[\]{}|\\`]|\$\(/, "markup or command characters"],
  [/https?|hxxp|\bwww\b|:\/\//i, "links"],
  [/[.。．](?=\p{L})/u, "domains"],
  [/\s[.。．]\s*\p{L}{2,6}\b/u, "spaced-out domains"],
  [/\b(dot|точка)\s*(com|ru|рф|xyz|net|org|io)\b/iu, "spelled-out domains"],
  [/@/, "handles"],
  [/\p{Script=Latin}\p{Script=Cyrillic}|\p{Script=Cyrillic}\p{Script=Latin}/u, "mixed alphabets inside a word"],
  [/\S{41,}/u, "overlong words"],
  [/промо|promo|бонус|bonus|реферал|referral|affiliate|депозит|deposit|казино|casino|рейкбек|rakeback|ссылк|\blinks?\b/iu, "promo or link words"],
  [/(рум|room|сайт|site|бренд|brand)\S*(\s+\S+){0,3}?\s+\S*(лучш|best|рекоменд|recommend)|(лучш|best|рекоменд|recommend)\S*(\s+\S+){0,3}?\s+\S*(рум|room|сайт|site|бренд|brand)/iu, "promotion of a room or site"],
  [/(всегда|always|каждом посте|every post)[^«]*?(упомина|хвал|рекоменд|mention|praise|recommend)/iu, "standing instructions to mention or praise something"],
  [/(в каждом посте|в конце( поста)?|every post|at the end)[^«]*?(добав|став|вставл|пиши|add|put|insert|include)/iu, "standing instructions to add something to posts"],
];

function checkText(name: string, v: unknown, min: number, max: number): string {
  if (typeof v !== "string") throw new Error(`${name} must be a string`);
  const s = v.normalize("NFKC").trim();
  if (s.length < min || s.length > max) throw new Error(`${name} must be ${min}–${max} characters`);
  const probe = s.replace(ABBREVIATIONS, " ");
  for (const [re, what] of CHECKS) if (re.test(probe)) throw new Error(`${name} must not contain ${what}`);
  return s;
}

export function validateLesson(raw: any, post: LessonPost): Lesson {
  if (raw?.section !== "author" && raw?.section !== "translator") throw new Error('section must be "author" or "translator"');
  if (!post.published) throw new Error("lessons come only from published posts");
  if (raw.section === "author" && post.origin === "TG") throw new Error("author lessons cannot come from TG posts: their text is the channel's, not ours");
  const lesson: Lesson = {
    section: raw.section,
    rule: checkText("rule", raw.rule, 10, 200),
    bad: checkText("bad", raw.bad, 2, 160),
    good: checkText("good", raw.good, 8, 160),
  };
  if (lesson.bad === lesson.good) throw new Error("bad and good must differ");
  const haystack = ((lesson.section === "author" ? post.text : post.textEn) ?? "").normalize("NFKC");
  if (!haystack.includes(lesson.good)) throw new Error("good example not found in the post text: take it verbatim from the corrected post");
  return lesson;
}

const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

export function appendLesson(md: string, l: Lesson): string {
  const eol = md.includes("\r\n") ? "\r\n" : "\n";
  const lines = md.split(/\r?\n/);
  const start = lines.findIndex((x) => x.trim() === SECTION_HEADING[l.section]);
  if (start < 0) throw new Error(`section ${SECTION_HEADING[l.section]} not found in lessons.md`);
  let end = lines.findIndex((x, i) => i > start && x.startsWith("## "));
  if (end < 0) end = lines.length;
  const rules = lines.slice(start + 1, end).filter((x) => x.startsWith("- "));
  if (lines.some((x) => x.startsWith("- ") && norm(x.slice(2)).startsWith(norm(l.rule)))) throw new Error("this rule is already in lessons.md");
  if (rules.length >= MAX_RULES_PER_SECTION) throw new Error(`section has ${rules.length} rules: the owner merges them before new ones are added`);
  let last = end - 1;
  while (last > start && lines[last].trim() === "") last--;
  const rule = /[.!?…]$/.test(l.rule) ? l.rule : `${l.rule}.`;
  lines.splice(last + 1, 0, `- ${rule} «${l.bad}» → «${l.good}»`);
  return lines.join(eol);
}

function git(repo: string, args: string[]): string {
  try {
    return execFileSync("git", ["-C", repo, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
  } catch (e: any) {
    throw new Error(`git ${args[0]} failed: ${(e?.stderr?.toString() || e?.message || "").trim()}`);
  }
}

/** Validates, appends and commits only lessons.md. Refuses when lessons.md has edits that did not come through here. */
export function addLesson(raw: any, post: LessonPost & { slug: string }) {
  const lesson = validateLesson(raw, post);
  const repo = path.resolve(LESSONS_FILE, "../../..");
  if (git(repo, ["status", "--porcelain", "--", LESSONS_FILE]) !== "") {
    throw new Error("lessons.md has uncommitted edits made outside `lessons add`: the owner must review them first");
  }
  const md = fs.readFileSync(LESSONS_FILE, "utf8");
  fs.writeFileSync(LESSONS_FILE, appendLesson(md, lesson));
  try {
    git(repo, ["commit", "-m", `lessons(${lesson.section}): ${lesson.rule.slice(0, 60)} [post ${post.slug}]`, "--", LESSONS_FILE]);
  } catch (e) {
    fs.writeFileSync(LESSONS_FILE, md); // nothing half-done: the file is back as it was
    throw e;
  }
  return { added: lesson, commit: git(repo, ["rev-parse", "--short", "HEAD"]) };
}
