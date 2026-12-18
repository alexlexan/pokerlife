// parser/src/newsroom/admin.test.ts
import { describe, it, expect } from "vitest";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { vi } from "vitest";
import { setupNotion, planSchemaPatch, selectForCleanup, cleanupNotion, DESK_PROPERTIES } from "./admin";
import type { Card } from "./card";

describe("planSchemaPatch", () => {
  it("renames the title, adds missing properties, merges select options, drops Published", () => {
    const db = {
      properties: {
        Text: { id: "title", type: "title", title: {} },
        Status: { type: "select", select: { options: [{ name: "draft", color: "gray" }, { name: "ready", color: "green" }] } },
        Category: { type: "select", select: { options: [{ name: "LIFE" }] } },
        Published: { type: "checkbox", checkbox: {} },
        TgMessageId: { type: "rich_text", rich_text: {} },
      },
    };
    const patch = planSchemaPatch(db);
    expect(patch.Text).toEqual({ name: "Title" });
    expect(patch.Published).toBeNull();
    expect(patch.Status.select.options.map((o: { name: string }) => o.name)).toEqual([
      "draft", "ready", "found", "assigned", "written", "illustrated", "approved", "translated", "published", "review", "rejected",
    ]);
    expect(patch.Players).toEqual({ multi_select: { options: [] } });
    expect(patch.LockedAt).toEqual({ date: {} });
    expect(patch.StatusChangedAt).toEqual({ date: {} });
    expect(patch.Claims).toEqual({ number: {} });
    expect(patch.StampedStatus).toEqual({ rich_text: {} });
    expect(patch.TgMessageId).toBeUndefined();
  });

  it("is a no-op on an already migrated database", () => {
    const properties: Record<string, any> = { Title: { type: "title", title: {} } };
    for (const [name, config] of Object.entries(DESK_PROPERTIES)) {
      const type = Object.keys(config)[0];
      properties[name] = { type, ...config };
    }
    expect(planSchemaPatch({ properties })).toEqual({});
  });
});

const card = (over: Partial<Card>): Card => ({
  id: "x", title: "t", titleEn: null, status: "published", flow: "web", category: null, players: [], festival: null,
  priority: null, source: null, image: null, reviewReason: null, postSlug: null, lockedBy: null, lockedAt: null, attempts: 0,
  statusChangedAt: null, claims: 0, stampedStatus: null, unknownStatus: null, mediaHiddenEn: null, hideEn: false,
  tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: [], date: null },
  createdAt: "2026-11-01T00:00:00.000Z", lastEditedAt: "2026-11-01T00:00:00.000Z", ...over,
});

describe("selectForCleanup", () => {
  const now = new Date("2026-11-30T00:00:00.000Z");
  const opts = { retentionDays: 7, reviewTimeoutHours: 168, stuckHours: 48 };

  it("times out old review cards and deletes finished cards older than retention", () => {
    const r = selectForCleanup([
      card({ id: "old-pub", lastEditedAt: "2026-11-20T00:00:00.000Z" }),
      card({ id: "fresh-pub", lastEditedAt: "2026-11-28T00:00:00.000Z" }),
      card({ id: "old-review", status: "review", stampedStatus: "review", statusChangedAt: "2026-11-20T00:00:00.000Z", lastEditedAt: "2026-11-20T00:00:00.000Z" }),
      // a note added later does not restart the 7 days
      card({ id: "old-review-noted", status: "review", stampedStatus: "review", statusChangedAt: "2026-11-20T00:00:00.000Z", lastEditedAt: "2026-11-29T00:00:00.000Z" }),
      card({ id: "new-review", status: "review", stampedStatus: "review", statusChangedAt: "2026-11-27T00:00:00.000Z", lastEditedAt: "2026-11-27T00:00:00.000Z" }),
      card({ id: "stuck-found", status: "found", statusChangedAt: "2026-11-01T00:00:00.000Z" }),
    ], now, opts);
    expect(r.timeoutReview).toEqual(["old-review", "old-review-noted"]);
    expect(r.archive).toEqual(["old-pub"]);
    expect(r.expired).toEqual(["stuck-found"]);
    expect(r.stuck).toEqual([]);
  });
});

describe("selectForCleanup (archive only finished work)", () => {
  const now = new Date("2026-12-10T00:00:00Z");
  const old = "2026-12-01T00:00:00.000Z"; // 9 days
  const twoDays = "2026-12-08T00:00:00.000Z";
  const opts = { retentionDays: 7, reviewTimeoutHours: 168, stuckHours: 48 };
  it("archives old published/rejected, never in-progress", () => {
    const r = selectForCleanup([card({ id: "p", status: "published", lastEditedAt: old }), card({ id: "w", status: "written", lastEditedAt: old })], now, opts);
    expect(r.archive).toEqual(["p"]);
    expect(r.stuck).toEqual(["w"]);
  });
  it("archives old rejected cards too", () => {
    expect(selectForCleanup([card({ id: "r", status: "rejected", lastEditedAt: old })], now, opts).archive).toEqual(["r"]);
  });
  it("in-progress card untouched for 48h+ is stuck", () => {
    const r = selectForCleanup([card({ id: "a", status: "assigned", statusChangedAt: twoDays }), card({ id: "f", status: "found", statusChangedAt: "2026-12-09T12:00:00.000Z" })], now, opts);
    expect(r.stuck).toEqual(["a"]);
    expect(r.expired).toEqual([]);
  });
  it("found/draft untouched for 48h+ expire; assigned…translated get stuck", () => {
    const r = selectForCleanup(
      (["found", "draft", "assigned", "written", "illustrated", "approved", "translated"] as const).map((status) => card({ id: status, status, statusChangedAt: twoDays })),
      now, opts,
    );
    expect(r.expired).toEqual(["found", "draft"]);
    expect(r.stuck).toEqual(["assigned", "written", "illustrated", "approved", "translated"]);
  });
  it("counts from StatusChangedAt, not lastEditedAt: a claim does not make a card look alive", () => {
    const r = selectForCleanup([
      card({ id: "w", status: "written", statusChangedAt: old, lastEditedAt: "2026-12-09T23:00:00.000Z" }),
      card({ id: "f", status: "found", statusChangedAt: old, lastEditedAt: "2026-12-09T23:00:00.000Z" }),
    ], now, opts);
    expect(r.stuck).toEqual(["w"]);
    expect(r.expired).toEqual(["f"]);
  });
  it("falls back to createdAt when StatusChangedAt is missing", () => {
    const r = selectForCleanup([
      card({ id: "old", status: "written", createdAt: old, lastEditedAt: "2026-12-09T23:00:00.000Z" }),
      card({ id: "new", status: "written", createdAt: "2026-12-09T00:00:00.000Z" }),
    ], now, opts);
    expect(r.stuck).toEqual(["old"]);
  });
  it("a card claimed 3+ times without a status change goes to review, even when its status changed recently", () => {
    const recent = "2026-12-09T20:00:00.000Z";
    const r = selectForCleanup([
      card({ id: "loop", status: "assigned", statusChangedAt: recent, claims: 3 }),
      card({ id: "two", status: "assigned", statusChangedAt: recent, claims: 2 }),
      card({ id: "found", status: "found", statusChangedAt: recent, claims: 5 }),
      card({ id: "ready", status: "ready", statusChangedAt: recent, claims: 9 }),
      card({ id: "both", status: "written", statusChangedAt: old, claims: 4 }),
    ], now, opts);
    expect(r.overclaimed).toEqual(["loop", "found"]);
    expect(r.stuck).toEqual(["both"]);
  });
  it("a status changed by hand in Notion counts from the last edit, its stale claims are ignored", () => {
    const recent = "2026-12-09T20:00:00.000Z";
    const r = selectForCleanup([
      // the owner moved it back to assigned yesterday: StatusChangedAt/Claims belong to the old status
      card({ id: "manual", status: "assigned", stampedStatus: "written", statusChangedAt: old, claims: 5, lastEditedAt: recent }),
      // stamped by the CLI: the old rule
      card({ id: "cli", status: "assigned", stampedStatus: "assigned", statusChangedAt: old, lastEditedAt: recent }),
      // manual change long ago, untouched since → stuck
      card({ id: "manual-old", status: "written", stampedStatus: "assigned", statusChangedAt: recent, lastEditedAt: old }),
    ], now, opts);
    expect(r.stuck).toEqual(["cli", "manual-old"]);
    expect(r.overclaimed).toEqual([]);
  });
  it("ready cards in hold mode are not stuck", () => {
    const r = selectForCleanup([card({ id: "r", status: "ready", lastEditedAt: old })], now, opts);
    expect(r.stuck).toEqual([]);
    expect(r.archive).toEqual([]);
  });
});

describe("cleanupNotion", () => {
  const now = new Date("2026-12-10T00:00:00Z");
  const old = "2026-12-01T00:00:00.000Z";
  const base = { now, retentionDays: 7, reviewTimeoutHours: 168, stuckHours: 48, maxArchive: 100, yes: false };
  const makeRepo = (cards: Card[], fresh: Record<string, Partial<Card>> = {}) => ({
    listAll: vi.fn(async () => cards),
    getCard: vi.fn(async (id: string) => ({ ...cards.find((c) => c.id === id)!, ...fresh[id] })),
    update: vi.fn(async () => ({})),
    updateInternal: vi.fn(async () => ({})),
    archive: vi.fn(async () => {}),
  });

  it("sends stuck cards to review and archives only finished ones", async () => {
    const repo = makeRepo([card({ id: "p", status: "published", lastEditedAt: old }), card({ id: "w", status: "written", statusChangedAt: old })]);
    const res = await cleanupNotion(repo as never, { ...base, dryRun: false });
    expect(repo.updateInternal).toHaveBeenCalledWith("w", { status: "review", reviewReason: "застряла в written больше 48 ч" }, "cleanup", "застряла");
    expect(repo.archive).toHaveBeenCalledWith("p");
    expect(repo.archive).not.toHaveBeenCalledWith("w");
    expect(res).toMatchObject({ archived: 1, stuck: 1 });
  });

  it("one failing card does not stop the others; errors are collected", async () => {
    const repo = makeRepo([
      card({ id: "w1", status: "written", lastEditedAt: old }),
      card({ id: "w2", status: "written", lastEditedAt: old }),
      card({ id: "p", status: "published", lastEditedAt: old }),
    ]);
    repo.updateInternal.mockImplementation(async (id: string) => {
      if (id === "w1") throw new Error("boom");
      return {};
    });
    const res = await cleanupNotion(repo as never, { ...base, dryRun: false });
    expect(repo.updateInternal).toHaveBeenCalledWith("w2", expect.anything(), "cleanup", expect.any(String));
    expect(repo.archive).toHaveBeenCalledWith("p");
    expect(res.errors).toEqual([{ id: "w1", error: "boom" }]);
  });

  it("skips a card changed since listing (status or lastEditedAt)", async () => {
    const repo = makeRepo(
      [
        card({ id: "w", status: "written", lastEditedAt: old }),
        card({ id: "p", status: "published", lastEditedAt: old }),
        card({ id: "r", status: "review", lastEditedAt: old }),
      ],
      { w: { lastEditedAt: "2026-12-09T23:00:00.000Z" }, p: { status: "ready" }, r: { status: "approved" } },
    );
    const res = await cleanupNotion(repo as never, { ...base, reviewTimeoutHours: 24, dryRun: false });
    expect(repo.updateInternal).not.toHaveBeenCalled();
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.archive).not.toHaveBeenCalled();
    expect(res.skipped).toBe(3);
    expect(res.errors).toEqual([]);
  });

  it("rejects expired found/draft cards", async () => {
    const repo = makeRepo([card({ id: "f", status: "found", lastEditedAt: old }), card({ id: "d", status: "draft", flow: "tg", lastEditedAt: old })]);
    const res = await cleanupNotion(repo as never, { ...base, dryRun: false });
    for (const id of ["f", "d"]) {
      expect(repo.updateInternal).toHaveBeenCalledWith(id, { status: "rejected", reviewReason: "устарела: не взяли в работу за 48 ч" }, "cleanup", "устарела");
    }
    expect(res).toMatchObject({ expired: 2, stuck: 0 });
  });

  it("sends an over-claimed card to review with the count in the note", async () => {
    const repo = makeRepo([card({ id: "a", status: "assigned", statusChangedAt: "2026-12-09T20:00:00.000Z", claims: 3 })]);
    const res = await cleanupNotion(repo as never, { ...base, dryRun: false });
    expect(repo.updateInternal).toHaveBeenCalledWith("a", { status: "review", reviewReason: "захватов без смены статуса: 3 (assigned)" }, "cleanup", "зациклилась");
    expect(res).toMatchObject({ overclaimed: 1, stuck: 0 });
  });

  it("dry run touches nothing", async () => {
    const repo = makeRepo([card({ id: "w", status: "written", lastEditedAt: old })]);
    const res = await cleanupNotion(repo as never, { ...base, dryRun: true });
    expect(repo.updateInternal).not.toHaveBeenCalled();
    expect(res).toMatchObject({ dryRun: true, stuck: 1 });
  });
});

describe("setupNotion", () => {
  it("patches the schema first, then migrates Published cards, then drops Published", async () => {
    const calls: string[] = [];
    const db = { properties: { Title: { type: "title", title: {} }, Published: { type: "checkbox", checkbox: {} } } };
    const http = {
      async request(method: string, path: string, body?: any) {
        calls.push(`${method} ${path}${body?.properties && path.startsWith("/databases") ? ` ${JSON.stringify(Object.keys(body.properties).includes("Published"))}` : ""}`);
        if (method === "GET") return db;
        if (path.endsWith("/query")) return { results: [{ id: "pg1" }], has_more: false };
        return {};
      },
    };
    const res = await setupNotion(http as never, "db");
    expect(res.migratedPublished).toBe(1);
    expect(calls).toEqual([
      "GET /databases/db",
      "PATCH /databases/db false",
      "POST /databases/db/query",
      "PATCH /pages/pg1",
      "PATCH /databases/db true",
    ]);
  });
});
