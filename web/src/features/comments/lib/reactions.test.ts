import { describe, expect, it } from "vitest";
import type { CommentReaction } from "@/types/api";
import { COMMENT_EMOJI, setReaction } from "./reactions";

const heart = (count: number, mine: boolean): CommentReaction => ({ emoji: "❤️", count, mine });

describe("setReaction", () => {
  it("on: adds my reaction when nobody has put it yet", () => {
    expect(setReaction([], "❤️", true)).toEqual([heart(1, true)]);
  });

  it("on: joins others' reaction: +1 and mine", () => {
    expect(setReaction([heart(3, false)], "❤️", true)).toEqual([heart(4, true)]);
  });

  it("off: takes my reaction back: -1 and not mine", () => {
    expect(setReaction([heart(4, true)], "❤️", false)).toEqual([heart(3, false)]);
  });

  it("off: drops the entry when the count reaches 0", () => {
    expect(setReaction([heart(1, true)], "❤️", false)).toEqual([]);
  });

  it("is idempotent: on when already mine, off when not mine change nothing", () => {
    expect(setReaction([heart(4, true)], "❤️", true)).toEqual([heart(4, true)]);
    expect(setReaction([heart(3, false)], "❤️", false)).toEqual([heart(3, false)]);
    expect(setReaction([], "❤️", false)).toEqual([]);
  });

  it("does not mutate the input", () => {
    const input = [heart(2, false)];
    setReaction(input, "❤️", true);
    expect(input).toEqual([heart(2, false)]);
  });
});

describe("COMMENT_EMOJI", () => {
  it("allows ❤️", () => {
    expect(COMMENT_EMOJI).toContain("❤️");
  });
});
