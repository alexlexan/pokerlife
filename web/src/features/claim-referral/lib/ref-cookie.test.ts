import { describe, it, expect } from "vitest";
import { REF_COOKIE, readRefCookie, refCode } from "./ref-cookie";

describe("ref cookie", () => {
  it("accepts only code-shaped values", () => {
    expect(refCode("K7F3M2AB")).toBe("k7f3m2ab");
    expect(refCode("x")).toBeNull();
    expect(refCode("<script>")).toBeNull();
  });
  it("reads the value from document.cookie text", () => {
    expect(readRefCookie(`a=1; ${REF_COOKIE}=k7f3m2ab; b=2`)).toBe("k7f3m2ab");
    expect(readRefCookie("a=1")).toBeNull();
  });
});
