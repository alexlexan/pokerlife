import { describe, it, expect } from "vitest";
import { ME_TABS, activeTab } from "./tabs";

describe("me tabs", () => {
  it("starts with the profile tab at /me", () => {
    expect(ME_TABS[0]).toEqual({ id: "profile", href: "/me" });
  });
  it("picks the tab by path (locale prefix already stripped by next-intl)", () => {
    expect(activeTab("/me")).toBe("profile");
    expect(activeTab("/me/unknown")).toBe("profile");
  });
});
