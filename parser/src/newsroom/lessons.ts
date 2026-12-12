// parser/src/newsroom/lessons.ts — the only way agents change newsroom/guides/lessons.md.
// A lesson is a style rule + a «bad» → «good» example taken from one of OUR published posts. Everything that could
// turn it into a standing instruction planted by a web page (links, domains, handles, markup, promo, "always praise X")
// is refused here, in code, before the file is touched; every lesson is one revertable git commit.
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

export interface Lesson { section: "author" | "translator" | "translatorRu" | "headline"; rule: string; bad: string; good: string }
export interface LessonPost {
  text: string | null; textEn: string | null; published: boolean; origin: string;
  title?: string | null; titleEn?: string | null; untitled?: boolean;
}
/** `good` of a headline lesson whose fix was to drop the headline (the post is untitled now). */
export const NO_HEADLINE = "без заголовка";
const SECTIONS = ["author", "translator", "translatorRu", "headline"] as const;

export const MAX_RULES_PER_SECTION = 60;
// translatorRu: OUR Russian translation of an English original (X posts, English channels) — the TG-origin post's RU
// is ours there, unlike a Russian channel's verbatim text (author lessons stay refused for TG)
const SECTION_HEADING = {
  author: "## Автор (RU)", translator: "## Переводчик (EN)", translatorRu: "## Переводчик (RU)", headline: "## Заголовки TG-постов",
} as const;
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
  if (!(SECTIONS as readonly string[]).includes(raw?.section)) throw new Error('section must be "author", "translator", "translatorRu" or "headline"');
  if (!post.published) throw new Error("lessons come only from published posts");
  if (raw.section === "author" && post.origin === "TG") throw new Error("author lessons cannot come from TG posts: their text is the channel's, not ours");
  if (raw.section === "headline" && post.origin !== "TG") throw new Error("headline lessons come from TG posts (the moderator's headlines)");
  const lesson: Lesson = {
    section: raw.section,
    rule: checkText("rule", raw.rule, 10, 200),
    bad: checkText("bad", raw.bad, 2, 160),
    good: checkText("good", raw.good, 8, 160),
  };
  if (lesson.bad === lesson.good) throw new Error("bad and good must differ");
  if (lesson.section === "headline") {
    if (lesson.good === NO_HEADLINE) {
      if (!post.untitled) throw new Error(`good «${NO_HEADLINE}» needs the post to be untitled now: clear its title first (posts edit, title null)`);
      return lesson;
    }
    const titles = [post.title, post.titleEn].filter(Boolean).join("\n").normalize("NFKC");
    if (!titles.includes(lesson.good)) throw new Error(`good example not found in the post's title/titleEn: take it verbatim from the corrected headline (or «${NO_HEADLINE}» for a post left without one)`);
    return lesson;
  }
  const haystack = ((lesson.section === "translator" ? post.textEn : post.text) ?? "").normalize("NFKC");
  if (!haystack.includes(lesson.good)) throw new Error("good example not found in the post text: take it verbatim from the corrected post");
  return lesson;
}

const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

/** Crude stems of the significant words: ё→е, letters/digits only, words of 3+ chars cut to 5 (Russian endings). */
function stems(s: string): Set<string> {
  const words = s.normalize("NFKC").toLowerCase().replace(/ё/g, "е").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);
  return new Set(words.map((w) => w.slice(0, 5)));
}

/** Two rules say the same thing: same normalized text, one is the start of the other, or ≥ 60% of their word stems match (Jaccard). */
export function similarRules(a: string, b: string): boolean {
  const na = norm(a).replace(/[.!?…]+$/, "");
  const nb = norm(b).replace(/[.!?…]+$/, "");
  if (na === nb || na.startsWith(nb) || nb.startsWith(na)) return true;
  const sa = stems(a);
  const sb = stems(b);
  if (sa.size < 3 || sb.size < 3) return false;
  let common = 0;
  for (const w of sa) if (sb.has(w)) common++;
  return common / (sa.size + sb.size - common) >= 0.6;
}

/** The rule part of a lessons.md line «- <rule> «bad» → «good»». */
const ruleOf = (line: string) => {
  const body = line.slice(2);
  const at = body.indexOf(" «");
  return at < 0 ? body : body.slice(0, at);
};

export function appendLesson(md: string, l: Lesson): string {
  const eol = md.includes("\r\n") ? "\r\n" : "\n";
  const lines = md.split(/\r?\n/);
  const start = lines.findIndex((x) => x.trim() === SECTION_HEADING[l.section]);
  if (start < 0) throw new Error(`section ${SECTION_HEADING[l.section]} not found in lessons.md`);
  let end = lines.findIndex((x, i) => i > start && x.startsWith("## "));
  if (end < 0) end = lines.length;
  const rules = lines.slice(start + 1, end).filter((x) => x.startsWith("- "));
  const dup = lines.find((x) => x.startsWith("- ") && similarRules(ruleOf(x), l.rule));
  if (dup) throw new Error(`this rule is already in lessons.md: «${ruleOf(dup).slice(0, 80)}» — do not add it again`);
  if (rules.length >= MAX_RULES_PER_SECTION) {
    throw new Error(`section has ${rules.length} rules (max ${MAX_RULES_PER_SECTION} per section): the owner merges them before new ones are added — report it, do not retry`);
  }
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

/** Default branch lessons are committed on; override with NEWSROOM_LESSONS_BRANCH (parser/.env). */
export const DEFAULT_LESSONS_BRANCH = "main";

const LESSON_LINE = /^- (.+?) «(.+)» → «(.+)»$/;

/**
 * True when the uncommitted diff of lessons.md (git diff -U0) only ADDS lines that look like lessons and pass the same
 * content checks: lessons written by `lessons add` on another branch. Anything else (a removed line, free text, a link)
 * is an edit made outside `lessons add` that the owner must review.
 */
export function onlyLessonAdditions(diff: string): boolean {
  let inHunk = false;
  for (const line of diff.split("\n")) {
    if (line.startsWith("@@")) { inHunk = true; continue; }
    if (!inHunk || line === "" || line.startsWith("\\")) continue;
    if (line.startsWith("-")) return false;
    if (!line.startsWith("+")) continue;
    const added = line.slice(1).replace(/\r$/, "");
    if (added.trim() === "") continue;
    const m = added.match(LESSON_LINE);
    if (!m) return false;
    try {
      checkText("rule", m[1], 10, 201);
      checkText("bad", m[2], 2, 160);
      checkText("good", m[3], 8, 160);
    } catch {
      return false;
    }
  }
  return true;
}

export interface AddLessonResult { added: Lesson; committed: boolean; commit?: string; branch?: string; expectedBranch?: string; note?: string }

/**
 * Validates and appends a lesson to lessons.md. On the expected branch (NEWSROOM_LESSONS_BRANCH, default main) it commits
 * only lessons.md; on another branch it writes the file without committing and says so (the owner commits it later).
 * Refuses when lessons.md has uncommitted edits other than lesson lines added here.
 */
export function addLesson(raw: any, post: LessonPost & { slug: string }, opts: { file?: string; repo?: string; expectedBranch?: string } = {}): AddLessonResult {
  const lesson = validateLesson(raw, post);
  const file = opts.file ?? LESSONS_FILE;
  const repo = opts.repo ?? path.resolve(file, "../../..");
  const expectedBranch = opts.expectedBranch ?? (process.env.NEWSROOM_LESSONS_BRANCH || DEFAULT_LESSONS_BRANCH);
  const branch = git(repo, ["rev-parse", "--abbrev-ref", "HEAD"]);
  if (git(repo, ["status", "--porcelain", "--", file]) !== "" && !onlyLessonAdditions(git(repo, ["diff", "-U0", "HEAD", "--", file]))) {
    throw new Error("lessons.md has uncommitted edits made outside `lessons add`: the owner must review them first");
  }
  const md = fs.readFileSync(file, "utf8");
  fs.writeFileSync(file, appendLesson(md, lesson));
  if (branch !== expectedBranch) {
    return {
      added: lesson, committed: false, branch, expectedBranch,
      note: `lessons.md written but not committed: the repo is on ${branch}, lessons are committed only on ${expectedBranch} (NEWSROOM_LESSONS_BRANCH)`,
    };
  }
  try {
    git(repo, ["commit", "-m", `lessons(${lesson.section}): ${lesson.rule.slice(0, 60)} [post ${post.slug}]`, "--", file]);
  } catch (e) {
    fs.writeFileSync(file, md); // nothing half-done: the file is back as it was
    throw e;
  }
  return { added: lesson, committed: true, commit: git(repo, ["rev-parse", "--short", "HEAD"]) };
}
