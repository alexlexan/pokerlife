// Channels: Telegram sendMessage (403 → blocked) and web-push (404/410 → the subscription is gone).
import { describe, it, expect, vi, afterEach } from "vitest";
import { sendTelegram, setTelegramFetch, telegramText } from "./telegram";
import { sendPush, setPushSender, type PushSender } from "./push";

const n = { title: "🔴 <Lex> в эфире", body: "Turbo & co", url: "https://poker-loop.com/streams/x" };

afterEach(() => {
  setTelegramFetch(null);
  setPushSender(null);
  vi.restoreAllMocks();
});

describe("telegram", () => {
  it("HTML text: bold title, body, link; names escaped", () => {
    expect(telegramText(n)).toBe("<b>🔴 &lt;Lex&gt; в эфире</b>\nTurbo &amp; co\n\nhttps://poker-loop.com/streams/x");
    expect(telegramText({ ...n, body: null })).toBe("<b>🔴 &lt;Lex&gt; в эфире</b>\n\nhttps://poker-loop.com/streams/x");
  });

  it("posts sendMessage to the user's chat", async () => {
    const f = vi.fn(async (..._a: unknown[]) => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    setTelegramFetch(f as unknown as typeof fetch);
    expect(await sendTelegram("BOT", "777", n)).toBe("ok");
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.telegram.org/botBOT/sendMessage");
    expect(JSON.parse(init.body as string)).toEqual({
      chat_id: "777", text: telegramText(n), parse_mode: "HTML", link_preview_options: { is_disabled: false, url: n.url },
    });
  });

  it("403 (blocked) and 400 chat not found → blocked; 429/500/network → error", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const reply = (status: number, description = "") => async () => new Response(JSON.stringify({ ok: false, description }), { status });
    setTelegramFetch(reply(403, "Forbidden: bot was blocked by the user") as unknown as typeof fetch);
    expect(await sendTelegram("BOT", "1", n)).toBe("blocked");
    setTelegramFetch(reply(400, "Bad Request: chat not found") as unknown as typeof fetch);
    expect(await sendTelegram("BOT", "1", n)).toBe("blocked");
    setTelegramFetch(reply(429, "Too Many Requests") as unknown as typeof fetch);
    expect(await sendTelegram("BOT", "1", n)).toBe("error");
    setTelegramFetch((async () => { throw new Error("ECONNRESET"); }) as unknown as typeof fetch);
    expect(await sendTelegram("BOT", "1", n)).toBe("error");
  });
});

describe("push", () => {
  const vapid = { publicKey: "pub", privateKey: "priv", subject: "mailto:a@b.c" };
  const sub = (id: string) => ({ id, endpoint: `https://fcm.googleapis.com/fcm/send/${id}`, p256dh: "k", auth: "a" });

  it("sends the JSON payload to every device with the VAPID details; only 404/410 devices are gone, other errors fail with the push service's answer", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const calls: unknown[][] = [];
    const sender: PushSender = {
      sendNotification: async (...args) => {
        calls.push(args);
        const id = (args[0] as { endpoint: string }).endpoint.split("/").pop();
        if (id === "gone") throw Object.assign(new Error("Gone"), { statusCode: 410 });
        if (id === "missing") throw Object.assign(new Error("Not found"), { statusCode: 404 });
        if (id === "bad") throw Object.assign(new Error("Bad"), { statusCode: 400 });
        if (id === "denied") throw Object.assign(new Error("Received unexpected response code"), { statusCode: 403, body: "the key in the authorization header does not correspond to the sender ID" });
        if (id === "big") throw Object.assign(new Error("Too large"), { statusCode: 413 });
        if (id === "flaky") throw Object.assign(new Error("Server"), { statusCode: 500 });
        return { statusCode: 201 };
      },
    };
    setPushSender(sender);
    const r = await sendPush([sub("ok"), sub("gone"), sub("missing"), sub("bad"), sub("denied"), sub("big"), sub("flaky")], n, vapid);
    expect(r).toEqual({ sent: 1, gone: ["gone", "missing"], failed: 4, error: "400: Bad" });
    expect(calls[0][0]).toEqual({ endpoint: "https://fcm.googleapis.com/fcm/send/ok", keys: { p256dh: "k", auth: "a" } });
    expect(JSON.parse(calls[0][1] as string)).toEqual({ title: n.title, body: n.body, url: n.url });
    expect(calls[0][2]).toMatchObject({ vapidDetails: vapid, timeout: 10_000 });
  });

  it("a device outside the browsers' push hosts (saved under the old, broader list) is never called and reported gone", async () => {
    const calls: string[] = [];
    setPushSender({ sendNotification: async (s) => { calls.push(s.endpoint); return {}; } });
    const r = await sendPush([
      { id: "old", endpoint: "https://storage.googleapis.com/x", p256dh: "k", auth: "a" },
      { id: "aws", endpoint: "https://evil.mozaws.net/x", p256dh: "k", auth: "a" },
      sub("ok"),
    ], n, vapid);
    expect(r).toEqual({ sent: 1, gone: ["old", "aws"], failed: 0 });
    expect(calls).toEqual(["https://fcm.googleapis.com/fcm/send/ok"]);
  });

  it("keeps the first failure's status and the push service's body (not the generic message) for the test send", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    setPushSender({
      sendNotification: async () => {
        throw Object.assign(new Error("Received unexpected response code"), { statusCode: 403, body: "  invalid JWT\n provided " });
      },
    });
    expect(await sendPush([sub("a")], n, vapid)).toEqual({ sent: 0, gone: [], failed: 1, error: "403: invalid JWT provided" });
    setPushSender({ sendNotification: async () => { throw new Error("socket hang up"); } });
    expect(await sendPush([sub("a")], n, vapid)).toEqual({ sent: 0, gone: [], failed: 1, error: "error: socket hang up" });
  });
});
