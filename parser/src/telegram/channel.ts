import { TelegramClient } from "teleproto";
import { Api } from "teleproto";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { transcribeFile, isAudioVideo, transcriptionEnabled } from "../transcribe";
import { uploadMedia } from "../lib/s3";
import { groupAlbums } from "./group";
import { withCards, cardOrAlt } from "./card-emoji";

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
  /** Set when some media of this message failed to download/upload: the post must not be created without it (process.ts). */
  mediaFailed?: string;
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
    // Voice messages are skipped for now (owner decision 2026-12-02)
    if (isVoiceMsg(msg)) {
      console.log(`[tg] Skipping voice msg #${msg.id}`);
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
    const text = albumMsgs.map((m) => withCards(m.message, m.entities as any, `@${channelUsername}/${m.id}`)).filter(Boolean).join("\n") || "";

    console.log(`[tg] Processing album (${albumMsgs.length} photos) starting at #${main.id}`);

    const allMediaUrls: string[] = [];
    let transcription: string | undefined;
    let mediaFailed: string | undefined;

    for (const msg of albumMsgs) {
      const dl = await downloadMedia(client, msg, channelUsername);
      allMediaUrls.push(...dl.mediaUrls);
      if (dl.transcription && !transcription) transcription = dl.transcription;
      if (dl.failed && !mediaFailed) mediaFailed = `#${msg.id}: ${dl.failed}`;
    }

    // Skip empty albums (a failed download is not "empty": it is retried)
    if (!text && allMediaUrls.length === 0 && !mediaFailed) {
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
      ...(mediaFailed ? { mediaFailed } : {}),
    });
  }

  // Process ungrouped messages
  for (const msg of ungrouped) {
    console.log(`[tg] Processing msg #${msg.id}${msg.media ? " (has media)" : ""}`);

    const isVNote = isVideoNoteMsg(msg);

    if (isVNote) {
      let rawBuffer: Buffer | undefined;
      let duration: number | undefined;
      let mediaFailed: string | undefined;

      try {
        const buffer = (await client.downloadMedia(msg.media!, {})) as Buffer;
        if (buffer) {
          rawBuffer = buffer;
          duration = getVideoNoteDuration(msg);
        }
      } catch (err) {
        console.error(`[tg] Failed to download video note #${msg.id}:`, err);
        mediaFailed = errText(err);
      }

      result.push({
        id: String(msg.id),
        lastId: msg.id,
        channelId,
        text: withCards(msg.message ?? "", msg.entities as any, `@${channelUsername}/${msg.id}`),
        mediaUrls: [],
        date: new Date(msg.date * 1000),
        isVideoNote: true,
        rawBuffer,
        duration,
        ...(mediaFailed ? { mediaFailed } : {}),
      });
    } else {
      const { mediaUrls, transcription, failed } = await downloadMedia(client, msg, channelUsername);
      let mediaFailed = failed;
      let text = withCards(msg.message ?? "", msg.entities as any, `@${channelUsername}/${msg.id}`);

      // Handle richMessage (Telegram Instant View posts)
      const richMessage = (msg as any).richMessage;
      if (richMessage) {
        console.log(`[tg] Processing richMessage for msg #${msg.id}`);
        const rich = await buildRichMarkdown(client, richMessage, channelUsername, msg.id);
        const richMarkdown = rich.markdown;
        mediaUrls.push(...rich.mediaUrls);
        if (rich.failed && !mediaFailed) mediaFailed = rich.failed;
        if (richMarkdown) {
          text = text ? `${text}\n\n${richMarkdown}` : richMarkdown;
        }
      }

      // Skip empty posts (e.g. paid media, unsupported types)
      if (!text && mediaUrls.length === 0 && !mediaFailed) {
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
        ...(mediaFailed ? { mediaFailed } : {}),
      });
    }
  }

  return result.sort((a, b) => Number(a.id) - Number(b.id)); // oldest first
}

/** A voice message (not an audio file): a document with DocumentAttributeAudio.voice. */
export function isVoiceMsg(msg: Api.Message): boolean {
  const doc = (msg.media as any)?.document;
  return Array.isArray(doc?.attributes) && doc.attributes.some((a: any) => a?.className === "DocumentAttributeAudio" && a.voice);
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
  if (cn === "TextCustomEmoji") return cardOrAlt(node.documentId, node.alt);
  if (cn === "TextEmpty") return "";
  // Fallback: try .text property
  if (typeof node.text === "string") return node.text;
  return "";
}

type RichBlock =
  | { type: "text"; content: string }
  | { type: "photo"; photoId: string }
  | { type: "slideshow"; photoIds: string[] }
  | { type: "video"; videoId: string };

/** Blocks with nothing to show: dropping them loses no content. */
const EMPTY_RICH_BLOCKS = new Set(["PageBlockDivider", "PageBlockAnchor"]);

/** Extract ordered blocks from richMessage — preserves text/image interleaving. `skipped`: block types we cannot keep */
function extractRichBlocks(richMessage: any): { blocks: RichBlock[]; skipped: string[] } {
  const blocks: RichBlock[] = [];
  const skipped: string[] = [];

  for (const raw of richMessage.blocks ?? []) {
    const block = raw.className === "PageBlockCover" && raw.cover ? raw.cover : raw;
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
    } else if (cn === "PageBlockVideo") {
      if (block.videoId) blocks.push({ type: "video", videoId: String(block.videoId) });
    } else if (cn === "PageBlockSlideshow" || cn === "PageBlockCollage") {
      const ids: string[] = [];
      const videoIds: string[] = [];
      for (const item of block.items ?? []) {
        if (item.className === "PageBlockPhoto" && item.photoId) ids.push(String(item.photoId));
        else if (item.className === "PageBlockVideo" && item.videoId) videoIds.push(String(item.videoId));
        else skipped.push(item.className);
      }
      if (ids.length > 0) blocks.push({ type: "slideshow", photoIds: ids });
      for (const videoId of videoIds) blocks.push({ type: "video", videoId });
    } else if (!EMPTY_RICH_BLOCKS.has(cn)) {
      skipped.push(cn);
    }
  }

  return { blocks, skipped };
}

/**
 * Download rich media and assemble markdown with inline images in correct order. Videos go to `mediaUrls`, like the
 * video of an ordinary post: markdown has no inline video.
 */
export async function buildRichMarkdown(
  client: TelegramClient,
  richMessage: any,
  channelUsername: string,
  msgId: number
): Promise<{ markdown: string; mediaUrls: string[]; failed?: string }> {
  const { blocks, skipped } = extractRichBlocks(richMessage);
  if (skipped.length) {
    console.warn(`[tg] @${channelUsername} #${msgId}: rich blocks not supported, content lost: ${[...new Set(skipped)].join(", ")}`);
  }
  let failed: string | undefined;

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
      if (!failed) failed = `rich photo ${photoId}: ${errText(err)}`;
      return null;
    }
  }

  const documents = new Map<string, any>();
  for (const d of richMessage.documents ?? []) documents.set(String(d.id), d);

  const mediaUrls: string[] = [];
  async function downloadVideo(videoId: string): Promise<void> {
    const doc = documents.get(videoId);
    if (!doc) {
      console.warn(`[tg] @${channelUsername} #${msgId}: rich video ${videoId} not found in documents`);
      return;
    }
    try {
      const buffer = await downloadWithTimeout(client, doc);
      if (!buffer || buffer.length === 0) return;
      const s3Url = await uploadMedia(buffer, channelUsername, `${msgId}_v${mediaUrls.length}`, detectExtension(buffer));
      console.log(`[tg] Uploaded rich video to S3: ${s3Url}`);
      mediaUrls.push(s3Url);
    } catch (err) {
      console.error(`[tg] Failed to download rich video ${videoId} for msg #${msgId}:`, err);
      if (!failed) failed = `rich video ${videoId}: ${errText(err)}`;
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
    } else {
      await downloadVideo(block.videoId);
    }
  }

  return { markdown: parts.join("\n\n"), mediaUrls, ...(failed ? { failed } : {}) };
}

const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

const DOWNLOAD_TIMEOUT_MS = 30_000;

async function downloadWithTimeout(client: TelegramClient, media: any): Promise<Buffer | null> {
  let timer: NodeJS.Timeout | undefined;
  try {
    const timeout = new Promise<null>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Download timeout")), DOWNLOAD_TIMEOUT_MS);
    });
    return (await Promise.race([client.downloadMedia(media, {}) as Promise<Buffer>, timeout])) as Buffer | null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Downloads one message's media and stores it in S3. `failed` = the download or upload failed: the caller must not
 * publish the message without it (see process.ts). An empty download (paid/unsupported media) is no media, not a failure.
 */
export async function downloadMedia(
  client: TelegramClient,
  msg: Api.Message,
  channelUsername: string
): Promise<{ mediaUrls: string[]; transcription?: string; failed?: string }> {
  if (!msg.media) return { mediaUrls: [] };
  // A link preview is not a file: the link itself is in the text
  if ((msg.media as any).className === "MessageMediaWebPage") return { mediaUrls: [] };

  let s3Url: string;
  let buffer: Buffer | null;
  let ext: string;
  try {
    buffer = await downloadWithTimeout(client, msg.media);
    if (!buffer || buffer.length === 0) return { mediaUrls: [] };
    ext = detectExtension(buffer);
    s3Url = await uploadMedia(buffer, channelUsername, String(msg.id), ext);
    console.log(`[tg] Uploaded media to S3: ${s3Url}`);
  } catch (err) {
    console.error(`[tg] Failed to process media for msg #${msg.id}:`, err);
    return { mediaUrls: [], failed: errText(err) };
  }

  let transcription: string | undefined;
  if (isAudioVideo(ext) && transcriptionEnabled()) {
    // transcribeFile expects a file path: temp file, removed in finally whatever happens
    const tmpPath = path.join(os.tmpdir(), `tg_${channelUsername}_${msg.id}_${process.pid}${ext}`);
    try {
      fs.writeFileSync(tmpPath, buffer);
      const result = await transcribeFile(tmpPath);
      if (result) transcription = result;
    } catch (err) {
      // the media itself is stored: a missing transcription is not a reason to hold the post
      console.error(`[whisper] Transcription failed for msg #${msg.id}:`, errText(err));
    } finally {
      fs.rmSync(tmpPath, { force: true });
    }
  }

  return { mediaUrls: [s3Url], ...(transcription ? { transcription } : {}) };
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
