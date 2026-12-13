import { describe, it, expect } from "vitest";
import { tokenAccount } from "./account";

const b64url = (o: unknown) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const jwt = (payload: unknown) => `${b64url({ alg: "HS256" })}.${b64url(payload)}.sig`;

describe("tokenAccount", () => {
  it("provider:sub from the payload", () => {
    expect(tokenAccount(jwt({ sub: "1234567890", provider: "google", name: "Анна" }))).toBe("google:1234567890");
    expect(tokenAccount(jwt({ sub: "42" }))).toBe("user:42");
  });
  it("null for a guest or a bad token", () => {
    expect(tokenAccount(undefined)).toBeNull();
    expect(tokenAccount("nope")).toBeNull();
    expect(tokenAccount("a.!!!.c")).toBeNull();
    expect(tokenAccount(jwt({ name: "x" }))).toBeNull();
  });
});
