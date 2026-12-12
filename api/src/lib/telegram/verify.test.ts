// api/src/lib/telegram/verify.test.ts — Telegram Login Widget check.
import { describe, it, expect } from "vitest";
import { createHash, createHmac } from "crypto";
import { verifyTelegramAuth, telegramBody, telegramName } from "./verify";

const BOT = "123456:test-bot-token";
const NOW = Date.UTC(2026, 11, 12, 12, 0, 0);
const nowSec = Math.floor(NOW / 1000);

/** Signs widget fields the way Telegram does. */
function sign(fields: Record<string, string>, bot = BOT): Record<string, string> {
  const check = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("\n");
  const secret = createHash("sha256").update(bot).digest();
  return { ...fields, hash: createHmac("sha256", secret).update(check).digest("hex") };
}

const base = (o: Record<string, string> = {}) => ({
  id: "777000", first_name: "Ann", last_name: "Lee", username: "annlee", photo_url: "https://t.me/i/userpic/a.jpg",
  auth_date: String(nowSec - 60), ...o,
});

describe("verifyTelegramAuth", () => {
  it("valid data → the user", () => {
    expect(verifyTelegramAuth(sign(base()), BOT, NOW)).toEqual({
      id: "777000", firstName: "Ann", lastName: "Lee", username: "annlee", photoUrl: "https://t.me/i/userpic/a.jpg", authDate: nowSec - 60,
    });
  });

  it("optional fields missing → nulls", () => {
    const u = verifyTelegramAuth(sign({ id: "1", first_name: "Bo", auth_date: String(nowSec) }), BOT, NOW);
    expect(u).toEqual({ id: "1", firstName: "Bo", lastName: null, username: null, photoUrl: null, authDate: nowSec });
  });

  it("a tampered field fails", () => {
    expect(verifyTelegramAuth({ ...sign(base()), username: "evil" }, BOT, NOW)).toBeNull();
  });

  it("a wrong hash or another bot's token fails", () => {
    expect(verifyTelegramAuth({ ...sign(base()), hash: "0".repeat(64) }, BOT, NOW)).toBeNull();
    expect(verifyTelegramAuth({ ...sign(base()), hash: "abc" }, BOT, NOW)).toBeNull();
    expect(verifyTelegramAuth(sign(base(), "other:token"), BOT, NOW)).toBeNull();
  });

  it("older than 24 h fails; up to 24 h passes", () => {
    expect(verifyTelegramAuth(sign(base({ auth_date: String(nowSec - 86_400 - 1) })), BOT, NOW)).toBeNull();
    expect(verifyTelegramAuth(sign(base({ auth_date: String(nowSec - 86_400) })), BOT, NOW)).not.toBeNull();
  });

  it("a shorter max age (linking: 10 min)", () => {
    expect(verifyTelegramAuth(sign(base({ auth_date: String(nowSec - 601) })), BOT, NOW, 600)).toBeNull();
    expect(verifyTelegramAuth(sign(base({ auth_date: String(nowSec - 600) })), BOT, NOW, 600)).not.toBeNull();
  });

  it("more than 5 min in the future fails", () => {
    expect(verifyTelegramAuth(sign(base({ auth_date: String(nowSec + 301) })), BOT, NOW)).toBeNull();
    expect(verifyTelegramAuth(sign(base({ auth_date: String(nowSec + 300) })), BOT, NOW)).not.toBeNull();
  });

  it("missing hash or id fails", () => {
    const { hash: _h, ...noHash } = sign(base());
    expect(verifyTelegramAuth(noHash, BOT, NOW)).toBeNull();
    const { id: _i, ...noId } = base();
    expect(verifyTelegramAuth(sign(noId), BOT, NOW)).toBeNull();
  });

  it("extra unknown fields take part in the check string", () => {
    const signed = sign(base({ allows_write_to_pm: "true" }));
    expect(verifyTelegramAuth(signed, BOT, NOW)).not.toBeNull();
    const { allows_write_to_pm: _a, ...dropped } = signed;
    expect(verifyTelegramAuth(dropped, BOT, NOW)).toBeNull();
    expect(verifyTelegramAuth({ ...sign(base()), allows_write_to_pm: "true" }, BOT, NOW)).toBeNull();
  });

  it("empty bot token never passes", () => {
    expect(verifyTelegramAuth(sign(base(), ""), "", NOW)).toBeNull();
  });
});

describe("telegramBody", () => {
  const hash = "a".repeat(64);

  it("coerces numbers to strings and keeps unknown fields", () => {
    const r = telegramBody.safeParse({ id: 777000, first_name: "Ann", auth_date: nowSec, hash, allows_write_to_pm: true });
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ id: "777000", first_name: "Ann", auth_date: String(nowSec), hash, allows_write_to_pm: "true" });
  });

  it("rejects a non-digit id, a missing first_name, a bad hash", () => {
    expect(telegramBody.safeParse({ id: "abc", first_name: "A", auth_date: "1", hash }).success).toBe(false);
    expect(telegramBody.safeParse({ id: "1", auth_date: "1", hash }).success).toBe(false);
    expect(telegramBody.safeParse({ id: "1", first_name: "A", auth_date: "1", hash: "xyz" }).success).toBe(false);
    expect(telegramBody.safeParse({ id: "1", first_name: "A", auth_date: "x", hash }).success).toBe(false);
  });

  it("rejects nested objects", () => {
    expect(telegramBody.safeParse({ id: "1", first_name: "A", auth_date: "1", hash, x: { a: 1 } }).success).toBe(false);
  });
});

describe("telegramName", () => {
  it("first + last, trimmed; each part clamped to 64 characters", () => {
    expect(telegramName({ firstName: " Ann ", lastName: null })).toBe("Ann");
    expect(telegramName({ firstName: "Ann", lastName: "Lee" })).toBe("Ann Lee");
    const long = telegramName({ firstName: "a".repeat(100), lastName: "b".repeat(100) });
    expect(long).toBe(`${"a".repeat(64)} ${"b".repeat(64)}`.slice(0, 128));
    expect(long.length).toBeLessThanOrEqual(128);
  });
});
