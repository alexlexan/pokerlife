import { describe, it, expect, beforeEach, vi } from "vitest";
import jwt from "jsonwebtoken";
import { verifyApiToken, apiJwtSecret, API_TOKEN_ISSUER, API_TOKEN_AUDIENCE, resetApiJwtWarning, warnIfWeakApiJwtSecret } from "./apiToken";

const sign = (secret: string, opts: jwt.SignOptions = { issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE }) =>
  jwt.sign({ email: "a@b.c", name: "A", picture: null }, secret, { algorithm: "HS256", subject: "g-1", expiresIn: "1h", ...opts });

describe("apiJwtSecret", () => {
  beforeEach(() => {
    process.env.NEXTAUTH_SECRET = "nextauth-secret";
    delete process.env.API_JWT_SECRET;
    resetApiJwtWarning();
  });

  it("uses API_JWT_SECRET when set", () => {
    process.env.API_JWT_SECRET = "api-secret";
    expect(apiJwtSecret()).toBe("api-secret");
  });

  it("falls back to NEXTAUTH_SECRET with a single warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(apiJwtSecret()).toBe("nextauth-secret");
    expect(apiJwtSecret()).toBe("nextauth-secret");
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0][0])).not.toContain("nextauth-secret");
    warn.mockRestore();
  });
});

describe("verifyApiToken", () => {
  beforeEach(() => {
    process.env.API_JWT_SECRET = "api-secret";
    resetApiJwtWarning();
  });

  it("accepts a token signed with API_JWT_SECRET and the expected iss/aud", () => {
    expect(verifyApiToken(sign("api-secret"))).toEqual({
      sub: "g-1", provider: "google", email: "a@b.c", name: "A", picture: null, username: null,
    });
  });

  it("reads the provider and the Telegram username; no provider means google, an unknown one is invalid", () => {
    const tg = jwt.sign({ provider: "telegram", name: "Ann", picture: "https://t.me/a.jpg", username: "annlee" }, "api-secret", {
      algorithm: "HS256", subject: "777000", expiresIn: "1h", issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE,
    });
    expect(verifyApiToken(tg)).toEqual({
      sub: "777000", provider: "telegram", email: null, name: "Ann", picture: "https://t.me/a.jpg", username: "annlee",
    });
    const odd = jwt.sign({ provider: "github" }, "api-secret", {
      algorithm: "HS256", subject: "g-2", expiresIn: "1h", issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE,
    });
    expect(verifyApiToken(odd)).toBe("invalid");
    const none = jwt.sign({}, "api-secret", {
      algorithm: "HS256", subject: "g-3", expiresIn: "1h", issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE,
    });
    expect(verifyApiToken(none)).toMatchObject({ sub: "g-3", provider: "google" });
  });

  it("rejects a token signed with another secret", () => {
    expect(verifyApiToken(sign("nextauth-secret"))).toBe("invalid");
  });

  it("rejects a wrong issuer or audience", () => {
    expect(verifyApiToken(sign("api-secret", { issuer: "evil", audience: API_TOKEN_AUDIENCE }))).toBe("invalid");
    expect(verifyApiToken(sign("api-secret", { issuer: API_TOKEN_ISSUER, audience: "other" }))).toBe("invalid");
    expect(verifyApiToken(sign("api-secret", {}))).toBe("invalid");
  });

  it("rejects garbage", () => {
    expect(verifyApiToken("not.a.jwt")).toBe("invalid");
  });
});

describe("warnIfWeakApiJwtSecret", () => {
  beforeEach(() => {
    delete process.env.API_JWT_SECRET;
    resetApiJwtWarning();
  });

  it("warns about a short secret without printing it", () => {
    process.env.API_JWT_SECRET = "short-secret-value";
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(warnIfWeakApiJwtSecret()).toBe(true);
    expect(warn).toHaveBeenCalledOnce();
    const msg = String(warn.mock.calls[0][0]);
    expect(msg).toContain("API_JWT_SECRET");
    expect(msg).toContain("18 bytes");
    expect(msg).not.toContain("short-secret-value");
    warn.mockRestore();
  });

  it("names NEXTAUTH_SECRET when it is the effective (fallback) secret", () => {
    process.env.NEXTAUTH_SECRET = "nextauth-secret";
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(warnIfWeakApiJwtSecret()).toBe(true);
    expect(String(warn.mock.calls.at(-1)?.[0])).toContain("NEXTAUTH_SECRET is 15 bytes");
    warn.mockRestore();
  });

  it("stays quiet for a 32-byte secret", () => {
    process.env.API_JWT_SECRET = "x".repeat(32);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(warnIfWeakApiJwtSecret()).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
