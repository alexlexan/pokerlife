// parser/src/newsroom/media.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import crypto from "crypto";
import fs from "fs";
import path from "path";
import net from "net";
import { promises as dns } from "dns";
import OpenAI from "openai";
import { imageSize } from "image-size";
import { checkSize, type Role } from "./imageRules";

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const EXT = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "image/avif": ".avif" } as const;

type Upload = (buffer: Buffer, key: string, contentType: string) => Promise<string>;

const MAGIC: Record<keyof typeof EXT, (b: Buffer) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/gif": (b) => b.subarray(0, 4).toString("latin1") === "GIF8",
  "image/webp": (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
  "image/avif": (b) => b.subarray(4, 8).toString("latin1") === "ftyp" && /^avi[fs]/.test(b.subarray(8, 12).toString("latin1")),
};

export const MAX_REDIRECTS = 5;

/** Addresses an image URL must never reach (IPv4 + IPv6): loopback, private, CGNAT, link-local (cloud metadata), ULA, multicast, reserved. */
const BLOCKED = new net.BlockList();
for (const [a, p] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24],
  ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) BLOCKED.addSubnet(a, p, "ipv4");
for (const [a, p] of [
  ["::", 128], ["::1", 128], ["::", 96] /* IPv4-compatible */, ["64:ff9b::", 96], ["64:ff9b:1::", 48] /* NAT64 */,
  ["100::", 64], ["2001:db8::", 32], ["fc00::", 7] /* ULA, incl. fd00:ec2::254 */, ["fe80::", 10], ["fec0::", 10], ["ff00::", 8],
] as const) BLOCKED.addSubnet(a, p, "ipv6");
// IPv4-mapped IPv6 (::ffff:a.b.c.d) needs no rule of its own: BlockList checks it against the IPv4 rules above.

/** True for an address the downloader must not connect to; anything that is not an IP literal counts as blocked. */
export function isBlockedAddress(ip: string): boolean {
  const v = net.isIP(ip);
  if (v === 0) return true;
  return BLOCKED.check(ip, v === 4 ? "ipv4" : "ipv6");
}

export type Lookup = (host: string) => Promise<{ address: string; family: number }[]>;
const dnsLookup: Lookup = (host) => dns.lookup(host, { all: true, verbatim: true });

/**
 * SSRF guard for one hop: http(s) only, and EVERY address the host resolves to must be public (an IP literal is checked
 * as is). Residual risk: DNS can change between this lookup and fetch's own (rebinding); a 15 MB image-only download
 * with no response shown to the page makes that a narrow window.
 */
export async function assertPublicTarget(raw: string, lookup: Lookup): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error(`invalid url: ${raw}`);
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error(`refusing ${u.protocol} url: only http(s) image URLs are allowed`);
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost")) throw new Error(`refusing to download from a local/private address (${u.hostname})`);
  let addrs: string[];
  if (net.isIP(host)) addrs = [host];
  else {
    try {
      addrs = (await lookup(host)).map((a) => a.address);
    } catch (e: any) {
      throw new Error(`cannot resolve ${host}: ${e?.code ?? e?.message ?? e}`);
    }
    if (!addrs.length) throw new Error(`cannot resolve ${host}: no addresses`);
  }
  const bad = addrs.find(isBlockedAddress);
  if (bad) throw new Error(`refusing to download from a local/private address (${u.hostname} → ${bad})`);
  return u;
}

/** GET with redirects followed by hand: each hop (max MAX_REDIRECTS) is re-validated before it is fetched. */
async function fetchPublic(url: string, f: typeof fetch, lookup: Lookup, referer?: string): Promise<Response> {
  let current = (await assertPublicTarget(url, lookup)).toString();
  for (let hop = 0; ; hop++) {
    const res = await f(current, {
      headers: { "user-agent": "Mozilla/5.0 (Macintosh) PokerLifeNewsroom/1.0", accept: "image/*", ...(referer ? { referer } : {}) },
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status < 300 || res.status > 399 || res.status === 304) return res;
    const location = res.headers.get("location");
    await res.body?.cancel().catch(() => {});
    if (!location) throw new Error(`download failed: redirect without a location (${res.status})`);
    if (hop >= MAX_REDIRECTS) throw new Error(`download failed: too many redirects (> ${MAX_REDIRECTS})`);
    let next: string;
    try {
      next = new URL(location, current).toString();
    } catch {
      throw new Error(`invalid url: ${location}`);
    }
    current = (await assertPublicTarget(next, lookup)).toString();
  }
}

async function readLimited(res: Response): Promise<Buffer> {
  const declared = Number(res.headers.get("content-length"));
  if (declared > MAX_IMAGE_BYTES) throw new Error("image too large");
  if (!res.body) {
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_IMAGE_BYTES) throw new Error("image too large");
    return buf;
  }
  const reader = res.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_IMAGE_BYTES) {
      await reader.cancel().catch(() => {});
      throw new Error("image too large");
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

/** The image type from its first bytes; null = not an image we store. */
export function sniffType(b: Buffer): keyof typeof EXT | null {
  for (const [type, ok] of Object.entries(MAGIC)) if (ok(b)) return type as keyof typeof EXT;
  return null;
}

/**
 * Pixel size as the browser shows it: EXIF orientation 5–8 (JPEG, AVIF irot) = turned 90°, so width/height are swapped.
 * Throws "cannot read image size of <label>: …" when the bytes carry no readable size.
 */
export function displaySize(buffer: Buffer, label: string = sniffType(buffer) ?? "image"): { width: number; height: number } {
  let dim: { width?: number; height?: number; orientation?: number };
  try {
    dim = imageSize(buffer);
  } catch (e: any) {
    throw new Error(`cannot read image size of ${label}: ${e?.message ?? e}`);
  }
  if (!dim.width || !dim.height) throw new Error(`cannot read image size of ${label}: no width/height`);
  return dim.orientation && dim.orientation >= 5 ? { width: dim.height, height: dim.width } : { width: dim.width, height: dim.height };
}

type MediaRow = { id: string; url: string; width?: number | null };
type BackfillApi = { get<T>(path: string): Promise<T>; patch<T>(path: string, body: unknown): Promise<T> };

/**
 * Operator backfill (`nr-admin media backfill-dims`): library rows without width get their displayed size, read from the
 * file on OUR CDN (the host of S3_PUBLIC_URL; anything else is reported, not downloaded). Pages through
 * `GET /agent/media?noSize=true` until no new row comes back; `limit` caps how many rows are checked.
 */
export async function backfillDims(deps: { api: BackfillApi; publicUrl: string | undefined; fetchImpl?: typeof fetch; limit?: number }): Promise<{
  checked: number; updated: number; failed: { id: string; url: string; error: string }[];
}> {
  let cdnHost: string;
  try {
    cdnHost = new URL(deps.publicUrl ?? "").hostname.toLowerCase();
  } catch {
    throw new Error("S3_PUBLIC_URL is not set (or not a URL): cannot tell which host is our CDN");
  }
  const f = deps.fetchImpl ?? fetch;
  const max = deps.limit ?? Infinity;
  const seen = new Set<string>();
  const failed: { id: string; url: string; error: string }[] = [];
  let updated = 0;
  while (seen.size < max) {
    const page = await deps.api.get<MediaRow[]>(`/agent/media?noSize=true&limit=100`);
    const todo = page.filter((r) => r.width == null && !seen.has(r.id));
    if (!todo.length) break;
    for (const row of todo) {
      if (seen.size >= max) break;
      seen.add(row.id);
      try {
        let u: URL;
        try { u = new URL(row.url); } catch { throw new Error("invalid url"); }
        if (u.protocol !== "https:" || u.hostname.toLowerCase() !== cdnHost) throw new Error(`not on our CDN (${cdnHost}): skipped`);
        const res = await f(u.toString(), { redirect: "error", signal: AbortSignal.timeout(30_000) });
        if (!res.ok) throw new Error(`download failed: ${res.status}`);
        const { width, height } = displaySize(await readLimited(res));
        await deps.api.patch(`/agent/media/${encodeURIComponent(row.id)}`, { width, height });
        updated++;
      } catch (e: any) {
        failed.push({ id: row.id, url: row.url, error: e?.message ?? String(e) });
      }
    }
  }
  return { checked: seen.size, updated, failed };
}

/**
 * Downloads one image file (the agent found its URL in Chrome) and stores it in S3. The type comes from the bytes, not
 * the header (CDNs send octet-stream, image/jpg, nothing); `referer` = the page the image was found on (hotlink guards).
 * With `role`, an image too small / wrongly shaped for that slot is refused unless `allowSmall` (operator override).
 */
export async function uploadFromUrl(
  url: string,
  deps: { fetchImpl?: typeof fetch; lookup?: Lookup; upload: Upload; referer?: string; role?: Role; allowSmall?: boolean },
): Promise<{ url: string; width: number; height: number }> {
  const res = await fetchPublic(url, deps.fetchImpl ?? fetch, deps.lookup ?? dnsLookup, deps.referer);
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const buffer = await readLimited(res);
  const type = sniffType(buffer);
  if (!type) {
    const declared = (res.headers.get("content-type") ?? "").split(";")[0].trim() || "unknown";
    throw new Error(`not a supported image (declared ${declared}); allowed: ${Object.keys(EXT).join(", ")}`);
  }
  const { width, height } = displaySize(buffer, type);
  if (deps.role && !deps.allowSmall) {
    const problem = checkSize(deps.role, width, height);
    if (problem) throw new Error(problem);
  }
  const hash = crypto.createHash("sha1").update(buffer).digest("hex").slice(0, 16);
  return { url: await deps.upload(buffer, `assets/library/${hash}${EXT[type]}`, type), width, height };
}

/** Cover image without people (spec: never generate faces of real people). */
export async function generateImage(prompt: string, deps: { upload: Upload; client?: OpenAI }): Promise<string> {
  const client = deps.client ?? new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const res = await client.images.generate({
    model: "gpt-image-1",
    prompt: `${prompt}\n\nStrictly no people, no faces, no text, no logos. Moody, dark, cinematic poker atmosphere.`,
    size: "1536x1024",
  });
  const b64 = res.data?.[0]?.b64_json;
  if (!b64) throw new Error("image generation returned no data");
  const buffer = Buffer.from(b64, "base64");
  const hash = crypto.createHash("sha1").update(buffer).digest("hex").slice(0, 16);
  return deps.upload(buffer, `assets/generated/${hash}.png`, "image/png");
}

/** Hosts our media is served from — the same list as the API's (api/src/lib/mediaHosts.ts DEFAULT_MEDIA_HOSTS). */
export const OUR_MEDIA_HOSTS = ["life-ynoig.cdn.europe.novps.app", "s3.europe.novps.app", "nl.s3.novps.app"];

/**
 * `media view <url>`: one image of OUR media (a card's or a post's) saved to a temp file so the agent can look at it
 * with Read — the English-site image check (newsroom/guides/photos.md «Картинки на английской версии»). Only our hosts
 * (plus the host of S3_PUBLIC_URL), https, no redirects: this never reads other sites.
 */
export async function viewImage(
  url: string,
  deps: { agent: string; dir?: string; publicUrl?: string; fetchImpl?: typeof fetch },
): Promise<{ path: string; width: number; height: number }> {
  let u: URL;
  try { u = new URL(url); } catch { throw new Error(`invalid url: ${url}`); }
  const hosts = new Set(OUR_MEDIA_HOSTS);
  try { if (deps.publicUrl) hosts.add(new URL(deps.publicUrl).hostname.toLowerCase()); } catch { /* not a URL: defaults only */ }
  if (u.protocol !== "https:" || !hosts.has(u.hostname.toLowerCase())) {
    throw new Error(`media view reads only our media (https on ${[...hosts].join(", ")}), got ${url}`);
  }
  if (!/^[a-z0-9-]+$/i.test(deps.agent)) throw new Error("--agent must be letters, digits and dashes");
  const res = await (deps.fetchImpl ?? fetch)(u.toString(), { redirect: "error", signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const buffer = await readLimited(res);
  const type = sniffType(buffer);
  if (!type) throw new Error("not an image (jpeg/png/webp/gif/avif)");
  const { width, height } = displaySize(buffer, type);
  const name = `nr-${deps.agent}-view-${crypto.createHash("sha1").update(u.toString()).digest("hex").slice(0, 12)}${EXT[type]}`;
  const file = path.join(deps.dir ?? "/tmp", name);
  fs.writeFileSync(file, buffer);
  return { path: file, width, height };
}
