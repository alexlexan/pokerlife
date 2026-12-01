import { describe, it, expect } from "vitest";
import { detectLang } from "./lang";

describe("detectLang", () => {
  it("detects Russian", () => expect(detectLang("Сыграл финалку на Triton, $480K")).toBe("ru"));
  it("detects English", () => expect(detectLang("Won the $25K PLO at Triton")).toBe("en"));
  it("defaults to ru for empty or symbol-only text", () => expect(detectLang("🔥🔥 $$$")).toBe("ru"));
});
