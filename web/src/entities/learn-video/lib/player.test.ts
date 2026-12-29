import { afterEach, describe, expect, it, vi } from "vitest";
import { keyAction, repeats } from "./keys";
import { progressKey, readProgress, saveProgress } from "./progress";
import { filled, isDoubleTap, segments, tapSide } from "./timeline";

describe("segments", () => {
  it("one piece per chapter, up to the end", () => {
    expect(segments([{ t: 0, title: "A" }, { t: 60, title: "B" }], 100)).toEqual([{ start: 0, end: 60, title: "A" }, { start: 60, end: 100, title: "B" }]);
  });
  it("no chapters, a late first chapter, a chapter past the end", () => {
    expect(segments([], 100)).toEqual([{ start: 0, end: 100, title: null }]);
    expect(segments([{ t: 30, title: "B" }], 100)).toEqual([{ start: 0, end: 30, title: null }, { start: 30, end: 100, title: "B" }]);
    expect(segments([{ t: 0, title: "A" }, { t: 100, title: "X" }], 100)).toEqual([{ start: 0, end: 100, title: "A" }]);
  });
  it("filled is clamped to the segment", () => {
    const s = { start: 60, end: 100, title: null };
    expect([0, 60, 80, 100, 500].map((t) => filled(s, t))).toEqual([0, 0, 0.5, 1, 1]);
  });
});

describe("double tap", () => {
  it("sides are the outer thirds", () => expect([10, 150, 290].map((x) => tapSide(x, 300))).toEqual([-1, 0, 1]));
  it("quick, same side, not the middle", () => {
    expect(isDoubleTap({ at: 0, side: 1 }, { at: 250, side: 1 })).toBe(true);
    expect(isDoubleTap({ at: 0, side: 1 }, { at: 400, side: 1 })).toBe(false);
    expect(isDoubleTap({ at: 0, side: -1 }, { at: 100, side: 1 })).toBe(false);
    expect(isDoubleTap({ at: 0, side: 0 }, { at: 100, side: 0 })).toBe(false);
    expect(isDoubleTap(null, { at: 100, side: 1 })).toBe(false);
  });
});

describe("keyAction", () => {
  const key = (code: string, more = {}) => ({ code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });
  it("maps the shortcuts", () => {
    expect(keyAction(key("Space"), false)).toEqual({ type: "toggle" });
    expect(keyAction(key("ArrowLeft"), false)).toEqual({ type: "seek", by: -10 });
    expect(keyAction(key("ArrowRight"), false)).toEqual({ type: "seek", by: 10 });
    expect(keyAction(key("KeyM"), false)).toEqual({ type: "mute" });
    expect(keyAction(key("KeyF"), false)).toEqual({ type: "fullscreen" });
    expect(keyAction(key("KeyA"), true)).toBeNull();
  });
  it("up and down only with focus in the player", () => {
    expect(keyAction(key("ArrowUp"), false)).toBeNull();
    expect(keyAction(key("ArrowUp"), true)).toEqual({ type: "volume", by: 0.1 });
    expect(keyAction(key("ArrowDown"), true)).toEqual({ type: "volume", by: -0.1 });
  });
  it("leaves browser shortcuts alone", () => {
    expect(keyAction(key("KeyF", { metaKey: true }), true)).toBeNull();
    expect(keyAction(key("ArrowLeft", { altKey: true }), true)).toBeNull();
  });
  it("only seeking and volume repeat while a key is held", () => {
    expect(["ArrowLeft", "ArrowUp", "Space", "KeyM", "KeyF"].map((c) => repeats(keyAction(key(c), true)!))).toEqual([true, true, false, false, false]);
  });
});

describe("progress", () => {
  afterEach(() => vi.unstubAllGlobals());
  const store = () => {
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, s: string) => m.set(k, s), removeItem: (k: string) => m.delete(k) });
    return m;
  };
  const key = progressKey("ft", "ru");

  it("remembers the place, each language apart", () => {
    store();
    saveProgress(key, 564.7, 1458);
    expect(readProgress(key, 1458)).toBe(564);
    expect(readProgress(progressKey("ft", "en"), 1458)).toBeNull();
  });
  it("forgets the first seconds and a finished video", () => {
    const m = store();
    for (const t of [5, 1450]) {
      saveProgress(key, 500, 1458);
      saveProgress(key, t, 1458);
      expect(m.size).toBe(0);
    }
  });
  it("ignores junk and a place outside a shorter replacement", () => {
    const m = store();
    m.set(key, "abc");
    expect(readProgress(key, 1458)).toBeNull();
    m.set(key, "900");
    expect(readProgress(key, 600)).toBeNull();
  });
  it("works without storage", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); }, removeItem: () => {} });
    expect(readProgress(key, 1458)).toBeNull();
    expect(() => saveProgress(key, 500, 1458)).not.toThrow();
  });
});
