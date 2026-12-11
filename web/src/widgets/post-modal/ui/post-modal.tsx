"use client";

import { usePathname } from "@/i18n/navigation";
import { postHref, usePostDetail } from "@/entities/post";
import { usePostListHit } from "@/features/open-post";
import { useLockBodyScroll } from "@/shared/lib";
import { samePath } from "../lib/same-path";
import { useModalNav } from "../model/use-modal-nav";
import { PostModalLoader } from "./post-modal-loader";
import { PostSheet } from "./post-sheet";

type PostModalProps = {
  slug: string;
};

/**
 * The @modal slot's intercepted /posts/<slug>: Instagram-style post view with comments, two-column
 * overlay on desktop, full-screen sheet on mobile. The URL is the post's own; Back/X/Esc/backdrop go
 * back in history; prev/next replace the URL within the list the post was opened from.
 * A soft navigation away (a link inside the post) leaves the slot's state behind, so it renders
 * only while the address bar is still on this post.
 */
export const PostModal = ({ slug }: PostModalProps) => {
  const pathname = usePathname();
  if (!samePath(pathname, postHref(slug))) return null;
  return <OpenPostModal slug={slug} />;
};

const OpenPostModal = ({ slug }: PostModalProps) => {
  const hit = usePostListHit(slug);
  // Full text, mentioned players and the viewer's like; the card's summary shows until it arrives.
  const { data: full, isError } = usePostDetail(slug);
  const nav = useModalNav(hit);
  useLockBodyScroll();

  const post = full ?? hit?.post;
  if (!post) return <PostModalLoader failed={isError} onClose={nav.onClose} />;

  // Keyed by post so drafts and comment state reset on prev/next.
  return <PostSheet key={slug} post={post} full={full} {...nav} />;
};
