import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { NodeHttpHandler } from "@smithy/node-http-handler";

const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? "us-east-1",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY!,
    secretAccessKey: process.env.S3_SECRET_KEY!,
  },
  forcePathStyle: true,
  // Fail fast: an unreachable endpoint must surface as an error, not hang agents for minutes
  requestHandler: new NodeHttpHandler({ connectionTimeout: 5_000, requestTimeout: 60_000 }),
  maxAttempts: 2,
});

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
