import { describe, it, expect } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("keeps a theme font size next to a text colour", () => expect(cn("text-13", "text-brand")).toBe("text-13 text-brand"));
  it("later theme font size wins", () => {
    expect(cn("text-xs-plus", "text-15")).toBe("text-15");
    expect(cn("text-sm", "text-2xs")).toBe("text-2xs");
  });
  it("tile radius merges with other radii", () => expect(cn("rounded-tile", "rounded-full")).toBe("rounded-full"));
});
