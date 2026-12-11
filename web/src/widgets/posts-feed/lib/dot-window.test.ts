import { describe, expect, it } from "vitest";
import { dotWindow, MAX_DOTS } from "./dot-window";

describe("dotWindow", () => {
  it("shows every dot of a short list", () => expect(dotWindow(4, 2)).toEqual([0, 1, 2, 3]));
  it("centres the window on the current slide", () => expect(dotWindow(20, 10)).toEqual([7, 8, 9, 10, 11, 12, 13]));
  it("clamps at both ends", () => {
    expect(dotWindow(20, 0)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(dotWindow(20, 19)).toHaveLength(MAX_DOTS);
    expect(dotWindow(20, 19).at(-1)).toBe(19);
  });
});
