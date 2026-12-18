import { describe, expect, it } from "vitest";
import { postMedia, visibleInLocale } from "./post-media";

describe("postMedia", () => {
  const post = { mediaUrls: ["a.jpg", "b.jpg", "v.mp4"], mediaHiddenEn: ["b.jpg"] };
  it("hides the Russian-text images on en only", () => {
    expect(postMedia(post, "en")).toEqual(["a.jpg", "v.mp4"]);
    expect(postMedia(post, "ru")).toEqual(["a.jpg", "b.jpg", "v.mp4"]);
  });
  it("nothing hidden (or an older API without the field) → the media as is", () => {
    expect(postMedia({ mediaUrls: ["a.jpg"] }, "en")).toEqual(["a.jpg"]);
    expect(postMedia({ mediaUrls: ["a.jpg"], mediaHiddenEn: [] }, "en")).toEqual(["a.jpg"]);
  });
  it("every image hidden → none (the post renders as text)", () => {
    expect(postMedia({ mediaUrls: ["a.jpg"], mediaHiddenEn: ["a.jpg"] }, "en")).toEqual([]);
  });
});

describe("visibleInLocale", () => {
  const posts = [{ id: 1, hideEn: true }, { id: 2, hideEn: false }, { id: 3 }];
  it("leaves hideEn posts out on en only", () => {
    expect(visibleInLocale(posts, "en").map((p) => p.id)).toEqual([2, 3]);
    expect(visibleInLocale(posts, "ru")).toHaveLength(3);
  });
});
