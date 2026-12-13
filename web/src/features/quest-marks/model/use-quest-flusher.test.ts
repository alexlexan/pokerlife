import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { refreshAfterMarks } from "./use-quest-flusher";

const invalidated = (points: number) => {
  const qc = new QueryClient();
  const keys: unknown[] = [];
  qc.invalidateQueries = ((f: { queryKey: unknown }) => { keys.push(f.queryKey); return Promise.resolve(); }) as QueryClient["invalidateQueries"];
  refreshAfterMarks(qc, [{ points }]);
  return keys;
};

describe("refreshAfterMarks", () => {
  it("a tier paid: points and the points history («Ачивка: …» on /me) too", () => {
    expect(invalidated(10)).toEqual([["me", "achievements"], ["me", "quests"], ["me", "points"], ["me", "points-history"]]);
  });
  it("nothing paid: achievements and quests only", () => {
    expect(invalidated(0)).toEqual([["me", "achievements"], ["me", "quests"]]);
  });
});
