// parser/src/x/run.ts — the X reader wired to the real world: env, API config store, S3, Notion.
//
// Env: X_BEARER_TOKEN (no token = the reader is off), X_MONTHLY_BUDGET_USD (default 50), X_POLL_MINUTES (default 30),
// X_BILL_MEDIA (default 1: count media objects as billed until X's console shows otherwise; 0 = posts only).
import { createXApi } from "./client";
import { pollX } from "./poll";
import { unitsForUsd } from "./budget";
import { getConfig, getXAccounts, setConfig, setXSourceAvatar } from "../lib/api";
import { uploadBuffer, uploadMedia } from "../lib/s3";
import { createNotionPost } from "../notion/client";

/** The channel id X posts carry through the TG flow (api/src/lib/postDto.ts X_CHANNEL_ID): slug tg-x-<post id>. */
export const X_CHANNEL_ID = "x";
const MAX_MEDIA_BYTES = 100 * 1024 * 1024;

export function xSettings(env: NodeJS.ProcessEnv = process.env) {
  const budgetUsd = Number(env.X_MONTHLY_BUDGET_USD ?? 50);
  const minutes = Number(env.X_POLL_MINUTES ?? 30);
  return {
    token: env.X_BEARER_TOKEN?.trim() || null,
    monthlyUnits: unitsForUsd(Number.isFinite(budgetUsd) ? budgetUsd : 0),
    intervalMs: Math.max(15, Number.isFinite(minutes) ? minutes : 30) * 60 * 1000,
    billMedia: env.X_BILL_MEDIA !== "0",
  };
}

async function storeMedia(url: string, handle: string, name: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`download ${res.status}`);
  const size = Number(res.headers.get("content-length") ?? 0);
  if (size > MAX_MEDIA_BYTES) throw new Error(`too large (${size} bytes)`);
  const buffer = Buffer.from(await res.arrayBuffer());
  const ext = (new URL(url).pathname.match(/\.(jpg|jpeg|png|gif|webp|mp4)$/i)?.[0] ?? ".jpg").toLowerCase().replace(".jpeg", ".jpg");
  return uploadMedia(buffer, `x-${handle}`, name, ext);
}

/** X serves a 48 px "_normal" picture by default; "_400x400" is the same picture at full size. */
export const fullSizePicture = (url: string) => url.replace(/_normal(\.\w+)$/, "_400x400$1");

async function storeAvatar(handle: string, url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`download ${res.status}`);
  const ext = (new URL(url).pathname.match(/\.(jpg|jpeg|png|webp)$/i)?.[0] ?? ".jpg").toLowerCase().replace(".jpeg", ".jpg");
  const type = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  return uploadBuffer(Buffer.from(await res.arrayBuffer()), `assets/avatars/x/${handle}${ext}`, type);
}

export async function runXPoll(): Promise<void> {
  const s = xSettings();
  if (!s.token) return;
  await pollX({
    api: createXApi(s.token),
    store: { get: getConfig, set: setConfig },
    accounts: await getXAccounts(),
    monthlyUnits: s.monthlyUnits,
    billMedia: s.billMedia,
    storeMedia,
    setAvatar: async (account, picture) => {
      if (!account.mediaSourceSlug) return;
      const avatarUrl = await storeAvatar(account.handle, fullSizePicture(picture));
      await setXSourceAvatar(account.mediaSourceSlug, avatarUrl);
    },
    createCard: async (c) => {
      await createNotionPost({
        tgMessageId: c.postId,
        tgChannelId: X_CHANNEL_ID,
        playerSlug: c.playerSlug,
        mediaSourceSlug: c.mediaSourceSlug,
        text: c.text,
        mediaUrls: c.mediaUrls,
        date: c.date,
        sourceUrl: c.url,
        via: `X @${c.handle}`,
        ...(c.reviewReason ? { reviewReason: c.reviewReason } : {}),
      });
    },
  });
}
