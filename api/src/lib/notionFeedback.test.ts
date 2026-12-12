import { describe, it, expect, vi, beforeEach } from "vitest";
import { buildFeedbackPage, createFeedbackPage, feedbackTitle, resetNotionFeedbackWarning, type FeedbackForNotion } from "./notionFeedback";

const fb = (over: Partial<FeedbackForNotion> = {}): FeedbackForNotion => ({
  id: "fb1", kind: "PARTNER", status: "NEW", text: "Проводим Baltic Poker Festival\nхотим анонс", contact: "@baltic_poker",
  name: "Станислав", company: "Baltic Poker Festival", interest: ["series", "streams"], pageUrl: "https://pokerlife.ru/ru/partners",
  userAgent: "Chrome 142 · macOS", viewport: "1440x900", screenshotUrl: null, createdAt: new Date("2026-12-02T10:00:00Z"), user: null,
  ...over,
});

describe("buildFeedbackPage", () => {
  it("maps every field to the database's properties; empty ones are left out", () => {
    const page = buildFeedbackPage(fb(), "db-1");
    expect(page.parent).toEqual({ database_id: "db-1" });
    const p = page.properties as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(p.Name.title[0].text.content).toBe("Проводим Baltic Poker Festival");
    expect(p["Тип"]).toEqual({ select: { name: "Партнёр" } });
    expect(p["Статус"]).toEqual({ select: { name: "Новое" } });
    expect(p["Контакт"].rich_text[0].text.content).toBe("@baltic_poker");
    expect(p["Имя"].rich_text[0].text.content).toBe("Станислав");
    expect(p["Компания"].rich_text[0].text.content).toBe("Baltic Poker Festival");
    expect(p["Интерес"].rich_text[0].text.content).toBe("Серия, Стримы");
    expect(p["Страница"]).toEqual({ url: "https://pokerlife.ru/ru/partners" });
    expect(p["Браузер"].rich_text[0].text.content).toBe("Chrome 142 · macOS · 1440x900");
    expect(p["Создано"]).toEqual({ date: { start: "2026-12-02T10:00:00.000Z" } });
    expect(p).not.toHaveProperty("Пользователь");
    expect(p).not.toHaveProperty("Скриншот");
    expect(page.children).toEqual([
      { object: "block", type: "paragraph", paragraph: { rich_text: [{ type: "text", text: { content: "Проводим Baltic Poker Festival\nхотим анонс" } }] } },
    ]);
  });

  it("splits a long text into 2000-char paragraphs and shows the screenshot as an image block", () => {
    const shot = "https://life-ynoig.cdn.europe.novps.app/assets/feedback/a.png";
    const page = buildFeedbackPage(fb({ kind: "BUG", text: "x".repeat(4000), screenshotUrl: shot, user: { email: "a@b.c", name: null } }), "db");
    const p = page.properties as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(p["Тип"].select.name).toBe("Баг");
    expect(p["Скриншот"]).toEqual({ url: shot });
    expect(p["Пользователь"].rich_text[0].text.content).toBe("a@b.c");
    expect(page.children).toHaveLength(3);
    expect(page.children[2]).toEqual({ object: "block", type: "image", image: { type: "external", external: { url: shot } } });
  });

  it("user without an email (Telegram-only): just the name; neither → no property", () => {
    const named = buildFeedbackPage(fb({ user: { email: null, name: "Ann" } }), "db").properties as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(named["Пользователь"].rich_text[0].text.content).toBe("Ann");
    const both = buildFeedbackPage(fb({ user: { email: "a@b.c", name: "Ann" } }), "db").properties as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(both["Пользователь"].rich_text[0].text.content).toBe("Ann <a@b.c>");
    expect(buildFeedbackPage(fb({ user: { email: null, name: null } }), "db").properties).not.toHaveProperty("Пользователь");
  });

  it("title: the first non-empty line, cut to ~80 characters", () => {
    expect(feedbackTitle("\n  first line  \nsecond")).toBe("first line");
    const t = feedbackTitle("я".repeat(200));
    expect(t.length).toBe(80);
    expect(t.endsWith("…")).toBe(true);
  });
});

describe("createFeedbackPage", () => {
  beforeEach(() => resetNotionFeedbackWarning());

  it("unset env → null without calling fetch", async () => {
    const f = vi.fn();
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await createFeedbackPage(fb(), { env: {}, fetchImpl: f })).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });

  it("POSTs /v1/pages with the token and Notion-Version, returns the page id", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ id: "page-9" }), { status: 200 }));
    const id = await createFeedbackPage(fb(), { env: { NOTION_TOKEN: "secret_t", NOTION_FEEDBACK_DB_ID: "db-1" }, fetchImpl: f as unknown as typeof fetch });
    expect(id).toBe("page-9");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.notion.com/v1/pages");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ Authorization: "Bearer secret_t", "Notion-Version": "2022-06-28" });
    expect(JSON.parse(String(init.body)).parent).toEqual({ database_id: "db-1" });
  });

  it("a Notion error → null (logged), never throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const f = vi.fn(async () => new Response(JSON.stringify({ message: "Could not find database" }), { status: 404 }));
    expect(await createFeedbackPage(fb(), { env: { NOTION_TOKEN: "t", NOTION_FEEDBACK_DB_ID: "d" }, fetchImpl: f as unknown as typeof fetch })).toBeNull();
  });
});
