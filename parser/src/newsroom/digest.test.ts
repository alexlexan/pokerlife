// parser/src/newsroom/digest.test.ts
import { describe, it, expect, afterAll } from "vitest";
import { buildDigest, writeDigest, headline, parseLastRun, parseLessonsLog, lessonsLeft } from "./digest";
import type { Card } from "./card";

const card = (over: Partial<Card>): Card => ({
  id: "1f2e3d4c-aaaa-bbbb-cccc-0123456789ab", title: "t", titleEn: null, status: "review", flow: "web", category: null,
  players: [], festival: null, priority: null, source: null, image: null, reviewReason: null, postSlug: null,
  lockedBy: null, lockedAt: null, attempts: 0, statusChangedAt: null, claims: 0, stampedStatus: null, unknownStatus: null, mediaHiddenEn: null, hideEn: false,
  tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: [], date: null },
  createdAt: "2026-11-30T00:00:00.000Z", lastEditedAt: "2026-11-30T00:00:00.000Z", ...over,
});

describe("buildDigest", () => {
  it("summarises published, review and rejection reasons", () => {
    const lines = buildDigest({
      now: new Date("2026-11-30T12:00:00.000Z"),
      siteUrl: "https://poker-loop.com",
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
      { type: "link", text: "Пост А", url: "https://poker-loop.com/ru/posts/a" },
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
      siteUrl: "https://poker-loop.com",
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
      now: new Date("2026-12-10T12:00:00Z"), siteUrl: "https://poker-loop.com", recent: [], extra: [],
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

describe("last run", () => {
  const base = { siteUrl: "https://poker-loop.com", recent: [], cards: [], extra: [] };
  const runLine = (lastRun: string | null, now = "2026-12-10T12:00:00Z") =>
    buildDigest({ ...base, now: new Date(now), lastRun }).filter((l) => l.text.startsWith("Последний") || l.text.startsWith("Предыдущий")).map((l) => l.text);

  it("parses the JSON value and the old plain ISO value", () => {
    expect(parseLastRun('{"at":"2026-12-10T08:00:00.000Z","status":"ok"}')).toEqual({ at: "2026-12-10T08:00:00.000Z", status: "ok", prev: null });
    expect(parseLastRun("2026-12-10T08:00:00.000Z")).toEqual({ at: "2026-12-10T08:00:00.000Z", status: null, prev: null });
    expect(parseLastRun(null)).toBeNull();
    expect(parseLastRun("garbage")).toBeNull();
    expect(parseLastRun('{"status":"ok"}')).toBeNull();
  });

  it("shows the status of the last run", () => {
    expect(runLine('{"at":"2026-12-10T08:00:00Z","status":"ok"}')).toEqual(["Последний запуск: 10.12.2026 08:00 UTC (ok)"]);
    expect(runLine('{"at":"2026-12-10T08:00:00Z","status":"fail:124"}')).toEqual(["Последний запуск: 10.12.2026 08:00 UTC (fail:124)"]);
    expect(runLine('{"at":"2026-12-10T03:00:00Z","status":"start"}')).toEqual(["Последний запуск: 10.12.2026 03:00 UTC (start — не завершился)"]);
    expect(runLine("2026-12-10T08:00:00Z")).toEqual(["Последний запуск: 10.12.2026 08:00 UTC"]);
    expect(runLine(null)).toEqual(["Последний запуск: нет данных"]);
  });

  it("during a run shows the current start and the previous run's result", () => {
    const v = JSON.stringify({ at: "2026-12-10T11:30:00Z", status: "start", prev: { at: "2026-12-10T06:00:00Z", status: "start" } });
    expect(runLine(v)).toEqual([
      "Последний запуск: 10.12.2026 11:30 UTC (start — идёт сейчас)",
      "Предыдущий запуск: 10.12.2026 06:00 UTC (start — не завершился)",
    ]);
  });
});

describe("lessons log", () => {
  it("parses a JSON array and reports a damaged value", () => {
    expect(parseLessonsLog('["a","b"]')).toEqual({ lessons: ["a", "b"], corrupt: false });
    expect(parseLessonsLog(null)).toEqual({ lessons: [], corrupt: false });
    expect(parseLessonsLog("{oops")).toEqual({ lessons: [], corrupt: true });
    expect(parseLessonsLog('{"a":1}')).toEqual({ lessons: [], corrupt: true });
  });

  it("digest says the log is damaged", () => {
    const lines = buildDigest({ now: new Date("2026-12-10T12:00:00Z"), siteUrl: "x", recent: [], cards: [], extra: [], lessonsCorrupt: true });
    expect(lines).toContainEqual({ type: "text", text: "журнал уроков повреждён (newsroom:lessons-log сброшен)" });
  });

  it("keeps lessons added after the digest read the log", () => {
    expect(lessonsLeft(["a", "b", "c"], ["a", "b"])).toEqual(["c"]);
    expect(lessonsLeft(["a", "b"], ["a", "b"])).toEqual([]);
    // the 50-entry cap rotated the head away: keep what was not shown
    expect(lessonsLeft(["b", "c", "d"], ["a", "b"])).toEqual(["c", "d"]);
    expect(lessonsLeft([], ["a"])).toEqual([]);
  });
});

import fs from "fs";
import os from "os";
import path from "path";
import { readExtraFile } from "./digest";
describe("readExtraFile (notion digest --extra-file)", () => {
  const tag = `${process.pid}-${Date.now()}`;
  const inTmp = `/tmp/nr-test-extra-${tag}.txt`;
  const link = `/tmp/nr-test-link-${tag}.txt`;
  const outside = path.join(fs.mkdtempSync(path.join(os.homedir(), ".nr-extra-test-")), "nr-x.txt");
  fs.writeFileSync(inTmp, " сайт не открылся \n\nновый игрок\n");
  fs.writeFileSync(outside, "secret\n");
  fs.symlinkSync(outside, link);
  afterAll(() => {
    for (const f of [inTmp, link, outside]) fs.rmSync(f, { force: true });
    fs.rmSync(path.dirname(outside), { recursive: true, force: true });
  });

  it("reads the non-empty trimmed lines of a /tmp/nr-* file", () => {
    expect(readExtraFile(inTmp)).toEqual(["сайт не открылся", "новый игрок"]);
    // macOS only: /tmp is a symlink to /private/tmp there; Linux (CI) has no /private
    if (process.platform === "darwin") {
      expect(readExtraFile(`/private${inTmp}`)).toEqual(["сайт не открылся", "новый игрок"]);
    }
  });

  it("refuses any other path, including a /tmp/nr-* symlink pointing elsewhere", () => {
    expect(() => readExtraFile(outside)).toThrow(/\/tmp\/nr-/);
    expect(() => readExtraFile(link)).toThrow(/\/tmp\/nr-/);
    expect(() => readExtraFile("/tmp/../etc/passwd")).toThrow(/\/tmp\/nr-/);
    expect(() => readExtraFile(`/tmp/nr-missing-${tag}.txt`)).toThrow();
  });
});
