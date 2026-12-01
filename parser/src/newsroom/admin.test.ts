// parser/src/newsroom/admin.test.ts
import { describe, it, expect } from "vitest";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { setupNotion, planSchemaPatch, selectForCleanup, DESK_PROPERTIES } from "./admin";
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
  priority: null, source: null, image: null, reviewReason: null, postSlug: null, lockedBy: null, lockedAt: null, attempts: 0, unknownStatus: null,
  tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: [], date: null },
  createdAt: "2026-11-01T00:00:00.000Z", lastEditedAt: "2026-11-01T00:00:00.000Z", ...over,
});

describe("selectForCleanup", () => {
  const now = new Date("2026-11-30T00:00:00.000Z");
  const opts = { retentionDays: 7, reviewTimeoutHours: 168 };

  it("times out old review cards and deletes everything else older than retention", () => {
    const r = selectForCleanup([
      card({ id: "old-pub", lastEditedAt: "2026-11-20T00:00:00.000Z" }),
      card({ id: "fresh-pub", lastEditedAt: "2026-11-28T00:00:00.000Z" }),
      card({ id: "old-review", status: "review", lastEditedAt: "2026-11-20T00:00:00.000Z" }),
      card({ id: "new-review", status: "review", lastEditedAt: "2026-11-27T00:00:00.000Z" }),
      card({ id: "stuck-found", status: "found", lastEditedAt: "2026-11-01T00:00:00.000Z" }),
    ], now, opts);
    expect(r.timeoutReview).toEqual(["old-review"]);
    expect(r.archive).toEqual(["old-pub", "stuck-found"]);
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
