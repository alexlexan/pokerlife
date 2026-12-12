import { describe, expect, it, vi } from "vitest";
import { telegramAuthorize, telegramFields, visitorIp } from "./telegram-auth";

const widget = {
  id: "42",
  first_name: "Ann",
  username: "ann",
  photo_url: "https://t.me/i/ann.jpg",
  auth_date: "1765000000",
  hash: "a".repeat(64),
};

describe("telegramFields", () => {
  it("adds nothing: a missing last_name stays missing (the hash covers exactly the sent fields)", () => {
    expect("last_name" in telegramFields(widget)).toBe(false);
  });

  it("drops NextAuth's own fields and non-string values", () => {
    expect(telegramFields({ ...widget, csrfToken: "x", callbackUrl: "/me", redirect: "false", redirectTo: "/", n: 5 })).toEqual(widget);
  });
});

describe("visitorIp", () => {
  it("only x-real-ip (set by our proxy); x-forwarded-for is client-controlled and ignored", () => {
    // the ingress appended 5.6.7.8; what the client wrote (6.6.6.6, its own x-real-ip) is ignored
    expect(visitorIp(new Headers({ "x-real-ip": "6.6.6.6", "x-forwarded-for": "6.6.6.6, 5.6.7.8" }))).toBe("5.6.7.8");
    expect(visitorIp(new Headers({ "x-forwarded-for": "5.6.7.8, 10.0.0.1, 100.64.3.2" }))).toBe("5.6.7.8");
    expect(visitorIp(new Headers({ "x-real-ip": " 1.2.3.4 " }))).toBe("1.2.3.4");
    expect(visitorIp(new Headers())).toBeNull();
  });
});

describe("telegramAuthorize", () => {
  const ok = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

  it("posts the widget fields with the visitor's IP and returns the user", async () => {
    const f = ok({ id: "42", name: "Ann", username: "ann", photoUrl: "https://t.me/i/ann.jpg" });
    const user = await telegramAuthorize({ ...widget, csrfToken: "x" }, "9.9.9.9", "http://api", f);
    expect(user).toEqual({ id: "42", name: "Ann", image: "https://t.me/i/ann.jpg", username: "ann" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api/auth/telegram");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(widget);
    expect((init.headers as Record<string, string>)["X-Real-IP"]).toBe("9.9.9.9");
  });

  it("no IP header when the IP is unknown", async () => {
    const f = ok({ id: "42", name: "Ann", username: null, photoUrl: null });
    expect(await telegramAuthorize(widget, null, "http://api", f)).toEqual({ id: "42", name: "Ann", image: null, username: null });
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)["X-Real-IP"]).toBeUndefined();
  });

  it("the user id comes from the API's answer, not from the posted fields", async () => {
    const f = ok({ id: "777", name: "Ann", username: null, photoUrl: null });
    expect((await telegramAuthorize(widget, null, "http://api", f))?.id).toBe("777");
  });

  it("null on an API error, a bad body or a network failure", async () => {
    expect(await telegramAuthorize(widget, null, "http://api", ok({ error: "invalid_telegram" }, 401))).toBeNull();
    expect(await telegramAuthorize(widget, null, "http://api", ok({ name: "no id" }))).toBeNull();
    const boom = vi.fn(async () => {
      throw new Error("down");
    });
    expect(await telegramAuthorize(widget, null, "http://api", boom)).toBeNull();
  });

  it("null without a hash or id (no request)", async () => {
    const f = ok({});
    expect(await telegramAuthorize({ first_name: "Ann" }, null, "http://api", f)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});
