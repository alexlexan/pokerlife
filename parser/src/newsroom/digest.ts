// parser/src/newsroom/digest.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from "fs";
import type { NotionHttp } from "./notion/http";
import type { Card } from "./card";
import { richText } from "./body";

/** `notion digest --extra-file`: only the orchestrator's own temp files (/tmp/nr-*), checked after resolving symlinks. */
const EXTRA_FILE = /^\/(private\/)?tmp\/nr-[^/]+$/;

/** Non-empty trimmed lines of an --extra-file; any path outside /tmp/nr-* (after realpath) is refused. */
export function readExtraFile(file: string): string[] {
  let real: string;
  try {
    real = fs.realpathSync(file);
  } catch {
    throw new Error(`--extra-file ${file}: no such file (must be /tmp/nr-*)`);
  }
  if (!EXTRA_FILE.test(real)) throw new Error(`--extra-file must be a /tmp/nr-* file (got ${file} → ${real})`);
  return fs.readFileSync(real, "utf8").split("\n").map((l) => l.trim()).filter(Boolean);
}

export type DigestLine = { type: "heading" | "text"; text: string } | { type: "link"; text: string; url: string };
export interface RecentPost { slug: string; title: string | null; excerpt: string; createdAt: string }

const fmt = (d: Date) =>
  `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${d.getUTCFullYear()} ` +
  `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;

/** First non-empty line of a post without Markdown marks, ≤ 80 chars — for posts that have no title. */
export function headline(text: string): string {
  const line = text.split("\n").map((l) => l.replace(/^#{1,6}\s+/, "").replace(/[*_`~>]/g, "").trim()).find(Boolean) ?? "";
  return line.length > 80 ? `${Array.from(line).slice(0, 79).join("")}…` : line;
}

export interface RunMark { at: string; status: string | null }
export interface LastRun extends RunMark { prev: RunMark | null }

const isTime = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));
const mark = (v: any): RunMark | null =>
  v && typeof v === "object" && isTime(v.at) ? { at: v.at, status: typeof v.status === "string" ? v.status : null } : null;

/** newsroom:last-run: `{at,status,prev?}` JSON, or a plain ISO time written by older heartbeats (status unknown). */
export function parseLastRun(raw: string | null | undefined): LastRun | null {
  if (!raw) return null;
  let v: any;
  try {
    v = JSON.parse(raw);
  } catch {
    return isTime(raw) ? { at: raw, status: null, prev: null } : null;
  }
  if (typeof v === "string") return isTime(v) ? { at: v, status: null, prev: null } : null;
  const m = mark(v);
  return m ? { ...m, prev: mark(v.prev) } : null;
}

/** newsroom:lessons-log: a JSON array of strings; anything else is a damaged log. */
export function parseLessonsLog(raw: string | null | undefined): { lessons: string[]; corrupt: boolean } {
  if (!raw) return { lessons: [], corrupt: false };
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? { lessons: v.map(String), corrupt: false } : { lessons: [], corrupt: true };
  } catch {
    return { lessons: [], corrupt: true };
  }
}

/** What stays in the lessons log after the digest showed `shown`: entries appended since the digest read it. */
export function lessonsLeft(fresh: string[], shown: string[]): string[] {
  if (shown.every((s, i) => fresh[i] === s)) return fresh.slice(shown.length);
  // the 50-entry cap rotated the head away: drop only what was shown
  const seen = new Set(shown);
  return fresh.filter((l) => !seen.has(l));
}

/** A run longer than this is not "in progress" any more: ops/run-newsroom.sh kills it at 2 h. */
const RUN_LIMIT_MS = 2.5 * 3600_000;

function runLabel(m: RunMark, now: Date, current: boolean): string {
  if (m.status === null) return "";
  if (m.status === "start") {
    return current && now.getTime() - Date.parse(m.at) < RUN_LIMIT_MS ? " (start — идёт сейчас)" : " (start — не завершился)";
  }
  return ` (${m.status})`;
}

export function buildDigest(input: {
  now: Date; siteUrl: string; recent: RecentPost[]; cards: Card[]; extra: string[];
  /** Raw newsroom:last-run (see parseLastRun). */
  lastRun?: string | null;
  /** Lessons added since the previous digest (newsroom:lessons-log). */
  lessons?: string[];
  /** newsroom:lessons-log was not a JSON array (it is reset after the digest). */
  lessonsCorrupt?: boolean;
}): DigestLine[] {
  const { now, siteUrl, recent, cards, extra, lessons, lessonsCorrupt } = input;
  const day = recent.filter((p) => now.getTime() - Date.parse(p.createdAt) < 86400_000);
  const out: DigestLine[] = [{ type: "heading", text: `Обновлено ${fmt(now)}` }];
  const last = parseLastRun(input.lastRun);
  if (!last) out.push({ type: "text", text: "Последний запуск: нет данных" });
  else {
    out.push({ type: "text", text: `Последний запуск: ${fmt(new Date(last.at))}${runLabel(last, now, true)}` });
    // the digest runs inside a run, after its `start`: the previous run's result is what the owner needs
    if (last.status === "start" && last.prev) {
      out.push({ type: "text", text: `Предыдущий запуск: ${fmt(new Date(last.prev.at))}${runLabel(last.prev, now, false)}` });
    }
  }

  out.push({ type: "heading", text: `Опубликовано за сутки: ${day.length} · за неделю: ${recent.length}` });
  for (const p of day) out.push({ type: "link", text: p.title ?? headline(p.excerpt), url: `${siteUrl}/ru/posts/${p.slug}` });

  const waiting = cards.filter((c) => c.unknownStatus !== null || c.status === "review");
  out.push({ type: "heading", text: `Ждёт решения: ${waiting.length}` });
  for (const c of waiting) {
    const text = c.unknownStatus !== null
      ? `${c.title} — неизвестный статус «${c.unknownStatus}»`
      : `${c.title}${c.reviewReason ? ` — ${c.reviewReason}` : ""}`;
    out.push({ type: "link", text, url: `https://www.notion.so/${c.id.replace(/-/g, "")}` });
  }

  const reasons = new Map<string, number>();
  for (const c of cards) if (c.status === "rejected" && c.reviewReason) reasons.set(c.reviewReason, (reasons.get(c.reviewReason) ?? 0) + 1);
  if (reasons.size) {
    out.push({ type: "heading", text: "Причины отклонения" });
    for (const [r, n] of [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 5)) out.push({ type: "text", text: `${r} — ${n}` });
  }

  if (extra.length) {
    out.push({ type: "heading", text: "Из запуска" });
    for (const line of extra) out.push({ type: "text", text: line });
  }

  if (lessonsCorrupt) out.push({ type: "text", text: "журнал уроков повреждён (newsroom:lessons-log сброшен)" });
  if (lessons?.length) {
    out.push({ type: "heading", text: `Новые уроки: ${lessons.length}` });
    for (const line of lessons) out.push({ type: "text", text: line });
  }
  return out;
}

function toBlock(l: DigestLine): any {
  if (l.type === "heading") return { object: "block", type: "heading_3", heading_3: { rich_text: richText(l.text) } };
  if (l.type === "link") return { object: "block", type: "bulleted_list_item", bulleted_list_item: { rich_text: richText(l.text, l.url) } };
  return { object: "block", type: "paragraph", paragraph: { rich_text: richText(l.text) } };
}

/** Replaces the whole content of the «Сводка» page. */
export async function writeDigest(http: NotionHttp, pageId: string, lines: DigestLine[]) {
  let cursor: string | undefined;
  const old: string[] = [];
  do {
    const res = await http.request("GET", `/blocks/${pageId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`);
    old.push(...res.results.map((b: any) => b.id));
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  const blocks = lines.map(toBlock);
  // new content first, then remove the old blocks: a failure never leaves the page empty
  for (let i = 0; i < blocks.length; i += 100) {
    await http.request("PATCH", `/blocks/${pageId}/children`, { children: blocks.slice(i, i + 100) });
  }
  for (const id of old) await http.request("DELETE", `/blocks/${id}`);
}
