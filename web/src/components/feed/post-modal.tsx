"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Heart, MessageCircle, X } from "lucide-react";
import type { PostSummary } from "@/types/api";
import { usePostDetail } from "@/hooks/use-post-detail";
import { Avatar } from "@/components/ui/avatar";
import { useComments } from "@/hooks/use-comments";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { localePath, type Locale } from "@/lib/seo";
import { ImageCarousel } from "./image-carousel";
import { MarkdownText } from "./markdown-text";
import { isVideoUrl, usePostActions } from "./use-post-actions";
import { PostExtras } from "./post-extras";
import { CommentInput, type CommentInputHandle } from "./comments/comment-input";
import { CommentList } from "./comments/comment-list";

interface Props {
  /** The card's summary; the full post is fetched (or already prefetched) by slug. */
  post: PostSummary;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}

const DESKTOP = "(min-width: 768px)";

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
}

/** Module-level so a StrictMode remount (dev) reuses the entry instead of pushing a second one. */
let pushedPath: string | null = null;
let owner = 0;

/**
 * Keeps the address bar on the open post's page (/posts/<slug>, /en/posts/<slug>), Instagram-style:
 * opening pushes one history entry, prev/next replace it, and closing — by Back, X, Esc or the backdrop —
 * pops that entry, so history ends up exactly as before the modal opened.
 * Next.js patches pushState/replaceState: the current route tree is copied into the entry, so the page
 * underneath stays as it is and only usePathname changes.
 */
function usePostUrl(slug: string, onClose: () => void) {
  const locale = useLocale() as Locale;
  const url = localePath(`/posts/${slug}`, locale);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const id = ++owner;
    if (pushedPath === null || window.location.pathname !== pushedPath) {
      window.history.pushState(null, "", url);
      pushedPath = window.location.pathname;
    }
    const onPop = () => {
      // Back already removed our entry.
      pushedPath = null;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Deferred: a StrictMode remount takes ownership in between and keeps the entry.
      setTimeout(() => {
        if (owner !== id || pushedPath === null) return;
        const ours = window.location.pathname === pushedPath;
        pushedPath = null;
        // Only pop if the address bar is still ours — a link inside the post may have navigated away.
        if (ours) window.history.back();
      }, 0);
    };
    // Mount/unmount only: switching posts is handled below with replaceState.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Prev/next: same history entry, new URL — Back still closes the modal in one step.
  useEffect(() => {
    if (pushedPath === null || pushedPath === new URL(url, window.location.href).pathname) return;
    window.history.replaceState(null, "", url);
    pushedPath = window.location.pathname;
  }, [url]);
}

/** Instagram-style post view with comments: two-column overlay on desktop, full-screen sheet on mobile. */
export function PostModal({ post, onClose, onPrev, onNext }: Props) {
  usePostUrl(post.slug, onClose);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable=true]")) return;
      if (e.key === "ArrowLeft" && onPrev) onPrev();
      if (e.key === "ArrowRight" && onNext) onNext();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, onPrev, onNext]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Keyed by post so drafts / expanded state reset on prev/next.
  return <PostView key={post.id} post={post} onClose={onClose} onPrev={onPrev} onNext={onNext} />;
}

function PostView({ post: summary, onClose, onPrev, onNext }: Props) {
  const desktop = useIsDesktop();
  // Full text, mentioned players and the viewer's like; the summary's excerpt shows until it arrives.
  const { data: full } = usePostDetail(summary.slug);
  const post = full ?? summary;
  const a = usePostActions(post);
  const t = useTranslations("comments");
  const format = useFormatter();
  const comments = useComments(post.id);
  const input = useRef<CommentInputHandle>(null);
  const [expanded, setExpanded] = useState(false);
  const [showComments, setShowComments] = useState(false);

  const total = comments.data?.pages[0]?.total ?? post.commentsCount ?? 0;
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
          aria-pressed={post.likedByMe}
          className="cursor-pointer transition-transform active:scale-90"
        >
          <Heart className={cn("size-6", post.likedByMe && "fill-brand text-brand")} />
        </button>
        <button type="button" onClick={focusInput} aria-label={t("comment")} className="cursor-pointer">
          <MessageCircle className="size-6 -scale-x-100" />
        </button>
      </div>
      <p className="num mt-2 text-sm font-semibold">{t("likes", { count: post.likeCount })}</p>
    </div>
  );

  const title = a.title && <h2 className="font-display text-[18px] leading-tight">{a.title}</h2>;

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
              <Media urls={post.mediaUrls} alt={a.title || a.sourceName} fill />
            </div>
          )}
          <div className={cn("flex min-h-0 flex-col", hasMedia && "border-l border-ink/9")}>
            <div className="border-b border-ink/9">{header}</div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              {title}
              {body && (
                <MarkdownText className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</MarkdownText>
              )}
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

  const long = body.length > 160 || body.split("\n").length > 3;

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
        <span className="flex-1 pr-10 text-center text-15 font-semibold">{t("back")}</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {header}
        {hasMedia && (
          <div className="flex aspect-[4/5] max-h-[70vh] w-full items-center justify-center overflow-hidden bg-black">
            <Media urls={post.mediaUrls} alt={a.title || a.sourceName} fill />
          </div>
        )}
        {actions}
        <div className="px-4 pb-3">
          {title}
          {body && (
            <div className="mt-1.5">
              <div className={cn(!expanded && long && "line-clamp-3")}>
                <MarkdownText className="text-sm leading-relaxed text-muted-foreground" stripImages={!expanded}>
                  {body}
                </MarkdownText>
              </div>
              {!expanded && long && (
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  className="cursor-pointer text-sm text-muted-foreground"
                >
                  … {t("more")}
                </button>
              )}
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

/** Single image/video fills the frame; several images become a carousel. */
export function Media({ urls, alt, fill }: { urls: string[]; alt: string; fill?: boolean }) {
  const first = urls[0];
  const images = urls.filter((u) => !isVideoUrl(u));

  if (isVideoUrl(first)) {
    return (
      <video
        src={first}
        controls
        playsInline
        preload="metadata"
        className={cn("max-h-full max-w-full", fill && "size-full object-contain")}
      />
    );
  }
  if (images.length > 1) {
    return (
      <div className="w-full">
        <ImageCarousel urls={images} alt={alt} />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={first} alt={alt} loading="lazy" decoding="async" className="size-full object-contain" />;
}
