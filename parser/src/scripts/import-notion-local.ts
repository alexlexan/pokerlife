/**
 * Dev-only, READ-ONLY import: copies every row of the Notion posts database into the
 * local API (POST /agent/posts). Unlike the regular sync it never writes to Notion
 * (no markAsPublished) and ignores Status, so a fresh local DB gets real content.
 *
 *   API_URL=http://localhost:4000 npm run import:notion
 */
import "dotenv/config";
import { createNotionHttp } from "../newsroom/notion/http";
import { parseBody } from "../newsroom/body";

const API_URL = process.env.API_URL ?? "http://localhost:4000";
const AGENT_SECRET = process.env.AGENT_SECRET!;
const DB_ID = process.env.NOTION_DATABASE_ID!;

if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(API_URL)) {
  console.error(`Refusing to import into non-local API_URL=${API_URL}`);
  process.exit(1);
}

type Props = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const text = (p: any) => (p?.rich_text ?? p?.title ?? []).map((t: any) => t.plain_text ?? t.text?.content ?? "").join(""); // eslint-disable-line @typescript-eslint/no-explicit-any

// Old rows point at the raw S3 endpoint, which is not reachable publicly; the same files are on the CDN.
const LEGACY_MEDIA_BASE = "https://nl.s3.novps.app/life-akrfp/";
const MEDIA_BASE = process.env.MEDIA_BASE_URL ?? "https://life-ynoig.cdn.europe.novps.app/";

function mediaUrls(raw: string): string[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map((u: string) => u.replace(LEGACY_MEDIA_BASE, MEDIA_BASE)) : [];
  } catch {
    return [];
  }
}

async function queryAll(): Promise<{ id: string; properties: Props }[]> {
  const pages: { id: string; properties: Props }[] = [];
  let cursor: string | undefined;
  do {
    const res = await fetch(`https://api.notion.com/v1/databases/${DB_ID}/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
        "Content-Type": "application/json",
        "Notion-Version": "2022-06-28",
      },
      body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
    });
    if (!res.ok) throw new Error(`Notion query failed: ${res.status} ${await res.text()}`);
    const body = (await res.json()) as { results: { id: string; properties: Props }[]; has_more: boolean; next_cursor: string | null };
    pages.push(...body.results);
    cursor = body.has_more ? body.next_cursor ?? undefined : undefined;
  } while (cursor);
  return pages;
}

/** RU section of the page body (new desk cards); empty string for legacy cards. */
async function ruBody(http: ReturnType<typeof createNotionHttp>, pageId: string): Promise<string> {
  const blocks: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  let cursor: string | undefined;
  do {
    const res = await http.request("GET", `/blocks/${pageId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`);
    blocks.push(...res.results);
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return (parseBody(blocks).sections.ru ?? "").trim();
}

async function localSlugs(path: string): Promise<Set<string>> {
  const res = await fetch(`${API_URL}${path}`, { headers: { "x-agent-secret": AGENT_SECRET } });
  if (!res.ok) return new Set();
  const list = (await res.json()) as { slug?: string; playerSlug?: string; mediaSourceSlug?: string }[];
  return new Set(list.map((x) => x.slug ?? x.playerSlug ?? x.mediaSourceSlug ?? "").filter(Boolean));
}

async function main() {
  const [pages, players, sources] = await Promise.all([
    queryAll(),
    localSlugs("/agent/players"),
    localSlugs("/agent/media-sources"),
  ]);
  console.log(`Notion rows: ${pages.length}; local players: ${players.size}; media sources: ${sources.size}`);

  const http = createNotionHttp({ token: process.env.NOTION_TOKEN! });
  let ok = 0, skipped = 0, failed = 0, unlinkedPlayers = 0;
  for (const page of pages) {
    const p = page.properties;
    const tgMessageId = text(p.TgMessageId);
    const body = (await ruBody(http, page.id)) || text(p.Title ?? p.Text);
    const urls = mediaUrls(text(p.MediaUrls));
    if (!tgMessageId || (!body && urls.length === 0)) {
      skipped++;
      continue;
    }
    const playerSlug = text(p.PlayerSlug) || null;
    const mediaSourceSlug = text(p.MediaSourceSlug) || null;
    if (playerSlug && !players.has(playerSlug)) unlinkedPlayers++;

    const res = await fetch(`${API_URL}/agent/posts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-agent-secret": AGENT_SECRET },
      body: JSON.stringify({
        notionPageId: page.id,
        origin: "TG",
        tgMessageId,
        tgChannelId: text(p.TgChannelId),
        ...(playerSlug && players.has(playerSlug) ? { mainPlayerSlug: playerSlug, playerSlugs: [playerSlug] } : {}),
        ...(mediaSourceSlug && sources.has(mediaSourceSlug) ? { mediaSourceSlug } : {}),
        text: body,
        category: p.Category?.select?.name ?? "LIFE",
        mediaUrls: urls,
        ...(p.TgDate?.date?.start ? { date: p.TgDate.date.start } : {}),
      }),
    });
    if (res.ok) ok++;
    else {
      failed++;
      console.error(`  ✗ ${tgMessageId}: ${res.status} ${await res.text()}`);
    }
  }
  console.log(`Imported ${ok}, skipped ${skipped} empty, failed ${failed}; player slugs not in local DB: ${unlinkedPlayers}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
