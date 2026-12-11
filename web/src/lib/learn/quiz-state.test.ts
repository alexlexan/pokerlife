import { describe, it, expect } from "vitest";
import { initQuiz, quizReducer, winnersOf } from "./quiz-state";

const deals = Array.from({ length: 10 }, (_, i) => ({ id: `d${i}`, answer: (i % 3) as 0 | 1 | 2 }));

describe("quiz reducer", () => {
  it("answering shows the result of that deal", () => {
    const s = quizReducer(initQuiz(deals), { type: "answer", answer: 0 });
    expect(s.phase).toBe("reveal");
    expect(s.results).toEqual([true]);
  });
  it("timeout counts as wrong", () => {
    const s = quizReducer(initQuiz(deals), { type: "timeout" });
    expect(s.results).toEqual([false]);
  });
  it("a second answer during reveal is ignored", () => {
    let s = quizReducer(initQuiz(deals), { type: "answer", answer: 1 });
    s = quizReducer(s, { type: "timeout" });
    expect(s.results).toEqual([false]);
    expect(s.answers).toHaveLength(1);
  });
  it("next after the 10th goes to done with score", () => {
    let s = initQuiz(deals);
    for (const d of deals) { s = quizReducer(s, { type: "answer", answer: d.answer }); s = quizReducer(s, { type: "next" }); }
    expect(s.phase).toBe("done");
    expect(s.results.filter(Boolean)).toHaveLength(10);
    expect(s.answers).toHaveLength(10);
  });
});

const p = (category: string, cards: string[]) => ({ best: { category, cards } });

describe("winnersOf", () => {
  it("a single winner is the answer index", () => {
    expect(winnersOf({ answer: 2, players: [p("pair", []), p("pair", []), p("trips", [])] })).toEqual([2]);
  });
  it("a two-way split leaves the third player out", () => {
    const deal = {
      answer: "split" as const,
      players: [
        p("straight", ["Ah", "Kd", "Qc", "Jc", "Ts"]),
        p("pair", ["4d", "4c", "Ac", "Kd", "Qh"]),
        p("straight", ["As", "Kd", "Qh", "Jc", "Ts"]),
      ],
    };
    expect(winnersOf(deal)).toEqual([0, 2]);
  });
  it("a three-way split has all three", () => {
    const b = ["As", "Ks", "Qs", "Js", "Ts"];
    expect(winnersOf({ answer: "split", players: [p("straight_flush", b), p("straight_flush", b), p("straight_flush", b)] })).toEqual([0, 1, 2]);
  });
});
