import { describe, it, expect } from "vitest";
import { bonusState, claimAction, clearPendingRun, initQuiz, quizReducer, readBest, saveBest, savePendingRun, takePendingRun, PENDING_TTL_MS } from "./quiz-state";

const deals = Array.from({ length: 10 }, (_, i) => ({ id: `d${i}`, answer: (i % 3) as 0 | 1 | 2 }));

describe("quiz reducer", () => {
  it("answering shows the result of that deal", () => {
    const s = quizReducer(initQuiz(deals), { type: "answer", answer: 0 });
    expect(s.phase).toBe("reveal");
    expect(s.results).toEqual([true]);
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
    for (const d of deals) { s = quizReducer(s, { type: "answer", answer: d.answer }); s = quizReducer(s, { type: "next" }); }
    expect(s.phase).toBe("done");
    expect(s.results.filter(Boolean)).toHaveLength(10);
    expect(s.answers).toHaveLength(10);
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
  const answers = [{ id: "d01-012-shdc", answer: 2 as const }, { id: "d06-201-hsdc", answer: "split" as const }];
  it("is taken once (the take removes it before any POST)", () => {
    const s = memStore();
    savePendingRun(answers, s, 1000);
    expect(takePendingRun(s, 2000)).toEqual(answers);
    expect(takePendingRun(s, 2000)).toBeNull();
  });
  it("expires after an hour", () => {
    const s = memStore();
    savePendingRun(answers, s, 0);
    expect(takePendingRun(s, PENDING_TTL_MS + 1)).toBeNull();
    savePendingRun(answers, s, 0);
    expect(takePendingRun(s, PENDING_TTL_MS)).toEqual(answers);
  });
  it("is cleared", () => {
    const s = memStore();
    savePendingRun(answers, s);
    clearPendingRun(s);
    expect(takePendingRun(s)).toBeNull();
  });
  it("drops garbage and the old format (a bare array, no timestamp)", () => {
    const s = memStore();
    s.setItem("pokerlife:quiz:pending", '{"answers":[{"id":1,"answer":"x"}],"savedAt":0}');
    expect(takePendingRun(s, 1)).toBeNull();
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
    expect(readBest(s)).toBeNull();
    saveBest(7, s);
    saveBest(5, s);
    expect(readBest(s)).toBe(7);
    saveBest(9, s);
    expect(readBest(s)).toBe(9);
  });
});
