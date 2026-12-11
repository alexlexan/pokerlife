// api/src/lib/learn/quiz.test.ts
import { describe, it, expect } from "vitest";
import { QUIZ_DEALS } from "./quiz-deals";
import { answerOf, pickQuiz, verifyQuiz, QUIZ_SIZE } from "./quiz";

describe("quiz pool", () => {
  it("has ≥ 30 deals with unique ids", () => {
    expect(QUIZ_DEALS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(QUIZ_DEALS.map((d) => d.id)).size).toBe(QUIZ_DEALS.length);
  });
  it.each(QUIZ_DEALS.map((d) => [d.id, d] as const))("%s: valid cards, no duplicates, distinct seats", (_id, d) => {
    const all = [...d.board, ...d.players.flatMap((p) => p.cards)];
    expect(all.every((c) => /^[2-9TJQKA][shdc]$/.test(c))).toBe(true);
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(d.players.map((p) => p.seat)).size).toBe(3);
  });
  it("contains splits", () => {
    expect(QUIZ_DEALS.filter((d) => answerOf(d) === "split").length).toBeGreaterThanOrEqual(4);
  });
  it("every seat can win somewhere", () => {
    for (const a of [0, 1, 2]) expect(QUIZ_DEALS.some((d) => answerOf(d) === a)).toBe(true);
  });
  it("designed deal: Vika's set wins", () => {
    expect(answerOf(QUIZ_DEALS.find((d) => d.id === "d01")!)).toBe(2);
  });
});

describe("pickQuiz", () => {
  it("returns QUIZ_SIZE distinct deals", () => {
    const q = pickQuiz(() => 0.5);
    expect(q).toHaveLength(QUIZ_SIZE);
    expect(new Set(q.map((d) => d.id)).size).toBe(QUIZ_SIZE);
  });
});

describe("verifyQuiz", () => {
  const ten = QUIZ_DEALS.slice(0, 10);
  const right = ten.map((d) => ({ id: d.id, answer: answerOf(d) }));
  it("accepts 10 correct", () => expect(verifyQuiz(right)).toBe(true));
  it("rejects one wrong", () => {
    const wrong = right.map((a, i) => (i === 3 ? { ...a, answer: a.answer === 0 ? 1 : 0 } : a));
    expect(verifyQuiz(wrong as typeof right)).toBe(false);
  });
  it("rejects duplicates, unknown ids and wrong length", () => {
    expect(verifyQuiz([...right.slice(0, 9), right[0]])).toBe(false);
    expect(verifyQuiz([...right.slice(0, 9), { id: "nope", answer: 0 }])).toBe(false);
    expect(verifyQuiz(right.slice(0, 9))).toBe(false);
  });
});
