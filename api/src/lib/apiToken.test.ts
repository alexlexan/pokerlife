import { describe, it, expect, beforeEach, vi } from "vitest";
import jwt from "jsonwebtoken";
import { verifyApiToken, apiJwtSecret, API_TOKEN_ISSUER, API_TOKEN_AUDIENCE, resetApiJwtWarning } from "./apiToken";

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
    expect(verifyApiToken(sign("api-secret"))).toEqual({ sub: "g-1", email: "a@b.c", name: "A", picture: null });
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
