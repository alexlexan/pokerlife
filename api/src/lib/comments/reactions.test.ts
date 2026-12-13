import { describe, it, expect } from "vitest";
import { COMMENT_REACTIONS, isCommentEmoji, summarize } from "./reactions";

describe("comment reactions", () => {
  it("allows only the listed emoji", () => {
    expect(COMMENT_REACTIONS).toEqual(["❤️"]);
    expect(isCommentEmoji("❤️")).toBe(true);
    expect(isCommentEmoji("👍")).toBe(false);
    expect(isCommentEmoji(undefined)).toBe(false);
    expect(isCommentEmoji(1)).toBe(false);
  });

  it("summarize: counts per comment with mine, every id present, zero and unknown emoji skipped", () => {
    const map = summarize(
      [
        { commentId: "c1", emoji: "❤️", _count: 3 },
        { commentId: "c2", emoji: "❤️", _count: 0 },
        { commentId: "c2", emoji: "💩", _count: 5 },
      ],
      [{ commentId: "c1", emoji: "❤️" }],
      ["c1", "c2", "c3"],
    );
    expect(map.get("c1")).toEqual([{ emoji: "❤️", count: 3, mine: true }]);
    expect(map.get("c2")).toEqual([]);
    expect(map.get("c3")).toEqual([]);
  });

  it("summarize: mine false when the viewer has not reacted", () => {
    const map = summarize([{ commentId: "c1", emoji: "❤️", _count: 1 }], [], ["c1"]);
    expect(map.get("c1")).toEqual([{ emoji: "❤️", count: 1, mine: false }]);
  });
});
