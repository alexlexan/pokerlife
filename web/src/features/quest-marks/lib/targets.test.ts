import { describe, it, expect } from "vitest";
import { activeTargets, festivalTargets, isNightUtc, postTargets, ruleTargets, streamTargets, takenDwell, termTargets } from "./targets";

const day = Date.parse("2026-12-13T10:00:00Z");
const night = Date.parse("2026-12-13T02:30:00Z"); // 02:30 UTC

describe("targets", () => {
  it("per page", () => {
    expect(postTargets({ id: "p1", origin: "WEB", slug: "a", player: null })).toEqual([{ key: "reader", ref: "p1", sentinel: true }]);
    expect(streamTargets("s1", false, null)).toEqual([]);
    expect(streamTargets("s1", true, null).map((t) => [t.key, t.ref, t.id])).toEqual([["viewer", "s1", undefined], ["night-session", "s:s1", undefined]]);
    expect(streamTargets("s1", true, "2026-12-13T01:00:00Z")[0]).toEqual({ key: "viewer", ref: "s1", id: "viewer|s1@2026-12-13T01:00:00Z" });
    expect(festivalTargets("f1", "UPCOMING")).toEqual([]);
    expect(festivalTargets("f1", "ONGOING").map((t) => [t.key, t.ref])).toEqual([["fan-live", "f1"], ["night-session", "f:f1"]]);
    expect(ruleTargets("omaha")[0]).toMatchObject({ key: "all-rules", ref: "omaha" });
    expect(termTargets("nuts")[0]).toMatchObject({ key: "glossary", ref: "nuts" });
  });
  it("«Читатель»: news-feed posts only (our articles; no TG channel post, no X)", () => {
    const player = { id: "x", slug: "ivan", nameEn: "Ivan", nameRu: null, photoUrl: null };
    expect(postTargets({ id: "p0", origin: "WEB", slug: "article", player: null })).toHaveLength(1);
    expect(postTargets({ id: "p1", origin: "TG", slug: "tg-media-1", player: null })).toEqual([]);
    expect(postTargets({ id: "p2", origin: "TG", slug: "tg-ivan-1", player })).toEqual([]);
    expect(postTargets({ id: "p3", origin: "TG", slug: "tg-x-123", player: null })).toEqual([]);
  });
  it("only taken quests, with the server's dwell; night ones only 02:00–06:00 UTC", () => {
    const ts = streamTargets("s1", true, null);
    const both = takenDwell([{ key: "viewer", dwellSec: 120 }, { key: "night-session", dwellSec: 300 }]);
    expect(activeTargets(ts, takenDwell([{ key: "viewer", dwellSec: 120 }]), night).map((t) => [t.key, t.dwellMs])).toEqual([["viewer", 120_000]]);
    expect(activeTargets(ts, both, day).map((t) => t.key)).toEqual(["viewer"]);
    expect(activeTargets(ts, both, night).map((t) => [t.key, t.dwellMs])).toEqual([["viewer", 120_000], ["night-session", 300_000]]);
    expect(activeTargets(ts, new Map(), night)).toEqual([]);
    expect(["01:59:59.999", "02:00:00", "05:59:59.999", "06:00:00"].map((t) => isNightUtc(Date.parse(`2026-12-13T${t}Z`)))).toEqual([false, true, true, false]);
  });
});
