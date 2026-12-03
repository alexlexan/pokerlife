"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type TouchEvent } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Heart, MessageCircle, X } from "lucide-react";
import type { AnyPost, Post } from "@/types/api";
import { usePathname, useRouter } from "@/i18n/navigation";
import { usePostDetail } from "@/hooks/use-post-detail";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { Avatar } from "@/components/ui/avatar";
import { useComments } from "@/hooks/use-comments";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SITE_NAME } from "@/lib/seo";
import { MarkdownText } from "./markdown-text";
import { usePostActions } from "./use-post-actions";
import { PostMedia } from "./post-media";
import { PostExtras } from "./post-extras";
import { CommentInput, type CommentInputHandle } from "./comments/comment-input";
import { CommentList } from "./comments/comment-list";
import { postHref, postLists } from "./use-open-post";

interface ViewProps {
  /** The full post once loaded, else the card's summary from the list it was opened from. */
  post: AnyPost;
  full: Post | undefined;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}

/**
 * The @modal slot's intercepted /posts/<slug>: Instagram-style post view with comments, two-column
 * overlay on desktop, full-screen sheet on mobile. The URL is the post's own; Back/X/Esc/backdrop go
 * back in history; prev/next replace the URL within the list the post was opened from.
 * A soft navigation away (a link inside the post) leaves the slot's state behind, so it renders
 * only while the address bar is still on this post.
 */
export function PostModal({ slug }: { slug: string }) {
  const pathname = usePathname();
  if (safeDecode(pathname) !== safeDecode(postHref(slug))) return null;
  return <OpenPostModal slug={slug} />;
}

function safeDecode(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

function OpenPostModal({ slug }: { slug: string }) {
  const router = useRouter();
  const t = useTranslations("feed");
  useSyncExternalStore(postLists.subscribe, postLists.getVersion, postLists.getVersion);
  const hit = postLists.find(slug);
  // Full text, mentioned players and the viewer's like; the summary's excerpt shows until it arrives.
  const { data: full, isError } = usePostDetail(slug);
  const post = full ?? hit?.post;

  const closing = useRef(false);
  const onClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    router.back();
  }, [router]);
  const go = useCallback(
    (to: string | undefined, forward: boolean) => {
      if (!to) return;
      if (forward && hit?.nearEnd) hit.onNearEnd?.();
      router.replace(postHref(to), { scroll: false });
    },
    [hit, router],
  );
  const prevSlug = hit?.prev?.slug;
  const nextSlug = hit?.next?.slug;
  const onPrev = prevSlug ? () => go(prevSlug, false) : undefined;
  const onNext = nextSlug ? () => go(nextSlug, true) : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return; // handled inside the modal (e.g. cancel an armed delete)
      if (e.key === "Escape") onClose();
      if (e.target instanceof Element && e.target.closest("input, textarea, [contenteditable=true]")) return;
      if (e.key === "ArrowLeft") go(prevSlug, false);
      if (e.key === "ArrowRight") go(nextSlug, true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, go, prevSlug, nextSlug]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  if (!post) {
    // Opened without a card summary (e.g. a link inside another post): wait for the full post.
    return (
      <div
        className="fixed inset-0 z-[60] grid place-items-center bg-[rgb(7_6_11/0.92)] text-white/80"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-busy={!isError}
      >
        {isError ? (
          <p className="text-sm">{t("error")}</p>
        ) : (
          <span className="size-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        )}
      </div>
    );
  }

  // Keyed by post so drafts and comment state reset on prev/next.
  return <PostView key={slug} post={post} full={full} onClose={onClose} onPrev={onPrev} onNext={onNext} />;
}

function PostView({ post, full, onClose, onPrev, onNext }: ViewProps) {
  const desktop = useIsDesktop();
  const swipe = useSwipeNav(onPrev, onNext);
  const a = usePostActions(post);
  const t = useTranslations("comments");
  const format = useFormatter();
  const comments = useComments(post.id);
  const input = useRef<CommentInputHandle>(null);
  const [showComments, setShowComments] = useState(false);

  const total = comments.data?.pages[0]?.total ?? a.commentsCount;
  const body = a.body;
  const hasMedia = post.mediaUrls.length > 0;
  const date = formatDate(format, post.createdAt, { day: "numeric", month: "long" });

  const reply = (name: string) => {
    setShowComments(true);
    input.current?.prefill(`@${name} `);
  };
  const focusInput = () => {
    setShowComments(true);
    input.current?.focus();
  };

  const header = (
    <header className="flex items-center gap-3 px-4 py-3">
      <Avatar
        src={a.sourceAvatar}
        name={a.sourceName}
        className="size-9 shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--accent-brand)]"
      />
      <div className="min-w-0 flex-1">
        <b className="block truncate text-sm font-semibold">{a.sourceName}</b>
        <span className="block truncate text-xs text-muted-foreground">
          {a.category}
          {a.time && ` · ${a.time}`}
        </span>
      </div>
      {a.canSubscribe && (
        <button
          type="button"
          onClick={a.toggleSub}
          className={cn(
            "shrink-0 cursor-pointer text-13 font-semibold transition-opacity hover:opacity-80",
            a.subscribed ? "text-muted-foreground" : "text-brand",
          )}
        >
          {a.subscribed ? t("subscribed") : a.t("subscribe")}
        </button>
      )}
    </header>
  );

  const actions = (
    <div className="px-4 pt-3 pb-2">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={a.toggleLike}
          aria-label={a.t("like")}
          aria-pressed={a.liked}
          className="cursor-pointer transition-transform active:scale-90"
        >
          <Heart className={cn("size-6", a.liked && "fill-brand text-brand")} />
        </button>
        <button type="button" onClick={focusInput} aria-label={t("comment")} className="cursor-pointer">
          <MessageCircle className="size-6 -scale-x-100" />
        </button>
      </div>
      <p className="num mt-2 text-sm font-semibold">{t("likes", { count: a.likeCount })}</p>
    </div>
  );

  useDocumentTitle(full ? `${a.seoTitle} | ${SITE_NAME}` : undefined);

  const title = a.title && <h2 className="font-display text-[18px] leading-tight">{a.title}</h2>;
  // under a headline the text is secondary; without one (a TG caption) it is the post itself
  const bodyType = a.title ? "mt-2 text-sm text-muted-foreground" : "text-15 text-foreground";

  if (desktop) {
    return (
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgb(7_6_11/0.92)] px-[120px] py-[50px]"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={a.t("close")}
          className="absolute top-4 right-4 grid size-10 cursor-pointer place-items-center rounded-full text-white/80 transition-colors hover:text-white"
        >
          <X className="size-6" />
        </button>
        {onPrev && <NavArrow side="left" label={a.t("prev")} onClick={onPrev} />}
        {onNext && <NavArrow side="right" label={a.t("next")} onClick={onNext} />}

        <article
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "overflow-hidden rounded-tile border border-ink/9 bg-surface text-foreground shadow-2xl",
            hasMedia
              ? "grid h-full w-full max-w-[1100px] grid-cols-[minmax(0,1fr)_420px]"
              : "flex max-h-full w-full max-w-[640px] flex-col",
          )}
        >
          {hasMedia && (
            <div className="flex min-h-0 items-center justify-center overflow-hidden bg-black">
              <PostMedia urls={post.mediaUrls} poster={post.posterUrl} alt={a.title || a.sourceName} fill />
            </div>
          )}
          <div className={cn("flex min-h-0 flex-col", hasMedia && "border-l border-ink/9")}>
            <div className="border-b border-ink/9">{header}</div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              {title}
              {body && <MarkdownText className={cn("leading-relaxed", bodyType)}>{body}</MarkdownText>}
              {full && <PostExtras post={full} />}
              <div className={cn((title || body) && "mt-5 border-t border-ink/9 pt-5")}>
                <CommentList postId={post.id} query={comments} onReply={reply} />
              </div>
            </div>
            <div className="border-t border-ink/9">
              {actions}
              <p className="eyebrow px-4 pb-3 text-muted-foreground">
                {date} · {t("count", { count: total })}
              </p>
            </div>
            <CommentInput ref={input} postId={post.id} />
          </div>
        </article>
      </div>
    );
  }


  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-surface text-foreground" role="dialog" aria-modal="true">
      <div className="flex h-12 shrink-0 items-center border-b border-ink/9 px-2">
        <button
          type="button"
          onClick={onClose}
          aria-label={a.t("close")}
          className="grid size-10 cursor-pointer place-items-center"
        >
          <ChevronLeft className="size-6" />
        </button>
        <span className="flex-1 text-center text-15 font-semibold">{t("back")}</span>
        {/* prev/next within the list the post was opened from (a swipe on the post does the same) */}
        <div className="flex">
          <HeaderArrow side="left" label={a.t("prev")} onClick={onPrev} />
          <HeaderArrow side="right" label={a.t("next")} onClick={onNext} />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" {...swipe}>
        {header}
        {hasMedia && (
          // the media has its own horizontal swipe (several photos): a swipe that starts here never changes the post
          <div data-swipe-ignore className="flex aspect-[4/5] max-h-[70vh] w-full items-center justify-center overflow-hidden bg-black">
            <PostMedia urls={post.mediaUrls} poster={post.posterUrl} alt={a.title || a.sourceName} fill />
          </div>
        )}
        {actions}
        <div className="px-4 pb-3">
          {title}
          {body && (
            // an opened post shows its whole text (like the desktop overlay and the post page) — nothing to expand
            <div className={cn(a.title && "mt-1.5")}>
              <MarkdownText className={cn("leading-relaxed", a.title ? "text-sm text-muted-foreground" : "text-15 text-foreground")}>
                {body}
              </MarkdownText>
            </div>
          )}
          {full && <PostExtras post={full} />}
          <p className="eyebrow mt-2 text-muted-foreground">{date}</p>
        </div>
        <div className="px-4 pb-6">
          {total > 0 && (
            <button
              type="button"
              onClick={() => setShowComments((v) => !v)}
              className="mb-4 cursor-pointer text-sm text-muted-foreground"
            >
              {showComments ? t("hide") : t("viewAll", { count: total })}
            </button>
          )}
          {(showComments || total === 0) && <CommentList postId={post.id} query={comments} onReply={reply} />}
        </div>
      </div>

      <CommentInput ref={input} postId={post.id} className="shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]" />
    </div>
  );
}

/**
 * The intercepted route keeps the underlying page's <title>; show the post's once the full post is
 * loaded (same "<title> | PokerLife" as the post page) and put the page's back on close / prev-next.
 */
function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (!title) return;
    const prev = document.title;
    document.title = title;
    return () => {
      document.title = prev;
    };
  }, [title]);
}

function NavArrow({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      className={cn(
        "absolute top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/90 text-black shadow-lg transition-colors hover:bg-white",
        side === "left" ? "left-8" : "right-8",
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}

/**
 * Horizontal swipe on the mobile post sheet → previous / next post. Ignored when it starts inside
 * `[data-swipe-ignore]` (the media carousel swipes its own photos) or a text field, and when the gesture is
 * mostly vertical (reading scroll).
 */
function useSwipeNav(onPrev?: () => void, onNext?: () => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  return {
    onTouchStart(e: TouchEvent) {
      const target = e.target as Element;
      const t = e.touches[0];
      start.current =
        e.touches.length === 1 && !target.closest("[data-swipe-ignore], input, textarea, [contenteditable=true]")
          ? { x: t.clientX, y: t.clientY, t: Date.now() }
          : null;
    },
    onTouchEnd(e: TouchEvent) {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - s.t > 700) return;
      (dx < 0 ? onNext : onPrev)?.();
    },
  };
}

function HeaderArrow({ side, label, onClick }: { side: "left" | "right"; label: string; onClick?: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-label={label}
      className="grid size-10 cursor-pointer place-items-center disabled:cursor-default disabled:opacity-30"
    >
      <Icon className="size-5" />
    </button>
  );
}
