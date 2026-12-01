import { TelegramClient } from "teleproto";
import { Api } from "teleproto";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { transcribeFile, isAudioVideo } from "../transcribe";
import { uploadMedia } from "../lib/s3";
import { groupAlbums } from "./group";

export interface TgMessage {
  id: string;
  /** Largest Telegram message id covered (album: its last member; single message: = id). Save this as the channel position. */
  lastId: number;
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

  const kept: Api.Message[] = [];
  for (const msg of messages) {
    if (!msg.message && !msg.media && !(msg as any).richMessage) continue;
    // Skip non-downloadable media types (paid content, polls, etc.)
    const mediaClass = msg.media && (msg.media as any).className;
    if (mediaClass === "MessageMediaUnsupported" || mediaClass === "MessageMediaPoll") {
      console.log(`[tg] Skipping ${mediaClass} msg #${msg.id}`);
      continue;
    }
    kept.push(msg);
  }
  // Group album messages by groupedId
  const { albums, singles: ungrouped } = groupAlbums(kept as (Api.Message & { groupedId?: unknown })[]);

  // Process album groups — merge into single TgMessage
  for (const album of albums) {
    const albumMsgs = album.messages; // sorted by id ascending: the first one is the "main" one
    const main = albumMsgs[0];
    const text = albumMsgs.map((m) => m.message).filter(Boolean).join("\n") || "";

    console.log(`[tg] Processing album (${albumMsgs.length} photos) starting at #${main.id}`);

    const allMediaUrls: string[] = [];
    let transcription: string | undefined;

    for (const msg of albumMsgs) {
      const dl = await downloadMedia(client, msg, channelUsername);
      allMediaUrls.push(...dl.mediaUrls);
      if (dl.transcription && !transcription) transcription = dl.transcription;
    }

    // Skip empty albums
    if (!text && allMediaUrls.length === 0) {
      console.log(`[tg] Skipping empty album starting at #${main.id}`);
      continue;
    }

    result.push({
      id: String(main.id),
      lastId: album.lastId,
      channelId,
      text,
      transcription,
      mediaUrls: allMediaUrls,
      date: new Date(main.date * 1000),
      isVideoNote: false,
    });
  }

  // Process ungrouped messages
  for (const msg of ungrouped) {
    console.log(`[tg] Processing msg #${msg.id}${msg.media ? " (has media)" : ""}`);

    const isVNote = isVideoNoteMsg(msg);

    if (isVNote) {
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
        lastId: msg.id,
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
      let text = msg.message ?? "";

      // Handle richMessage (Telegram Instant View posts)
      const richMessage = (msg as any).richMessage;
      if (richMessage) {
        console.log(`[tg] Processing richMessage for msg #${msg.id}`);
        const richMarkdown = await buildRichMarkdown(client, richMessage, channelUsername, msg.id);
        if (richMarkdown) {
          text = text ? `${text}\n\n${richMarkdown}` : richMarkdown;
        }
      }

      // Skip empty posts (e.g. paid media, unsupported types)
      if (!text && mediaUrls.length === 0) {
        console.log(`[tg] Skipping empty msg #${msg.id} (no text, no media)`);
        continue;
      }

      result.push({
        id: String(msg.id),
        lastId: msg.id,
        channelId,
        text,
        transcription,
        mediaUrls,
        date: new Date(msg.date * 1000),
        isVideoNote: false,
      });
    }
  }

  return result.sort((a, b) => Number(a.id) - Number(b.id)); // oldest first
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

/** Recursively extract Markdown-formatted text from richMessage text nodes */
function extractRichText(node: any): string {
  if (!node) return "";
  const cn = node.className;
  if (cn === "TextPlain") return node.text ?? "";
  if (cn === "TextBold") return `**${extractRichText(node.text)}**`;
  if (cn === "TextItalic") return `_${extractRichText(node.text)}_`;
  if (cn === "TextUnderline" || cn === "TextStrike") return extractRichText(node.text);
  if (cn === "TextUrl") {
    const inner = extractRichText(node.text);
    return node.url ? `[${inner}](${node.url})` : inner;
  }
  if (cn === "TextConcat") return (node.texts ?? []).map(extractRichText).join("");
  if (cn === "TextCustomEmoji") return node.alt ?? "";
  if (cn === "TextEmpty") return "";
  // Fallback: try .text property
  if (typeof node.text === "string") return node.text;
  return "";
}

type RichBlock =
  | { type: "text"; content: string }
  | { type: "photo"; photoId: string }
  | { type: "slideshow"; photoIds: string[] };

/** Extract ordered blocks from richMessage — preserves text/image interleaving */
function extractRichBlocks(richMessage: any): RichBlock[] {
  const blocks: RichBlock[] = [];

  for (const block of richMessage.blocks ?? []) {
    const cn = block.className;
    if (cn === "PageBlockHeading1") {
      const t = extractRichText(block.text);
      if (t) blocks.push({ type: "text", content: `# ${t}` });
    } else if (cn === "PageBlockHeading2" || cn === "PageBlockSubheading") {
      const t = extractRichText(block.text);
      if (t) blocks.push({ type: "text", content: `## ${t}` });
    } else if (cn === "PageBlockHeading3") {
      const t = extractRichText(block.text);
      if (t) blocks.push({ type: "text", content: `### ${t}` });
    } else if (cn === "PageBlockParagraph") {
      const t = extractRichText(block.text);
      if (t) blocks.push({ type: "text", content: t });
    } else if (cn === "PageBlockPhoto") {
      if (block.photoId) blocks.push({ type: "photo", photoId: String(block.photoId) });
    } else if (cn === "PageBlockSlideshow") {
      const ids: string[] = [];
      for (const item of block.items ?? []) {
        if (item.className === "PageBlockPhoto" && item.photoId) {
          ids.push(String(item.photoId));
        }
      }
      if (ids.length > 0) blocks.push({ type: "slideshow", photoIds: ids });
    }
  }

  return blocks;
}

/** Download rich photos and assemble markdown with inline images in correct order */
async function buildRichMarkdown(
  client: TelegramClient,
  richMessage: any,
  channelUsername: string,
  msgId: number
): Promise<string> {
  const blocks = extractRichBlocks(richMessage);

  // Build photo lookup map
  const photoMap = new Map<string, any>();
  for (const p of richMessage.photos ?? []) {
    photoMap.set(String(p.id), p);
  }

  let photoCounter = 0;
  async function downloadPhoto(photoId: string): Promise<string | null> {
    const photo = photoMap.get(photoId);
    if (!photo) {
      console.log(`[tg] Rich photo ID ${photoId} not found in photos array`);
      return null;
    }
    try {
      const buffer = (await client.downloadMedia(photo, {})) as Buffer;
      if (!buffer || buffer.length === 0) return null;
      const ext = detectExtension(buffer);
      const suffix = `_${photoCounter++}`;
      const s3Url = await uploadMedia(buffer, channelUsername, `${msgId}${suffix}`, ext);
      console.log(`[tg] Uploaded rich photo to S3: ${s3Url}`);
      return s3Url;
    } catch (err) {
      console.error(`[tg] Failed to download rich photo ${photoId} for msg #${msgId}:`, err);
      return null;
    }
  }

  const parts: string[] = [];

  for (const block of blocks) {
    if (block.type === "text") {
      parts.push(block.content);
    } else if (block.type === "photo") {
      const url = await downloadPhoto(block.photoId);
      if (url) parts.push(`![](${url})`);
    } else if (block.type === "slideshow") {
      const urls: string[] = [];
      for (const id of block.photoIds) {
        const url = await downloadPhoto(id);
        if (url) urls.push(`![](${url})`);
      }
      if (urls.length > 0) parts.push(urls.join("\n"));
    }
  }

  return parts.join("\n\n");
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
    if (!buffer || buffer.length === 0) return { mediaUrls: [] };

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
  // webp: starts with RIFF....WEBP
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
      buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return ".webp";
  // ogg/opus voice messages
  if (buf[0] === 0x4f && buf[1] === 0x67) return ".ogg";
  return ".bin";
}
