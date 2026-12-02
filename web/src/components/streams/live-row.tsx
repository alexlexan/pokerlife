"use client";

import { RemoteImage } from "@/components/ui/remote-image";
import { useFormatter, useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Stream } from "@/types/api";
import { PLATFORM_NAME, localName, slugGradient, streamUrl } from "@/lib/derive";
import { formatNumber } from "@/lib/format";

/** «Ещё в эфире» row: thumbnail, title, «who · viewers · platform». */
export function LiveRow({ stream }: { stream: Stream }) {
  const locale = useLocale();
  const format = useFormatter();
  const who = stream.festival
    ? localName(stream.festival, locale)
    : stream.player
      ? localName(stream.player, locale)
      : stream.channelName;
  const meta = [who, stream.viewerCount != null && formatNumber(format, stream.viewerCount), PLATFORM_NAME[stream.platform]]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link href={streamUrl(stream)} className="group flex items-center gap-3">
      <span className="relative h-[63px] w-28 shrink-0 overflow-hidden rounded-xl" style={{ background: slugGradient(stream.slug) }}>
        {stream.thumbnailUrl && (
          // Live previews change under a fixed URL: not through the optimizer's day-long cache.
          <RemoteImage src={stream.thumbnailUrl} alt="" fill sizes="112px" unoptimized className="object-cover" />
        )}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="line-clamp-2 text-sm font-semibold transition-colors group-hover:text-brand">
          {stream.title ?? stream.channelName}
        </span>
        <span className="mt-1 block truncate text-xs text-muted-foreground">{meta}</span>
      </span>
    </Link>
  );
}
