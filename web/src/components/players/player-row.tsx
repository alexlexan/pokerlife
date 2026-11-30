import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { LiveDot } from "@/components/ui/live-badge";

export function PlayerRow({
  slug,
  name,
  meta,
  photoUrl,
  live = false,
}: {
  slug: string;
  name: string;
  meta?: string;
  photoUrl?: string | null;
  live?: boolean;
}) {
  return (
    <Link href={`/players/${slug}`} className="flex items-center gap-2.5 transition-opacity hover:opacity-80">
      <Avatar src={photoUrl} name={name} className="size-[34px]" />
      <div className="min-w-0 leading-tight">
        <div className="truncate text-sm font-semibold">{name}</div>
        {meta && <div className="truncate text-xs text-muted-foreground">{meta}</div>}
      </div>
      {live && <LiveDot className="ml-auto" />}
    </Link>
  );
}
