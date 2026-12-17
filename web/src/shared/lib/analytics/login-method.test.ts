import { describe, expect, it } from "vitest";
import { rememberLoginMethod, takeLoginMethod } from "./login-method";

const memoryStore = (): Storage => {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
};

describe("login method", () => {
  it("is taken once", () => {
    const store = memoryStore();
    rememberLoginMethod("google", store);
    expect(takeLoginMethod(store)).toBe("google");
    expect(takeLoginMethod(store)).toBeNull();
  });

  it("is null when nothing was stored or the value is unknown", () => {
    const store = memoryStore();
    expect(takeLoginMethod(store)).toBeNull();
    store.setItem("pl_login_method", "facebook");
    expect(takeLoginMethod(store)).toBeNull();
  });

  it("survives a missing store", () => {
    expect(() => rememberLoginMethod("telegram", undefined)).not.toThrow();
    expect(takeLoginMethod(undefined)).toBeNull();
  });
});
