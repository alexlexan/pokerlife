import { describe, expect, it } from "vitest";
import { signInHref } from "./sign-in";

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
    expect(signInHref("/sign-in", "?callbackUrl=%2F%09%2Fevil.com")).toBe("/sign-in?callbackUrl=%2F");
  });
});
