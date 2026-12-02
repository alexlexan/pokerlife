import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseTags, secretMatches } from "./revalidate-request";

const revalidateTag = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidateTag }));

import { POST } from "@/app/api/revalidate/route";

describe("secretMatches", () => {
  it("accepts only the exact secret", () => {
    expect(secretMatches("s3cret", "s3cret")).toBe(true);
    expect(secretMatches("s3cres", "s3cret")).toBe(false);
    expect(secretMatches("s3cret-longer", "s3cret")).toBe(false);
    expect(secretMatches("", "s3cret")).toBe(false);
    expect(secretMatches(null, "s3cret")).toBe(false);
  });

  it("rejects everything when the secret is not configured", () => {
    expect(secretMatches("", "")).toBe(false);
    expect(secretMatches("x", undefined)).toBe(false);
  });
});

describe("parseTags", () => {
  it("dedupes valid tags", () => {
    expect(parseTags({ tags: ["posts", "post:a", "posts"] })).toEqual(["posts", "post:a"]);
  });

  it("rejects bad shapes", () => {
    for (const body of [null, {}, { tags: [] }, { tags: "posts" }, { tags: ["ok", 1] }, { tags: [""] }, { tags: ["x".repeat(257)] }]) {
      expect(parseTags(body)).toBeNull();
    }
    expect(parseTags({ tags: Array.from({ length: 101 }, (_, i) => `t${i}`) })).toBeNull();
  });
});

describe("POST /api/revalidate", () => {
  const req = (body: unknown, secret?: string) =>
    new Request("http://localhost/api/revalidate", {
      method: "POST",
      headers: { "content-type": "application/json", ...(secret ? { "x-revalidate-secret": secret } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  beforeEach(() => {
    revalidateTag.mockClear();
    vi.stubEnv("REVALIDATE_SECRET", "s3cret");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("401 without or with a wrong secret", async () => {
    expect((await POST(req({ tags: ["posts"] }))).status).toBe(401);
    expect((await POST(req({ tags: ["posts"] }, "nope"))).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("401 when the web has no secret configured", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    expect((await POST(req({ tags: ["posts"] }, ""))).status).toBe(401);
  });

  it("400 on a bad body", async () => {
    expect((await POST(req("not json", "s3cret"))).status).toBe(400);
    expect((await POST(req({ tags: [] }, "s3cret"))).status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("expires every tag immediately", async () => {
    const res = await POST(req({ tags: ["posts", "post:a b"] }, "s3cret"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ revalidated: ["posts", "post:a b"] });
    expect(revalidateTag.mock.calls).toEqual([
      ["posts", { expire: 0 }],
      ["post:a b", { expire: 0 }],
    ]);
  });
});
