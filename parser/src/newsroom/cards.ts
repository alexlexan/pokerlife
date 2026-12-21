// parser/src/newsroom/cards.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import { NotionError, type NotionHttp } from "./notion/http";
import { Card, CardProps, Flow, Status, isVideoUrl, cardFromPage, cardPropsPatch, nextStatus, statusClock, P } from "./card";
import { validateCreate, validateUpdate } from "./validate";
import { normalizeUrl } from "./seen";
import { Sections, SectionKey, SECTION_ORDER, parseBody, renderSection, headingBlock, MediaItem } from "./body";

/** `reviewReason` the owner's «нет» in /review sets; `cards list --owner-rejected` finds these for OWNER_REJECTED_DAYS. */
export const OWNER_REJECTED = "отклонено владельцем";
export const OWNER_REJECTED_DAYS = 7;

/** How far back `listSeries` looks: a series is merged within hours; older ones are done or stuck (cleanup). */
export const SERIES_DAYS = 7;

/** Writers + photo can exceed an hour on one card. */
export const LOCK_TTL_MS = 2 * 60 * 60 * 1000;

type LockFields = Pick<Card, "lockedBy" | "lockedAt">;
/** True when `card` holds a fresh lock (younger than LOCK_TTL_MS). */
export function isLockFresh(card: LockFields, nowMs: number = Date.now()): boolean {
  return !!card.lockedBy && !!card.lockedAt && nowMs - Date.parse(card.lockedAt) < LOCK_TTL_MS;
}
/** True when `card` holds a fresh lock taken by someone other than `agent`: writes by `agent` must be refused. */
export function isLockedByOther(card: LockFields, agent: string, nowMs: number = Date.now()): boolean {
  return isLockFresh(card, nowMs) && card.lockedBy !== agent;
}

export interface CardFull { card: Card; sections: Sections }
export type CardInput = CardProps & { title: string; flow: Flow; status: Status } & Partial<Omit<Sections, "log">>;
export type CardPatch = CardProps & Partial<Omit<Sections, "log">>;
/** Agent input is validated (see validate.ts); `updateInternal` is for our own code (publish sets postSlug) and skips key checks. */

export interface CardsRepo {
  /** unknownPlayers: only cards (not rejected) that name players missing from the base. */
  list(q: { status?: Status; flow?: Flow; limit?: number; includeLocked?: boolean; unknownPlayers?: boolean; ownerRejected?: boolean }): Promise<Card[]>;
  listAll(): Promise<Card[]>;
  /** TG cards with a series id (TgSeries), created in the last SERIES_DAYS, any status; [] before the property exists. */
  listSeries(): Promise<Card[]>;
  get(id: string): Promise<CardFull>;
  /** Properties only (one GET, no body). */
  getCard(id: string): Promise<Card>;
  /** Dedupes by source (except flow=data): if a card with the same (normalized) source exists, returns it with `existed: true`. */
  create(input: CardInput, agent: string, note: string): Promise<Card & { existed?: true }>;
  update(id: string, patch: CardPatch, agent: string, note: string): Promise<Card>;
  updateInternal(id: string, patch: CardPatch, agent: string, note: string): Promise<Card>;
  claim(id: string, agent: string): Promise<Card>;
  archive(id: string): Promise<void>;
}

const SECTION_KEYS: (keyof Omit<Sections, "log">)[] = ["ru", "en", "sources", "media"];

/**
 * Card properties added after the database was first set up (`nr-admin notion setup` adds them). A database that
 * lacks one still works: writes go without it (with a warning) instead of failing the whole card.
 */
const OPTIONAL_PROPS = [P.unknownPlayers, P.stampedStatus, P.statusChangedAt, P.claims, P.tgSeries, P.mediaHiddenEn, P.hideEn];

/** The optional property a Notion 400 says does not exist ("X is not a property that exists", "Could not find property … X"). */
export function missingOptionalProp(e: unknown): string | null {
  if (!(e instanceof NotionError) || e.status !== 400) return null;
  if (!/is not a property that exists|Could not find property/i.test(e.message)) return null;
  return OPTIONAL_PROPS.find((name) => new RegExp(`(^|[^A-Za-z])${name}([^A-Za-z]|$)`).test(e.message)) ?? null;
}

/** Headline rules that depend on the card: only TG cards decide one, and a TG titleEn translates a chosen headline. */
export function checkHeadline(current: Pick<Card, "flow" | "headline">, patch: CardPatch): void {
  if (patch.headline !== undefined && current.flow !== "tg") throw new Error("headline is decided only for TG cards (web/data cards always have a title)");
  if (current.flow !== "tg" || typeof patch.titleEn !== "string") return;
  const headline = patch.headline !== undefined ? patch.headline : current.headline;
  if (headline !== "title") throw new Error('this TG card has no chosen headline (headline is not "title"): do not write titleEn');
}

/** Every image a card can publish with: the channel's own media (TG), the body's media, the photo editor's image. */
export function cardImages(card: Pick<Card, "tg" | "image">, media: MediaItem[]): string[] {
  return [...new Set([...card.tg.mediaUrls, ...media.map((m) => m.url), ...(card.image ? [card.image] : [])])].filter((u) => !isVideoUrl(u));
}

/** mediaHiddenEn lists only the card's own images (photos.md «Картинки на английской версии»); `media` — after this patch. */
export function checkHiddenEn(current: Pick<Card, "tg" | "image" | "mediaHiddenEn">, media: MediaItem[], patch: CardPatch): void {
  const images = cardImages({ ...current, image: patch.image !== undefined ? patch.image : current.image }, media);
  const own = new Set(images);
  const hidden = patch.mediaHiddenEn !== undefined ? patch.mediaHiddenEn ?? [] : current.mediaHiddenEn ?? [];
  const stray = (patch.mediaHiddenEn ?? []).find((u) => !own.has(u));
  if (stray !== undefined) throw new Error(`mediaHiddenEn must list only this card's images (tg.mediaUrls, media, image; not video), got ${stray}`);
  if (patch.hideEn === true && !(images.length > 0 && images.every((u) => hidden.includes(u)))) {
    throw new Error("hideEn: true only when every image of the card is in mediaHiddenEn (a post whose images still show stays in the English lists)");
  }
}

/** A TG card with the channel's own photos never gets our image; no media or video only may (photos.md «TG-посты без фото»). */
/** A new image needs a new English check (photos.md «Картинки на английской версии»): the old one described the old image. */
export function resetHiddenEnOnNewImage(current: Pick<Card, "image" | "mediaHiddenEn">, patch: CardPatch): CardPatch {
  if (patch.image === undefined || patch.image === current.image) return patch;
  if (patch.mediaHiddenEn !== undefined || current.mediaHiddenEn == null) return patch;
  return { ...patch, mediaHiddenEn: null, hideEn: false };
}

export function checkTgImage(current: Pick<Card, "flow" | "tg">, patch: CardPatch): void {
  if (current.flow !== "tg" || !current.tg.mediaUrls.length || current.tg.mediaUrls.every(isVideoUrl)) return;
  if (typeof patch.image === "string" || (Array.isArray(patch.media) && patch.media.length)) {
    throw new Error("this TG card has the channel's own photos: it is published as is, image/media are not set on it");
  }
}

export function createCardsRepo(opts: { http: NotionHttp; dbId: string; now?: () => Date; warn?: (msg: string) => void }): CardsRepo {
  const { http, dbId } = opts;
  const now = opts.now ?? (() => new Date());
  const warn = opts.warn ?? ((m: string) => console.warn(m));
  /** Optional properties found missing in this process: later writes leave them out up front. */
  const missing = new Set<string>();
  const noteMissing = (name: string) => {
    if (!missing.has(name)) warn(`warning: property "${name}" is not in the Notion database — written without it (add it: nr-admin notion setup)`);
    missing.add(name);
  };

  /** POST/PATCH with `properties`; a 400 about a missing optional property → once more without it (per property). */
  async function writeProps(method: string, path: string, body: { properties: Record<string, unknown> } & Record<string, unknown>): Promise<any> {
    let props = Object.fromEntries(Object.entries(body.properties).filter(([k]) => !missing.has(k)));
    for (;;) {
      try {
        return await http.request(method, path, { ...body, properties: props });
      } catch (e) {
        const name = missingOptionalProp(e);
        if (!name || !(name in props)) throw e;
        noteMissing(name);
        props = Object.fromEntries(Object.entries(props).filter(([k]) => k !== name));
      }
    }
  }

  const isLocked = (c: Card) => isLockFresh(c, now().getTime());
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
        const after = key === "log" ? idx.blockIds[idx.blockIds.length - 1] ?? idx.headingId : idx.headingId;
        await append(id, content, after);
        // old blocks go only after the new ones are safely written
        if (key !== "log") for (const bid of idx.blockIds) await http.request("DELETE", `/blocks/${bid}`);
      } else {
        // Legacy card or missing section: add heading + content at the end, then delete the heading-less RU text being replaced
        await append(id, [headingBlock(key), ...content]);
        if (key === "ru" && idx && !idx.headingId) for (const bid of idx.blockIds) await http.request("DELETE", `/blocks/${bid}`);
      }
    }
  }

  /** Applies `patch` to `current` (already fetched): status rules, body sections, journal line, unlock. */
  async function write(current: Card, patch: CardPatch, agent: string, note: string): Promise<Card> {
    const id = current.id;
    const props: CardProps = {};
    for (const [k, v] of Object.entries(patch)) if (!SECTION_KEYS.includes(k as any)) (props as any)[k] = v;
    let status = current.status;
    let reason = note;
    if (patch.status) {
      const next = nextStatus(current, patch.status);
      status = next.status;
      props.status = next.status;
      props.attempts = next.attempts;
      // the only place a status changes: stamp it and start counting claims afresh (stuck detection, admin.ts)
      if (next.status !== current.status) {
        props.statusChangedAt = now().toISOString();
        props.stampedStatus = next.status;
        props.claims = 0;
      }
      if (next.reason) {
        props.reviewReason = next.reason;
        reason = `${note} → ${next.reason}`;
      }
    }
    // the status was changed by hand in Notion: stamp it now from the last edit (see statusClock)
    if (props.stampedStatus === undefined) Object.assign(props, restamp(current, 0));
    props.lockedBy = null;
    props.lockedAt = null;
    // body first: if it fails the card keeps its old status (and lock) and the agent can retry
    const sections: Partial<Sections> = {};
    for (const k of SECTION_KEYS) if ((patch as any)[k] !== undefined) (sections as any)[k] = (patch as any)[k];
    await writeBody(id, sections, logLine(agent, status, reason));
    const page = await writeProps("PATCH", `/pages/${id}`, { properties: cardPropsPatch(props) });
    return cardFromPage(page);
  }

  /** Props that re-stamp a card whose status was set outside the CLI; {} when the stamp is the CLI's own. */
  function restamp(c: Card, claims: number): CardProps {
    const clock = statusClock(c);
    return clock.external ? { statusChangedAt: clock.changedAt, stampedStatus: c.status, claims } : {};
  }

  async function getCard(id: string): Promise<Card> {
    return cardFromPage(await http.request("GET", `/pages/${id}`));
  }

  return {
    async list({ status, flow, limit = 50, includeLocked = false, unknownPlayers = false, ownerRejected = false }) {
      const and: any[] = [];
      if (ownerRejected) {
        // stories the owner said «нет» to in /review within the last 7 days: new cards about them are rejected (spam-rules.md)
        and.push({ property: P.status, select: { equals: "rejected" } });
        and.push({ property: P.reviewReason, rich_text: { starts_with: OWNER_REJECTED } });
        and.push({ timestamp: "last_edited_time", last_edited_time: { on_or_after: new Date(now().getTime() - OWNER_REJECTED_DAYS * 86_400_000).toISOString() } });
      }
      if (unknownPlayers && !status) and.push({ property: P.status, select: { does_not_equal: "rejected" } });
      // "review" also covers cards whose raw Notion status is unknown (cardFromPage maps them to review) → filter client-side
      if (status && status !== "review" && !ownerRejected) and.push({ property: P.status, select: { equals: status } });
      if (flow) and.push({ property: P.flow, select: { equals: flow } });
      if (unknownPlayers) and.push({ property: P.unknownPlayers, rich_text: { is_not_empty: true } });
      const reviewOnly = status === "review";
      let cards: Card[];
      try {
        cards = await query(and.length ? { and } : undefined, reviewOnly ? 10_000 : includeLocked ? limit : limit * 2);
      } catch (e) {
        // a database without UnknownPlayers has no such cards
        if (!unknownPlayers || missingOptionalProp(e) !== P.unknownPlayers) throw e;
        noteMissing(P.unknownPlayers);
        return [];
      }
      return cards.filter((c) => (!reviewOnly || c.status === "review") && (includeLocked || !isLocked(c))).slice(0, limit);
    },

    async listAll() {
      return query(undefined, 10_000);
    },

    async listSeries() {
      const since = new Date(now().getTime() - SERIES_DAYS * 86_400_000).toISOString();
      try {
        return await query({ and: [
          { property: P.tgSeries, rich_text: { is_not_empty: true } },
          { timestamp: "created_time", created_time: { on_or_after: since } },
        ] }, 10_000);
      } catch (e) {
        if (missingOptionalProp(e) !== P.tgSeries) throw e;
        noteMissing(P.tgSeries);
        return [];
      }
    },

    getCard,

    async get(id) {
      const [card, blocks] = await Promise.all([getCard(id), listChildren(id)]);
      return { card, sections: parseBody(blocks).sections };
    },

    async create(raw, agent, note) {
      const input = validateCreate(raw);
      if (input.source) {
        const given = input.source;
        input.source = normalizeUrl(given);
        // Notion's url filter is exact-match: look for the normalized form and the raw one (legacy cards stored it as-is)
        const or = [...new Set([input.source, given])].map((v) => ({ property: P.source, url: { equals: v } }));
        // data cards share a source (player profile, series page) across many hooks; data-desk dedupes them via `scout seen data-hooks`
        const dup = input.flow === "data" ? undefined : (await query({ or }, 1))[0];
        if (dup) return { ...dup, existed: true as const };
      }
      const { ru, en, sources, media, ...props } = input;
      const body: Partial<Sections> = { ru: ru ?? null, en: en ?? null, sources: sources ?? [], media: (media ?? []) as MediaItem[], log: [logLine(agent, input.status, note)] };
      const children = SECTION_ORDER.flatMap((k) => [headingBlock(k), ...renderSection(k as SectionKey, body)]);
      // a 400 (missing property) creates nothing, so the retry cannot duplicate the page
      const page = await writeProps("POST", "/pages", {
        parent: { database_id: dbId },
        properties: cardPropsPatch({ attempts: 0, ...props, statusChangedAt: now().toISOString(), stampedStatus: input.status, claims: 0 }),
        children: children.slice(0, 100),
      });
      if (children.length > 100) await append(page.id, children.slice(100));
      return cardFromPage(page);
    },

    async updateInternal(id, patch, agent, note) {
      return write(await getCard(id), patch, agent, note);
    },

    async update(id, patch, agent, note) {
      const valid = validateUpdate(patch); // invalid input fails before touching Notion
      const current = await getCard(id);
      if (isLockedByOther(current, agent, now().getTime())) throw new Error(`locked by ${current.lockedBy}`);
      checkHeadline(current, valid);
      checkTgImage(current, valid);
      if (valid.mediaHiddenEn?.length || valid.hideEn === true) checkHiddenEn(current, valid.media ?? parseBody(await listChildren(id)).sections.media, valid);
      return write(current, resetHiddenEnOnNewImage(current, valid), agent, note);
    },

    async claim(id, agent) {
      const current = await getCard(id);
      // any fresh lock blocks, even one with the same name: parallel workers must use unique --agent names
      if (isLocked(current)) throw new Error(`locked by ${current.lockedBy}`);
      await writeProps("PATCH", `/pages/${id}`, {
        // Claims: how often the card was taken without its status moving (cleanup sends loops to review)
        properties: cardPropsPatch({ lockedBy: agent, lockedAt: now().toISOString(), claims: current.claims + 1, ...restamp(current, 1) }),
      });
      const after = await getCard(id);
      if (after.lockedBy !== agent) throw new Error(`lost the lock to ${after.lockedBy}`);
      return after;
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
