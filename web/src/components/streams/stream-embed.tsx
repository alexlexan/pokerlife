"use client";

import { useSyncExternalStore } from "react";
import { RemoteImage } from "@/components/ui/remote-image";
import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Stream } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { GlassPill } from "@/components/ui/glass-pill";
import { LiveBadge } from "@/components/ui/live-badge";
import { pill } from "@/components/ui/pill";
import { PLATFORM_NAME, embedSrc, platformUrl, slugGradient, twitchParents } from "@/lib/derive";
import { cn } from "@/lib/utils";

const noop = () => () => {};

/** The serving host; null during SSR (Twitch's `parent` must name it, so its iframe is client-only). */
function useHostname(): string | null {
  return useSyncExternalStore(noop, () => window.location.hostname, () => null);
}

/**
 * The platform's official player: Twitch iframe (`parent` = every host we serve from, NEXT_PUBLIC_SITE_HOSTS
 * + the current one) or YouTube's privacy-enhanced embed of the live video. Offline: last thumbnail + link.
 */
export function StreamEmbed({ stream, name }: { stream: Stream; name: string }) {
  const t = useTranslations("streams");
  const host = useHostname();
  const platform = PLATFORM_NAME[stream.platform];
  const parents = host ? twitchParents(process.env.NEXT_PUBLIC_SITE_HOSTS, host) : [];
  const src = embedSrc(stream, parents);
  // Live on Twitch before hydration: the poster until the iframe can name its parent.
  const pending = stream.isLive && !src && stream.platform === "TWITCH" && !host;

  return (
    <div className="group relative aspect-video overflow-hidden rounded-tile border border-ink/9 bg-black">
      {src ? (
        <iframe
          key={src}
          src={src}
          title={t("embedTitle", { name })}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <>
          {stream.thumbnailUrl ? (
            <RemoteImage
              src={stream.thumbnailUrl}
              alt={stream.title ?? name}
              fill
              preload
              sizes="(min-width: 1024px) 860px, 100vw"
              unoptimized
              className={cn("object-cover", !pending && "opacity-45")}
            />
          ) : (
            <div className="absolute inset-0" style={{ background: slugGradient(stream.slug) }} />
          )}
          {!pending && (
            <div className="absolute inset-0 grid place-items-center bg-black/45 p-6 text-center text-white">
              <div className="flex max-w-[420px] flex-col items-center">
                <Avatar src={stream.avatarUrl ?? stream.player?.photoUrl} name={name} className="size-14 md:size-16" />
                <div className="mt-3 text-lg font-semibold md:text-xl">{t("offline")}</div>
                <p className="mt-1 hidden text-sm text-white/75 sm:block">{t("offlineHint", { platform })}</p>
                <a
                  href={platformUrl(stream)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(pill({ tone: "ghost", size: "sm" }), "mt-4 border-white/30 text-white")}
                >
                  {t("openOn", { platform })}
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>
          )}
        </>
      )}

      {/* Over the player's own controls only until the viewer points at it; just the badge on phones (touch has no hover). */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center gap-2 transition-opacity duration-300 group-hover:opacity-0 md:inset-x-4 md:top-4">
        {stream.isLive ? (
          <LiveBadge />
        ) : (
          <GlassPill className="px-2.5 py-1 text-xs-plus uppercase tracking-[0.12em]">{t("offlineBadge")}</GlassPill>
        )}
        {stream.isLive && stream.viewerCount != null && (
          <GlassPill className="hidden px-2.5 py-1 text-xs-plus sm:inline-flex">{t("viewers", { count: stream.viewerCount })}</GlassPill>
        )}
        <GlassPill className="ml-auto hidden px-2.5 py-1 text-xs-plus sm:inline-flex">{platform}</GlassPill>
      </div>
    </div>
  );
}
