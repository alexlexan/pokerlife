import { describe, expect, it } from "vitest";
import type { PlayerResult } from "@/types/api";
import { splitResults } from "./results";

const r = (id: string, date: string | null, online = false) => ({ id, date, online }) as PlayerResult;

describe("splitResults", () => {
  it("splits live and online, newest first, undated last", () => {
    const { live, online } = splitResults([r("a", "2025-01-01"), r("b", null), r("c", "2026-03-01"), r("d", "2024-05-01", true)]);
    expect(live.map((x) => x.id)).toEqual(["c", "a", "b"]);
    expect(online.map((x) => x.id)).toEqual(["d"]);
  });
});
