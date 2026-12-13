import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { MediaFrame, PostExtras, PostMedia } from "@/entities/post";
import { CommentInput, CommentList } from "@/features/comments";
import { QuestTrack, postTargets } from "@/features/quest-marks";
import { useSwipeNav } from "../model/use-swipe-nav";
import { HeaderArrow } from "./nav-arrows";
import { PostActions } from "./post-actions";
import { PostBody } from "./post-body";
import { PostHeader } from "./post-header";
import type { PostSheetProps } from "./types";

type PostSheetMobileProps = PostSheetProps & {
  /** Comments are folded behind «Посмотреть все N» until opened (or until the viewer replies / comments). */
  showComments: boolean;
  onToggleComments: () => void;
};

/** Mobile: a full-screen sheet — top bar with Back and prev/next, the post, folded comments, the input pinned below. */
export const PostSheetMobile = (props: PostSheetMobileProps) => {
  const { post, full, view, comments, inputRef, onComment, onReply, total, date, onClose, onPrev, onNext, showComments, onToggleComments } = props;
  const t = useTranslations("feed");
  const tc = useTranslations("comments");
  const swipe = useSwipeNav(onPrev, onNext);
  const hasMedia = post.mediaUrls.length > 0;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-surface text-foreground" role="dialog" aria-modal="true">
      <div className="flex h-12 shrink-0 items-center border-b border-ink/9 px-2">
        <button type="button" onClick={onClose} aria-label={t("close")} className="grid size-10 cursor-pointer place-items-center">
          <ChevronLeft className="size-6" />
        </button>
        <span className="flex-1 text-center text-15 font-semibold">{tc("back")}</span>
        {/* prev/next within the list the post was opened from (a swipe on the post does the same) */}
        <div className="flex">
          <HeaderArrow side="left" label={t("prev")} onClick={onPrev} />
          <HeaderArrow side="right" label={t("next")} onClick={onNext} />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" {...swipe}>
        <PostHeader post={post} view={view} />
        {hasMedia && (
          // the media has its own horizontal swipe (several photos): a swipe that starts here never changes the post
          <div data-swipe-ignore>
            <MediaFrame className="max-h-[70vh]">
              <PostMedia urls={post.mediaUrls} poster={post.posterUrl} alt={view.title || view.sourceName} fill />
            </MediaFrame>
          </div>
        )}
        <PostActions post={post} onComment={onComment} />
        <div className="px-4 pb-3">
          <PostBody view={view} gap="mt-1.5" />
          {full && <PostExtras post={full} />}
          <QuestTrack targets={postTargets(post)} className="mt-4" />
          <p className="eyebrow mt-2 text-muted-foreground">{date}</p>
        </div>
        <div className="px-4 pb-6">
          {total > 0 && (
            <button type="button" onClick={onToggleComments} className="mb-4 cursor-pointer text-sm text-muted-foreground">
              {showComments ? tc("hide") : tc("viewAll", { count: total })}
            </button>
          )}
          {(showComments || total === 0) && <CommentList postId={post.id} query={comments} onReply={onReply} />}
        </div>
      </div>

      <CommentInput ref={inputRef} postId={post.id} className="shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]" />
    </div>
  );
};

