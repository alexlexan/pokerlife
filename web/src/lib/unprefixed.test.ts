import { describe, expect, it } from "vitest";
import { permanentPath } from "./unprefixed";

describe("permanentPath", () => {
  it("sends an unprefixed page to its English URL", () => {
    expect(permanentPath("/learn/omaha-hi-lo")).toBe("/en/learn/omaha-hi-lo");
    expect(permanentPath("/players")).toBe("/en/players");
    expect(permanentPath("/rules")).toBe("/en/rules");
  });
  it("leaves the root and invite links to language detection", () => {
    expect(permanentPath("/")).toBeNull();
    expect(permanentPath("/r/k7f3m2ab")).toBeNull();
  });
  it("leaves prefixed URLs alone", () => {
    for (const p of ["/en", "/ru", "/ru/learn/omaha", "/EN/players"]) expect(permanentPath(p)).toBeNull();
  });
});
