import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { QuestMarkResult } from "@/types/api";
import { refreshAfterMarks } from "./use-quest-flusher";

const invalidated = (results: Pick<QuestMarkResult, "points" | "status">[]) => {
  const qc = new QueryClient();
  const keys: unknown[] = [];
  qc.invalidateQueries = ((f: { queryKey: unknown }) => { keys.push(f.queryKey); return Promise.resolve(); }) as QueryClient["invalidateQueries"];
  refreshAfterMarks(qc, results);
  return keys;
};

describe("refreshAfterMarks", () => {
  it("a tier paid: achievements, quests, points and the points history («Ачивка: …» on /me)", () => {
    expect(invalidated([{ points: 10, status: "counted" }])).toEqual([["me", "achievements"], ["me", "quests"], ["me", "points"], ["me", "points-history"]]);
  });
  it("counted, nothing paid: achievements and quests", () => {
    expect(invalidated([{ points: 0, status: "duplicate" }, { points: 0, status: "counted" }])).toEqual([["me", "achievements"], ["me", "quests"]]);
  });
  it("nothing counted (duplicate, too_fast, started, …): my achievements stay — quests only", () => {
    expect(invalidated([{ points: 0, status: "too_fast" }, { points: 0, status: "started" }, { points: 0, status: "duplicate" }])).toEqual([["me", "quests"]]);
  });
});
