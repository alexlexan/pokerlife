import { describe, expect, it } from "vitest";
import { agentStateKeyAllowed, parserConfigKeyAllowed } from "./stateKeys";

describe("parserConfigKeyAllowed", () => {
  it("allows the TG and X parser keys", () => {
    for (const k of ["tg_session", "tg_poll_state", "tg:wsop", "x:window", "x:usage:2026-12"]) expect(parserConfigKeyAllowed(k)).toBe(true);
  });
  it("refuses bare prefixes and newsroom keys", () => {
    for (const k of ["x:", "tg:", "newsroom:last-run", "scout:pokernews"]) expect(parserConfigKeyAllowed(k)).toBe(false);
  });
  it("keeps X state out of the agents' namespace", () => {
    expect(agentStateKeyAllowed("x:window")).toBe(false);
  });
});
