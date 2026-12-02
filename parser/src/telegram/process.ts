// parser/src/telegram/process.ts — what happens to one channel's fetched messages and to its reading position.
import type { TgMessage } from "./channel";

/** Polls in a row a message's media may fail before the post is created anyway, in review, so the channel moves on. */
export const MAX_MEDIA_RETRIES = 3;

export interface ChannelDeps {
  /** `review` set → create the card in review with this reason (media could not be downloaded). */
  createPost(msg: TgMessage, review: string | undefined): Promise<unknown>;
  handleStory(msg: TgMessage): Promise<void>;
  savePosition(lastId: number): Promise<void>;
  /** `<channel>:<message id>` → failed polls so far (in memory: a restart only gives the media more tries). */
  failures: Map<string, number>;
}

/**
 * Messages oldest first. The position is saved after each handled message. A message whose media failed to download
 * stops the channel right there — no post, position unchanged — so the next poll fetches and retries it instead of
 * publishing it without its photos/video. After MAX_MEDIA_RETRIES failed polls the post is created in `review`
 * (a human attaches the media) and the channel continues. A throw (Notion/API down) also leaves the position as is.
 */
export async function processChannelMessages(
  channel: string, messages: TgMessage[], minId: number, deps: ChannelDeps,
): Promise<{ lastId: number; stoppedAt: string | null; review: string[] }> {
  let lastId = minId;
  const review: string[] = [];
  for (const msg of messages) {
    let reviewReason: string | undefined;
    if (msg.mediaFailed) {
      const key = `${channel}:${msg.id}`;
      const n = (deps.failures.get(key) ?? 0) + 1;
      if (n < MAX_MEDIA_RETRIES) {
        deps.failures.set(key, n);
        console.warn(`[tg] @${channel} #${msg.id}: media download failed (${msg.mediaFailed}), try ${n}/${MAX_MEDIA_RETRIES}; position stays, retry next poll`);
        return { lastId, stoppedAt: msg.id, review };
      }
      deps.failures.delete(key);
      reviewReason = `медиа не скачалось за ${n} попыток (${msg.mediaFailed}): приложи его из канала`;
      console.error(`[tg] @${channel} #${msg.id}: media failed ${n} times — ${msg.isVideoNote ? "video note skipped" : "post goes to review"}`);
    }
    if (msg.isVideoNote) {
      // a story without its video has nothing to show
      if (!reviewReason) await deps.handleStory(msg);
    } else {
      await deps.createPost(msg, reviewReason);
      if (reviewReason) review.push(msg.id);
    }
    // lastId, not id: an album's id is its first member, its tail must not be re-fetched next poll
    if (Number.isFinite(msg.lastId) && msg.lastId > lastId) {
      lastId = msg.lastId;
      await deps.savePosition(lastId);
    }
  }
  return { lastId, stoppedAt: null, review };
}
