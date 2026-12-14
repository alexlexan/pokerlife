// api/src/lib/learn/quiz-keys.test.ts
import { describe, it, expect } from "vitest";
import { gameOfQuizKey, quizKey } from "./quiz-keys";

describe("quiz ledger keys", () => {
  it("hold'em keeps its old key; other games get their own", () => {
    expect(quizKey("holdem", "u1")).toBe("quiz:u1");
    expect(quizKey("razz", "u1")).toBe("quiz:razz:u1");
    expect(quizKey("short-deck", "u1")).toBe("quiz:short-deck:u1");
    expect(gameOfQuizKey("quiz:u1", "u1")).toBe("holdem");
    expect(gameOfQuizKey("quiz:short-deck:u1", "u1")).toBe("short-deck");
    expect(gameOfQuizKey("quiz:omaha:u1", "u1")).toBe("omaha");
    expect(gameOfQuizKey("quiz:poker:u1", "u1")).toBeNull();
    expect(gameOfQuizKey("quiz:razz:u2", "u1")).toBeNull();
  });
});
