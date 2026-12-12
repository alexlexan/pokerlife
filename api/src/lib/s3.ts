// api/src/lib/s3.ts — uploads to our media bucket, the same way the parser does (parser/src/lib/s3.ts):
// S3_ENDPOINT / S3_REGION / S3_BUCKET / S3_ACCESS_KEY / S3_SECRET_KEY, public URL = S3_PUBLIC_URL/<key> (our CDN).
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

let client: S3Client | null = null;

/** True when every variable an upload needs is set; otherwise uploads are off (the route answers 503). */
export function s3Configured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.S3_ENDPOINT && env.S3_BUCKET && env.S3_ACCESS_KEY && env.S3_SECRET_KEY && env.S3_PUBLIC_URL);
}

function s3(): S3Client {
  client ??= new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION ?? "us-east-1",
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY!, secretAccessKey: process.env.S3_SECRET_KEY! },
    forcePathStyle: true,
    // Fail fast: an unreachable endpoint must surface as an error, not hold the request for minutes
    requestHandler: { connectionTimeout: 5_000, requestTimeout: 30_000 },
    maxAttempts: 2,
  });
  return client;
}

/** Uploads a buffer and returns its public URL on our CDN. */
export async function uploadBuffer(buffer: Buffer, key: string, contentType: string): Promise<string> {
  await s3().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key, Body: buffer, ContentType: contentType }));
  return `${process.env.S3_PUBLIC_URL!.replace(/\/+$/, "")}/${key}`;
}

/**
 * The object key of a URL on our CDN when it lies under `prefix` (e.g. `avatars/<userId>/`), else null —
 * a Google picture or another user's file is never ours to delete.
 */
export function ownKeyOf(url: string | null | undefined, prefix: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const base = env.S3_PUBLIC_URL?.replace(/\/+$/, "");
  if (!url || !base || !url.startsWith(`${base}/`)) return null;
  const key = url.slice(base.length + 1);
  return key.startsWith(prefix) && !key.includes("..") ? key : null;
}

/** Deletes one object; best-effort (a failure is logged, never thrown — the caller's change is already saved). */
export async function deleteKey(key: string): Promise<void> {
  try {
    await s3().send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }));
  } catch (e) {
    console.error(`[s3] delete ${key} failed:`, e);
  }
}
