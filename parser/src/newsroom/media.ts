// parser/src/newsroom/media.ts
import crypto from "crypto";
import OpenAI from "openai";

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "image/avif": ".avif" };

type Upload = (buffer: Buffer, key: string, contentType: string) => Promise<string>;

const MAGIC: Record<string, (b: Buffer) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/gif": (b) => b.subarray(0, 4).toString("latin1") === "GIF8",
  "image/webp": (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
  "image/avif": (b) => b.subarray(4, 8).toString("latin1") === "ftyp" && /^avi[fs]/.test(b.subarray(8, 12).toString("latin1")),
};

/** Literal-hostname SSRF guard (no DNS resolution): http(s) only, no loopback / private / link-local hosts. */
export function assertPublicUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error(`invalid url: ${raw}`);
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error(`refusing ${u.protocol} url: only http(s) image URLs are allowed`);
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const v4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  const [a, b] = v4 ? [Number(v4[1]), Number(v4[2])] : [-1, -1];
  const blocked =
    host === "localhost" || host.endsWith(".localhost") ||
    host === "::1" || host === "::" || host.startsWith("::ffff:") || /^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host) ||
    (!!v4 && (a === 127 || a === 0 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254)));
  if (blocked) throw new Error(`refusing to download from a local/private address (${u.hostname})`);
  return u;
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

/** Downloads one image file (the agent found its URL in Chrome) and stores it in S3. */
export async function uploadFromUrl(url: string, deps: { fetchImpl?: typeof fetch; upload: Upload }): Promise<string> {
  assertPublicUrl(url);
  const f = deps.fetchImpl ?? fetch;
  const res = await f(url, {
    headers: { "user-agent": "Mozilla/5.0 (Macintosh) PokerLifeNewsroom/1.0", accept: "image/*" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const rawType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  // Some servers (e.g. Hendon Mob) send non-standard aliases
  const type = ({ "image/jpg": "image/jpeg", "image/pjpeg": "image/jpeg" } as Record<string, string>)[rawType] ?? rawType;
  if (!EXT[type]) throw new Error(`unsupported content type: ${type || "unknown"}; allowed: ${Object.keys(EXT).join(", ")}`);
  const buffer = await readLimited(res);
  if (!MAGIC[type](buffer)) throw new Error(`file content does not match ${type}`);
  const hash = crypto.createHash("sha1").update(buffer).digest("hex").slice(0, 16);
  return deps.upload(buffer, `assets/library/${hash}${EXT[type]}`, type);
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
