// parser/src/newsroom/digest.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NotionHttp } from "./notion/http";
import type { Card } from "./card";
import { richText } from "./body";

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

export function buildDigest(input: {
  now: Date; siteUrl: string; recent: RecentPost[]; cards: Card[]; extra: string[];
  /** ISO time of the last `heartbeat` (newsroom:last-run). */
  lastRun?: string | null;
  /** Lessons added since the previous digest (newsroom:lessons-log). */
  lessons?: string[];
}): DigestLine[] {
  const { now, siteUrl, recent, cards, extra, lastRun, lessons } = input;
  const day = recent.filter((p) => now.getTime() - Date.parse(p.createdAt) < 86400_000);
  const out: DigestLine[] = [{ type: "heading", text: `Обновлено ${fmt(now)}` }];
  const runAt = lastRun ? new Date(lastRun) : null;
  out.push({
    type: "text",
    text: runAt && !Number.isNaN(runAt.getTime()) ? `Последний запуск: ${fmt(runAt)}` : "Последний запуск: нет данных",
  });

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
