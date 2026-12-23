import { describe, it, expect } from "vitest";
import { assertAgentCommand, OPERATOR_COMMANDS } from "./guard";

describe("assertAgentCommand", () => {
  it.each(["posts hide", "posts update", "players merge", "players results-clear", "channels add", "channels remove", "media-sources update", "media-sources remove", "notion setup", "notion setup-feedback", "streams add", "streams update", "streams remove", "festivals remove", "media generate",
    "videos encode", "videos poster", "videos upload", "videos add", "videos update", "videos show", "videos hide", "videos remove"])(
    "refuses operator command %s", (cmd) => {
      expect(() => assertAgentCommand(cmd, {})).toThrow(/operator command/);
    });
  it("refuses media upload --allow-small (operator override of the size gate) but allows a plain upload", () => {
    expect(() => assertAgentCommand("media upload", { "allow-small": true }, ["x"])).toThrow(/operator command/);
    expect(() => assertAgentCommand("media upload", { tag: "portrait" }, ["x"])).not.toThrow();
  });
  it("refuses cleanup --yes but allows a plain cleanup", () => {
    expect(() => assertAgentCommand("notion cleanup", { yes: true })).toThrow(/operator command/);
    expect(() => assertAgentCommand("notion cleanup", {})).not.toThrow();
  });
  it("refuses state set on scout:* keys (that would wipe the seen lists)", () => {
    expect(() => assertAgentCommand("state set", {}, ["scout:pokernews"])).toThrow(/scout mark/);
    expect(() => assertAgentCommand("state set", {}, ["newsroom:data-desk-last"])).not.toThrow();
  });
  it("refuses TG reading positions through state set", () => {
    expect(() => assertAgentCommand("state set", {}, ["tg:somechannel"])).toThrow(/tg position/);
  });
  it("refuses forging the digest's state keys", () => {
    expect(() => assertAgentCommand("state set", {}, ["newsroom:lessons-log"])).toThrow(/lessons add/);
    expect(() => assertAgentCommand("state set", {}, ["newsroom:last-run"])).toThrow();
    expect(() => assertAgentCommand("state set", {}, ["newsroom:run-progress"])).toThrow(/write counter/);
  });
  it("names the nr-admin wrapper in the operator hint", () => {
    expect(() => assertAgentCommand("posts hide", {})).toThrow("parser/bin/nr-admin posts hide");
  });
  it("still lets data-desk write hook:<player>:<event> keys", () => {
    expect(() => assertAgentCommand("state set", {}, ["hook:ivey:12345"])).not.toThrow();
  });
  it("refuses setting the TG reading position but allows reading it", () => {
    expect(() => assertAgentCommand("tg position", { set: "123" }, ["somechannel"])).toThrow(/operator command/);
    expect(() => assertAgentCommand("tg position", { set: true }, ["somechannel"])).toThrow(/operator command/);
    expect(() => assertAgentCommand("tg position", {}, ["somechannel"])).not.toThrow();
    expect(() => assertAgentCommand("tg info", {}, ["somechannel"])).toThrow(/operator command/);
  });
  it("media backfill-dims is operator-only", () => {
    expect(() => assertAgentCommand("media backfill-dims", {})).toThrow("parser/bin/nr-admin media backfill-dims");
  });
  it("lets the everyday commands through", () => {
    for (const c of ["posts list", "cards list", "cards update", "cards publish", "posts get", "posts edit", "players upsert", "lessons add", "streams list"]) {
      expect(() => assertAgentCommand(c, {})).not.toThrow();
    }
  });
  it("lets agents list the teaching videos", () => {
    expect(() => assertAgentCommand("videos list", {})).not.toThrow();
  });
  it("keeps the list in one place", () => expect(OPERATOR_COMMANDS).toContain("players merge"));
});

describe("prediction markets", () => {
  it.each(["markets resolve", "markets void", "points adjust", "points check", "shop orders", "shop done", "shop cancel", "feedback list", "feedback done"])("%s is operator-only", (cmd) => {
    expect(() => assertAgentCommand(cmd, {})).toThrow(/operator command/);
  });
  it.each(["markets list", "markets get", "markets create", "markets open", "markets close"])("%s is open to agents", (cmd) => {
    expect(() => assertAgentCommand(cmd, {})).not.toThrow();
  });
});
