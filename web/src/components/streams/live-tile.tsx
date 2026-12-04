"use client";

import { RemoteImage } from "@/components/ui/remote-image";
import { Play } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Stream } from "@/types/api";
import { LiveBadge } from "@/components/ui/live-badge";
import { GlassPill } from "@/components/ui/glass-pill";
import { Avatar } from "@/components/ui/avatar";
import { PLATFORM_NAME, localName, slugGradient, streamUrl } from "@/lib/derive";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FOCUS_RING } from "@/lib/ui";

export function LiveTile({
  stream,
  size = "md",
  className,
}: {
  stream: Stream;
  size?: "md" | "lg";
  className?: string;
}) {
  const t = useTranslations("streams");
  const locale = useLocale();
  const format = useFormatter();
  const lg = size === "lg";
  const name = stream.player ? localName(stream.player, locale) : stream.channelName;

  return (
    <Link
      href={streamUrl(stream)}
      className={cn(
        FOCUS_RING,
        "group relative block min-h-[200px] overflow-hidden rounded-tile border border-ink/9 bg-surface text-white transition duration-300 motion-safe:hover:-translate-y-[3px] hover:shadow-[0_0_0_1px_color-mix(in_srgb,var(--accent-brand)_50%,transparent),0_20px_50px_-20px_color-mix(in_srgb,var(--accent-brand)_45%,transparent)]",
        className,
      )}
    >
      {stream.thumbnailUrl ? (
        <RemoteImage
          src={stream.thumbnailUrl}
          alt={stream.title ?? name}
          fill
          sizes={lg ? "(min-width: 1024px) 800px, 100vw" : "(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"}
          // The large tile is the home hero (LCP): load it at once, not lazily.
          loading={lg ? "eager" : undefined}
          fetchPriority={lg ? "high" : undefined}
          // Twitch live previews change every few minutes under a fixed URL; the optimizer's day-long cache would freeze them.
          unoptimized
          className="object-cover"
        />
      ) : (
        <div className="absolute inset-0" style={{ background: slugGradient(stream.slug) }} />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(10_9_16/0.35),transparent_30%,transparent_45%,rgb(10_9_16/0.9))]" />

      <div className={cn("absolute inset-x-3.5 top-3.5 flex items-center gap-1.5", lg && "md:inset-x-5 md:top-5")}>
        <LiveBadge />
        {stream.viewerCount != null && (
          <GlassPill className="px-2.5 py-1 text-xs-plus">
            {formatNumber(format, stream.viewerCount)}
            {lg && <span className="hidden sm:inline"> {t("watching")}</span>}
          </GlassPill>
        )}
        <GlassPill className="ml-auto hidden px-2.5 py-1 text-xs-plus sm:inline-flex">{PLATFORM_NAME[stream.platform]}</GlassPill>
      </div>

      {lg && (
        <span className="glass absolute left-1/2 top-1/2 hidden size-[72px] -translate-x-1/2 -translate-y-[60%] place-items-center rounded-full shadow-[0_0_40px_color-mix(in_srgb,var(--accent-brand)_40%,transparent)] md:grid">
          <Play className="size-6 fill-white" />
        </span>
      )}

      <div className={cn("absolute inset-x-4 bottom-3.5", lg && "md:inset-x-6 md:bottom-6")}>
        <h3
          className={cn(
            "mb-2.5 line-clamp-2 text-sm leading-tight md:text-base",
            lg && "text-xl md:max-w-[600px] md:text-[34px] md:leading-[1.08]",
          )}
        >
          {stream.title ?? stream.channelName}
        </h3>
        <div className="flex items-center gap-2 text-xs text-white/80">
          <Avatar src={stream.player?.photoUrl ?? stream.avatarUrl} name={name} className={lg ? "size-7" : "size-5"} />
          <span className="truncate">{name}</span>
        </div>
      </div>
    </Link>
  );
}
