import { revalidateTag } from "next/cache";
import { REVALIDATE_SECRET_HEADER, parseTags, secretMatches } from "@/lib/revalidate-request";

/**
 * POST /api/revalidate `{ tags: string[] }` with the `x-revalidate-secret` header — called by the API after a write
 * (publish, edit, hide, player/festival update) so the pages using those cache tags (lib/cache-tags.ts) are rebuilt
 * on the next visit. `{ expire: 0 }` expires the entries now: the next visit waits for fresh data instead of being
 * served the stale page once more (the webhook pattern from the revalidateTag docs).
 * Outside the next-intl middleware: its matcher skips /api.
 */
export async function POST(request: Request) {
  if (!secretMatches(request.headers.get(REVALIDATE_SECRET_HEADER), process.env.REVALIDATE_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const tags = parseTags(body);
  if (!tags) {
    return Response.json({ error: "invalid_body", message: "expected { tags: string[] } (1-100 tags)" }, { status: 400 });
  }
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  return Response.json({ revalidated: tags });
}
