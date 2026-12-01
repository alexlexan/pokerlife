// parser/src/newsroom/media.ts
import crypto from "crypto";
import OpenAI from "openai";

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "image/avif": ".avif" };

type Upload = (buffer: Buffer, key: string, contentType: string) => Promise<string>;

/** Downloads one image file (the agent found its URL in Chrome) and stores it in S3. */
export async function uploadFromUrl(url: string, deps: { fetchImpl?: typeof fetch; upload: Upload }): Promise<string> {
  const f = deps.fetchImpl ?? fetch;
  const res = await f(url, { headers: { "user-agent": "Mozilla/5.0 (Macintosh) PokerLifeNewsroom/1.0", accept: "image/*" } });
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!type.startsWith("image/")) throw new Error(`not an image: ${type || "unknown"}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error("image too large");
  const hash = crypto.createHash("sha1").update(buffer).digest("hex").slice(0, 16);
  return deps.upload(buffer, `assets/library/${hash}${EXT[type] ?? ".img"}`, type);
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
