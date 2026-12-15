import { describe, expect, it } from "vitest";
import { safePath } from "./safe-path";

describe("safePath", () => {
  it("keeps same-site paths with query and hash", () => {
    expect(safePath("/me", "/")).toBe("/me");
    expect(safePath("/en/posts/a?x=1#c", "/")).toBe("/en/posts/a?x=1#c");
    expect(safePath("/", "/me")).toBe("/");
  });

  it("anything that could leave the site → the fallback", () => {
    for (const raw of [
      "//evil.com",
      "https://evil.com",
      "/\\evil.com",
      "/\t/evil.com",
      "/\n/evil.com",
      "/\t\\evil.com",
      "/\r//evil.com",
      "/\u0000/evil.com",
      "/\u007f/evil.com",
      "javascript:alert(1)",
      "me",
      "",
    ]) {
      expect(safePath(raw, "/fallback"), JSON.stringify(raw)).toBe("/fallback");
    }
    expect(safePath(null, "/me")).toBe("/me");
    expect(safePath(undefined, "/me")).toBe("/me");
  });

  it("a percent-encoded control char stays encoded inside the path (no new host)", () => {
    expect(safePath("/%09/evil.com", "/")).toBe("/%09/evil.com");
    expect(new URL(safePath("/%09/evil.com", "/"), "https://poker-loop.com").host).toBe("poker-loop.com");
  });

  it("an already-decoded %09 (a real tab) is rejected", () => {
    expect(safePath(decodeURIComponent("/%09/evil.com"), "/")).toBe("/");
  });

  it("the first of several values", () => {
    expect(safePath(["/me", "/x"], "/")).toBe("/me");
  });
});
