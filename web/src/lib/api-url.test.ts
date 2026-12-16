import { describe, it, expect, afterEach, vi } from "vitest";
import { apiBase } from "./api-url";

afterEach(() => vi.unstubAllEnvs());

describe("apiBase", () => {
  it("on the server prefers the internal URL", () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api:4000");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.poker-loop.com");
    expect(apiBase(true)).toBe("http://api:4000");
  });
  it("in the browser uses the public URL", () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api:4000");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.poker-loop.com");
    expect(apiBase(false)).toBe("https://api.poker-loop.com");
  });
  it("falls back to localhost", () => {
    vi.stubEnv("API_INTERNAL_URL", "");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    expect(apiBase(true)).toBe("http://localhost:4000");
  });
});
