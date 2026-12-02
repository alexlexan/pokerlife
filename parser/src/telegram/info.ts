// parser/src/telegram/info.ts — what `/channel add` needs to know about a TG channel, read over MTProto (no Chrome):
// title, description, subscribers, the last message id (to set the reading position) and, optionally, the avatar on our CDN.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Api } from "teleproto";

export interface TgChannelInfo {
  username: string;
  title: string;
  about: string;
  subscribers: number | null;
  lastMessageId: number | null;
  /** true: a broadcast channel; false: a supergroup (megagroup) */
  broadcast: boolean;
  /** only with `avatar: true`: our CDN URL, null when the channel has no photo */
  avatarUrl?: string | null;
}

/** The slice of TelegramClient used here (a fake in tests). */
export interface InfoClient {
  getEntity(username: string): Promise<any>;
  invoke(request: any): Promise<any>;
  getMessages(entity: any, params: { limit: number }): Promise<any[]>;
  downloadProfilePhoto(entity: any, params: { isBig: boolean }): Promise<string | Buffer | undefined>;
}

export type Upload = (buffer: Buffer, key: string, contentType: string) => Promise<string>;

/** `@Name`, `t.me/name`, `https://t.me/s/name` → `name` (lowercase); anything that is not a TG username throws. */
export function normalizeUsername(raw: string): string {
  const s = raw.trim().replace(/^https?:\/\//i, "").replace(/^(www\.)?(t|telegram)\.me\/(s\/)?/i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  if (!/^[a-z][a-z0-9_]{3,31}$/i.test(s)) throw new Error(`not a Telegram channel username: ${raw}`);
  return s.toLowerCase();
}

function imageType(b: Buffer): { ext: string; contentType: string } {
  if (b[0] === 0x89 && b.subarray(1, 4).toString("latin1") === "PNG") return { ext: ".png", contentType: "image/png" };
  return { ext: ".jpg", contentType: "image/jpeg" }; // TG profile photos are JPEG
}

export async function channelInfo(client: InfoClient, raw: string, opts: { avatar?: boolean; upload?: Upload } = {}): Promise<TgChannelInfo> {
  const username = normalizeUsername(raw);
  let entity: any;
  try {
    entity = await client.getEntity(username);
  } catch (e: any) {
    throw new Error(`Telegram channel @${username} not found (${e?.errorMessage ?? e?.message ?? e})`);
  }
  if (entity?.className !== "Channel") throw new Error(`@${username} is not a channel (it is a ${entity?.className ?? "unknown entity"})`);

  const full = await client.invoke(new Api.channels.GetFullChannel({ channel: entity }));
  const fullChat = full?.fullChat ?? {};
  const [last] = await client.getMessages(entity, { limit: 1 });
  const count = fullChat.participantsCount ?? entity.participantsCount;

  const info: TgChannelInfo = {
    username,
    title: entity.title ?? "",
    about: fullChat.about ?? "",
    subscribers: typeof count === "number" ? count : null,
    lastMessageId: typeof last?.id === "number" ? last.id : null,
    broadcast: entity.broadcast === true,
  };
  if (!opts.avatar) return info;

  if (!opts.upload) throw new Error("channelInfo: avatar needs an upload function");
  const photo = entity.photo;
  if (!photo || photo.className !== "ChatPhoto") return { ...info, avatarUrl: null };
  const data = await client.downloadProfilePhoto(entity, { isBig: true });
  if (!Buffer.isBuffer(data) || data.length === 0) return { ...info, avatarUrl: null };
  const { ext, contentType } = imageType(data);
  const avatarUrl = await opts.upload(data, `assets/avatars/tg/${username}-${String(photo.photoId)}${ext}`, contentType);
  return { ...info, avatarUrl };
}
