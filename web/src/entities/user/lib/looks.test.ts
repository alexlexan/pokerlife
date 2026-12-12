import { describe, it, expect } from "vitest";
import { FRAME_LOOKS, NICK_LOOKS, OCEAN_LOOKS, lookKind } from "./looks";

const FRAMES = ["frame-felt", "frame-bronze", "frame-silver", "frame-gold", "frame-champion", "frame-neon", "frame-chip", "frame-chip-color",
  "frame-hex", "frame-hex-gold", "frame-hud", "frame-scan", "frame-spade", "frame-heart", "frame-club", "frame-diamond"];
const NICKS = ["nick-pink", "nick-amber", "nick-mint", "nick-ice", "nick-sunset", "nick-felt", "nick-gold", "nick-caps"];
const OCEAN = ["ocean-shrimp", "ocean-fish", "ocean-crab", "ocean-starfish", "ocean-jellyfish", "ocean-turtle", "ocean-octopus", "ocean-dolphin", "ocean-whale", "ocean-shark"];

describe("looks", () => {
  it("covers every catalog cosmetic (API lib/shop/catalog.ts)", () => {
    expect(Object.keys(FRAME_LOOKS)).toEqual(FRAMES);
    expect(Object.keys(NICK_LOOKS)).toEqual(NICKS);
    expect(Object.keys(OCEAN_LOOKS)).toEqual(OCEAN);
  });
  it("ocean ranks run 1..10 with octagons from rank 5", () => {
    expect(OCEAN.map((id) => OCEAN_LOOKS[id].rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(OCEAN.map((id) => OCEAN_LOOKS[id].shape)).toEqual(["hex", "hex", "hex", "hex", "oct", "oct", "oct", "oct", "oct", "oct"]);
  });
  it("tells the kind by id", () => {
    expect(lookKind("frame-neon")).toBe("FRAME");
    expect(lookKind("nick-caps")).toBe("NICK");
    expect(lookKind("ocean-shark")).toBe("BADGE");
    expect(lookKind("ticket-5")).toBeNull();
  });
});
