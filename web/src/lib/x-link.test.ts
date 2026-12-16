import { describe, expect, it, vi } from "vitest";
import {
  X_LINK_COOKIE,
  authorizeUrl,
  challengeFor,
  decodeLinkCookie,
  encodeLinkCookie,
  exchangeCode,
  linkErrorCode,
  newLinkSecrets,
  publicOrigin,
  fallbackReturn,
  linkReturn,
  returnWith,
  signInPath,
} from "./x-link";

describe("linkReturn", () => {
  it("same-site paths only, else /me", () => {
    expect(linkReturn("/me")).toBe("/me");
    expect(linkReturn("/en/me")).toBe("/en/me");
    expect(linkReturn(null)).toBe("/me");
    expect(linkReturn("")).toBe("/me");
    expect(linkReturn("//evil.com/me")).toBe("/me");
    expect(linkReturn("/\\evil.com")).toBe("/me");
    expect(linkReturn("https://evil.com")).toBe("/me");
    expect(linkReturn("me")).toBe("/me");
    expect(linkReturn("/\t/evil.com")).toBe("/me");
    expect(linkReturn("/\n/evil.com")).toBe("/me");
    expect(linkReturn("/\t\\evil.com")).toBe("/me");
    expect(linkReturn(decodeURIComponent("/%09/evil.com"))).toBe("/me");
  });
});

describe("fallbackReturn", () => {
  const origin = "https://poker-loop.com";
  it("/me in the NEXT_LOCALE or our Referer's language, else unprefixed /me", () => {
    expect(fallbackReturn("https://poker-loop.com/en/me", undefined, origin)).toBe("/en/me");
    expect(fallbackReturn(null, "en", origin)).toBe("/en/me");
    expect(fallbackReturn("https://poker-loop.com/me", "ru", origin)).toBe("/ru/me");
    expect(fallbackReturn("https://poker-loop.com/ru/players", undefined, origin)).toBe("/ru/me");
    expect(fallbackReturn("https://poker-loop.com/players", undefined, origin)).toBe("/me");
    expect(fallbackReturn("https://x.com/en/i/oauth2", undefined, origin)).toBe("/me");
    expect(fallbackReturn("junk", undefined, origin)).toBe("/me");
    expect(fallbackReturn(null, undefined, origin)).toBe("/me");
  });
});

describe("returnWith", () => {
  it("adds the param, keeping an existing query", () => {
    expect(returnWith("/me", "linked", "x")).toBe("/me?linked=x");
    expect(returnWith("/en/me?a=1", "link_error", "account_taken")).toBe("/en/me?a=1&link_error=account_taken");
  });
});

describe("signInPath", () => {
  it("the sign-in page in the return path's locale, coming back to it", () => {
    expect(signInPath("/me")).toBe("/sign-in?callbackUrl=%2Fme");
    expect(signInPath("/en/me")).toBe("/en/sign-in?callbackUrl=%2Fen%2Fme");
    expect(signInPath("/en")).toBe("/en/sign-in?callbackUrl=%2Fen");
    expect(signInPath("/entries")).toBe("/sign-in?callbackUrl=%2Fentries");
  });
});

describe("PKCE", () => {
  it("S256 challenge = base64url(sha256(verifier)), no padding", async () => {
    const verifier = "dBjftJeZ4CVP-mA3wQ6Ar2dJm7S-7PklmD_7VG7sJE";
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    const expected = btoa(String.fromCharCode(...digest)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(challengeFor(verifier)).toBe(expected);
    expect(challengeFor(verifier)).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("fresh secrets are url-safe and differ each time", () => {
    const a = newLinkSecrets();
    const b = newLinkSecrets();
    expect(a.verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a.state).not.toBe(b.state);
    expect(a.verifier).not.toBe(b.verifier);
  });
});

describe("authorizeUrl", () => {
  it("X OAuth 2.0 authorize with PKCE S256", () => {
    const u = new URL(authorizeUrl({ clientId: "cid", redirectUri: "https://site/api/link/x/callback", state: "st", challenge: "ch" }));
    expect(u.origin + u.pathname).toBe("https://x.com/i/oauth2/authorize");
    expect(Object.fromEntries(u.searchParams)).toEqual({
      response_type: "code",
      client_id: "cid",
      redirect_uri: "https://site/api/link/x/callback",
      scope: "users.read tweet.read",
      state: "st",
      code_challenge: "ch",
      code_challenge_method: "S256",
    });
  });
});

describe("link cookie", () => {
  it("round-trips; the return path is re-checked; junk → null", () => {
    expect(X_LINK_COOKIE).toBe("x_link");
    const raw = encodeLinkCookie({ state: "s", verifier: "v", ret: "/en/me" });
    expect(decodeLinkCookie(raw)).toEqual({ state: "s", verifier: "v", ret: "/en/me" });
    expect(decodeLinkCookie(encodeLinkCookie({ state: "s", verifier: "v", ret: "/\t/evil.com" }))).toEqual({ state: "s", verifier: "v", ret: "/me" });
    expect(decodeLinkCookie(undefined)).toBeNull();
    expect(decodeLinkCookie("garbage")).toBeNull();
    expect(decodeLinkCookie(Buffer.from(JSON.stringify({ state: 1 })).toString("base64url"))).toBeNull();
  });
});

describe("publicOrigin", () => {
  it("AUTH_URL, else NEXTAUTH_URL (origin only), else the request's", () => {
    expect(publicOrigin({ AUTH_URL: "https://site.ru/api/auth" }, "http://0.0.0.0:3000")).toBe("https://site.ru");
    expect(publicOrigin({ NEXTAUTH_URL: "https://b.ru/" }, "http://0.0.0.0:3000")).toBe("https://b.ru");
    expect(publicOrigin({}, "http://localhost:3000")).toBe("http://localhost:3000");
    expect(publicOrigin({ AUTH_URL: "not a url" }, "http://localhost:3000")).toBe("http://localhost:3000");
  });
});

describe("linkErrorCode", () => {
  it("consent denied → cancelled; other X errors → x_failed", () => {
    expect(linkErrorCode("access_denied")).toBe("cancelled");
    expect(linkErrorCode("invalid_request")).toBe("x_failed");
  });
});

describe("exchangeCode", () => {
  const args = { code: "c", verifier: "v", redirectUri: "https://site/cb", clientId: "id", clientSecret: "secret" };

  it("posts the code with Basic auth and returns the access token", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ access_token: "tok", token_type: "bearer" })));
    expect(await exchangeCode(args, f)).toBe("tok");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.x.com/2/oauth2/token");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Basic ${Buffer.from("id:secret").toString("base64")}`);
    expect(headers["Content-Type"]).toBe("application/x-www-form-urlencoded");
    expect(Object.fromEntries(new URLSearchParams(init.body as string))).toEqual({
      grant_type: "authorization_code",
      code: "c",
      redirect_uri: "https://site/cb",
      code_verifier: "v",
      client_id: "id",
    });
  });

  it("null on an error status, no token or a network failure", async () => {
    expect(await exchangeCode(args, vi.fn(async () => new Response("{}", { status: 400 })))).toBeNull();
    expect(await exchangeCode(args, vi.fn(async () => new Response("{}")))).toBeNull();
    expect(await exchangeCode(args, vi.fn(async () => Promise.reject(new Error("down"))))).toBeNull();
  });
});
