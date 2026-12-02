"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Stream } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { LiveDot } from "@/components/ui/live-badge";
import { PLATFORM_NAME, localName, streamUrl } from "@/lib/derive";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Compact tracked-channel row (the empty state of /streams): avatar, name, kind · platform. */
export function ChannelRow({ stream }: { stream: Stream }) {
  const t = useTranslations("streams");
  const locale = useLocale();
  const name = stream.player ? localName(stream.player, locale) : stream.channelName;
  return (
    <Link
      href={streamUrl(stream)}
      className={cn(FOCUS_RING, "flex items-center gap-3 rounded-2xl border border-ink/9 bg-surface px-3.5 py-3 transition-colors hover:bg-surface-2")}
    >
      <Avatar src={stream.avatarUrl ?? stream.player?.photoUrl} name={name} className="size-10" />
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-semibold">{name}</div>
        <div className="mt-0.5 truncate text-xs text-muted-foreground">
          {[t(`kind.${stream.kind}`), PLATFORM_NAME[stream.platform], stream.lang?.toUpperCase()].filter(Boolean).join(" · ")}
        </div>
      </div>
      {stream.isLive && <LiveDot />}
    </Link>
  );
}
