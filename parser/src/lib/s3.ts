import { createReadStream } from "fs";
import { S3Client, type S3ClientConfig, PutObjectCommand, HeadObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { NodeHttpHandler } from "@smithy/node-http-handler";

const connection: S3ClientConfig = {
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? "us-east-1",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY!,
    secretAccessKey: process.env.S3_SECRET_KEY!,
  },
  forcePathStyle: true,
};

const s3 = new S3Client({
  ...connection,
  // Fail fast: an unreachable endpoint must surface as an error, not hang agents for minutes
  requestHandler: new NodeHttpHandler({ connectionTimeout: 5_000, requestTimeout: 60_000 }),
  maxAttempts: 2,
});

// For uploadFile only: a part may take minutes on a home uplink, and a blip must not cost the whole file
const uploadClient = new S3Client({
  ...connection,
  // no socketTimeout: it kills slow but progressing uploads
  requestHandler: new NodeHttpHandler({ connectionTimeout: 5_000, requestTimeout: 300_000, throwOnRequestTimeout: true }),
  maxAttempts: 10,
  // the handler waits for 100 Continue as long as requestTimeout: a storage that never answers it would fail every part
  expectContinueHeader: false,
});

// S3_REGION has a default; the rest are needed to delete an object and to know which public URLs are ours
const REQUIRED_SETTINGS = ["S3_ENDPOINT", "S3_ACCESS_KEY", "S3_SECRET_KEY", "S3_BUCKET", "S3_PUBLIC_URL"];

/** Names (never values) of the unset settings. */
export const missingS3Settings = (): string[] => REQUIRED_SETTINGS.filter((name) => !process.env[name]);

/**
 * Uploads a buffer to S3 and returns the public URL.
 */
export async function uploadBuffer(
  buffer: Buffer,
  key: string,
  contentType: string
): Promise<string> {
  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  );
  return `${process.env.S3_PUBLIC_URL}/${key}`;
}

/**
 * Uploads a video note (story circle) to S3.
 * Key: assets/stories/<channelUsername>/<messageId>.mp4
 */
export async function uploadVideoNote(
  buffer: Buffer,
  channelUsername: string,
  messageId: string
): Promise<string> {
  return uploadBuffer(
    buffer,
    `assets/stories/${channelUsername}/${messageId}.mp4`,
    "video/mp4"
  );
}

/**
 * Uploads a regular media file (photo/video/audio) to S3.
 * Key: assets/media/<channelUsername>/<messageId><ext>
 */
export async function uploadMedia(
  buffer: Buffer,
  channelUsername: string,
  messageId: string,
  ext: string
): Promise<string> {
  const contentType = extToContentType(ext);
  return uploadBuffer(
    buffer,
    `assets/media/${channelUsername}/${messageId}${ext}`,
    contentType
  );
}

export function extToContentType(ext: string): string {
  switch (ext) {
    case ".jpg": return "image/jpeg";
    case ".png": return "image/png";
    case ".gif": return "image/gif";
    case ".webp": return "image/webp";
    case ".avif": return "image/avif";
    case ".mp4": return "video/mp4";
    case ".ogg": return "audio/ogg";
    default:     return "application/octet-stream";
  }
}

/** Size of an object in bytes; null when there is none. */
export async function objectSize(key: string): Promise<number | null> {
  try {
    return (await s3.send(new HeadObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }))).ContentLength ?? null;
  } catch (e) {
    const status = (e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404) return null;
    // without ListBucket S3 answers 403 for a missing object too
    if (status === 403) throw new Error(`S3 refused HEAD ${key} (403): the credentials may lack ListBucket`, { cause: e });
    throw e;
  }
}

/** Uploads a big file from disk in 8 MB parts, so it is never held in memory whole. */
export async function uploadFile(file: string, key: string, contentType: string): Promise<void> {
  await new Upload({
    client: uploadClient,
    partSize: 8 * 1024 * 1024,
    queueSize: 3,
    params: {
      Bucket: process.env.S3_BUCKET!, Key: key, Body: createReadStream(file), ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    },
  }).done();
}

export async function deleteObject(key: string): Promise<void> {
  await s3.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }));
}
