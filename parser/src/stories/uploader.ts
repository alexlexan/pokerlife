import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? "us-east-1",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY!,
    secretAccessKey: process.env.S3_SECRET_KEY!,
  },
  forcePathStyle: true, // required for S3-compatible (non-AWS) storage
});

/**
 * Uploads a video note buffer to S3 and returns the public URL.
 * Key pattern: stories/{channelUsername}/{messageId}.mp4
 */
export async function uploadVideoNote(
  buffer: Buffer,
  channelUsername: string,
  messageId: string
): Promise<string> {
  const key = `stories/${channelUsername}/${messageId}.mp4`;

  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: key,
      Body: buffer,
      ContentType: "video/mp4",
    })
  );

  return `${process.env.S3_PUBLIC_URL}/${key}`;
}
