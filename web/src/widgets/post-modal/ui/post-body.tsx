import type { PostView } from "@/entities/post";
import { MarkdownText } from "@/shared/ui/markdown";
import { cn } from "@/lib/utils";

type PostBodyProps = {
  view: Pick<PostView, "title" | "body">;
  /** Gap between the headline and the text. */
  gap?: "mt-1.5" | "mt-2";
};

/**
 * Headline and the whole text (an opened post has nothing to expand). Under a headline the text is secondary;
 * without one (a TG caption) it is the post itself.
 */
export const PostBody = ({ view: { title, body }, gap = "mt-2" }: PostBodyProps) => (
  <>
    {title && <h2 className="font-display text-[18px] leading-tight">{title}</h2>}
    {body && (
      <MarkdownText
        className={cn("leading-relaxed", title ? cn(gap, "text-sm text-muted-foreground") : "text-15 text-foreground")}
      >
        {body}
      </MarkdownText>
    )}
  </>
);
