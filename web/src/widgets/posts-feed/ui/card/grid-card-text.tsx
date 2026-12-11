import { FitLines } from "@/components/ui/fit-lines";
import { PostLink, type PostView } from "@/entities/post";
import { cn } from "@/lib/utils";

type GridCardTextProps = {
  slug: string;
  view: Pick<PostView, "title" | "excerpt">;
  /** The card has media above the text: fewer lines fit. */
  media: boolean;
};

/**
 * Text of a grid card, filling the row height and cut on a whole line. No headline (a TG caption): the text
 * itself in body type; a headline with text: clamped headline + muted excerpt; a headline alone: fitted headline.
 */
export const GridCardText = ({ slug, view: { title, excerpt }, media }: GridCardTextProps) => {
  if (!title) {
    if (!excerpt) return null;
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <FitLines base={media ? 3 : 6} className={cn("leading-relaxed text-foreground", media ? "text-15" : "text-base md:text-[17px]")}>
          {excerpt}
        </FitLines>
      </div>
    );
  }

  if (!excerpt) {
    return (
      <FitLines as="h3" base={media ? 2 : 4} className="text-[19px] leading-tight">
        {title}
      </FitLines>
    );
  }

  return (
    <>
      <h3 className={cn("shrink-0 text-[19px] leading-tight", media ? "line-clamp-2" : "line-clamp-3")}>
        <PostLink slug={slug}>{title}</PostLink>
      </h3>
      <div className="mt-2 flex min-h-0 flex-1 flex-col">
        <FitLines base={media ? 2 : 5} className="text-sm leading-relaxed text-muted-foreground">
          {excerpt}
        </FitLines>
      </div>
    </>
  );
};
