// parser/src/newsroom/cli.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import "dotenv/config";
import fs from "fs";
import { parseArgs, readJsonInput, readTmpLines, needPos, parseLimit, parseEnum } from "./args";
import { agentApiFromEnv, isLocalApi } from "./agentApi";
import { notionHttpFromEnv } from "./notion/http";
import { cardsRepoFromEnv } from "./cards";
import { publishCard } from "./publish";
import { mergeSeries, unmergedSiblings, withoutUnmerged } from "./tgSeries";
import { loadConfig } from "./config";
import { mergeSeen, filterUnseen } from "./seen";
import { cleanTmp } from "./tmp";
import { HM_REFRESH_EVERY_DAYS, HM_REFRESH_KEY, HM_REFRESH_LIMIT, isHmRefresh, markRefreshed, parseRefreshed, refreshQueue } from "./refresh";
import { setupNotion, cleanupNotion, planSchemaPatch, setupFeedbackDb } from "./admin";
import { buildDigest, writeDigest, parseLessonsLog, lessonsLeft, readExtraFile } from "./digest";
import { heartbeat } from "./heartbeat";
import { HISTORY_LEFT_KEY, clearHistoryLeft, historyLeftList, markHistoryLeft, parseHistoryLeft } from "./historyLeft";
import { NOT_FOUND_KEY, NOT_FOUND_DAYS, parseNotFound, markNotFound, recentNotFound } from "./notFound";
import { PROGRESS_KEY, isProgressWrite, parseProgress, recordProgress, resetProgress, statusFromRun, startedSince, markDone } from "./progress";
import { uploadFromUrl, generateImage, backfillDims, viewImage } from "./media";
import { roleOf } from "./imageRules";
import { deleteObject, missingS3Settings, objectSize, uploadBuffer, uploadFile } from "../lib/s3";
import { absolutePath, encodeVideo, makePoster } from "./videoEncode";
import { deleteVideoFiles, uploadVideoDir } from "./videoUpload";
import { STATUSES, FLOWS } from "./card";
import { assertAgentCommand } from "./guard";
import { addLesson } from "./lessons";
import { checkTranslation, type PlayerName } from "./translationCheck";
import { channelKey } from "../lib/tgState";

const HELP = `newsroom <command> — the agents' only way to Notion and the PokerLife API. Output: JSON on stdout.

cards list [--status S] [--flow web|tg|data] [--limit N] [--include-locked] [--unknown-players] [--owner-rejected]   (--unknown-players: only cards, not rejected, whose unknownPlayers names players missing from the base; --owner-rejected: stories the owner rejected in /review in the last 7 days)
cards get <id>
cards claim <id> --agent NAME   (--agent must be UNIQUE per parallel worker, e.g. writer-1, writer-2: a fresh lock blocks even the same name)
cards create --agent NAME --note TEXT --json '{title,flow,status,...,ru,en,sources,media,unknownPlayers?}' | --json-file PATH
cards update <id> --agent NAME --note TEXT --json '{status?,...,ru?,en?,sources?,media?,unknownPlayers?,headline?}' | --json-file PATH
   (unknownPlayers: names as in the source of players the story mentions who are NOT in players index; [] clears)
   (priority: integer 1–5, 1 = most important (first in the queue), 5 = least; the scale: newsroom/guides/coverage.md «Приоритет»)
   (headline — TG cards only, the moderator's decision: {"headline":"title","title":"<≤70 chars>"} (EN post: "titleEn") or {"headline":"none"};
    unset = not decided. A TG titleEn is written only when headline is "title". Rules: newsroom/guides/tg-titles.md)
   (mediaHiddenEn, hideEn — the translator's image check for the English site: {"mediaHiddenEn":[<image URLs of the card with Russian text>],"hideEn":false};
    [] = checked, none hidden. Rules: newsroom/guides/photos.md «Картинки на английской версии»)
cards publish <id> --agent NAME
cards check-translation <id> [--json-file PATH]   (with the draft you are about to pass to cards update — its title/titleEn/ru/en replace the saved ones. RU↔EN parity: numbers/amounts in one language only, players named not as in players index, Cyrillic in EN, wrong quote marks; {ok, issues}. Read-only)
posts get <slug>
posts check-translation <slug>   (the same check for a published post)
posts list --missing-en [--limit N]   (published posts without EN text, oldest first)
posts list --with-media [--since ISO] [--cursor ID] [--limit N]   (published posts with images, oldest first from --since: {posts:[{slug,images,mediaHiddenEn,hideEn,excerptEn,...}], next} — next page: the same call with --cursor <next>; next null = done)
posts hide <slug>   (operator: parser/bin/nr-admin)
posts edit <slug> --agent NAME --note TEXT --add-players a,b   (adds players to the post's current list, on the server — nothing else)
posts edit <slug> --agent NAME --note TEXT --json '{title?,titleEn?,text?,textEn?,brief?,briefEn?,imageCredit?,mainPlayerSlug?,playerSlugs?,mediaUrls?,posterUrl?,mediaHiddenEn?,hideEn?}'   (brief/briefEn: the paragraph for the Telegram digest, tone.md «Абзац для сводки»; mediaHiddenEn/hideEn: the English-site image check, photos.md «Картинки на английской версии»; TG posts: title null = no headline, clears titleEn too; mediaUrls: WEB/DATA posts and TG posts without channel media (none, or an image we added); posterUrl: a cover for a TG post whose media is video only; our-CDN urls from media upload/find — a new image, with imageCredit)
posts update <slug> --json '{...}'   (operator: parser/bin/nr-admin)
lessons add --post SLUG --json '{section:"author"|"translator"|"translatorRu"|"headline", rule, bad, good}'   (translator = our EN, translatorRu = our RU translated from an English original (X posts); good = verbatim from the post's current RU/EN text; headline (TG posts): from its current title/titleEn, or «без заголовка» when the fix dropped it; commits lessons.md to git only on NEWSROOM_LESSONS_BRANCH, default main — elsewhere writes it uncommitted and says so)
players index
players get <slug>   (public profile with results; no aliases/isActive/HM ranks — see players index)
players upsert --json '{nameEn,...}'
players update <slug> --json '{...}'   (an update/upsert carrying the Hendon Mob summary — totalLive, bestCash, hmAllTimeRank, hmCountryRank, gpiRank — stamps the player as refreshed)
players refresh-queue [--limit N] [--all]   (players with a Hendon Mob id due for a refresh: never tried, refreshed 30+ days ago or failed 7+ days ago; never/longest-ago first; default 15; total = all due; --all also inactive; lastFailed: the last attempt failed)
players history-left [<slug> --note "<what is missing>" [--replace] | <slug> --done] --agent NAME   (players whose Hendon Mob results history is only partly loaded: list (oldest first) / add a gap to the player's note (--replace: the whole note) / clear when loaded)
players refresh-failed <slug> --agent NAME   (the Hendon Mob profile would not open: stamps a failed attempt, which moves the player to the back of the queue)
players not-found [--add "<name>" --agent NAME]   (names searched on Hendon Mob and not found: listed for 30 days — skip them; --add stamps one after a failed search)
players merge --keep SLUG --remove SLUG   (operator: parser/bin/nr-admin)
players results-add <slug> --json '{"results":[...]}'
players results-clear <slug> --source HENDONMOB|MANUAL   (operator: parser/bin/nr-admin)
names find <name> [<name> …]   (people named in Cyrillic → Latin spelling: players index (nameRu/aliases) + the name dictionary; one quoted argument per person, e.g. names find "Илья Трифанов" Ласовский; ё/е and case do not matter, a surname alone resolves only when one person has it; found:false + ambiguous = several candidates, do not guess)
names add --agent NAME --json '{ru, en, kind:"player"|"commentator"|"streamer"|"other", source, confidence:"verified"|"transliterated", aliases?, hendonmobId?, playerSlug?, replace?}'
   (verified: source = the URL where this Latin spelling is written (Hendon Mob profile, article, own channel/site); transliterated: source "transliteration",
    the newsroom/guides/names.md scheme. Upsert by ru: a verified entry is never downgraded; a different verified spelling needs "replace":true)
names list [--unverified]   (the dictionary; --unverified: transliterated entries waiting for a real spelling, newest 100, each with usedIn = published posts whose EN carries that spelling)
festivals list [--live]
festivals sync --json '{"festival":{slug,...},"events":[...]}'
festivals update <slug> --json '{...}'
festivals remove <slug> [--skip]   (operator: parser/bin/nr-admin; a series added by mistake, with its schedule; refused once it has results or posts; --skip: out of the calendar by decision (coverage.md) — no edition of it is added again, newsroom:festivals-skip)
channels add --json '{username, playerSlug | mediaSource:{slug,name?,avatarUrl?,description?,mode?}, movePosts?, tgChannelId? (required with movePosts; numeric TG channel id, see posts get)}'
channels remove <username>   (operator: parser/bin/nr-admin; channels add too)
media-sources list
media-sources update <slug> --json '{...}'   (operator: parser/bin/nr-admin)
media-sources upsert --json '{slug, name, xHandle?, avatarUrl?, description?, mode?}'   (operator: parser/bin/nr-admin; by slug; a media source followed on X only — TG channels go through channels add)
media-sources remove <slug>   (operator: parser/bin/nr-admin; deletes the source with its hidden posts and subscriptions; refused while it has published posts (posts hide first) or a TG channel (channels remove first))
streams list   (tracked Twitch/YouTube channels: kind, platform, live, last checked; note = problem, e.g. «handle not found»)
streams add --json '{url, kind:"TOURNAMENT"|"STREAMER"|"PLAYER", lang?, displayName?, avatarUrl? (our CDN), playerSlug?, festivalSlug?}'   (operator: parser/bin/nr-admin)
streams update <slug> --json '{kind?, lang?, displayName?, avatarUrl?, playerSlug?, festivalSlug?, active?}'   (operator: parser/bin/nr-admin)
streams remove <slug>   (operator: parser/bin/nr-admin; stops tracking, the row stays)
videos list   (teaching videos of /learn/videos, hidden ones too)
videos encode <file> --out DIR   (operator: parser/bin/nr-admin; 16:9, ≥720p, with audio → 1080p and 720p MP4 + manifest.json in DIR; absolute paths; run it in the background)
videos poster <video|image> --out DIR [--at SEC]   (operator: parser/bin/nr-admin; 1280×720 cover from a frame or a picture)
videos upload <slug> <ru|en> --dir DIR   (operator: parser/bin/nr-admin; DIR → S3; returns the file fields for add/update; safe to repeat)
videos add --json '{slug, lang, kind:"TOURNAMENT"|"DEEP_RUN"|"HAND"|"THEORY", title, description, url1080, url720, posterUrl, durationSec, width, height, chapters?:[{t,title}], links?:["/learn/…"], authorName?, authorLinks?:["https://…"], recordedAt?:"YYYY-MM-DD" (the site's order, newest first; default now), playerSlugs?, festivalSlug?}' | --json-file PATH   (operator: parser/bin/nr-admin; created hidden)
videos update <slug> <ru|en> --json '{…}' | --json-file PATH   (operator: parser/bin/nr-admin; lists are replaced whole; replaced files are deleted)
videos show <slug> <ru|en>   (operator: parser/bin/nr-admin)
videos hide <slug> <ru|en>   (operator: parser/bin/nr-admin; the file stays reachable by its direct link)
videos remove <slug> <ru|en> --yes   (operator: parser/bin/nr-admin; deletes the row and its files for good)
markets list [--status DRAFT|OPEN|CLOSED|RESOLVED|VOID]   (prediction markets, drafts included)
markets get <slug>
markets create --json '{kind, question, questionEn?, rules?, rulesEn?, festival?, event?, player? (slugs), closesAt (ISO), outcomes:[{label, labelEn?, player?}]}' --agent <name>   (created as DRAFT)
markets open <slug>   (DRAFT → OPEN: stakes accepted until closesAt)
markets close <slug>   (OPEN → CLOSED early)
markets resolve <slug> --winner <outcome id or label>   (operator: parser/bin/nr-admin; pays out, cannot be undone)
markets void <slug>   (operator: parser/bin/nr-admin; refunds every stake)
points adjust <user id or email> <delta> --note '<why>'   (operator: parser/bin/nr-admin)
points check   (operator: parser/bin/nr-admin; users whose balance differs from the ledger)
shop orders [--status NEW|DONE|CANCELLED]   (operator: parser/bin/nr-admin; prize orders, oldest first; default NEW)
shop done <orderId> --note '<what was issued>'   (operator: parser/bin/nr-admin)
shop cancel <orderId> --note '<why>'   (operator: parser/bin/nr-admin; refunds the points)
feedback list [--status NEW|IN_PROGRESS|DONE]   (operator: parser/bin/nr-admin; site reports, oldest first; default NEW)
feedback done <feedbackId>   (operator: parser/bin/nr-admin; the problem is fixed: DB status DONE + its Notion page «Готово»; a BUG/DATA report counts for the author's «Багхантер»; on an already DONE report it only retries Notion → already: true — run it again after notion: failed)
media find [--player SLUG] [--festival SLUG] [--tag T] [--kind photo|generated] [--min-width PX] [--unused] [--since YYYY-MM-DD] [--url URL] [--limit N]   (ranked: unused first, then larger width, then newer; each item has usedCount, width, height)
media view <url> --agent NAME   (one image of OUR media — a card's or a post's — saved to /tmp for Read: {path, width, height}; the English-site image check, newsroom/guides/photos.md «Картинки на английской версии»)
media patch <id> --json '{width?, height?, tags?, credit?, sourceUrl?, playerSlug?, festivalSlug?}'   (fix a library row: size, tags (replace), credit, source, player/festival link)
media upload <url> [--player SLUG] [--festival SLUG] [--credit TEXT] [--source-url URL] [--tag cover|portrait|avatar|post] [--kind photo|generated] [--allow-small]   (rejects images too small for the tag's role: post/cover ≥750 wide, landscape 1.2–2.4, portrait ≥500, avatar ≥200; --allow-small: operator override, parser/bin/nr-admin; the same url uploaded again updates its library row and merges tags → existed:true)
media generate --prompt TEXT [--festival SLUG] [--tag T]   (operator: parser/bin/nr-admin; legacy OpenAI generation — agents generate only in Doop, newsroom/guides/photos.md)
media add --json '{url, sourceUrl?, credit?, kind?, playerSlug?, festivalSlug?, tags?}'
media backfill-dims [--limit N]   (operator: parser/bin/nr-admin; library rows without width get width/height read from the file on our CDN → {checked, updated, failed:[{id,url,error}]})
recent [--hours N]
tg info <username> [--avatar]   (operator: parser/bin/nr-admin; reads the channel over the TG session, no Chrome: {username, title, about, subscribers, lastMessageId, broadcast}; --avatar: also uploads the channel photo to our CDN + media library (tag avatar) → avatarUrl, null when there is no photo)
tg merge   (TG series — a player's messages posted in a row, card field tg.series: merges the approved cards of every series whose cards are all moderated into the first of them, the rest → rejected «склеено в <id>»; safe to repeat; {merged, waiting}. Rules: newsroom/guides/tg-series.md)
tg position <username> [--set N]   (read or set the TG reading position; N = last message id already read; --set: operator, parser/bin/nr-admin)
config show
state get|set <key> [--value V]
scout seen <key> --check URL1,URL2,… | --check-file /tmp/nr-NAME-urls.txt   (returns only the URLs not seen yet, compared like scout mark stores them; the file: one URL per line — write it with the Write tool instead of a long command line)
scout seen <key>   (the whole list, up to 2000 URLs — prefer --check)
scout mark <key> --urls URL1,URL2 | --urls-file /tmp/nr-NAME-urls.txt
notion setup [--plan]   (operator: parser/bin/nr-admin; --plan: read-only, shows which properties setup would add/change)
notion setup-feedback   (operator: parser/bin/nr-admin; creates the site feedback database «Обратная связь» under NOTION_DIGEST_PAGE_ID's page → {databaseId, env}; put the id into the api's NOTION_FEEDBACK_DB_ID)
notion cleanup [--dry-run] [--yes]   (--yes: operator, parser/bin/nr-admin)
notion digest [--extra-file /tmp/nr-*]   (also shows the last run and lessons added since the previous digest, then clears that log; the extra file is deleted once the digest is written)
tmp clean   (removes the agents' /tmp/nr-*.json and /tmp/nr-*.txt files older than 3 h — younger ones may belong to a session still working; stage 0 of /newsroom)
heartbeat [--status start|ok|fail:CODE]   (records newsroom:last-run {at,status}; pings HEALTHCHECK_URL if set; ok = default, only with NEWSROOM_ORCHESTRATOR=1; start resets newsroom:run-progress — a no-op when ops/run-newsroom.sh already started this run)
heartbeat --status done   (the orchestrator's LAST command of a full run: marks that the run reached the end; idle = old alias)
heartbeat --from-run --since EPOCH   (this run's progress, started at/after EPOCH: no done marker → fail:incomplete; done → ok if it has writes or no failed writes, else fail:nowork)`;

function need(flags: Record<string, string | true>, name: string): string {
  const v = flags[name];
  if (typeof v !== "string" || !v) throw new Error(`--${name} is required`);
  return v;
}
const enc = encodeURIComponent;

/** The bucket is shared with prod, but the API looks for users of a file only in its own database. */
function assertVideoSlugAllowed(slug: unknown): void {
  if (isLocalApi() && !(typeof slug === "string" && slug.startsWith("test-"))) {
    throw new Error(`local API, but the S3 bucket is shared with prod and a local database does not know which files prod uses: only videos with a test- slug can be added, updated or removed here (got ${String(slug)})`);
  }
}

async function readSeen(api: ReturnType<typeof agentApiFromEnv>, site: string): Promise<string[]> {
  try {
    const r = await api.get<{ value: string }>(`/agent/state/${enc(`scout:${site}`)}`);
    const v = JSON.parse(r.value);
    return Array.isArray(v) ? v : [];
  } catch (e: any) {
    if (e?.status === 404) return [];
    throw e;
  }
}

/** Raw value of a state key; null when it was never set. */
/** Stamps a refresh attempt of `slug` in newsroom:hm-refreshed, pruning players that left the index. */
async function stampRefresh(api: ReturnType<typeof agentApiFromEnv>, slug: string, failed: boolean): Promise<{ inIndex: boolean }> {
  const [index, raw] = await Promise.all([api.get<{ slug: string }[]>("/agent/players"), readState(api, HM_REFRESH_KEY)]);
  const indexSlugs = index.map((p) => p.slug);
  if (failed && !indexSlugs.includes(slug)) return { inIndex: false };
  const map = markRefreshed(parseRefreshed(raw), slug, new Date(), indexSlugs, { failed });
  await api.put(`/agent/state/${enc(HM_REFRESH_KEY)}`, { value: JSON.stringify(map) });
  return { inIndex: true };
}

async function readState(api: ReturnType<typeof agentApiFromEnv>, key: string): Promise<string | null> {
  try {
    return (await api.get<{ value: string }>(`/agent/state/${enc(key)}`)).value;
  } catch (e: any) {
    if (e?.status === 404) return null;
    throw e;
  }
}

/** `--<name> URL`: an absolute http(s) URL, normalized (`.href`); undefined when the flag is absent. */
export function parseHttpUrl(name: string, v: string | true | undefined): string | undefined {
  if (v === undefined) return undefined;
  let u: URL | null = null;
  try { u = typeof v === "string" ? new URL(v) : null; } catch { u = null; }
  if (!u || (u.protocol !== "https:" && u.protocol !== "http:")) throw new Error(`--${name} must be an http(s) URL (got ${JSON.stringify(v)})`);
  return u.href;
}

/** `--kind photo|generated` (any case) → PHOTO | GENERATED; undefined when the flag is absent. */
function parseKind(v: string | true | undefined): "PHOTO" | "GENERATED" | undefined {
  return parseEnum("kind", typeof v === "string" ? v.toLowerCase() : v, ["photo", "generated"] as const)?.toUpperCase() as "PHOTO" | "GENERATED" | undefined;
}

/** `media find` flags → GET /agent/media query (filters + limit; the API ranks unused → larger → newer). */
export function mediaFindQuery(flags: Record<string, string | true>): URLSearchParams {
  const q = new URLSearchParams();
  for (const k of ["player", "festival", "tag", "url"]) if (typeof flags[k] === "string") q.set(k, flags[k] as string);
  const kind = parseKind(flags.kind);
  if (kind) q.set("kind", kind);
  const minWidth = flags["min-width"];
  if (minWidth !== undefined) {
    if (typeof minWidth !== "string" || !/^\d+$/.test(minWidth)) throw new Error("--min-width must be a number of pixels, e.g. --min-width 1200");
    q.set("minWidth", minWidth);
  }
  if (flags.unused !== undefined) {
    if (flags.unused !== true && flags.unused !== "true") throw new Error("--unused takes no value");
    q.set("unused", "true");
  }
  if (flags.since !== undefined) {
    if (typeof flags.since !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(flags.since)) throw new Error("--since must be a date YYYY-MM-DD");
    q.set("since", flags.since);
  }
  const limit = parseLimit(flags.limit);
  if (limit) q.set("limit", String(limit));
  return q;
}

export async function run(argv: string[], opts: { operator: boolean }) {
  const parsed = parseArgs(argv);
  if (!isProgressWrite(parsed.cmd)) return dispatch(parsed, opts);
  // content writes feed the honest heartbeat: the CLI counts them itself, agents cannot fake progress
  const progress = { getState: (k: string) => readState(agentApiFromEnv(), k), putState: (k: string, v: string) => agentApiFromEnv().put(`/agent/state/${enc(k)}`, { value: v }), now: () => new Date() };
  let out: any;
  try {
    out = await dispatch(parsed, opts);
  } catch (e) {
    await recordProgress("error", progress);
    throw e;
  }
  // a deduped create (`existed`) wrote nothing
  if (!out?.existed) await recordProgress("write", progress);
  return out;
}

function translationReport(ru: { title: string | null; text: string | null }, en: { title: string | null; text: string | null }, index: PlayerName[], slugs: string[]) {
  if (!ru.text?.trim() || !en.text?.trim()) return { ok: false, issues: [{ kind: "missing", message: `no ${!ru.text?.trim() ? "RU" : "EN"} text` }] };
  const issues = checkTranslation(ru, en, index.filter((p) => slugs.includes(p.slug)));
  return { ok: issues.length === 0, issues };
}

async function dispatch({ cmd, positional, flags }: ReturnType<typeof parseArgs>, opts: { operator: boolean }) {
  if (!opts.operator) assertAgentCommand(cmd, flags, positional);
  // `--role editor` (the proofreader): the CLI sends the narrow AGENT_EDIT_SECRET when it is configured.
  // A flag, not an env prefix, so the command still matches the `parser/bin/nr` allow rule in a headless run.
  if (flags.role !== undefined) {
    if (flags.role !== "editor") throw new Error('--role accepts only "editor"');
    process.env.NEWSROOM_ROLE = "editor";
  }
  // every API write carries who (--agent) and why (--note) for the API's audit log
  const audit = { agent: typeof flags.agent === "string" ? flags.agent : undefined, note: typeof flags.note === "string" ? flags.note : undefined };
  const api = () => agentApiFromEnv(audit);
  const repo = () => cardsRepoFromEnv(notionHttpFromEnv());
  const pos = () => needPos(positional, 0, cmd === "state get" || cmd === "state set" ? "<key>" : cmd.includes("upload") ? "<url>" : cmd.startsWith("cards") ? "<id>" : "<slug>/<id>");

  switch (cmd) {
    case "cards list": {
      const r = repo();
      const includeLocked = flags["include-locked"] === true;
      const cards = await r.list({
        status: parseEnum("status", flags.status, STATUSES),
        flow: parseEnum("flow", flags.flow, FLOWS),
        limit: parseLimit(flags.limit),
        includeLocked,
        unknownPlayers: flags["unknown-players"] === true,
        ownerRejected: flags["owner-rejected"] === true,
      });
      // parts of a TG series not merged yet wait for `tg merge` like locked cards: nobody translates or publishes them
      if (includeLocked || !cards.some((c) => c.tg.series && c.status !== "draft")) return cards;
      return withoutUnmerged(cards, await r.listSeries());
    }
    case "cards get": return repo().get(pos());
    case "cards claim": return repo().claim(pos(), need(flags, "agent"));
    case "cards create": return repo().create(readJsonInput(flags), need(flags, "agent"), need(flags, "note"));
    case "cards update": return repo().update(pos(), readJsonInput(flags), need(flags, "agent"), need(flags, "note"));
    case "cards publish": {
      const r = repo();
      const card = await r.getCard(pos());
      if (card.tg.series) {
        const waiting = unmergedSiblings(card, await r.listSeries());
        if (waiting.length) throw new Error(`TG series ${card.tg.series} is not merged yet (messages ${waiting.map((c) => c.tg.messageId).join(", ")}): run \`tg merge\` first`);
      }
      return publishCard(r, api(), pos(), need(flags, "agent"), { publish: loadConfig().publish });
    }
    case "tg merge": return mergeSeries(repo());

    case "cards check-translation": {
      // --json/--json-file: the same draft the next `cards update` will save — checked before it is written
      const draft = flags.json !== undefined || flags["json-file"] !== undefined ? readJsonInput(flags) : {};
      const pick = (k: string, saved: string | null) => (typeof draft[k] === "string" ? draft[k] : saved);
      const [{ card, sections }, index] = await Promise.all([repo().get(pos()), api().get<PlayerName[]>("/agent/players")]);
      // a TG card without a chosen headline has only an auto excerpt as title: compare texts only
      const titled = card.flow !== "tg" || (draft.headline ?? card.headline) === "title";
      const slugs = [...new Set([...card.players, ...(card.mainPlayer ? [card.mainPlayer] : [])])];
      return translationReport(
        { title: titled ? pick("title", card.title) : null, text: pick("ru", sections.ru) },
        { title: titled ? pick("titleEn", card.titleEn) : null, text: pick("en", sections.en) }, index, slugs);
    }
    case "posts check-translation": {
      const [post, index] = await Promise.all([
        api().get<{ title: string | null; titleEn: string | null; text: string | null; textEn: string | null; playerSlugs?: string[]; mainPlayerSlug?: string | null }>(`/agent/posts/${enc(pos())}`),
        api().get<PlayerName[]>("/agent/players"),
      ]);
      const slugs = [...new Set([...(post.playerSlugs ?? []), ...(post.mainPlayerSlug ? [post.mainPlayerSlug] : [])])];
      return translationReport({ title: post.title, text: post.text }, { title: post.titleEn, text: post.textEn }, index, slugs);
    }
    case "posts get": return api().get(`/agent/posts/${enc(pos())}`);
    case "posts list": {
      const limit = parseLimit(flags.limit);
      if (flags["with-media"] === true) {
        const since = typeof flags.since === "string" ? flags.since : undefined;
        if (since !== undefined && Number.isNaN(Date.parse(since))) throw new Error("--since must be an ISO date, e.g. 2026-11-01");
        const q = new URLSearchParams({ withMedia: "true" });
        if (since) q.set("since", since);
        if (typeof flags.cursor === "string" && flags.cursor) q.set("cursor", flags.cursor);
        if (limit) q.set("limit", String(limit));
        return api().get(`/agent/posts?${q}`);
      }
      if (flags["missing-en"] !== true) throw new Error("posts list needs --missing-en or --with-media");
      return api().get(`/agent/posts?missingEn=true${limit ? `&limit=${limit}` : ""}`);
    }
    case "posts edit": {
      const slug = pos();
      need(flags, "agent");
      need(flags, "note");
      // --add-players: append to the post's current list — the API adds them in one transaction (addPlayerSlugs),
      // so a parallel edit adding another player is not lost; an agent rebuilding the whole list from a card dropped
      // players the post had (12.12, data-desk-players)
      if (flags["add-players"] !== undefined) {
        if (typeof flags["add-players"] !== "string" || !flags["add-players"].trim()) throw new Error("--add-players needs slugs: --add-players a,b");
        if (flags.json !== undefined || flags["json-file"] !== undefined) throw new Error("--add-players goes alone: no --json / --json-file");
        const add = flags["add-players"].split(",").map((s) => s.trim()).filter(Boolean);
        return api().patch(`/agent/posts/${enc(slug)}/edit`, { addPlayerSlugs: add });
      }
      return api().patch(`/agent/posts/${enc(slug)}/edit`, readJsonInput(flags));
    }
    case "lessons add": {
      const slug = need(flags, "post");
      const post = await api().get<{ text: string | null; textEn: string | null; published: boolean; origin: string; title: string | null; titleEn: string | null; untitled?: boolean }>(`/agent/posts/${enc(slug)}`);
      const res = addLesson(readJsonInput(flags), {
        slug, text: post.text, textEn: post.textEn, published: post.published, origin: post.origin,
        title: post.title, titleEn: post.titleEn, untitled: post.untitled === true,
      });
      // the lesson is committed; a failure to log it must not lose the earlier log entries or hide the commit
      const logKey = enc("newsroom:lessons-log");
      try {
        let log: string[] = [];
        try {
          const v = JSON.parse((await api().get<{ value: string }>(`/agent/state/${logKey}`)).value);
          if (Array.isArray(v)) log = v;
        } catch (e: any) {
          if (e?.status !== 404) throw e;
        }
        await api().put(`/agent/state/${logKey}`, { value: JSON.stringify([...log, `${res.commit ?? `uncommitted (${res.branch})`} ${res.added.section}: ${res.added.rule}`].slice(-50)) });
        return res;
      } catch (e: any) {
        return { ...res, logError: e?.message ?? String(e) };
      }
    }
    case "posts update": return api().patch(`/agent/posts/${enc(pos())}`, readJsonInput(flags));
    case "posts hide": return api().patch(`/agent/posts/${enc(pos())}`, { published: false });

    case "config show": return loadConfig();

    case "players get": return api().get(`/players/${enc(pos())}`);
    case "players index": return api().get("/agent/players");
    case "players upsert":
    case "players update": {
      const body = readJsonInput(flags);
      const out: any = cmd === "players upsert" ? await api().post("/agent/players", body) : await api().patch(`/agent/players/${enc(pos())}`, body);
      if (!isHmRefresh(cmd, body)) return out;
      const slug = cmd === "players upsert" ? (typeof out?.slug === "string" ? out.slug : null) : pos();
      if (!slug) return out;
      // the write is done; a failed stamp only means this player comes up again in refresh-queue
      try {
        await stampRefresh(api(), slug, false);
        return out;
      } catch (e: any) {
        return { ...(out && typeof out === "object" ? out : { result: out }), refreshStampError: e?.message ?? String(e) };
      }
    }
    case "players refresh-failed": {
      // the Hendon Mob profile would not open: stamp the attempt so this player stops heading the queue every run
      const slug = pos();
      need(flags, "agent");
      const { inIndex } = await stampRefresh(api(), slug, true);
      if (!inIndex) throw new Error(`${slug} is not in the players index (NR players index): nothing stamped`);
      return { slug, failed: true };
    }
    case "players history-left": {
      const raw = await readState(api(), HISTORY_LEFT_KEY);
      const slug = positional[0];
      if (!slug) {
        if (flags.note !== undefined || flags.done !== undefined || flags.agent !== undefined || flags.replace !== undefined) {
          throw new Error('usage: players history-left <slug> --note "<what is missing>" [--replace] --agent NAME | players history-left <slug> --done --agent NAME (slug first)');
        }
        return { players: historyLeftList(parseHistoryLeft(raw)) };
      }
      need(flags, "agent");
      const map = parseHistoryLeft(raw);
      if (flags.done === true) {
        await api().put(`/agent/state/${enc(HISTORY_LEFT_KEY)}`, { value: JSON.stringify(clearHistoryLeft(map, slug)) });
        return { slug, done: true };
      }
      if (typeof flags.note !== "string") throw new Error('players history-left <slug> needs --note "<what is missing>" or --done');
      const index = await api().get<any[]>("/agent/players");
      const slugs = index.map((p) => p.slug as string);
      if (!slugs.includes(slug)) throw new Error(`${slug} is not in the players index (NR players index)`);
      const next = markHistoryLeft(map, slug, flags.note, new Date(), slugs, { replace: flags.replace === true });
      await api().put(`/agent/state/${enc(HISTORY_LEFT_KEY)}`, { value: JSON.stringify(next) });
      return { slug, note: next[slug].note };
    }
    case "players not-found": {
      const raw = await readState(api(), NOT_FOUND_KEY);
      if (typeof flags.add === "string") {
        need(flags, "agent");
        const map = markNotFound(parseNotFound(raw), flags.add, new Date());
        await api().put(`/agent/state/${enc(NOT_FOUND_KEY)}`, { value: JSON.stringify(map) });
        return { added: flags.add.replace(/\s+/g, " ").trim(), days: NOT_FOUND_DAYS };
      }
      if (flags.add !== undefined) throw new Error('--add needs a name: players not-found --add "Gergo Nagy" --agent <name>');
      return { days: NOT_FOUND_DAYS, names: recentNotFound(parseNotFound(raw), new Date()) };
    }
    case "players refresh-queue": {
      const limit = parseLimit(flags.limit) ?? HM_REFRESH_LIMIT;
      const [index, raw] = await Promise.all([api().get<any[]>("/agent/players"), readState(api(), HM_REFRESH_KEY)]);
      const all = refreshQueue(index, parseRefreshed(raw), { limit: 10_000, includeInactive: flags.all === true, now: new Date() });
      return { limit, everyDays: HM_REFRESH_EVERY_DAYS, total: all.length, players: all.slice(0, limit) };
    }
    case "players merge": return api().post("/agent/players/merge", { keep: need(flags, "keep"), remove: need(flags, "remove") });
    case "players results-add": return api().post(`/agent/players/${enc(pos())}/results`, readJsonInput(flags));
    case "players results-clear": return api().del(`/agent/players/${enc(pos())}/results?source=${enc(need(flags, "source"))}`);

    case "names find": {
      if (!positional.length) throw new Error('missing <name>: names find "Илья Трифанов" Ласовский');
      return api().get(`/agent/names/find?${positional.map((n) => `q=${enc(n)}`).join("&")}`);
    }
    case "names add": return api().post("/agent/names", readJsonInput(flags));
    case "names list": return api().get(`/agent/names${flags.unverified === true ? "?unverified=true" : ""}`);

    case "festivals list": return api().get(`/agent/festivals${flags.live ? "?liveCoverage=true" : ""}`);
    case "festivals sync": return api().post("/agent/festivals", readJsonInput(flags));
    case "festivals update": return api().patch(`/agent/festivals/${enc(pos())}`, readJsonInput(flags));
    case "festivals remove": return api().del(`/agent/festivals/${enc(pos())}${flags.skip === true ? "?skip=true" : ""}`);

    case "channels add": return api().post("/agent/channels", readJsonInput(flags));
    case "channels remove": return api().del(`/agent/channels/${enc(pos())}`);
    case "media-sources list": return api().get("/agent/media-sources");
    case "media-sources update": return api().patch(`/agent/media-sources/${enc(pos())}`, readJsonInput(flags));
    case "media-sources upsert": return api().post("/agent/media-sources", readJsonInput(flags));
    case "media-sources remove": return api().del(`/agent/media-sources/${enc(pos())}`);
    case "streams list": return api().get("/agent/streams");
    case "streams add": return api().post("/agent/streams", readJsonInput(flags));
    case "streams update": return api().patch(`/agent/streams/${enc(pos())}`, readJsonInput(flags));
    case "streams remove": return api().del(`/agent/streams/${enc(pos())}`);
    case "videos list": return api().get("/agent/learn-videos");
    case "videos encode": return encodeVideo(absolutePath("<file>", needPos(positional, 0, "<file>")), absolutePath("--out", need(flags, "out")));
    case "videos poster": {
      const at = flags.at === undefined ? undefined : Number(need(flags, "at"));
      if (at !== undefined && !(String(flags.at).trim() && Number.isFinite(at) && at >= 0)) throw new Error("--at must be seconds, e.g. --at 754");
      return makePoster(absolutePath("<file>", needPos(positional, 0, "<file>")), absolutePath("--out", need(flags, "out")), at);
    }
    case "videos upload":
      return uploadVideoDir(absolutePath("--dir", need(flags, "dir")), needPos(positional, 0, "<slug>"), needPos(positional, 1, "<ru|en>"), {
        size: objectSize, put: uploadFile, publicUrl: process.env.S3_PUBLIC_URL,
      });
    case "videos add": {
      const body = readJsonInput(flags);
      assertVideoSlugAllowed(body?.slug);
      return api().post("/agent/learn-videos", body);
    }
    case "videos update":
    case "videos show":
    case "videos hide":
    case "videos remove": {
      const route = `/agent/learn-videos/${enc(needPos(positional, 0, "<slug>"))}/${enc(needPos(positional, 1, "<ru|en>"))}`;
      if (cmd === "videos remove" && flags.yes !== true) throw new Error("videos remove deletes the video and its files for good: add --yes");
      if (cmd === "videos update" || cmd === "videos remove") assertVideoSlugAllowed(positional[0]);
      // checked first: the API names the replaced files only once, after it has changed the row
      const missing = missingS3Settings();
      if (missing.length) throw new Error(`S3 is not configured, so old files could not be deleted: set ${missing.join(", ")}`);
      const { removed, ...rest } = await (cmd === "videos remove"
        ? api().del<{ removed: string[] }>(route)
        : api().patch<{ removed: string[] }>(route, cmd === "videos update" ? readJsonInput(flags) : { hidden: cmd === "videos hide" }));
      const files = await deleteVideoFiles(removed, { del: deleteObject, publicUrl: process.env.S3_PUBLIC_URL });
      if (!files.failed.length) return { ...rest, ...files };
      // exitCode, not exit(): the JSON with the addresses must reach stdout whole
      process.exitCode = 1;
      return { ...rest, ...files, warning: "NOT DONE: these files are still public, delete them by hand; the API will not list them again" };
    }
    case "markets list": return api().get(`/agent/markets${typeof flags.status === "string" ? `?status=${enc(flags.status)}` : ""}`);
    case "markets get": return api().get(`/agent/markets/${enc(pos())}`);
    case "markets create": return api().post("/agent/markets", { ...readJsonInput(flags), createdBy: need(flags, "agent") });
    case "markets open": return api().post(`/agent/markets/${enc(pos())}/open`, {});
    case "markets close": return api().post(`/agent/markets/${enc(pos())}/close`, {});
    case "markets resolve": return api().post(`/agent/markets/${enc(pos())}/resolve`, { winner: need(flags, "winner") });
    case "markets void": return api().post(`/agent/markets/${enc(pos())}/void`, {});
    case "points adjust": {
      const [user, delta] = positional;
      if (!user || !delta || !/^[+-]?\d+$/.test(delta)) throw new Error("usage: points adjust <user id or email> <delta> --note '<why>'");
      return api().post("/agent/points/adjust", { user, delta: Number(delta), note: need(flags, "note") });
    }
    case "points check": return api().get("/agent/points/check");
    case "shop orders": return api().get(`/agent/shop/orders${typeof flags.status === "string" ? `?status=${enc(flags.status)}` : ""}`);
    case "shop done": return api().post(`/agent/shop/orders/${enc(pos())}/done`, { note: need(flags, "note") });
    case "shop cancel": return api().post(`/agent/shop/orders/${enc(pos())}/cancel`, { note: need(flags, "note") });
    case "feedback list": return api().get(`/agent/feedback${typeof flags.status === "string" ? `?status=${enc(flags.status)}` : ""}`);
    case "feedback done": return api().post(`/agent/feedback/${enc(pos())}/done`, {});

    case "media find": return api().get(`/agent/media?${mediaFindQuery(flags)}`);
    case "media view": {
      need(flags, "agent");
      return viewImage(pos(), { agent: String(flags.agent), publicUrl: process.env.S3_PUBLIC_URL });
    }
    case "media patch": return api().patch(`/agent/media/${enc(pos())}`, readJsonInput(flags));
    case "media upload": {
      // --allow-small takes no value, but parseArgs gives it the next word: `--allow-small <url>` must still work
      const allowSmallValue = flags["allow-small"];
      const allowSmall = allowSmallValue !== undefined;
      let src: string;
      if (typeof allowSmallValue === "string") {
        if (positional.length || !/^https?:\/\//i.test(allowSmallValue)) throw new Error(`--allow-small takes no value (got "${allowSmallValue}")`);
        src = allowSmallValue;
      } else src = pos();
      const sourceUrl = parseHttpUrl("source-url", flags["source-url"]);
      const tags = typeof flags.tag === "string" ? [flags.tag] : [];
      // kind only when --kind is given: a re-upload of a known url must not flip GENERATED → PHOTO (the API defaults to PHOTO on create)
      const kind = parseKind(flags.kind);
      const { url, width, height } = await uploadFromUrl(src, {
        upload: uploadBuffer,
        referer: sourceUrl,
        role: roleOf(tags),
        allowSmall,
      });
      const saved = await api().post("/agent/media", {
        url, ...(kind ? { kind } : {}), width, height, sourceUrl: sourceUrl ?? src,
        ...(typeof flags.credit === "string" ? { credit: flags.credit } : {}),
        ...(typeof flags.player === "string" ? { playerSlug: flags.player } : {}),
        ...(typeof flags.festival === "string" ? { festivalSlug: flags.festival } : {}),
        ...(tags.length ? { tags } : {}),
      });
      // agents report the size (photo-editor «size»): the library row may not echo it back
      return { ...(saved && typeof saved === "object" ? saved : {}), width, height };
    }
    case "media generate": {
      const url = await generateImage(need(flags, "prompt"), { upload: uploadBuffer });
      return api().post("/agent/media", {
        url, kind: "GENERATED", credit: "Иллюстрация: PokerLife",
        ...(typeof flags.festival === "string" ? { festivalSlug: flags.festival } : {}),
        ...(typeof flags.tag === "string" ? { tags: [flags.tag] } : {}),
      });
    }

    case "media add": return api().post("/agent/media", readJsonInput(flags));
    case "media backfill-dims": return backfillDims({ api: api(), publicUrl: process.env.S3_PUBLIC_URL, limit: parseLimit(flags.limit) });

    case "recent": return api().get(`/agent/recent?hours=${enc(String(flags.hours ?? "72"))}`);
    case "tg info": {
      const username = needPos(positional, 0, "<username>");
      // teleproto and the session loader log with console.log: the JSON answer must stay the only thing on stdout
      const log = console.log;
      console.log = (...a: unknown[]) => console.error(...a);
      const tg = await import("../telegram/client");
      const { channelInfo } = await import("../telegram/info");
      try {
        const client = await tg.getTelegramClient({ retries: 1 });
        client.setLogLevel((await import("teleproto/extensions/Logger")).LogLevel.ERROR);
        const info = await channelInfo(client as any, username, { avatar: flags.avatar === true, upload: uploadBuffer });
        if (info.avatarUrl) {
          await api().post("/agent/media", { url: info.avatarUrl, kind: "PHOTO", credit: "t.me", sourceUrl: `https://t.me/${info.username}`, tags: ["avatar"] });
        }
        return info;
      } finally {
        await tg.destroyTelegram().catch(() => undefined);
        console.log = log;
      }
    }
    case "tg position": {
      const key = channelKey(needPos(positional, 0, "<username>"));
      const username = key.slice("tg:".length);
      if (flags.set !== undefined) {
        if (typeof flags.set !== "string" || !/^\d+$/.test(flags.set)) throw new Error("--set must be a message id (digits)");
        await api().put(`/agent/state/${enc(key)}`, { value: flags.set });
        return { username, position: Number(flags.set) };
      }
      const v = await readState(api(), key);
      return { username, position: v === null ? null : Number(v) };
    }
    case "state get": return api().get(`/agent/state/${enc(pos())}`);
    case "state set": return api().put(`/agent/state/${enc(pos())}`, { value: need(flags, "value") });

    case "scout seen": {
      const key = needPos(positional, 0, "<key>");
      if (flags["check-file"] !== undefined) {
        if (typeof flags["check-file"] !== "string") throw new Error("--check-file needs a /tmp/nr-* file path");
        const urls = readTmpLines("check-file", flags["check-file"], { split: true });
        return { key, checked: urls.length, ...filterUnseen(await readSeen(api(), key), urls) };
      }
      if (flags.check === undefined) return readSeen(api(), key);
      if (typeof flags.check !== "string" || !flags.check.trim()) throw new Error("--check needs a comma-separated list of URLs (or --check-file /tmp/nr-*.txt)");
      const urls = flags.check.split(",").map((u) => u.trim()).filter(Boolean);
      return { key, checked: urls.length, ...filterUnseen(await readSeen(api(), key), urls) };
    }
    case "scout mark": {
      const site = needPos(positional, 0, "<site>");
      const urls = typeof flags["urls-file"] === "string"
        ? readTmpLines("urls-file", flags["urls-file"], { split: true })
        : need(flags, "urls").split(",").map((s) => s.trim()).filter(Boolean);
      const current = await readSeen(api(), site);
      const next = mergeSeen(current, urls);
      await api().put(`/agent/state/${enc(`scout:${site}`)}`, { value: JSON.stringify(next) });
      return { site, added: next.length - current.length, total: next.length };
    }

    case "notion setup": {
      const dbId = process.env.NOTION_DATABASE_ID;
      if (!dbId) throw new Error("NOTION_DATABASE_ID is not set");
      if (flags.plan === true) {
        const db = await notionHttpFromEnv().request("GET", `/databases/${dbId}`);
        return { plan: true, changes: planSchemaPatch(db) };
      }
      return setupNotion(notionHttpFromEnv(), dbId);
    }
    case "notion setup-feedback": {
      const pageId = process.env.NOTION_DIGEST_PAGE_ID;
      if (!pageId) throw new Error("NOTION_DIGEST_PAGE_ID is not set");
      return setupFeedbackDb(notionHttpFromEnv(), pageId);
    }
    case "notion cleanup":
      return cleanupNotion(repo(), {
        retentionDays: Number(process.env.NOTION_RETENTION_DAYS ?? 7),
        reviewTimeoutHours: Number(process.env.REVIEW_TIMEOUT_HOURS ?? 168),
        stuckHours: Number(process.env.STUCK_HOURS ?? 48),
        dryRun: flags["dry-run"] === true,
        yes: flags.yes === true,
        maxArchive: 100,
      });
    case "heartbeat": {
      const getState = (key: string) => readState(api(), key);
      const putState = (key: string, value: string) => api().put(`/agent/state/${enc(key)}`, { value });
      const deps = { getState, putState, now: () => new Date() };
      let status = typeof flags.status === "string" ? flags.status : "ok";
      // done (idle = older alias): the orchestrator's last command of a full run; only marks the progress
      // (no last-run, no ping) — `--from-run` without it is fail:incomplete
      if (status === "done" || status === "idle") return { done: true, run: await markDone(deps) };
      // ops/run-newsroom.sh records the start itself and exports NEWSROOM_RUN_START: the orchestrator's own
      // `--status start` within the same run is then a no-op (no reset of the counted writes, no second ping)
      const runStart = process.env.NEWSROOM_RUN_START;
      if (status === "start" && runStart && /^\d+$/.test(runStart) && startedSince(await getState(PROGRESS_KEY).catch(() => null), Number(runStart))) {
        return { status, skipped: true, reason: "already started by this run (ops/run-newsroom.sh)" };
      }
      let runInfo: ReturnType<typeof parseProgress> | undefined;
      if (flags["from-run"] === true) {
        if (flags.status !== undefined) throw new Error("--from-run decides the status itself; drop --status");
        const since = typeof flags.since === "string" && /^\d+$/.test(flags.since) ? Number(flags.since) : NaN;
        if (!Number.isFinite(since)) throw new Error("--from-run needs --since <epoch seconds of the run start>");
        const raw = await getState(PROGRESS_KEY).catch(() => null);
        status = statusFromRun(raw, since);
        runInfo = parseProgress(raw);
      }
      const res = await heartbeat(status, { env: process.env, now: new Date(), fetch, getState, putState });
      let progressError: string | undefined;
      if (status === "start") await resetProgress(deps).catch((e: any) => { progressError = e?.message ?? String(e); });
      return { ...res, ...(runInfo !== undefined ? { run: runInfo } : {}), ...(progressError ? { progressError } : {}) };
    }
    case "tmp clean": return cleanTmp();
    case "notion digest": {
      const pageId = process.env.NOTION_DIGEST_PAGE_ID;
      if (!pageId) throw new Error("NOTION_DIGEST_PAGE_ID is not set");
      const extraFile = typeof flags["extra-file"] === "string" ? flags["extra-file"] : undefined;
      const extra = extraFile ? readExtraFile(extraFile) : [];
      const [recent, cards, lastRun, lessonsRaw] = await Promise.all([
        api().get<any[]>("/agent/recent?hours=168"), repo().listAll(),
        readState(api(), "newsroom:last-run"), readState(api(), "newsroom:lessons-log"),
      ]);
      const { lessons, corrupt } = parseLessonsLog(lessonsRaw);
      const lines = buildDigest({
        now: new Date(), siteUrl: process.env.SITE_URL ?? "https://poker-loop.com", recent, cards, extra, lastRun, lessons, lessonsCorrupt: corrupt,
      });
      await writeDigest(notionHttpFromEnv(), pageId, lines);
      // the lines are on the page now: a stale file must not leak into the next run's digest (readExtraFile checked the path)
      let extraFileRemoved: boolean | undefined;
      if (extraFile) {
        try {
          fs.rmSync(fs.realpathSync(extraFile), { force: true });
          extraFileRemoved = true;
        } catch {
          extraFileRemoved = false;
        }
      }
      // the owner has seen these lessons; the next digest lists only new ones. Re-read: `lessons add` may have
      // appended while the digest was being written. A damaged log is reset so `lessons add` can append again.
      if (lessons.length || corrupt) {
        const fresh = parseLessonsLog(await readState(api(), "newsroom:lessons-log"));
        const rest = fresh.corrupt ? [] : lessonsLeft(fresh.lessons, lessons);
        await api().put(`/agent/state/${enc("newsroom:lessons-log")}`, { value: JSON.stringify(rest) });
      }
      return { ok: true, lines: lines.length, lessons: lessons.length, ...(extraFileRemoved !== undefined ? { extraFileRemoved } : {}), ...(corrupt ? { lessonsLogCorrupt: true } : {}) };
    }
    default:
      process.stdout.write(`${HELP}\n`);
      if (cmd) process.exitCode = 2;
      return undefined;
  }
}

export function runCli(operator: boolean) {
  // The operator secret reaches only nr-admin: the agents' CLI drops it from its env before anything runs,
  // so no agent command (or a child process) can send it. The API refuses operator routes to AGENT_SECRET.
  if (operator) process.env.NEWSROOM_OPERATOR = "1";
  else {
    delete process.env.AGENT_ADMIN_SECRET;
    delete process.env.NEWSROOM_OPERATOR;
  }
  run(process.argv.slice(2), { operator })
    .then((out) => {
      if (out !== undefined) process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
    })
    .catch((err: any) => {
      process.stderr.write(`${JSON.stringify({ error: err?.message ?? String(err), status: err?.status })}\n`);
      process.exit(1);
    });
}
if (require.main === module) runCli(false);
