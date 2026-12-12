import { describe, it, expect, vi, afterEach } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { alertNewOrder, orderAlertMessage } from "./alert";
import { setTelegramFetch, telegramText } from "../notify/telegram";
import { fakePrisma } from "../../../test/fakePrisma";

afterEach(() => { setTelegramFetch(null); vi.unstubAllEnvs(); });

const order = { id: "o1", itemId: "ticket-5", price: 1500, details: "room nick: river_rat", user: { nickname: "river_rat", email: "a@b.c", telegramUsername: "rr" } };

describe("orderAlertMessage", () => {
  it("names the item, the price, the user and the details", () => {
    const m = orderAlertMessage(order);
    expect(m.title).toBe("Новый заказ: Билет или бэкинг $5");
    expect(m.body).toContain("1 500 очков");
    expect(m.body).toContain("river_rat");
    expect(m.body).toContain("@rr");
    expect(m.body).toContain("room nick: river_rat");
    expect(m.body).toContain("nr-admin shop done o1");
  });
  it("escapes HTML in user-supplied details", () => {
    expect(telegramText(orderAlertMessage({ ...order, details: "<b>x</b>" }))).toContain("&lt;b&gt;x&lt;/b&gt;");
  });
});

describe("alertNewOrder", () => {
  it("sends to every admin with Telegram", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:x");
    h.db = fakePrisma({ "shopOrder.findUnique": order, "user.findMany": [{ telegramId: "100" }, { telegramId: "200" }] });
    const sent: string[] = [];
    setTelegramFetch((async (_u: unknown, init?: RequestInit) => { sent.push(JSON.parse(String(init!.body)).chat_id); return new Response("{}"); }) as typeof fetch);
    await alertNewOrder("o1");
    expect(sent).toEqual(["100", "200"]);
  });

  it("does nothing without a bot token", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    const calls: string[] = [];
    h.db = new Proxy({}, { get: (_t, k) => { calls.push(String(k)); return {}; } });
    const fetchSpy = vi.fn();
    setTelegramFetch(fetchSpy as unknown as typeof fetch);
    await expect(alertNewOrder("o1")).resolves.toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it("never throws", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:x");
    h.db = fakePrisma({ "shopOrder.findUnique": () => { throw new Error("db down"); } });
    await expect(alertNewOrder("o1")).resolves.toBeUndefined();
  });
});
