import { describe, expect, it } from "vitest";
import { followTarget } from "./follow-target";

describe("followTarget", () => {
  it("the POST /subscriptions body of a card", () => {
    expect(followTarget({ kind: "PLAYER", targetId: "pl1" })).toEqual({ playerId: "pl1" });
    expect(followTarget({ kind: "STREAMER", targetId: "st1" })).toEqual({ streamId: "st1" });
    expect(followTarget({ kind: "MEDIA", targetId: "ms1" })).toEqual({ mediaSourceId: "ms1" });
  });
});
