import { getReadyPosts, markAsPublished } from "../notion/client";

const API_URL = process.env.API_URL ?? "http://localhost:4000";
const SYNC_SECRET = process.env.SYNC_SECRET!;

/**
 * Polls Notion for ready posts and pushes them to the API.
 * Runs on interval (every 5 minutes).
 */
export async function syncNotionToDB() {
  const posts = await getReadyPosts();

  if (posts.length === 0) return;

  console.log(`[notion-sync] Found ${posts.length} post(s) ready to publish`);

  for (const post of posts) {
    try {
      const res = await fetch(`${API_URL}/posts/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-sync-secret": SYNC_SECRET,
        },
        body: JSON.stringify(post),
      });

      if (!res.ok) {
        console.error(`[notion-sync] Failed to sync post ${post.notionPageId}: ${res.status}`);
        continue;
      }

      await markAsPublished(post.notionPageId);
      console.log(`[notion-sync] Published post ${post.notionPageId}`);
    } catch (err) {
      console.error(`[notion-sync] Error syncing post ${post.notionPageId}:`, err);
    }
  }
}
