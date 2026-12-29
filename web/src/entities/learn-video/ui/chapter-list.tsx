import { useTranslations } from "next-intl";
import type { LearnVideoChapter } from "@/types/api";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { formatDuration } from "../lib/video";

type ChapterListProps = { chapters: LearnVideoChapter[]; active: number; onPick: (time: number) => void };

export const ChapterList = ({ chapters, active, onPick }: ChapterListProps) => {
  const t = useTranslations("learnVideos");
  if (chapters.length === 0) return null;
  return (
    <section className="mt-6">
      <h2 className="text-xl md:text-[22px]">{t("chapters")}</h2>
      <ol className="mt-3 flex flex-col gap-1">
        {chapters.map((c, i) => (
          <li key={c.t}>
            <button
              type="button"
              aria-current={i === active ? "true" : undefined}
              onClick={() => onPick(c.t)}
              className={cn("flex w-full cursor-pointer items-baseline gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2", i === active && "bg-surface-2 font-semibold", FOCUS_RING)}
            >
              <span className="num w-14 shrink-0 text-brand-text">{formatDuration(c.t)}</span>
              {c.title}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
};
