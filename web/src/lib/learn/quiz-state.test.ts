import { describe, it, expect } from "vitest";
import { type Answer, bonusState, claimAction, clearPendingRun, initQuiz, quizReducer, readBest, saveBest, savePendingRun, takePendingRun, PENDING_TTL_MS } from "./quiz-state";

const deals = Array.from({ length: 10 }, (_, i) => ({ id: `d${i}`, answer: [(i % 3) as 0 | 1 | 2] }));

describe("quiz reducer", () => {
  it("answering shows the result of that deal", () => {
    const s = quizReducer(initQuiz(deals), { type: "answer", answer: 0 });
    expect(s.phase).toBe("reveal");
    expect(s.picked).toEqual([0]);
    expect(s.results).toEqual([true]);
    expect(s.answers).toEqual([{ id: "d0", answer: [0] }]);
  });
  it("a second answer during reveal is ignored", () => {
    let s = quizReducer(initQuiz(deals), { type: "answer", answer: 1 });
    s = quizReducer(s, { type: "answer", answer: 0 });
    expect(s.results).toEqual([false]);
    expect(s.answers).toHaveLength(1);
  });
  it("next during a question is ignored", () => {
    const s = quizReducer(initQuiz(deals), { type: "next" });
    expect(s.index).toBe(0);
    expect(s.phase).toBe("question");
  });
  it("next after the 10th goes to done with score", () => {
    let s = initQuiz(deals);
    for (const d of deals) { s = quizReducer(s, { type: "answer", answer: d.answer[0] }); s = quizReducer(s, { type: "next" }); }
    expect(s.phase).toBe("done");
    expect(s.results.filter(Boolean)).toHaveLength(10);
    expect(s.answers).toHaveLength(10);
  });
});

describe("quiz reducer, a deal in two steps (Omaha hi-lo: hi, then lo)", () => {
  const hiLo = [{ id: "o8a", answer: [1, "none"] as Answer }, { id: "o8b", answer: ["split", 2] as Answer }];
  it("the first answer stays on the question, the second reveals", () => {
    let s = quizReducer(initQuiz(hiLo), { type: "answer", answer: 1 });
    expect(s.phase).toBe("question");
    expect(s.picked).toEqual([1]);
    expect(s.results).toEqual([]);
    s = quizReducer(s, { type: "answer", answer: "none" });
    expect(s.phase).toBe("reveal");
    expect(s.picked).toEqual([1, "none"]);
    expect(s.results).toEqual([true]);
    expect(s.answers).toEqual([{ id: "o8a", answer: [1, "none"] }]);
  });
  it("counts the deal only when every step is right", () => {
    let s = quizReducer(initQuiz(hiLo), { type: "answer", answer: 1 });
    s = quizReducer(s, { type: "answer", answer: 0 });
    expect(s.results).toEqual([false]);
    s = quizReducer(s, { type: "next" });
    expect(s.picked).toEqual([]);
    s = quizReducer(s, { type: "answer", answer: 0 });
    s = quizReducer(s, { type: "answer", answer: 2 });
    expect(s.results).toEqual([false, false]);
  });
  it("back drops the last step's answer, only during the question", () => {
    let s = quizReducer(initQuiz(hiLo), { type: "answer", answer: 0 });
    s = quizReducer(s, { type: "back" });
    expect(s.picked).toEqual([]);
    expect(s.phase).toBe("question");
    expect(quizReducer(s, { type: "back" })).toBe(s); // nothing to drop
    s = quizReducer(s, { type: "answer", answer: 1 });
    s = quizReducer(s, { type: "answer", answer: "none" });
    expect(quizReducer(s, { type: "back" })).toBe(s); // reveal: answers are final
  });
});

describe("bonusState", () => {
  const base = { perfect: true, signedIn: true, sending: false };
  it.each([
    [{ ...base, signedIn: false }, "guest"],
    [{ ...base, perfect: false }, "waiting"],
    [{ ...base, sending: true }, "sending"],
    [base, "sending"],
    [{ ...base, result: { perfect: true, awarded: true } }, "awarded"],
    [{ ...base, result: { perfect: true, awarded: false } }, "already"],
    [{ ...base, result: { perfect: false, awarded: false } }, "rejected"],
    [{ ...base, errorStatus: 403 }, "banned"],
    [{ ...base, errorStatus: 500 }, "error"],
    [{ ...base, errorStatus: 0 }, "error"],
  ] as const)("%o → %s", (input, out) => expect(bonusState(input)).toBe(out));
});

function memStore(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

describe("pending guest run", () => {
  const answers: { id: string; answer: Answer }[] = [{ id: "d01-012-shdc", answer: [2] }, { id: "d06-201-hsdc", answer: ["split"] }];
  // stored before there were steps: one answer per deal
  const single = [{ id: "d01-012-shdc", answer: 2 }, { id: "d06-201-hsdc", answer: "split" }];
  it("is taken once (the take removes it before any POST)", () => {
    const s = memStore();
    savePendingRun("holdem", answers, s, 1000);
    expect(takePendingRun(s, 2000)).toEqual({ game: "holdem", answers });
    expect(takePendingRun(s, 2000)).toBeNull();
  });
  it("keeps the game of the run", () => {
    const s = memStore();
    const razz: { id: string; answer: Answer }[] = [{ id: "rz03-120-hsdc", answer: [1] }];
    savePendingRun("razz", razz, s, 1000);
    expect(takePendingRun(s, 2000)).toEqual({ game: "razz", answers: razz });
  });
  it("reads a run saved before games existed as hold'em", () => {
    const s = memStore();
    s.setItem("pokerlife:quiz:pending", JSON.stringify({ answers: single, savedAt: 1000 }));
    expect(takePendingRun(s, 2000)).toEqual({ game: "holdem", answers });
  });
  it("reads single answers saved before there were steps as one-step answers", () => {
    const s = memStore();
    s.setItem("pokerlife:quiz:pending", JSON.stringify({ game: "omaha", answers: single, savedAt: 1000 }));
    expect(takePendingRun(s, 2000)).toEqual({ game: "omaha", answers });
  });
  it("keeps the answers per step", () => {
    const s = memStore();
    const hiLo: { id: string; answer: Answer }[] = [{ id: "o8a", answer: [1, "none"] }, { id: "o8b", answer: ["split", 0] }];
    savePendingRun("omaha-hi-lo", hiLo, s, 1000);
    expect(takePendingRun(s, 2000)).toEqual({ game: "omaha-hi-lo", answers: hiLo });
  });
  it("drops a run of an unknown game", () => {
    const s = memStore();
    s.setItem("pokerlife:quiz:pending", JSON.stringify({ game: "badugi", answers, savedAt: 1000 }));
    expect(takePendingRun(s, 2000)).toBeNull();
  });
  it("expires after an hour", () => {
    const s = memStore();
    savePendingRun("omaha", answers, s, 0);
    expect(takePendingRun(s, PENDING_TTL_MS + 1)).toBeNull();
    savePendingRun("omaha", answers, s, 0);
    expect(takePendingRun(s, PENDING_TTL_MS)).toEqual({ game: "omaha", answers });
  });
  it("is cleared", () => {
    const s = memStore();
    savePendingRun("holdem", answers, s);
    clearPendingRun(s);
    expect(takePendingRun(s)).toBeNull();
  });
  it("drops garbage and the old format (a bare array, no timestamp)", () => {
    const s = memStore();
    s.setItem("pokerlife:quiz:pending", '{"answers":[{"id":1,"answer":"x"}],"savedAt":0}');
    expect(takePendingRun(s, 1)).toBeNull();
    for (const bad of [[], [1, 2, 0], ["x"], [3], 3, "none-of-it", null]) {
      s.setItem("pokerlife:quiz:pending", JSON.stringify({ answers: [{ id: "o8a", answer: bad }], savedAt: 0 }));
      expect(takePendingRun(s, 1)).toBeNull();
    }
    s.setItem("pokerlife:quiz:pending", JSON.stringify(answers));
    expect(takePendingRun(s)).toBeNull();
  });
});

describe("claimAction", () => {
  it("claims on sign-in and on a page load that is already signed in", () => {
    expect(claimAction(null, "u1")).toBe("claim");
    expect(claimAction(undefined, "u1")).toBe("claim");
    expect(claimAction("u1", "u1")).toBe("claim"); // nothing pending after the first claim: a no-op
  });
  it("clears on sign-out and on a switch of account, never claims for the second account", () => {
    expect(claimAction("u1", null)).toBe("clear");
    expect(claimAction("u1", "u2")).toBe("clear");
  });
  it("does nothing for a guest", () => {
    expect(claimAction(undefined, null)).toBe("none");
    expect(claimAction(null, null)).toBe("none");
  });
});

describe("best score", () => {
  it("keeps the max", () => {
    const s = memStore();
    expect(readBest("holdem", s)).toBeNull();
    saveBest("holdem", 7, s);
    saveBest("holdem", 5, s);
    expect(readBest("holdem", s)).toBe(7);
    saveBest("holdem", 9, s);
    expect(readBest("holdem", s)).toBe(9);
  });
  it("is kept per game", () => {
    const s = memStore();
    saveBest("omaha", 6, s);
    expect(readBest("omaha", s)).toBe(6);
    expect(readBest("razz", s)).toBeNull();
    expect(readBest("holdem", s)).toBeNull();
    expect(s.getItem("pokerlife:quiz:best:omaha")).toBe("6");
  });
  it("hold'em still reads the key from before games existed", () => {
    const s = memStore();
    s.setItem("pokerlife:quiz:best", "8");
    expect(readBest("holdem", s)).toBe(8);
    expect(readBest("short-deck", s)).toBeNull();
    saveBest("holdem", 7, s);
    expect(readBest("holdem", s)).toBe(8);
    saveBest("holdem", 10, s);
    expect(readBest("holdem", s)).toBe(10);
    expect(s.getItem("pokerlife:quiz:best:holdem")).toBe("10");
  });
});
