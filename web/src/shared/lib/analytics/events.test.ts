import { describe, expect, it, vi } from "vitest";
import { makeTrack } from "./events";

describe("makeTrack", () => {
  it("sends nothing without a GA id", () => {
    const send = vi.fn();
    makeTrack(undefined, send)("daily_checkin", {});
    makeTrack("", send)("daily_checkin", {});
    expect(send).not.toHaveBeenCalled();
  });

  it("sends a gtag event with the params", () => {
    const send = vi.fn();
    makeTrack("G-TEST", send)("like_post", { post_id: "p1", liked: true });
    expect(send).toHaveBeenCalledWith("event", "like_post", { post_id: "p1", liked: true });
  });

  it("never throws when sending fails", () => {
    const send = vi.fn(() => {
      throw new Error("blocked");
    });
    expect(() => makeTrack("G-TEST", send)("daily_checkin", {})).not.toThrow();
  });
});
