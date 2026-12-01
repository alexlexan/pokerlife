// parser/src/newsroom/lessons.ts — the only way agents change newsroom/guides/lessons.md.
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

export interface Lesson { section: "author" | "translator"; rule: string; bad: string; good: string }

const FORBIDDEN = [/https?:\/\//i, /\b[a-z0-9-]+\.(com|ru|net|org|io|xyz|bet|club|app|me|top|info)\b/i, /@\w/, /`/, /\$\(/, /[\r\n]/, /ссылк|промокод|\blink\b|\bbonus\b/i];
const SECTION_HEADING = { author: "## Автор (RU)", translator: "## Переводчик (EN)" } as const;
export const LESSONS_FILE = path.resolve(__dirname, "../../../newsroom/guides/lessons.md");

function checkText(name: string, v: unknown, min: number, max: number): string {
  if (typeof v !== "string") throw new Error(`${name} must be a string`);
  const s = v.trim();
  if (s.length < min || s.length > max) throw new Error(`${name} must be ${min}–${max} characters`);
  for (const re of FORBIDDEN) if (re.test(s)) throw new Error(`${name} must not contain links, domains, handles, commands or promo words`);
  return s;
}

export function validateLesson(raw: any, post: { text: string | null; textEn: string | null }): Lesson {
  if (raw?.section !== "author" && raw?.section !== "translator") throw new Error('section must be "author" or "translator"');
  const lesson: Lesson = {
    section: raw.section,
    rule: checkText("rule", raw.rule, 10, 200),
    bad: checkText("bad", raw.bad, 2, 160),
    good: checkText("good", raw.good, 2, 160),
  };
  const haystack = (lesson.section === "author" ? post.text : post.textEn) ?? "";
  if (!haystack.includes(lesson.good)) throw new Error("good example not found in the post text: take it verbatim from the corrected post");
  return lesson;
}

export function appendLesson(md: string, l: Lesson): string {
  if (md.includes(`- ${l.rule} «`)) throw new Error("this rule is already in lessons.md");
  const heading = SECTION_HEADING[l.section];
  const start = md.indexOf(heading);
  if (start < 0) throw new Error(`section ${heading} not found in lessons.md`);
  const next = md.indexOf("\n## ", start + heading.length);
  const end = next < 0 ? md.length : next;
  const block = md.slice(start, end).replace(/\s*$/, "");
  const line = `- ${l.rule} «${l.bad}» → «${l.good}»`;
  return `${md.slice(0, start)}${block}\n${line}\n${next < 0 ? "" : md.slice(end)}`;
}

/** Validates, appends and commits only lessons.md — every lesson is one revertable git commit. */
export function addLesson(raw: any, post: { slug: string; text: string | null; textEn: string | null }) {
  const lesson = validateLesson(raw, post);
  const md = fs.readFileSync(LESSONS_FILE, "utf8");
  fs.writeFileSync(LESSONS_FILE, appendLesson(md, lesson));
  const repo = path.resolve(LESSONS_FILE, "../../..");
  execFileSync("git", ["-C", repo, "commit", "-m", `lessons(${lesson.section}): ${lesson.rule.slice(0, 60)} [post ${post.slug}]`, "--", LESSONS_FILE], { stdio: "ignore" });
  return { added: lesson, commit: execFileSync("git", ["-C", repo, "rev-parse", "--short", "HEAD"]).toString().trim() };
}
