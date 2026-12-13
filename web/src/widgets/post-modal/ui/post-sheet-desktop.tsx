import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { PostExtras, PostMedia } from "@/entities/post";
import { CommentInput, CommentList } from "@/features/comments";
import { QuestTrack, postTargets } from "@/features/quest-marks";
import { cn } from "@/lib/utils";
import { OverlayArrow } from "./nav-arrows";
import { PostActions } from "./post-actions";
import { PostBody } from "./post-body";
import { PostHeader } from "./post-header";
import type { PostSheetProps } from "./types";

/** Desktop: the post over a dark backdrop — media on the left, text, comments and input in a 420px column. */
export const PostSheetDesktop = (props: PostSheetProps) => {
  const { post, full, view, comments, inputRef, onComment, onReply, total, date, onClose, onPrev, onNext } = props;
  const t = useTranslations("feed");
  const tc = useTranslations("comments");
  const hasMedia = post.mediaUrls.length > 0;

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
        aria-label={t("close")}
        className="absolute top-4 right-4 grid size-10 cursor-pointer place-items-center rounded-full text-white/80 transition-colors hover:text-white"
      >
        <X className="size-6" />
      </button>
      {onPrev && <OverlayArrow side="left" label={t("prev")} onClick={onPrev} />}
      {onNext && <OverlayArrow side="right" label={t("next")} onClick={onNext} />}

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
            <PostMedia urls={post.mediaUrls} poster={post.posterUrl} alt={view.title || view.sourceName} fill />
          </div>
        )}
        <div className={cn("flex min-h-0 flex-col", hasMedia && "border-l border-ink/9")}>
          <div className="border-b border-ink/9">
            <PostHeader post={post} view={view} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <PostBody view={view} />
            {full && <PostExtras post={full} />}
            <QuestTrack targets={postTargets(post)} className="mt-4" />
            <div className={cn((view.title || view.body) && "mt-5 border-t border-ink/9 pt-5")}>
              <CommentList postId={post.id} query={comments} onReply={onReply} />
            </div>
          </div>
          <div className="border-t border-ink/9">
            <PostActions post={post} onComment={onComment} />
            <p className="eyebrow px-4 pb-3 text-muted-foreground">
              {date} · {tc("count", { count: total })}
            </p>
          </div>
          <CommentInput ref={inputRef} postId={post.id} />
        </div>
      </article>
    </div>
  );
};
