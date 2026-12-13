import { describe, it, expect } from "vitest";
import { activeTargets, festivalTargets, isNightMsk, postTargets, ruleTargets, streamTargets, termTargets } from "./targets";

const day = Date.parse("2026-12-13T10:00:00Z");
const night = Date.parse("2026-12-12T23:30:00Z"); // 02:30 MSK

describe("targets", () => {
  it("per page", () => {
    expect(postTargets({ id: "p1", origin: "WEB", slug: "a", player: null })).toEqual([{ key: "reader", ref: "p1", dwellMs: 15_000, sentinel: true }]);
    expect(streamTargets("s1", false)).toEqual([]);
    expect(streamTargets("s1", true).map((t) => [t.key, t.ref, t.dwellMs])).toEqual([["viewer", "s1", 120_000], ["night-session", "s:s1", 300_000]]);
    expect(festivalTargets("f1", "UPCOMING")).toEqual([]);
    expect(festivalTargets("f1", "ONGOING").map((t) => [t.key, t.ref, t.dwellMs])).toEqual([["fan-live", "f1", 60_000], ["night-session", "f:f1", 300_000]]);
    expect(ruleTargets("omaha")[0]).toMatchObject({ key: "all-rules", dwellMs: 20_000 });
    expect(termTargets("nuts")[0]).toMatchObject({ key: "glossary", dwellMs: 5_000 });
  });
  it("«Читатель»: news-feed posts only (not a player's TG channel, not X)", () => {
    const player = { id: "x", slug: "ivan", nameEn: "Ivan", nameRu: null, photoUrl: null };
    expect(postTargets({ id: "p1", origin: "TG", slug: "tg-media-1", player: null })).toHaveLength(1);
    expect(postTargets({ id: "p2", origin: "TG", slug: "tg-ivan-1", player })).toEqual([]);
    expect(postTargets({ id: "p3", origin: "TG", slug: "tg-x-123", player: null })).toEqual([]);
  });
  it("only taken quests; night ones only 02:00–06:00 MSK", () => {
    const ts = streamTargets("s1", true);
    expect(activeTargets(ts, new Set(["viewer"]), night).map((t) => t.key)).toEqual(["viewer"]);
    expect(activeTargets(ts, new Set(["viewer", "night-session"]), day).map((t) => t.key)).toEqual(["viewer"]);
    expect(activeTargets(ts, new Set(["viewer", "night-session"]), night).map((t) => t.key)).toEqual(["viewer", "night-session"]);
    expect(activeTargets(ts, new Set(), night)).toEqual([]);
    expect([Date.parse("2026-12-12T22:59:00Z"), Date.parse("2026-12-13T03:00:00Z")].map(isNightMsk)).toEqual([false, false]);
  });
});
