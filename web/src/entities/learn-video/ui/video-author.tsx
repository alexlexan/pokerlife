import { useTranslations } from "next-intl";
import type { LearnVideoDetail } from "@/types/api";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { authorLinkLabel } from "../lib/video";

type VideoAuthorProps = { video: Pick<LearnVideoDetail, "authorName" | "authorLinks"> };

/** «Автор разбора» with links to the author's own pages; nothing while the author is not set. */
export const VideoAuthor = ({ video: { authorName, authorLinks } }: VideoAuthorProps) => {
  const t = useTranslations("learnVideos");
  if (!authorName) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm md:text-[15px]">
      <p>
        <span className="text-muted-foreground">{t("author")}:</span> <span className="font-semibold">{authorName}</span>
      </p>
      {authorLinks.map((href) => (
        <a
          key={href}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={cn("inline-flex h-9 items-center rounded-full bg-surface-2 px-4 text-sm font-semibold hover:text-brand-text", FOCUS_RING)}
        >
          {authorLinkLabel(href)}
          <span aria-hidden className="ml-1.5 opacity-60">↗</span>
        </a>
      ))}
    </div>
  );
};
