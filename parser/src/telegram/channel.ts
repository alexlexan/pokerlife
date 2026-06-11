import { TelegramClient } from "telegram";
import { Api } from "telegram";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { transcribeFile, isAudioVideo } from "../transcribe";
import { uploadMedia } from "../lib/s3";

export interface TgMessage {
  id: string;
  channelId: string;
  text: string;
  transcription?: string;
  mediaUrls: string[];
  date: Date;
  isVideoNote: boolean;
  rawBuffer?: Buffer;   // populated only for video notes (not saved to disk)
  duration?: number;    // seconds, populated for video notes
}

/**
 * Fetches recent messages from a public channel.
 * @param channelUsername e.g. "sadsadsky11"
 * @param limit how many messages to fetch (default 50)
 * @param minId fetch only messages after this ID (for incremental sync)
 */
export async function fetchChannelMessages(
  client: TelegramClient,
  channelUsername: string,
  limit = 50,
  minId = 0
): Promise<TgMessage[]> {
  const entity = await client.getEntity(channelUsername);
  const channelId = String((entity as any).id);

  const messages = await client.getMessages(entity, {
    limit,
    minId,
  });

  const result: TgMessage[] = [];

  console.log(`[tg] Fetched ${messages.length} messages from @${channelUsername}, processing...`);

  for (const msg of messages) {
    if (!msg.message && !msg.media) continue;

    console.log(`[tg] Processing msg #${msg.id}${msg.media ? " (has media)" : ""}`);

    const isVNote = isVideoNoteMsg(msg);

    if (isVNote) {
      // Download to buffer only — do NOT save to disk, will be uploaded to S3
      let rawBuffer: Buffer | undefined;
      let duration: number | undefined;

      try {
        const buffer = (await client.downloadMedia(msg.media!, {})) as Buffer;
        if (buffer) {
          rawBuffer = buffer;
          duration = getVideoNoteDuration(msg);
        }
      } catch (err) {
        console.error(`[tg] Failed to download video note #${msg.id}:`, err);
      }

      result.push({
        id: String(msg.id),
        channelId,
        text: msg.message ?? "",
        mediaUrls: [],
        date: new Date(msg.date * 1000),
        isVideoNote: true,
        rawBuffer,
        duration,
      });
    } else {
      const { mediaUrls, transcription } = await downloadMedia(client, msg, channelUsername);

      result.push({
        id: String(msg.id),
        channelId,
        text: msg.message ?? "",
        transcription,
        mediaUrls,
        date: new Date(msg.date * 1000),
        isVideoNote: false,
      });
    }
  }

  return result.reverse(); // oldest first
}

function isVideoNoteMsg(msg: Api.Message): boolean {
  if (!msg.media || !(msg.media instanceof Api.MessageMediaDocument)) return false;
  const doc = msg.media.document;
  if (!doc || !(doc instanceof Api.Document)) return false;
  return doc.attributes.some(
    (attr) => attr instanceof Api.DocumentAttributeVideo && attr.roundMessage
  );
}

function getVideoNoteDuration(msg: Api.Message): number | undefined {
  if (!msg.media || !(msg.media instanceof Api.MessageMediaDocument)) return undefined;
  const doc = msg.media.document;
  if (!doc || !(doc instanceof Api.Document)) return undefined;
  const videoAttr = doc.attributes.find(
    (attr) => attr instanceof Api.DocumentAttributeVideo
  ) as Api.DocumentAttributeVideo | undefined;
  if (videoAttr?.duration === undefined) return undefined;
  return Math.round(videoAttr.duration);
}

async function downloadMedia(
  client: TelegramClient,
  msg: Api.Message,
  channelUsername: string
): Promise<{ mediaUrls: string[]; transcription?: string }> {
  if (!msg.media) return { mediaUrls: [] };

  try {
    const downloadPromise = client.downloadMedia(msg.media, {}) as Promise<Buffer>;
    const timeoutPromise = new Promise<null>((_, reject) =>
      setTimeout(() => reject(new Error("Download timeout")), 30_000)
    );
    const buffer = (await Promise.race([downloadPromise, timeoutPromise])) as Buffer | null;
    if (!buffer) return { mediaUrls: [] };

    const ext = detectExtension(buffer);
    const s3Url = await uploadMedia(buffer, channelUsername, String(msg.id), ext);
    console.log(`[tg] Uploaded media to S3: ${s3Url}`);

    let transcription: string | undefined;
    if (isAudioVideo(ext)) {
      try {
        // transcribeFile expects a file path — write temp file, transcribe, delete
        const tmpPath = path.join(os.tmpdir(), `tg_${msg.id}${ext}`);
        fs.writeFileSync(tmpPath, buffer);
        const result = await transcribeFile(tmpPath);
        fs.unlinkSync(tmpPath);
        if (result) transcription = result;
      } catch (err) {
        console.error(`[whisper] Transcription failed for msg #${msg.id}:`, (err as Error).message);
      }
    }

    return { mediaUrls: [s3Url], transcription };
  } catch (err) {
    console.error(`[tg] Failed to process media for msg #${msg.id}:`, err);
    return { mediaUrls: [] };
  }
}

function detectExtension(buf: Buffer): string {
  if (buf[0] === 0xff && buf[1] === 0xd8) return ".jpg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return ".png";
  if (buf[0] === 0x47 && buf[1] === 0x49) return ".gif";
  if (buf[4] === 0x66 && buf[5] === 0x74) return ".mp4";
  // ogg/opus voice messages
  if (buf[0] === 0x4f && buf[1] === 0x67) return ".ogg";
  return ".bin";
}
