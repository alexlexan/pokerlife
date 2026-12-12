// web/src/widgets/points-chip/ui/popover-row.tsx — one «Заработать» / «Потратить» row of the points popover.
import type { LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

const ROW = "flex items-center gap-3 rounded-[14px] bg-surface-2 px-3.5 py-3";

export type PopoverRowProps = {
  icon: LucideIcon;
  /** earn rows: brand tint; spend rows: gold tint (design Chd2C9loUs) */
  tone: "earn" | "spend";
  title: string;
  sub: string;
  /** right-hand value: «+10», «пул», «от 1 500»; null while unknown */
  value: string | null;
  /** a row with a link closes the popover on click */
  href?: string;
  onNavigate?: () => void;
};

export const PopoverRow = ({ icon: Icon, tone, title, sub, value, href, onNavigate }: PopoverRowProps) => {
  const body = (
    <>
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-[10px]",
          tone === "earn" ? "bg-brand/14 text-brand-text" : "bg-live/16 text-live-text",
        )}
      >
        <Icon aria-hidden className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-sm font-semibold">{title}</b>
        <span className="block text-xs text-muted-foreground">{sub}</span>
      </span>
      {value && (
        <span className={cn("shrink-0 text-brand-text", tone === "earn" ? "num text-base" : "text-13 font-semibold")}>{value}</span>
      )}
    </>
  );
  if (!href) return <div className={ROW}>{body}</div>;
  return (
    <Link href={href} onClick={onNavigate} className={cn(ROW, "transition-colors hover:bg-ink/9", FOCUS_RING)}>
      {body}
    </Link>
  );
};
