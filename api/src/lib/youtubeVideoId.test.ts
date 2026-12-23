import { describe, expect, it } from "vitest";
import { youtubeVideoId } from "./youtubeVideoId";

describe("youtubeVideoId", () => {
  it("takes an id and every usual link form", () => {
    for (const v of [
      "SnRx2ENI1kg",
      "https://www.youtube.com/watch?v=SnRx2ENI1kg&t=30s",
      "https://m.youtube.com/watch?v=SnRx2ENI1kg",
      "https://youtu.be/SnRx2ENI1kg?si=abc",
      "https://youtube.com/shorts/SnRx2ENI1kg",
      "https://www.youtube.com/live/SnRx2ENI1kg",
    ]) expect(youtubeVideoId(v)).toBe("SnRx2ENI1kg");
  });

  it("refuses channels, other sites and garbage", () => {
    for (const v of ["", "abc", "https://www.youtube.com/@pokerloop", "https://www.youtube.com/", "https://evil.com/watch?v=SnRx2ENI1kg", "https://youtu.be/short"])
      expect(youtubeVideoId(v)).toBeNull();
  });
});
