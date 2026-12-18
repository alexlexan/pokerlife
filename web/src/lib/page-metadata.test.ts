// web/src/lib/page-metadata.test.ts — social images: default card, explicit image, or the route's opengraph-image file.
import { describe, expect, it } from "vitest";
import { pageMetadata } from "./page-metadata";

const base = { locale: "ru" as const, path: "/learn/strategy/positions", title: "T", description: "D" };

describe("pageMetadata images", () => {
  it("default: the locale card, large twitter card", () => {
    const m = pageMetadata(base);
    expect(m.openGraph?.images).toEqual([{ url: "/og/ru.png", width: 1200, height: 630, alt: "T" }]);
    expect(m.twitter).toMatchObject({ card: "summary_large_image", images: ["/og/ru.png"] });
  });
  it("explicit image: summary card", () => {
    const m = pageMetadata({ ...base, image: { url: "/x.png" } });
    expect(m.openGraph?.images).toEqual([{ url: "/x.png", alt: "T" }]);
    expect(m.twitter).toMatchObject({ card: "summary", images: ["/x.png"] });
  });
  it('"file": no images set, so the opengraph-image file wins; large twitter card', () => {
    const m = pageMetadata({ ...base, image: "file" });
    expect(m.openGraph).not.toHaveProperty("images");
    expect(m.twitter).not.toHaveProperty("images");
    expect(m.twitter).toMatchObject({ card: "summary_large_image" });
  });
});
