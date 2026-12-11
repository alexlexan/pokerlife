import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { LiveDot } from "@/components/ui/live-badge";
import { playerHref } from "../lib/player-href";

type PlayerRowProps = {
  slug: string;
  name: string;
  /** Second line, e.g. earnings or the channel. */
  meta?: string;
  photoUrl?: string | null;
  live?: boolean;
};

/** Compact player link: avatar, name and a meta line, a live dot at the end (sidebars, stream page). */
export const PlayerRow = ({ slug, name, meta, photoUrl, live = false }: PlayerRowProps) => (
  <Link href={playerHref(slug)} className="flex items-center gap-2.5 transition-opacity hover:opacity-80">
    <Avatar src={photoUrl} name={name} className="size-[34px]" />
    <div className="min-w-0 leading-tight">
      <div className="truncate text-sm font-semibold">{name}</div>
      {meta && <div className="truncate text-xs text-muted-foreground">{meta}</div>}
    </div>
    {live && <LiveDot className="ml-auto" />}
  </Link>
);
