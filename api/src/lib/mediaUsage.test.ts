import { describe, it, expect, vi } from "vitest";
import { markMediaUsed, markMediaUsedLater } from "./mediaUsage";

describe("markMediaUsed", () => {
  it("adds the post id to every library asset whose url is in mediaUrls, once", async () => {
    const db = {
      mediaAsset: {
        findMany: vi.fn(async () => [{ id: "a", usedInPostIds: [] }, { id: "b", usedInPostIds: ["p1"] }]),
        update: vi.fn(async () => ({})),
      },
    };
    await markMediaUsed(db as never, "p1", ["https://cdn/x.jpg", "https://cdn/y.jpg"]);
    expect(db.mediaAsset.findMany).toHaveBeenCalledWith({
      where: { url: { in: ["https://cdn/x.jpg", "https://cdn/y.jpg"] } }, select: { id: true, usedInPostIds: true },
    });
    expect(db.mediaAsset.update).toHaveBeenCalledTimes(1);
    expect(db.mediaAsset.update).toHaveBeenCalledWith({ where: { id: "a" }, data: { usedInPostIds: { push: "p1" } } });
  });

  it("does nothing for an empty list", async () => {
    const db = { mediaAsset: { findMany: vi.fn(), update: vi.fn() } };
    await markMediaUsed(db as never, "p1", []);
    expect(db.mediaAsset.findMany).not.toHaveBeenCalled();
  });
});

describe("markMediaUsedLater", () => {
  it("swallows a database failure with a warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = { mediaAsset: { findMany: vi.fn(async () => { throw new Error("db down"); }), update: vi.fn() } };
    expect(() => markMediaUsedLater(db as never, "p1", ["https://cdn/x.jpg"])).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
    expect(warn).toHaveBeenCalledWith("[media] usage", expect.any(Error));
    warn.mockRestore();
  });

  it("skips undefined / empty url lists", () => {
    const db = { mediaAsset: { findMany: vi.fn(), update: vi.fn() } };
    markMediaUsedLater(db as never, "p1", undefined);
    markMediaUsedLater(db as never, "p1", []);
    expect(db.mediaAsset.findMany).not.toHaveBeenCalled();
  });
});
