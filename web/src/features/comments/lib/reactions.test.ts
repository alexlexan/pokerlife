import { describe, expect, it } from "vitest";
import type { CommentReaction } from "@/types/api";
import { COMMENT_EMOJI, toggleReaction } from "./reactions";

const heart = (count: number, mine: boolean): CommentReaction => ({ emoji: "❤️", count, mine });

describe("toggleReaction", () => {
  it("adds my reaction when nobody has put it yet", () => {
    expect(toggleReaction([], "❤️")).toEqual([heart(1, true)]);
  });

  it("joins others' reaction: +1 and mine", () => {
    expect(toggleReaction([heart(3, false)], "❤️")).toEqual([heart(4, true)]);
  });

  it("takes my reaction back: -1 and not mine", () => {
    expect(toggleReaction([heart(4, true)], "❤️")).toEqual([heart(3, false)]);
  });

  it("drops the entry when the count reaches 0", () => {
    expect(toggleReaction([heart(1, true)], "❤️")).toEqual([]);
  });

  it("does not mutate the input", () => {
    const input = [heart(2, false)];
    toggleReaction(input, "❤️");
    expect(input).toEqual([heart(2, false)]);
  });
});

describe("COMMENT_EMOJI", () => {
  it("allows ❤️", () => {
    expect(COMMENT_EMOJI).toContain("❤️");
  });
});
