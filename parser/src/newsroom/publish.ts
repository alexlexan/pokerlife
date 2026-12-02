// parser/src/newsroom/publish.ts
import { isLockedByOther, type CardFull, type CardsRepo } from "./cards";
import type { AgentApi } from "./agentApi";
import { nextStatus, type Card } from "./card";
import { retryTransient } from "./notion/http";

// Mirrors api/src/lib/slug.ts (slugify + postSlug): the slug the API gives a new WEB/DATA post.
const RU: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "sch", і: "i", ї: "yi", є: "ye", ґ: "g", ў: "u", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};
function slugify(text: string): string {
  const latin = Array.from(text.toLowerCase()).map((c) => RU[c] ?? c).join("");
  return latin.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
}

/**
 * Slugs a post made from this card may already have, for a card that was never marked published (PostSlug empty):
 * the previous publish may have created the post and died before the Notion update. A card with PostSlug was
 * published and deliberately returned (published → ready) — that is a republish, nothing to look up.
 * The API has no lookup by notionPageId; a title edited since the first publish is missed (then it posts as before).
 */
export function postSlugCandidates(card: Card): string[] {
  if (card.postSlug) return [];
  if (card.flow === "tg") return card.tg.channelId && card.tg.messageId ? [`tg-${card.tg.channelId}-${card.tg.messageId}`] : [];
  return [`${slugify(card.title) || "post"}-${card.id.replace(/-/g, "").slice(-6)}`];
}

async function findExistingPost(api: Pick<AgentApi, "get">, card: Card): Promise<string | null> {
  for (const slug of postSlugCandidates(card)) {
    try {
      const post = await api.get<{ slug: string; notionPageId: string | null }>(`/agent/posts/${encodeURIComponent(slug)}`);
      if (post?.notionPageId === card.id) return post.slug;
    } catch (e: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
      if (e?.status !== 404) throw e; // API trouble: stop rather than risk resending the body
    }
  }
  return null;
}

export function buildPostPayload({ card, sections }: CardFull): Record<string, unknown> {
  if (!sections.ru) throw new Error("RU text is missing");
  if (!sections.en) throw new Error("EN text is missing");
  const origin = card.flow === "tg" ? "TG" : card.flow === "data" ? "DATA" : "WEB";
  const main = card.mainPlayer ?? card.tg.playerSlug ?? null;
  const base: Record<string, unknown> = {
    notionPageId: card.id,
    origin,
    text: sections.ru,
    textEn: sections.en,
    category: card.category ?? "LIFE",
    sourceUrls: sections.sources,
    playerSlugs: main && !card.players.includes(main) ? [...card.players, main] : card.players,
    // the main person: only they get the post on their page; null = a post about nobody in particular
    mainPlayerSlug: main,
  };

  if (origin === "TG") {
    return {
      ...base,
      mediaUrls: card.tg.mediaUrls,
      ...(card.tg.mediaSourceSlug ? { mediaSourceSlug: card.tg.mediaSourceSlug } : {}),
      ...(card.tg.channelId && card.tg.messageId ? { tgChannelId: card.tg.channelId, tgMessageId: card.tg.messageId } : {}),
      ...(card.tg.date ? { date: card.tg.date } : {}),
      ...(card.festival ? { festivalSlug: card.festival } : {}),
    };
  }

  if (!card.titleEn) throw new Error("WEB/DATA post needs TitleEn");
  const images = sections.media.length ? sections.media : card.image ? [{ url: card.image }] : [];
  if (!images.length) throw new Error("WEB/DATA post needs an image");
  return {
    ...base,
    title: card.title,
    titleEn: card.titleEn,
    mediaUrls: images.map((m) => m.url),
    ...(images[0] && "credit" in images[0] && images[0].credit ? { imageCredit: images[0].credit } : {}),
    ...(card.festival ? { festivalSlug: card.festival } : {}),
  };
}

export async function publishCard(
  repo: Pick<CardsRepo, "get" | "updateInternal">, api: Pick<AgentApi, "get" | "post">, id: string, agent: string,
  opts: { publish: boolean; sleep?: (ms: number) => Promise<void> } = { publish: true },
) {
  const full = await repo.get(id);
  if (isLockedByOther(full.card, agent)) throw new Error(`locked by ${full.card.lockedBy}`);
  try {
    nextStatus(full.card, "published");
  } catch {
    throw new Error(`card is ${full.card.status}; only translated/ready can be published`);
  }
  const payload = buildPostPayload(full); // incomplete cards fail in both modes
  if (!opts.publish) {
    if (full.card.status !== "ready") await repo.updateInternal(id, { status: "ready" }, agent, "hold: publish=false в newsroom/config.json");
    else await repo.updateInternal(id, {}, agent, "hold: ждёт publish=true"); // releases the lock
    return { held: true as const };
  }
  // the post is live once the API answers: the Notion update must not be lost to a transient error
  const markPublished = (slug: string, note: string) =>
    retryTransient(() => repo.updateInternal(id, { status: "published", postSlug: slug, reviewReason: null }, agent, note), { sleep: opts.sleep });
  const existing = await findExistingPost(api, full.card);
  if (existing) {
    // a previous publish made the post and died before Notion: resending would overwrite later edits (proofreader)
    await markPublished(existing, "уже опубликовано ранее: только статус");
    return { slug: existing, created: false, alreadyPublished: true as const };
  }
  const res = await api.post<{ slug: string; created: boolean }>("/agent/posts", payload);
  await markPublished(res.slug, res.created ? "опубликовано (новый пост)" : "опубликовано (обновление)");
  return res;
}
