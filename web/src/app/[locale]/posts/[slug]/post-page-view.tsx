import { getFormatter, getTranslations } from "next-intl/server";
import type { Post } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { ServerMarkdownText } from "@/shared/ui/markdown/server";
import { MediaFrame, PostExtras, PostMedia, postHeadline, postMedia, postSeoTitle, postSourceAvatar, postSourceName } from "@/entities/post";
import { QuestTrack, postTargets } from "@/features/quest-marks";
import { SubscribeLink } from "@/features/subscribe";
import { formatDate } from "@/lib/format";
import type { Locale } from "@/lib/seo";
import { PostEngagement } from "./post-page-actions";

/**
 * Full-page post (the SSR landing for /posts/<slug>): same visual language as PostModal, single column.
 * Header, media, title and the markdown body render on the server; subscribe, likes and comments are
 * client islands (they re-read the post with the viewer's token, see PostEngagement).
 */
export async function PostPageView({ post, locale }: { post: Post; locale: Locale }) {
  const [t, format] = await Promise.all([getTranslations({ locale, namespace: "feed" }), getFormatter({ locale })]);
  const sourceName = postSourceName(post, locale);
  const sourceAvatar = postSourceAvatar(post);
  const { title, body } = postHeadline(post, locale);
  const media = postMedia(post, locale);

  const source = (
    <>
      <Avatar
        src={sourceAvatar}
        name={sourceName}
        className="size-10 shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--accent-brand)]"
      />
      <b className="block truncate text-sm font-semibold">{sourceName}</b>
    </>
  );

  return (
    <article className="mx-auto w-full max-w-[720px] overflow-hidden rounded-tile border border-ink/9 bg-surface text-foreground">
      <header className="flex items-center gap-3 px-4 py-3 md:px-6 md:py-4">
        {post.player ? (
          <Link href={`/players/${post.player.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
            {source}
          </Link>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-3">{source}</div>
        )}
        <SubscribeLink post={post} />
      </header>

      {media.length > 0 && (
        <MediaFrame className="max-h-[75vh]">
          <PostMedia urls={media} poster={post.posterUrl} alt={title || sourceName} fill />
        </MediaFrame>
      )}

      <div className="px-4 pt-5 md:px-6">
        <p className="eyebrow text-muted-foreground">
          {t(`categories.${post.category}` as "categories.EVENTS")} ·{" "}
          <time dateTime={post.createdAt}>{formatDate(format, post.createdAt)}</time>
        </p>
        {title ? (
          <>
            <h1 className="mt-2 font-display text-[24px] leading-tight md:text-[30px]">{title}</h1>
            {body && <ServerMarkdownText className="mt-4 text-15 leading-relaxed text-muted-foreground">{body}</ServerMarkdownText>}
          </>
        ) : (
          // no headline (a TG caption): the text is the post — body type, the page's h1 only for screen readers
          <>
            <h1 className="sr-only">{postSeoTitle(post, sourceName, locale)}</h1>
            {body && <ServerMarkdownText className="mt-3 text-base leading-relaxed text-foreground md:text-[17px]">{body}</ServerMarkdownText>}
          </>
        )}
        <PostExtras post={post} />
        {/* «Читатель»: news-feed posts only (postTargets); a client island, nothing for a guest */}
        <QuestTrack targets={postTargets(post)} className="mt-4" />
      </div>

      <PostEngagement post={post} />
    </article>
  );
}
