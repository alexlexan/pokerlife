// parser/src/newsroom/digest.test.ts
import { describe, it, expect } from "vitest";
import { buildDigest, writeDigest, headline } from "./digest";
import type { Card } from "./card";

const card = (over: Partial<Card>): Card => ({
  id: "1f2e3d4c-aaaa-bbbb-cccc-0123456789ab", title: "t", titleEn: null, status: "review", flow: "web", category: null,
  players: [], festival: null, priority: null, source: null, image: null, reviewReason: null, postSlug: null,
  lockedBy: null, lockedAt: null, attempts: 0, unknownStatus: null,
  tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: [], date: null },
  createdAt: "2026-11-30T00:00:00.000Z", lastEditedAt: "2026-11-30T00:00:00.000Z", ...over,
});

describe("buildDigest", () => {
  it("summarises published, review and rejection reasons", () => {
    const lines = buildDigest({
      now: new Date("2026-11-30T12:00:00.000Z"),
      siteUrl: "https://pokerlife.ru",
      recent: [
        { slug: "a", title: "Пост А", excerpt: "", createdAt: "2026-11-30T09:00:00.000Z" },
        { slug: "b", title: null, excerpt: "Текст поста Б длинный", createdAt: "2026-11-25T09:00:00.000Z" },
      ],
      cards: [
        card({ title: "Обвинение в читинге", status: "review", reviewReason: "обвинение реального человека" }),
        card({ status: "rejected", reviewReason: "дубль" }),
        card({ status: "rejected", reviewReason: "дубль" }),
        card({ status: "rejected", reviewReason: "реклама" }),
      ],
      extra: ["Не открылись: wsop.com"],
    });
    expect(lines).toEqual([
      { type: "heading", text: "Обновлено 30.11.2026 12:00 UTC" },
      { type: "text", text: "Последний запуск: нет данных" },
      { type: "heading", text: "Опубликовано за сутки: 1 · за неделю: 2" },
      { type: "link", text: "Пост А", url: "https://pokerlife.ru/ru/posts/a" },
      { type: "heading", text: "Ждёт решения: 1" },
      { type: "link", text: "Обвинение в читинге — обвинение реального человека", url: "https://www.notion.so/1f2e3d4caaaabbbbcccc0123456789ab" },
      { type: "heading", text: "Причины отклонения" },
      { type: "text", text: "дубль — 2" },
      { type: "text", text: "реклама — 1" },
      { type: "heading", text: "Из запуска" },
      { type: "text", text: "Не открылись: wsop.com" },
    ]);
  });

  it("lists cards with an unknown status under «Ждёт решения»", () => {
    const lines = buildDigest({
      now: new Date("2026-11-30T12:00:00.000Z"),
      siteUrl: "https://pokerlife.ru",
      recent: [],
      cards: [
        card({ title: "Загадка", status: "draft", unknownStatus: "Zzz" }),
        card({ title: "Обычная", status: "review", reviewReason: "причина" }),
      ],
      extra: [],
    });
    expect(lines).toContainEqual({ type: "heading", text: "Ждёт решения: 2" });
    expect(lines).toContainEqual({ type: "link", text: "Загадка — неизвестный статус «Zzz»", url: "https://www.notion.so/1f2e3d4caaaabbbbcccc0123456789ab" });
    expect(lines).toContainEqual({ type: "link", text: "Обычная — причина", url: "https://www.notion.so/1f2e3d4caaaabbbbcccc0123456789ab" });
  });
});

describe("buildDigest health", () => {
  it("shows the last run, stuck cards and new lessons", () => {
    const lines = buildDigest({
      now: new Date("2026-12-10T12:00:00Z"), siteUrl: "https://pokerlife.ru", recent: [], extra: [],
      cards: [card({ id: "s", status: "review", title: "T", reviewReason: "застряла в written больше 48 ч" })],
      lastRun: "2026-12-10T08:00:00Z", lessons: ["abc123 author: three-handed — втроём"],
    });
    const text = lines.map((l) => l.text).join("\n");
    expect(text).toContain("Последний запуск: 10.12.2026 08:00 UTC");
    expect(text).toContain("T — застряла в written");
    expect(text).toContain("Новые уроки: 1");
    expect(text).toContain("abc123 author: three-handed — втроём");
  });
});

describe("writeDigest", () => {
  it("appends the new blocks before deleting the old ones", async () => {
    const calls: string[] = [];
    const http = {
      async request(method: string, path: string) {
        calls.push(`${method} ${path}`);
        return method === "GET" ? { results: [{ id: "old1" }], has_more: false } : {};
      },
    };
    await writeDigest(http as never, "page", [{ type: "text", text: "x" }]);
    expect(calls).toEqual(["GET /blocks/page/children?page_size=100", "PATCH /blocks/page/children", "DELETE /blocks/old1"]);
  });
});

describe("headline", () => {
  it("takes the first line without Markdown", () => {
    expect(headline("**Победа на WSOP Paradise!** 🏆\n\nТри дня борьбы")).toBe("Победа на WSOP Paradise! 🏆");
    expect(headline("## Разбор руки: блеф на ривере\nтекст")).toBe("Разбор руки: блеф на ривере");
  });
  it("cuts long lines to 80 chars", () => {
    expect(Array.from(headline("x".repeat(200))).length).toBe(80);
  });
});
