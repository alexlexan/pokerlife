// parser/src/newsroom/cards.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NotionHttp } from "./notion/http";
import { Card, CardProps, Flow, Status, cardFromPage, cardPropsPatch, nextStatus, P } from "./card";
import { Sections, SectionKey, SECTION_ORDER, parseBody, renderSection, headingBlock, MediaItem } from "./body";

export const LOCK_TTL_MS = 60 * 60 * 1000;

export interface CardFull { card: Card; sections: Sections }
export type CardInput = CardProps & { title: string; flow: Flow; status: Status } & Partial<Omit<Sections, "log">>;
export type CardPatch = CardProps & Partial<Omit<Sections, "log">>;

export interface CardsRepo {
  list(q: { status?: Status; flow?: Flow; limit?: number; includeLocked?: boolean }): Promise<Card[]>;
  listAll(): Promise<Card[]>;
  get(id: string): Promise<CardFull>;
  create(input: CardInput, agent: string, note: string): Promise<Card>;
  update(id: string, patch: CardPatch, agent: string, note: string): Promise<Card>;
  claim(id: string, agent: string): Promise<Card>;
  archive(id: string): Promise<void>;
}

const SECTION_KEYS: (keyof Omit<Sections, "log">)[] = ["ru", "en", "sources", "media"];

export function createCardsRepo(opts: { http: NotionHttp; dbId: string; now?: () => Date }): CardsRepo {
  const { http, dbId } = opts;
  const now = opts.now ?? (() => new Date());

  const isLocked = (c: Card) => !!c.lockedBy && !!c.lockedAt && now().getTime() - Date.parse(c.lockedAt) < LOCK_TTL_MS;
  const logLine = (agent: string, status: Status, note: string) =>
    `${now().toISOString()} · ${agent} · ${status} · ${note.replace(/\s+/g, " ").trim()}`;

  async function query(filter: any | undefined, limit: number): Promise<Card[]> {
    const out: Card[] = [];
    let cursor: string | undefined;
    do {
      const res = await http.request("POST", `/databases/${dbId}/query`, {
        page_size: Math.min(100, limit - out.length),
        sorts: [{ timestamp: "created_time", direction: "ascending" }],
        ...(filter ? { filter } : {}),
        ...(cursor ? { start_cursor: cursor } : {}),
      });
      out.push(...res.results.map(cardFromPage));
      cursor = res.has_more ? res.next_cursor : undefined;
    } while (cursor && out.length < limit);
    return out;
  }

  async function listChildren(id: string): Promise<any[]> {
    const out: any[] = [];
    let cursor: string | undefined;
    do {
      const res = await http.request("GET", `/blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`);
      out.push(...res.results);
      cursor = res.has_more ? res.next_cursor : undefined;
    } while (cursor);
    return out;
  }

  async function append(id: string, blocks: any[], after?: string | null): Promise<any[]> {
    const added: any[] = [];
    let anchor = after ?? undefined;
    for (let i = 0; i < blocks.length; i += 100) {
      const res = await http.request("PATCH", `/blocks/${id}/children`, { children: blocks.slice(i, i + 100), ...(anchor ? { after: anchor } : {}) });
      added.push(...res.results);
      if (anchor && res.results.length) anchor = res.results[res.results.length - 1].id;
    }
    return added;
  }

  /** Rewrites changed sections in place and appends one journal line. */
  async function writeBody(id: string, patch: Partial<Sections>, log: string) {
    const blocks = await listChildren(id);
    const { index } = parseBody(blocks);
    for (const key of SECTION_ORDER) {
      const changed = key === "log" ? true : (patch as any)[key] !== undefined;
      if (!changed) continue;
      const content = key === "log" ? renderSection("log", { log: [log] }) : renderSection(key, patch);
      const idx = index[key];
      if (idx?.headingId) {
        if (key !== "log") for (const bid of idx.blockIds) await http.request("DELETE", `/blocks/${bid}`);
        const after = key === "log" ? idx.blockIds[idx.blockIds.length - 1] ?? idx.headingId : idx.headingId;
        await append(id, content, after);
      } else {
        // Legacy card or missing section: delete the heading-less RU text when replacing it, add heading + content at the end
        if (key === "ru" && idx && !idx.headingId) for (const bid of idx.blockIds) await http.request("DELETE", `/blocks/${bid}`);
        await append(id, [headingBlock(key), ...content]);
      }
    }
  }

  async function getCard(id: string): Promise<Card> {
    return cardFromPage(await http.request("GET", `/pages/${id}`));
  }

  return {
    async list({ status, flow, limit = 50, includeLocked = false }) {
      const and: any[] = [];
      if (status) and.push({ property: P.status, select: { equals: status } });
      if (flow) and.push({ property: P.flow, select: { equals: flow } });
      const cards = await query(and.length ? { and } : undefined, includeLocked ? limit : limit * 2);
      return cards.filter((c) => includeLocked || !isLocked(c)).slice(0, limit);
    },

    async listAll() {
      return query(undefined, 10_000);
    },

    async get(id) {
      const [card, blocks] = await Promise.all([getCard(id), listChildren(id)]);
      return { card, sections: parseBody(blocks).sections };
    },

    async create(input, agent, note) {
      const { ru, en, sources, media, ...props } = input;
      const body: Partial<Sections> = { ru: ru ?? null, en: en ?? null, sources: sources ?? [], media: (media ?? []) as MediaItem[], log: [logLine(agent, input.status, note)] };
      const children = SECTION_ORDER.flatMap((k) => [headingBlock(k), ...renderSection(k as SectionKey, body)]);
      const page = await http.request("POST", "/pages", {
        parent: { database_id: dbId },
        properties: cardPropsPatch({ attempts: 0, ...props }),
        children: children.slice(0, 100),
      });
      if (children.length > 100) await append(page.id, children.slice(100));
      return cardFromPage(page);
    },

    async update(id, patch, agent, note) {
      const current = await getCard(id);
      const props: CardProps = {};
      for (const [k, v] of Object.entries(patch)) if (!SECTION_KEYS.includes(k as any)) (props as any)[k] = v;
      let status = current.status;
      let reason = note;
      if (patch.status) {
        const next = nextStatus(current, patch.status);
        status = next.status;
        props.status = next.status;
        props.attempts = next.attempts;
        if (next.reason) {
          props.reviewReason = next.reason;
          reason = `${note} → ${next.reason}`;
        }
      }
      props.lockedBy = null;
      props.lockedAt = null;
      const page = await http.request("PATCH", `/pages/${id}`, { properties: cardPropsPatch(props) });
      const sections: Partial<Sections> = {};
      for (const k of SECTION_KEYS) if ((patch as any)[k] !== undefined) (sections as any)[k] = (patch as any)[k];
      await writeBody(id, sections, logLine(agent, status, reason));
      return cardFromPage(page);
    },

    async claim(id, agent) {
      const current = await getCard(id);
      if (isLocked(current) && current.lockedBy !== agent) throw new Error(`locked by ${current.lockedBy}`);
      const page = await http.request("PATCH", `/pages/${id}`, {
        properties: cardPropsPatch({ lockedBy: agent, lockedAt: now().toISOString() }),
      });
      return cardFromPage(page);
    },

    async archive(id) {
      await http.request("PATCH", `/pages/${id}`, { archived: true });
    },
  };
}

export function cardsRepoFromEnv(http: NotionHttp): CardsRepo {
  const dbId = process.env.NOTION_DATABASE_ID;
  if (!dbId) throw new Error("NOTION_DATABASE_ID is not set");
  return createCardsRepo({ http, dbId });
}
