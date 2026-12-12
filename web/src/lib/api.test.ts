import { describe, it, expect, vi, afterEach } from "vitest";
import { apiFetchWithError, ApiError } from "./api";

afterEach(() => vi.unstubAllGlobals());

const respond = (body: unknown, status: number) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

describe("apiFetchWithError", () => {
  it("keeps the error code, message and details", async () => {
    respond({ error: "not_eligible", message: "x", details: { blocks: ["account_too_new"] } }, 403);
    const err = await apiFetchWithError("/me/shop/buy").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 403, code: "not_eligible", apiMessage: "x", details: { blocks: ["account_too_new"] } });
  });
  it("has null details when the body has none", async () => {
    respond({ error: "out_of_stock", message: "y" }, 409);
    const err = await apiFetchWithError("/me/shop/buy").catch((e: unknown) => e);
    expect(err).toMatchObject({ code: "out_of_stock", details: null });
  });
  it("ignores details that are not a plain object", async () => {
    respond({ error: "bad", details: ["a"] }, 400);
    const err = await apiFetchWithError("/me/shop/buy").catch((e: unknown) => e);
    expect(err).toMatchObject({ code: "bad", details: null });
  });
});
