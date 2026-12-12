import { describe, expect, it } from "vitest";
import { safeCallbackUrl, signInHref } from "./sign-in";

describe("signInHref", () => {
  it("the sign-in page in the current locale, coming back to the current page", () => {
    expect(signInHref("/players/ivan", "?tab=results")).toBe("/sign-in?callbackUrl=%2Fplayers%2Fivan%3Ftab%3Dresults");
    expect(signInHref("/en/predictions", "")).toBe("/en/sign-in?callbackUrl=%2Fen%2Fpredictions");
    expect(signInHref("/en", "")).toBe("/en/sign-in?callbackUrl=%2Fen");
    expect(signInHref("/", "")).toBe("/sign-in?callbackUrl=%2F");
    expect(signInHref("/entries", "")).toBe("/sign-in?callbackUrl=%2Fentries");
  });

  it("from the sign-in page itself keeps its callbackUrl (no loop)", () => {
    expect(signInHref("/en/sign-in", "?callbackUrl=%2Fen%2Fme")).toBe("/en/sign-in?callbackUrl=%2Fen%2Fme");
    expect(signInHref("/sign-in", "")).toBe("/sign-in?callbackUrl=%2F");
  });
});

describe("safeCallbackUrl", () => {
  it("same-site paths only, else /", () => {
    expect(safeCallbackUrl("/me")).toBe("/me");
    expect(safeCallbackUrl("/en/posts/a?x=1")).toBe("/en/posts/a?x=1");
    expect(safeCallbackUrl(undefined)).toBe("/");
    expect(safeCallbackUrl("")).toBe("/");
    expect(safeCallbackUrl("//evil.com")).toBe("/");
    expect(safeCallbackUrl("/\\evil.com")).toBe("/");
    expect(safeCallbackUrl("https://evil.com/")).toBe("/");
    expect(safeCallbackUrl("javascript:alert(1)")).toBe("/");
    expect(safeCallbackUrl(["/me", "/x"])).toBe("/me");
  });
});
