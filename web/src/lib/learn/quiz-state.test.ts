import { describe, it, expect } from "vitest";
import { bonusState, hasPendingRun, initQuiz, quizReducer, readBest, saveBest, savePendingRun, takePendingRun } from "./quiz-state";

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
  it("is taken once", () => {
    const s = memStore();
    const answers = [{ id: "d01-012-shdc", answer: 2 as const }, { id: "d06-201-hsdc", answer: "split" as const }];
    savePendingRun(answers, s);
    expect(hasPendingRun(s)).toBe(true);
    expect(takePendingRun(s)).toEqual(answers);
    expect(takePendingRun(s)).toBeNull();
    expect(hasPendingRun(s)).toBe(false);
  });
  it("drops garbage", () => {
    const s = memStore();
    s.setItem("pokerlife:quiz:pending", '[{"id":1,"answer":"x"}]');
    expect(takePendingRun(s)).toBeNull();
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
