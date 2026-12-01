// parser/src/newsroom/cli.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import "dotenv/config";
import fs from "fs";
import { parseArgs, readJsonInput } from "./args";
import { agentApiFromEnv } from "./agentApi";
import { notionHttpFromEnv } from "./notion/http";
import { cardsRepoFromEnv } from "./cards";
import { publishCard } from "./publish";
import { setupNotion, cleanupNotion } from "./admin";
import { buildDigest, writeDigest } from "./digest";
import { uploadFromUrl, generateImage } from "./media";
import { uploadBuffer } from "../lib/s3";
import type { Status, Flow } from "./card";

const HELP = `newsroom <command> — the agents' only way to Notion and the PokerLife API. Output: JSON on stdout.

cards list [--status S] [--flow web|tg|data] [--limit N] [--include-locked]
cards get <id>
cards claim <id> --agent NAME
cards create --agent NAME --note TEXT --json '{title,flow,status,...,ru,en,sources,media}'
cards update <id> --agent NAME --note TEXT --json '{status?,...,ru?,en?,sources?,media?}'
cards publish <id> --agent NAME
posts get|hide <slug> [--reason TEXT]
posts update <slug> --json '{...}'
players index
players upsert --json '{nameEn,...}'
players update <slug> --json '{...}'
players merge --keep SLUG --remove SLUG
players results-add <slug> --json '{"results":[...]}'
players results-clear <slug> --source HENDONMOB|MANUAL
festivals list [--live]
festivals sync --json '{"festival":{slug,...},"events":[...]}'
festivals update <slug> --json '{...}'
channels add --json '{username, playerSlug | mediaSource:{slug,...}, movePosts?}'
channels remove <username>
media-sources list
media-sources update <slug> --json '{...}'
media find [--player SLUG] [--festival SLUG] [--tag T]
media upload <url> [--player SLUG] [--festival SLUG] [--credit TEXT] [--source-url URL] [--tag T]
media generate --prompt TEXT [--festival SLUG] [--tag T]
media add --json '{url, sourceUrl?, credit?, kind?, playerSlug?, festivalSlug?, tags?}'
recent [--hours N]
state get|set <key> [--value V]
notion setup
notion cleanup [--dry-run] [--yes]
notion digest [--extra-file PATH]`;

function need(flags: Record<string, string | true>, name: string): string {
  const v = flags[name];
  if (typeof v !== "string" || !v) throw new Error(`--${name} is required`);
  return v;
}
const enc = encodeURIComponent;

async function main() {
  const { cmd, positional, flags } = parseArgs(process.argv.slice(2));
  const api = () => agentApiFromEnv();
  const repo = () => cardsRepoFromEnv(notionHttpFromEnv());
  const id = positional[0];

  switch (cmd) {
    case "cards list":
      return repo().list({
        status: flags.status as Status | undefined,
        flow: flags.flow as Flow | undefined,
        limit: flags.limit ? Number(flags.limit) : undefined,
        includeLocked: flags["include-locked"] === true,
      });
    case "cards get": return repo().get(id);
    case "cards claim": return repo().claim(id, need(flags, "agent"));
    case "cards create": return repo().create(readJsonInput(flags), need(flags, "agent"), need(flags, "note"));
    case "cards update": return repo().update(id, readJsonInput(flags), need(flags, "agent"), need(flags, "note"));
    case "cards publish": return publishCard(repo(), api(), id, need(flags, "agent"));

    case "posts get": return api().get(`/agent/posts/${enc(id)}`);
    case "posts update": return api().patch(`/agent/posts/${enc(id)}`, readJsonInput(flags));
    case "posts hide": return api().patch(`/agent/posts/${enc(id)}`, { published: false });

    case "players index": return api().get("/agent/players");
    case "players upsert": return api().post("/agent/players", readJsonInput(flags));
    case "players update": return api().patch(`/agent/players/${enc(id)}`, readJsonInput(flags));
    case "players merge": return api().post("/agent/players/merge", { keep: need(flags, "keep"), remove: need(flags, "remove") });
    case "players results-add": return api().post(`/agent/players/${enc(id)}/results`, readJsonInput(flags));
    case "players results-clear": return api().del(`/agent/players/${enc(id)}/results?source=${enc(need(flags, "source"))}`);

    case "festivals list": return api().get(`/agent/festivals${flags.live ? "?liveCoverage=true" : ""}`);
    case "festivals sync": return api().post("/agent/festivals", readJsonInput(flags));
    case "festivals update": return api().patch(`/agent/festivals/${enc(id)}`, readJsonInput(flags));

    case "channels add": return api().post("/agent/channels", readJsonInput(flags));
    case "channels remove": return api().del(`/agent/channels/${enc(id)}`);
    case "media-sources list": return api().get("/agent/media-sources");
    case "media-sources update": return api().patch(`/agent/media-sources/${enc(id)}`, readJsonInput(flags));

    case "media find": {
      const q = new URLSearchParams();
      for (const k of ["player", "festival", "tag"]) if (typeof flags[k] === "string") q.set(k, flags[k] as string);
      return api().get(`/agent/media?${q}`);
    }
    case "media upload": {
      const url = await uploadFromUrl(id, { upload: uploadBuffer });
      return api().post("/agent/media", {
        url, kind: "PHOTO", sourceUrl: (flags["source-url"] as string) ?? id,
        ...(typeof flags.credit === "string" ? { credit: flags.credit } : {}),
        ...(typeof flags.player === "string" ? { playerSlug: flags.player } : {}),
        ...(typeof flags.festival === "string" ? { festivalSlug: flags.festival } : {}),
        ...(typeof flags.tag === "string" ? { tags: [flags.tag] } : {}),
      });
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

    case "recent": return api().get(`/agent/recent?hours=${enc(String(flags.hours ?? "72"))}`);
    case "state get": return api().get(`/agent/state/${enc(id)}`);
    case "state set": return api().put(`/agent/state/${enc(id)}`, { value: need(flags, "value") });

    case "notion setup": return setupNotion(notionHttpFromEnv(), process.env.NOTION_DATABASE_ID!);
    case "notion cleanup":
      return cleanupNotion(repo(), {
        retentionDays: Number(process.env.NOTION_RETENTION_DAYS ?? 7),
        reviewTimeoutHours: Number(process.env.REVIEW_TIMEOUT_HOURS ?? 168),
        dryRun: flags["dry-run"] === true,
        yes: flags.yes === true,
        maxArchive: 100,
      });
    case "notion digest": {
      const pageId = process.env.NOTION_DIGEST_PAGE_ID;
      if (!pageId) throw new Error("NOTION_DIGEST_PAGE_ID is not set");
      const extra = typeof flags["extra-file"] === "string"
        ? fs.readFileSync(flags["extra-file"], "utf8").split("\n").map((l) => l.trim()).filter(Boolean)
        : [];
      const [recent, cards] = await Promise.all([api().get<any[]>("/agent/recent?hours=168"), repo().listAll()]);
      const lines = buildDigest({ now: new Date(), siteUrl: process.env.SITE_URL ?? "https://pokerlife.ru", recent, cards, extra });
      await writeDigest(notionHttpFromEnv(), pageId, lines);
      return { ok: true, lines: lines.length };
    }
    default:
      process.stdout.write(`${HELP}\n`);
      if (cmd) process.exitCode = 2;
      return undefined;
  }
}

main()
  .then((out) => {
    if (out !== undefined) process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  })
  .catch((err: any) => {
    process.stderr.write(`${JSON.stringify({ error: err?.message ?? String(err), status: err?.status })}\n`);
    process.exit(1);
  });
