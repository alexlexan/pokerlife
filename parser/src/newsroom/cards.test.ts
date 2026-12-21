// parser/src/newsroom/cards.test.ts
import { describe, it, expect } from "vitest";
import { createCardsRepo, checkTgImage, checkHiddenEn, resetHiddenEnOnNewImage } from "./cards";
import { NotionError, type NotionHttp } from "./notion/http";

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
        const notStatus = body.filter?.and?.find((f: any) => f.property === "Status")?.select?.does_not_equal;
        const unknownOnly = body.filter?.and?.some((f: any) => f.property === "UnknownPlayers" && f.rich_text?.is_not_empty);
        const sourceIn: string[] | undefined = body.filter?.or
          ?.filter((f: any) => f.property === "Source")
          .map((f: any) => f.url.equals);
        const results = [...pages.values()].filter((pg) => !pg.archived
          && (!status || pg.properties.Status?.select?.name === status)
          && (!notStatus || pg.properties.Status?.select?.name !== notStatus)
          && (!unknownOnly || (pg.properties.UnknownPlayers?.rich_text ?? []).length > 0)
          && (!sourceIn || sourceIn.includes(pg.properties.Source?.url)));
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
  if ("checkbox" in v) return { type: "checkbox", checkbox: v.checkbox };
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
    const { id } = await repo.create({ title: "T", flow: "web", status: "found", ru: "старое" }, "editor", "найдено");
    await repo.update(id, { status: "assigned" }, "editor", "назначено");
    await repo.claim(id, "writer");
    await repo.update(id, { status: "written", ru: "новый текст\n\nвторой абзац" }, "writer", "написано");
    const full = await repo.get(id);
    expect(full.card.status).toBe("written");
    expect(full.card.lockedBy).toBeNull();
    expect(full.sections.ru).toBe("новый текст\n\nвторой абзац");
    expect(full.sections.log).toHaveLength(3);
  });

  it("refuses illegal transitions", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "T", flow: "web", status: "found" }, "scout", "x");
    await expect(repo.update(id, { status: "approved" }, "x", "y")).rejects.toThrow("found → approved is not allowed");
  });

  it("list hides freshly locked cards", async () => {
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

  it("claim fails even for the same agent name while the lock is fresh", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
    await repo.claim(id, "writer");
    await expect(repo.claim(id, "writer")).rejects.toThrow("locked by writer");
  });

  it("claim detects a lost race by re-reading the lock", async () => {
    const f = fakeNotion();
    const racing: NotionHttp = {
      async request(method, path, body) {
        const res = await f.http.request(method, path, body);
        if (method === "PATCH" && path.startsWith("/pages/") && body?.properties?.LockedBy) {
          f.pages.get(path.slice(7)).properties.LockedBy = { type: "rich_text", rich_text: [{ plain_text: "rival" }] };
        }
        return res;
      },
    };
    const repo = createCardsRepo({ http: racing, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
    await expect(repo.claim(id, "writer")).rejects.toThrow("lost the lock to rival");
  });

  it("update writes the body before the properties", async () => {
    const f = fakeNotion();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "s", "x");
    await repo.update(id, { status: "assigned", ru: "текст" }, "s", "y");
    const iBody = f.calls.findIndex((c, i) => i > 0 && c.startsWith("PATCH /blocks/"));
    const iProps = f.calls.findIndex((c) => c === `PATCH /pages/${id}`);
    expect(iBody).toBeGreaterThan(-1);
    expect(iBody).toBeLessThan(iProps);
  });

  it("a failed body write leaves the card in its old status", async () => {
    const f = fakeNotion();
    const failing: NotionHttp = {
      async request(method, path, body) {
        if (method === "PATCH" && path.endsWith("/children")) throw new Error("boom");
        return f.http.request(method, path, body);
      },
    };
    const ok = createCardsRepo({ http: f.http, dbId: "db", now });
    const { id } = await ok.create({ title: "A", flow: "web", status: "found" }, "s", "x");
    const bad = createCardsRepo({ http: failing, dbId: "db", now });
    await expect(bad.update(id, { status: "assigned", ru: "t" }, "s", "y")).rejects.toThrow("boom");
    expect((await ok.get(id)).card.status).toBe("found");
  });

  it("replacing a section appends the new blocks before deleting the old ones", async () => {
    const f = fakeNotion();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found", ru: "старое" }, "s", "x");
    f.calls.length = 0;
    await repo.update(id, { ru: "новое" }, "s", "y");
    const firstDelete = f.calls.findIndex((c) => c.startsWith("DELETE"));
    const firstAppend = f.calls.findIndex((c) => c.startsWith("PATCH /blocks/"));
    expect(firstAppend).toBeLessThan(firstDelete);
    expect((await repo.get(id)).sections.ru).toBe("новое");
  });

  it("a failed delete never loses the new text", async () => {
    const f = fakeNotion();
    const failing: NotionHttp = {
      async request(method, path, body) {
        if (method === "DELETE") throw new Error("boom");
        return f.http.request(method, path, body);
      },
    };
    const repo = createCardsRepo({ http: failing, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found", ru: "старое" }, "s", "x");
    await expect(repo.update(id, { ru: "новое" }, "s", "y")).rejects.toThrow("boom");
    expect((await repo.get(id)).sections.ru).toContain("новое");
  });

  it("rejects invalid agent input before touching Notion", async () => {
    const f = fakeNotion();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now });
    await expect(repo.create({ title: "", flow: "web", status: "found" } as never, "s", "x")).rejects.toThrow("title");
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "s", "x");
    f.calls.length = 0;
    await expect(repo.update(id, { titleRu: "x" } as never, "s", "y")).rejects.toThrow("allowed keys");
    await expect(repo.update(id, { postSlug: "x" } as never, "s", "y")).rejects.toThrow("postSlug");
    expect(f.calls).toEqual([]);
  });

  it("updateInternal may set postSlug", async () => {
    const f = fakeNotion();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "s", "x");
    await repo.updateInternal(id, { postSlug: "slug-1" }, "s", "y");
    expect((await repo.get(id)).card.postSlug).toBe("slug-1");
  });

  it("list({status:review}) includes cards with an unknown raw status", async () => {
    const f = fakeNotion();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now });
    const a = await repo.create({ title: "A", flow: "web", status: "found" }, "s", "x");
    f.pages.get(a.id).properties.Status = { type: "select", select: { name: "Zzz" } };
    await repo.create({ title: "B", flow: "web", status: "found" }, "s", "x");
    expect((await repo.list({ status: "review" })).map((c) => c.title)).toEqual(["A"]);
  });

  it("update refuses a card locked by another agent", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "editor", "x");
    await repo.claim(id, "writer-1");
    await expect(repo.update(id, { status: "assigned" }, "writer-2", "x")).rejects.toThrow(/locked by writer-1/);
    expect((await repo.get(id)).card.status).toBe("found");
  });

  it("update by the lock owner passes", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "editor", "x");
    await repo.claim(id, "writer-1");
    await expect(repo.update(id, { status: "assigned" }, "writer-1", "x")).resolves.toBeTruthy();
  });

  it("a lock stays fresh for 2 hours, then anyone may write", async () => {
    const f = fakeNotion();
    let t = now();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now: () => t });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "editor", "x");
    await repo.claim(id, "writer-1");
    t = new Date(now().getTime() + 90 * 60_000);
    await expect(repo.update(id, { status: "assigned" }, "writer-2", "x")).rejects.toThrow(/locked by writer-1/);
    t = new Date(now().getTime() + 121 * 60_000);
    await expect(repo.update(id, { status: "assigned" }, "writer-2", "x")).resolves.toBeTruthy();
  });

  it("create returns the existing card when one with the same source exists", async () => {
    const f = fakeNotion();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now });
    const first = await repo.create({ title: "x", flow: "web", status: "found", source: "https://site.com/a" }, "scout-a", "n");
    f.calls.length = 0;
    const res = await repo.create({ title: "x", flow: "web", status: "found", source: "https://site.com/a/?utm_source=t" }, "scout-x", "n");
    expect(res.id).toBe(first.id);
    expect(res.existed).toBe(true);
    expect(f.calls.some((c) => c === "POST /pages")).toBe(false);
  });

  it("create matches a legacy card whose stored source was not normalized", async () => {
    const f = fakeNotion();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now });
    const old = await repo.create({ title: "x", flow: "web", status: "found" }, "s", "n");
    f.pages.get(old.id).properties.Source = { type: "url", url: "https://site.com/b/#top" };
    const res = await repo.create({ title: "x", flow: "web", status: "found", source: "https://site.com/b/#top" }, "s", "n");
    expect(res.id).toBe(old.id);
  });

  it("update reads the page once per write", async () => {
    const f = fakeNotion();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "editor", "x");
    f.calls.length = 0;
    await repo.update(id, { status: "assigned" }, "editor", "x");
    expect(f.calls.filter((c) => c === `GET /pages/${id}`)).toHaveLength(1);
  });

  it("data cards are never deduped by source (one player profile → many big cashes)", async () => {
    const f = fakeNotion();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now });
    const a = await repo.create({ title: "Cash 1", flow: "data", status: "found", source: "https://hendonmob.com/player.php?n=1" }, "data-desk", "n");
    const b = await repo.create({ title: "Cash 2", flow: "data", status: "found", source: "https://hendonmob.com/player.php?n=1" }, "data-desk", "n");
    expect(b.id).not.toBe(a.id);
    expect(b.existed).toBeUndefined();
    expect(f.calls.filter((c) => c === "POST /pages")).toHaveLength(2);
  });

  it("create stores the normalized source", async () => {
    const f = fakeNotion();
    const repo = createCardsRepo({ http: f.http, dbId: "db", now });
    const c = await repo.create({ title: "x", flow: "web", status: "found", source: "https://Site.com/c/?utm_medium=x" }, "s", "n");
    expect(c.source).toBe("https://site.com/c");
    expect(c.existed).toBeUndefined();
  });

  it("list({unknownPlayers}) returns only non-rejected cards that name players missing from the base", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    await repo.create({ title: "A", flow: "web", status: "found", unknownPlayers: ["Klemens Roiter"] }, "scout", "x");
    await repo.create({ title: "B", flow: "web", status: "found" }, "scout", "x");
    const c = await repo.create({ title: "C", flow: "web", status: "found", unknownPlayers: ["Ivan Petrov"] }, "scout", "x");
    await repo.update(c.id, { status: "rejected" }, "editor", "дубль");
    const list = await repo.list({ unknownPlayers: true });
    expect(list.map((x) => [x.title, x.unknownPlayers])).toEqual([["A", ["Klemens Roiter"]]]);
  });

  it("headline: TG cards only; a TG titleEn only translates a chosen headline", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const tg = await repo.create({ title: "И еще важная инфа я подписал стак по доте 2", flow: "tg", status: "draft" }, "parser", "x");
    await expect(repo.update(tg.id, { titleEn: "Zlotnikov signs" }, "translator", "x")).rejects.toThrow(/no chosen headline/);
    const decided = await repo.update(tg.id, { status: "approved", headline: "title", title: "Злотников подписал команду по Dota 2" }, "tgmod", "x");
    expect([decided.headline, decided.title]).toEqual(["title", "Злотников подписал команду по Dota 2"]);
    const translated = await repo.update(tg.id, { status: "translated", titleEn: "Zlotnikov signs a Dota 2 team" }, "translator", "x");
    expect(translated.titleEn).toBe("Zlotnikov signs a Dota 2 team");
    const none = await repo.update(tg.id, { headline: "none" }, "tgmod", "x");
    expect([none.headline, none.titleEn]).toEqual(["none", null]);
    const web = await repo.create({ title: "Новость", flow: "web", status: "found" }, "scout", "x");
    await expect(repo.update(web.id, { headline: "none" }, "editor", "x")).rejects.toThrow(/only for TG cards/);
  });

  it("update with unknownPlayers: [] clears the names", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found", unknownPlayers: ["Klemens Roiter"] }, "scout", "x");
    await repo.update(id, { unknownPlayers: [] }, "data-desk", "игроки заведены");
    expect((await repo.getCard(id)).unknownPlayers).toEqual([]);
  });

  describe("a Notion database without the newer optional properties", () => {
    /** Notion as it answers when `missing` properties do not exist in the database. */
    function olderDb(missing: string[]) {
      const f = fakeNotion();
      const sent: any[] = [];
      const http: NotionHttp = {
        async request(method, path, body: any) {
          if (body?.properties) {
            sent.push({ method, path, props: Object.keys(body.properties) });
            const bad = missing.find((m) => m in body.properties);
            if (bad) throw new NotionError(400, `${bad} is not a property that exists.`);
          }
          const filters = JSON.stringify(body?.filter ?? {});
          const badFilter = missing.find((m) => filters.includes(`"property":"${m}"`));
          if (badFilter) throw new NotionError(400, `Could not find property with name or id: ${badFilter}`);
          return f.http.request(method, path, body);
        },
      };
      const warnings: string[] = [];
      const repo = createCardsRepo({ http, dbId: "db", now, warn: (m) => warnings.push(m) });
      return { repo, sent, warnings, pages: f.pages };
    }

    it("never drops a headline decision silently: a database without Headline fails the update", async () => {
      const { repo } = olderDb(["Headline"]);
      const c = await repo.create({ title: "пост", flow: "tg", status: "draft" }, "parser", "x");
      await expect(repo.update(c.id, { status: "approved", headline: "none" }, "tgmod", "x")).rejects.toThrow(/Headline is not a property/);
      // writes without a decision are not affected
      await expect(repo.update(c.id, { category: "LIFE" }, "tgmod", "x")).resolves.toMatchObject({ category: "LIFE" });
    });

    it("create retries without UnknownPlayers and warns", async () => {
      const { repo, sent, warnings, pages } = olderDb(["UnknownPlayers"]);
      const c = await repo.create({ title: "A", flow: "web", status: "found", unknownPlayers: ["Ivan Petrov"] }, "scout", "x");
      expect(pages.get(c.id).properties.UnknownPlayers).toBeUndefined();
      expect(sent.filter((x) => x.path === "/pages")).toHaveLength(2);
      expect(warnings.join("\n")).toMatch(/UnknownPlayers.*not in the Notion database/);
    });

    it("update/claim retry without StampedStatus, StatusChangedAt and Claims", async () => {
      const { repo, warnings } = olderDb(["StampedStatus", "StatusChangedAt", "Claims"]);
      const c = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
      await repo.claim(c.id, "writer-1");
      const u = await repo.update(c.id, { status: "assigned", ru: "текст" }, "writer-1", "в работу");
      expect(u.status).toBe("assigned");
      expect(warnings.some((w) => w.includes("StampedStatus"))).toBe(true);
    });

    it("an error about another property is not swallowed", async () => {
      const { repo } = olderDb(["Title"]);
      await expect(repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x")).rejects.toThrow(/Title is not a property/);
    });

    it("list --unknown-players is [] with a warning when the property is missing", async () => {
      const { repo, warnings } = olderDb(["UnknownPlayers"]);
      expect(await repo.list({ unknownPlayers: true })).toEqual([]);
      expect(warnings.join("\n")).toMatch(/UnknownPlayers/);
    });
  });

  describe("StatusChangedAt / Claims", () => {
    function clock() {
      let t = Date.parse("2026-11-30T12:00:00.000Z");
      return { now: () => new Date(t), advance: (h: number) => { t += h * 3600_000; } };
    }

    it("create stamps StatusChangedAt and zero Claims", async () => {
      const { http, pages } = fakeNotion();
      const repo = createCardsRepo({ http, dbId: "db", now });
      const c = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
      expect(pages.get(c.id).properties.StatusChangedAt.date.start).toBe("2026-11-30T12:00:00.000Z");
      expect(c.statusChangedAt).toBe("2026-11-30T12:00:00.000Z");
      expect(c.claims).toBe(0);
    });

    it("claim counts up Claims and never touches StatusChangedAt", async () => {
      const { http } = fakeNotion();
      const t = clock();
      const repo = createCardsRepo({ http, dbId: "db", now: t.now });
      const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
      for (let i = 1; i <= 3; i++) {
        t.advance(3); // past the lock TTL
        const c = await repo.claim(id, `writer-${i}`);
        expect(c.claims).toBe(i);
        expect(c.statusChangedAt).toBe("2026-11-30T12:00:00.000Z");
      }
    });

    it("stamps StampedStatus with every status it stamps the time for", async () => {
      const { http, pages } = fakeNotion();
      const t = clock();
      const repo = createCardsRepo({ http, dbId: "db", now: t.now });
      const c = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
      expect(c.stampedStatus).toBe("found");
      await repo.update(c.id, { status: "assigned" }, "editor", "назначено");
      expect(pages.get(c.id).properties.StampedStatus.rich_text[0].plain_text).toBe("assigned");
    });

    it("a status changed by hand in Notion is re-stamped from the last edit at the next claim / update", async () => {
      const { http, pages } = fakeNotion();
      const t = clock();
      const repo = createCardsRepo({ http, dbId: "db", now: t.now });
      const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
      t.advance(3);
      await repo.claim(id, "editor-1");
      await repo.claim(id, "editor-1").catch(() => {});
      // the owner sets "assigned" in Notion by hand
      const pg = pages.get(id);
      pg.properties.Status = { type: "select", select: { name: "assigned" } };
      pg.last_edited_time = "2026-11-30T16:00:00.000Z";
      t.advance(3);
      let c = await repo.claim(id, "writer-1");
      expect(c.statusChangedAt).toBe("2026-11-30T16:00:00.000Z");
      expect(c.stampedStatus).toBe("assigned");
      expect(c.claims).toBe(1);
      // same through update (no status change)
      pg.properties.Status = { type: "select", select: { name: "written" } };
      pg.last_edited_time = "2026-11-30T19:00:00.000Z";
      t.advance(3);
      c = await repo.updateInternal(id, { ru: "текст" }, "writer-1", "пишу");
      expect(c.statusChangedAt).toBe("2026-11-30T19:00:00.000Z");
      expect(c.stampedStatus).toBe("written");
      expect(c.claims).toBe(0);
    });

    it("an update without a status change keeps both; a status change stamps the time and resets Claims", async () => {
      const { http } = fakeNotion();
      const t = clock();
      const repo = createCardsRepo({ http, dbId: "db", now: t.now });
      const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
      t.advance(1);
      await repo.update(id, { status: "assigned" }, "editor", "назначено");
      await repo.claim(id, "writer");
      t.advance(1);
      let c = await repo.update(id, { ru: "черновик" }, "writer", "пишу");
      expect(c.claims).toBe(1);
      expect(c.statusChangedAt).toBe("2026-11-30T13:00:00.000Z");
      c = await repo.update(id, { status: "assigned" }, "writer", "тот же статус");
      expect(c.claims).toBe(1);
      expect(c.statusChangedAt).toBe("2026-11-30T13:00:00.000Z");
      t.advance(1);
      c = await repo.update(id, { status: "written", ru: "текст" }, "writer", "написано");
      expect(c.claims).toBe(0);
      expect(c.statusChangedAt).toBe("2026-11-30T15:00:00.000Z");
    });
  });
});

describe("checkTgImage", () => {
  const tg = (mediaUrls: string[]) => ({ flow: "tg" as const, tg: { messageId: "1", channelId: "2", playerSlug: null, mediaSourceSlug: null, mediaUrls, date: null } });
  it("a TG card with channel media gets no image/media", () => {
    expect(() => checkTgImage(tg(["https://s3/m.jpg"]), { image: "https://s3/c.jpg" })).toThrow(/own photos/);
    expect(() => checkTgImage(tg(["https://s3/m.jpg"]), { media: [{ url: "https://s3/c.jpg", credit: "X" }] })).toThrow(/own photos/);
    expect(() => checkTgImage(tg(["https://s3/m.jpg"]), { status: "translated" })).not.toThrow();
  });
  it("a TG card with video-only media may get a cover", () => {
    expect(() => checkTgImage(tg(["https://s3/v.mp4"]), { image: "https://s3/c.jpg" })).not.toThrow();
    expect(() => checkTgImage(tg(["https://s3/v.mp4", "https://s3/a.jpg"]), { image: "https://s3/c.jpg" })).toThrow(/own photos/);
  });
  it("a TG card without media, or a web card, may get one", () => {
    expect(() => checkTgImage(tg([]), { image: "https://s3/c.jpg", media: [{ url: "https://s3/c.jpg", credit: "X" }] })).not.toThrow();
    expect(() => checkTgImage({ ...tg(["x"]), flow: "web" }, { image: "https://s3/c.jpg" })).not.toThrow();
  });
});

describe("a new image drops the old English check", () => {
  const checked = { image: "https://s3/old.jpg", mediaHiddenEn: ["https://s3/old.jpg"] };
  it("a changed image clears mediaHiddenEn and hideEn", () => {
    expect(resetHiddenEnOnNewImage(checked, { image: "https://s3/new.jpg" })).toEqual({ image: "https://s3/new.jpg", mediaHiddenEn: null, hideEn: false });
    expect(resetHiddenEnOnNewImage({ ...checked, mediaHiddenEn: [] }, { image: null, media: [] })).toEqual({ image: null, media: [], mediaHiddenEn: null, hideEn: false });
  });
  it("the same image, no image in the patch, an unchecked card or a fresh check keep the patch as is", () => {
    expect(resetHiddenEnOnNewImage(checked, { image: "https://s3/old.jpg" })).toEqual({ image: "https://s3/old.jpg" });
    expect(resetHiddenEnOnNewImage(checked, { status: "illustrated" })).toEqual({ status: "illustrated" });
    expect(resetHiddenEnOnNewImage({ ...checked, mediaHiddenEn: null }, { image: "https://s3/new.jpg" })).toEqual({ image: "https://s3/new.jpg" });
    const fresh = { image: "https://s3/new.jpg", mediaHiddenEn: ["https://s3/new.jpg"], hideEn: true };
    expect(resetHiddenEnOnNewImage(checked, fresh)).toEqual(fresh);
  });
});

describe("mediaHiddenEn (images hidden on the English site)", () => {
  const card = { mediaHiddenEn: null, tg: { messageId: "1", channelId: "2", playerSlug: null, mediaSourceSlug: null, mediaUrls: ["https://s3/a.jpg", "https://s3/v.mp4"], date: null, series: null }, image: null };
  it("lists only the card's own images, never a video", () => {
    expect(() => checkHiddenEn(card, [], { mediaHiddenEn: ["https://s3/a.jpg"] })).not.toThrow();
    expect(() => checkHiddenEn(card, [{ url: "https://s3/b.jpg" }], { mediaHiddenEn: ["https://s3/b.jpg"] })).not.toThrow();
    expect(() => checkHiddenEn(card, [], { mediaHiddenEn: ["https://s3/v.mp4"] })).toThrow(/only this card's images/);
    expect(() => checkHiddenEn(card, [], { mediaHiddenEn: ["https://s3/c.jpg"] })).toThrow(/only this card's images/);
    expect(() => checkHiddenEn(card, [], { image: "https://s3/c.jpg", mediaHiddenEn: ["https://s3/c.jpg"] })).not.toThrow();
    expect(() => checkHiddenEn(card, [], { mediaHiddenEn: [] })).not.toThrow();
  });
  it("hideEn: true only with every image hidden", () => {
    const c = { ...card, mediaHiddenEn: null };
    expect(() => checkHiddenEn(c, [], { mediaHiddenEn: ["https://s3/a.jpg"], hideEn: true })).not.toThrow();
    expect(() => checkHiddenEn(c, [{ url: "https://s3/b.jpg" }], { mediaHiddenEn: ["https://s3/a.jpg"], hideEn: true })).toThrow(/every image/);
    expect(() => checkHiddenEn(c, [], { hideEn: true })).toThrow(/every image/);
    expect(() => checkHiddenEn({ ...c, mediaHiddenEn: ["https://s3/a.jpg"] }, [], { hideEn: true })).not.toThrow();
  });
  it("cards update writes the check and reads it back; a stray URL is refused", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "T", flow: "web", status: "found", media: [{ url: "https://s3/a.jpg", credit: "X" }] }, "scout", "x");
    expect((await repo.getCard(id)).mediaHiddenEn).toBeNull();
    const c = await repo.update(id, { mediaHiddenEn: ["https://s3/a.jpg"], hideEn: true }, "translator-1", "картинки EN");
    expect(c.mediaHiddenEn).toEqual(["https://s3/a.jpg"]);
    expect(c.hideEn).toBe(true);
    await expect(repo.update(id, { mediaHiddenEn: ["https://s3/zzz.jpg"] }, "translator-1", "x")).rejects.toThrow(/only this card's images/);
    expect((await repo.update(id, { mediaHiddenEn: [], hideEn: false }, "translator-1", "x")).mediaHiddenEn).toEqual([]);
  });
});
