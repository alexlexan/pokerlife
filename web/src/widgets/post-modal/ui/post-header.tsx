import type { AnyPost } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import type { PostView } from "@/entities/post";
import { SubscribeLink } from "@/features/subscribe";

type PostHeaderProps = {
  post: AnyPost;
  view: PostView;
};

/** Who the post is from (ringed avatar), its category and age, and «Подписаться». */
export const PostHeader = ({ post, view }: PostHeaderProps) => (
  <header className="flex items-center gap-3 px-4 py-3">
    <Avatar
      src={view.sourceAvatar}
      name={view.sourceName}
      className="size-9 shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--accent-brand)]"
    />
    <div className="min-w-0 flex-1">
      <b className="block truncate text-sm font-semibold">{view.sourceName}</b>
      <span className="block truncate text-xs text-muted-foreground">
        {view.category}
        {view.time && ` · ${view.time}`}
      </span>
    </div>
    <SubscribeLink post={post} />
  </header>
);
