import { PostModal } from "@/components/feed/post-modal";

/**
 * /posts/<slug> opened by a client navigation: the post as a modal over the current page.
 * A hard load (refresh, shared link) renders the full page `posts/[slug]/page.tsx` instead.
 * No data here: the modal shows the card's summary at once and loads the full post client-side
 * (often already prefetched on hover), so this segment stays static.
 */
export function generateStaticParams() {
  return [];
}

export default async function PostModalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PostModal slug={slug} />;
}
