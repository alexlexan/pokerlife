import { useFormatter, useTranslations } from "next-intl";
import { RemoteImage } from "@/components/ui/remote-image";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { LearnVideoCard } from "@/types/api";
import { formatDuration } from "../lib/video";

type VideoCardProps = { video: LearnVideoCard };

/** A teaching video on the list, on /learn and under «Похожие видео». */
export const VideoCard = ({ video }: VideoCardProps) => {
  const t = useTranslations("learnVideos");
  const format = useFormatter();
  return (
    <Link
      href={`/learn/videos/${video.slug}`}
      className={cn("group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface transition-colors hover:border-brand/55", FOCUS_RING)}
    >
      <span className="relative block aspect-video bg-surface-2">
        <RemoteImage src={video.posterUrl} alt="" fill sizes="(max-width: 768px) 100vw, 400px" className="object-cover" />
        <span className="num absolute right-2 bottom-2 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-semibold text-white">{formatDuration(video.durationSec)}</span>
      </span>
      <span className="flex flex-1 flex-col gap-2 p-4">
        <span className="eyebrow">{t(`kind.${video.kind}`)}</span>
        <b className="font-display text-base leading-[1.25] md:text-lg">{video.title}</b>
        <span className="mt-auto text-[12.5px] text-muted-foreground">{formatDate(format, video.publishedAt)}</span>
      </span>
    </Link>
  );
};
