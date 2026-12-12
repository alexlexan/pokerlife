import { describe, expect, it, vi } from "vitest";
import { fetchTelegramBotId } from "./telegram-config";

const res = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

describe("fetchTelegramBotId", () => {
  it("reads the bot id from the API, cached for 5 minutes", async () => {
    const f = res({ botId: "123456" });
    expect(await fetchTelegramBotId("http://api", f)).toBe("123456");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit & { next?: { revalidate?: number } }];
    expect(url).toBe("http://api/auth/telegram/config");
    expect(init.next?.revalidate).toBe(300);
  });

  it("null when Telegram is off, the id is not numeric, or the API fails", async () => {
    expect(await fetchTelegramBotId("http://api", res({ botId: null }))).toBeNull();
    expect(await fetchTelegramBotId("http://api", res({ botId: "12ab" }))).toBeNull();
    expect(await fetchTelegramBotId("http://api", res({}, 404))).toBeNull();
    expect(await fetchTelegramBotId("http://api", vi.fn(async () => Promise.reject(new Error("down"))))).toBeNull();
  });
});
