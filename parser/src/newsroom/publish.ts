// parser/src/newsroom/publish.ts
import { isLockedByOther, type CardFull, type CardsRepo } from "./cards";
import type { AgentApi } from "./agentApi";
import { isVideoUrl, nextStatus, type Card } from "./card";
import { retryTransient } from "./notion/http";

/**
 * The post a previous publish of this card already created, for a card never marked published (PostSlug empty): that
 * publish may have created the post and died before the Notion update. A card with PostSlug was published and
 * deliberately returned (published → ready) — that is a republish, nothing to look up. Looked up by the Notion page id,
 * so a title edited since the first publish does not matter.
 */
async function findExistingPost(api: Pick<AgentApi, "get">, card: Card): Promise<string | null> {
  if (card.postSlug) return null;
  // API trouble throws: stop rather than risk resending the body
  const posts = await api.get<{ slug: string }[]>(`/agent/posts?notionPageId=${encodeURIComponent(card.id)}`);
  return Array.isArray(posts) && posts[0]?.slug ? posts[0].slug : null;
}

export function buildPostPayload(full: CardFull): Record<string, unknown> {
  const body = postBody(full);
  return { ...body, ...englishMedia(full.card, body.mediaUrls) };
}

/**
 * The translator's check of the images for /en (photos.md «Картинки на английской версии»), limited to the images the
 * post really gets. A card never checked (legacy, MediaHiddenEn empty) sends neither: a republish keeps what a later
 * `posts edit` decided on the post.
 */
export function englishMedia(card: Pick<Card, "mediaHiddenEn" | "hideEn">, mediaUrls: unknown): Record<string, unknown> {
  if (card.mediaHiddenEn == null) return {};
  const all = Array.isArray(mediaUrls) ? (mediaUrls as string[]) : [];
  const urls = new Set(all);
  const hidden = card.mediaHiddenEn.filter((u) => urls.has(u));
  // hideEn only while every image the post gets is hidden (its media may have changed since the check: a TG merge)
  const images = all.filter((u) => !isVideoUrl(u));
  const allHidden = images.length > 0 && images.every((u) => hidden.includes(u));
  return { mediaHiddenEn: hidden, hideEn: card.hideEn && allHidden };
}

function postBody({ card, sections }: CardFull): Record<string, unknown> {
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
    // the moderator's headline decision (card.ts HEADLINES); undecided (legacy) cards send neither — the web derives one
    let headline: Record<string, unknown> = {};
    if (card.headline === "title") {
      if (!card.title.trim() || !card.titleEn?.trim()) throw new Error("TG post with a chosen headline needs Title and TitleEn (translator)");
      headline = { title: card.title.trim(), titleEn: card.titleEn.trim() };
    } else if (card.headline === "none") {
      headline = { untitled: true };
    }
    return {
      ...base,
      ...headline,
      ...tgMedia(card, sections.media),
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
    // an empty field is left out: a republish keeps what a later `posts edit` wrote on the post
    ...(card.brief ? { brief: card.brief } : {}),
    ...(card.briefEn ? { briefEn: card.briefEn } : {}),
    ...(card.priority != null ? { priority: card.priority } : {}),
    mediaUrls: images.map((m) => m.url),
    ...(images[0] && "credit" in images[0] && images[0].credit ? { imageCredit: creditSource(images[0].credit) } : {}),
    ...(card.festival ? { festivalSlug: card.festival } : {}),
  };
}

/**
 * A TG post's media: the channel's own files, untouched. A post without them gets the image the photo-editor put on the
 * card (TG-without-photo mode) as its media; a post whose own media is video only gets it as the cover (posterUrl).
 * Always with its credit — the credit is how the API tells our image from channel media later.
 */
function tgMedia(card: Card, media: CardFull["sections"]["media"]): Record<string, unknown> {
  const own = card.tg.mediaUrls;
  const videoOnly = own.length > 0 && own.every(isVideoUrl);
  if ((own.length && !videoOnly) || !card.image) return { mediaUrls: own };
  const credit = (media.find((m) => m.url === card.image) ?? media[0])?.credit?.trim();
  if (!credit) throw new Error("TG post with an added image needs its credit (media[0].credit, photo-editor)");
  // video-only: the channel's videos stay, our image is their cover
  if (videoOnly) return { mediaUrls: own, posterUrl: card.image, imageCredit: creditSource(credit) };
  return { mediaUrls: [card.image], imageCredit: creditSource(credit) };
}

/** Posts store only the credit's source («Triton»); the web prints «Фото:» / «Photo:» in the page language. */
export function creditSource(credit: string): string {
  return credit.replace(/^\s*(фото|photo)\s*[:—–-]\s*/i, "").trim() || credit;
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
