import Image from "next/image";
import type { Stream } from "@/types/api";

interface StreamCardProps {
  stream: Stream;
  locale: string;
}

function formatViewers(count: number): string {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
  return String(count);
}

export function StreamCard({ stream, locale }: StreamCardProps) {
  const name =
    stream.player
      ? (locale === "ru" && stream.player.nameRu) || stream.player.nameEn
      : stream.channelName;

  const href = `https://twitch.tv/${stream.channelId}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col rounded-xl border bg-card overflow-hidden hover:border-primary/40 transition-colors shrink-0 w-[240px]"
    >
      {/* Thumbnail */}
      <div className="relative aspect-video bg-muted">
        {stream.thumbnailUrl ? (
          <Image
            src={stream.thumbnailUrl}
            alt={stream.title ?? stream.channelName}
            fill
            className="object-cover"
            sizes="240px"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-3xl opacity-20">📺</span>
          </div>
        )}

        {/* LIVE badge */}
        {stream.isLive && (
          <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            LIVE
            {stream.viewerCount != null && (
              <span className="opacity-90">· {formatViewers(stream.viewerCount)}</span>
            )}
          </div>
        )}

        {/* Offline dim */}
        {!stream.isLive && (
          <div className="absolute inset-0 bg-black/40" />
        )}
      </div>

      {/* Info */}
      <div className="p-3 flex items-center gap-2.5">
        {/* Avatar */}
        <div className="w-8 h-8 rounded-full bg-muted overflow-hidden shrink-0">
          {stream.player?.photoUrl ? (
            <Image
              src={stream.player.photoUrl}
              alt={name}
              width={32}
              height={32}
              className="object-cover w-full h-full"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs font-bold text-muted-foreground">
              {name[0]}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate leading-tight">
            {stream.player?.flagEmoji && <span className="mr-1">{stream.player.flagEmoji}</span>}
            {name}
          </p>
          {stream.isLive && stream.title ? (
            <p className="text-xs text-muted-foreground truncate mt-0.5">{stream.title}</p>
          ) : (
            <p className="text-xs text-muted-foreground mt-0.5">
              {stream.isLive ? "Live" : locale === "ru" ? "Офлайн" : "Offline"}
            </p>
          )}
        </div>

        {/* Platform */}
        <div className="shrink-0 w-5 h-5 opacity-50">
          <svg viewBox="0 0 24 24" fill="currentColor" className="text-[#9147ff]">
            <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
          </svg>
        </div>
      </div>
    </a>
  );
}
