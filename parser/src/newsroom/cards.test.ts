// parser/src/newsroom/cards.test.ts
import { describe, it, expect } from "vitest";
import { createCardsRepo } from "./cards";
import type { NotionHttp } from "./notion/http";

/** Minimal in-memory Notion: pages with properties, blocks as ordered children. */
function fakeNotion() {
  const pages = new Map<string, any>();
  const children = new Map<string, any[]>();
  let n = 0;
  const calls: string[] = [];
  const http: NotionHttp = {
    async request(method, path, body: any) {
      calls.push(`${method} ${path}`);
      if (method === "POST" && path === "/pages") {
        const id = `p${++n}`;
        const props: any = {};
        for (const [k, v] of Object.entries<any>(body.properties)) props[k] = toRead(v);
        pages.set(id, { id, created_time: "2026-11-30T10:00:00.000Z", last_edited_time: "2026-11-30T10:00:00.000Z", properties: props });
        children.set(id, (body.children ?? []).map((b: any) => ({ ...b, id: `b${++n}` })));
        return pages.get(id);
      }
      let m = path.match(/^\/pages\/(.+)$/);
      if (m && method === "GET") return pages.get(m[1]);
      if (m && method === "PATCH") {
        const pg = pages.get(m[1]);
        for (const [k, v] of Object.entries<any>(body.properties ?? {})) pg.properties[k] = toRead(v);
        if (body.archived) pg.archived = true;
        return pg;
      }
      m = path.match(/^\/blocks\/(.+)\/children/);
      if (m && method === "GET") return { results: children.get(m[1]) ?? [], has_more: false, next_cursor: null };
      if (m && method === "PATCH") {
        const list = children.get(m[1]) ?? [];
        const added = body.children.map((b: any) => ({ ...b, id: `b${++n}` }));
        const at = body.after ? list.findIndex((b) => b.id === body.after) + 1 : list.length;
        list.splice(at, 0, ...added);
        children.set(m[1], list);
        return { results: added };
      }
      m = path.match(/^\/blocks\/(.+)$/);
      if (m && method === "DELETE") {
        for (const [pid, list] of children) children.set(pid, list.filter((b) => b.id !== m![1]));
        return {};
      }
      m = path.match(/^\/databases\/(.+)\/query$/);
      if (m) {
        const status = body.filter?.and?.find((f: any) => f.property === "Status")?.select?.equals;
        const results = [...pages.values()].filter((pg) => !pg.archived && (!status || pg.properties.Status?.select?.name === status));
        return { results, has_more: false, next_cursor: null };
      }
      throw new Error(`unexpected ${method} ${path}`);
    },
  };
  return { http, pages, children, calls };
}

/** Notion write format → read format for the fields the repo uses. */
function toRead(v: any) {
  if (v.title) return { type: "title", title: v.title.map((t: any) => ({ plain_text: t.text.content })) };
  if (v.rich_text) return { type: "rich_text", rich_text: v.rich_text.map((t: any) => ({ plain_text: t.text.content })) };
  if ("select" in v) return { type: "select", select: v.select };
  if (v.multi_select) return { type: "multi_select", multi_select: v.multi_select };
  if ("number" in v) return { type: "number", number: v.number };
  if ("url" in v) return { type: "url", url: v.url };
  if ("date" in v) return { type: "date", date: v.date };
  return v;
}

const now = () => new Date("2026-11-30T12:00:00.000Z");

describe("cards repo", () => {
  it("creates a card with body sections and a journal line", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const card = await repo.create({ title: "Новость", flow: "web", status: "found", source: "https://x.com/a", ru: "Кратко.", sources: ["https://x.com/a"] }, "scout", "новая находка");
    const full = await repo.get(card.id);
    expect(full.card.status).toBe("found");
    expect(full.sections.ru).toBe("Кратко.");
    expect(full.sections.sources).toEqual(["https://x.com/a"]);
    expect(full.sections.log).toEqual(["2026-11-30T12:00:00.000Z · scout · found · новая находка"]);
  });

  it("updates status, rewrites only the changed section, appends to the journal, clears the lock", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "T", flow: "web", status: "assigned", ru: "старое" }, "editor", "назначено");
    await repo.claim(id, "writer");
    await repo.update(id, { status: "written", ru: "новый текст\n\nвторой абзац" }, "writer", "написано");
    const full = await repo.get(id);
    expect(full.card.status).toBe("written");
    expect(full.card.lockedBy).toBeNull();
    expect(full.sections.ru).toBe("новый текст\n\nвторой абзац");
    expect(full.sections.log).toHaveLength(2);
  });

  it("refuses illegal transitions", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "T", flow: "web", status: "found" }, "scout", "x");
    await expect(repo.update(id, { status: "published" }, "x", "y")).rejects.toThrow("found → published is not allowed");
  });

  it("list hides cards locked within the last hour", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const a = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
    await repo.create({ title: "B", flow: "web", status: "found" }, "scout", "x");
    await repo.claim(a.id, "editor");
    expect((await repo.list({ status: "found" })).map((c) => c.title)).toEqual(["B"]);
  });

  it("claim fails when another agent holds a fresh lock", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
    await repo.claim(id, "editor");
    await expect(repo.claim(id, "writer")).rejects.toThrow("locked by editor");
  });
});
