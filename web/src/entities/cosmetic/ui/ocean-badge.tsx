// web/src/entities/cosmetic/ui/ocean-badge.tsx — a «Океан» rank emblem (design vSeHaMmtJP 25–34). size = outer px.
import { cn } from "@/lib/utils";
import { OCEAN_LOOKS } from "../lib/looks";

const HEX = "polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)";
const OCT = "polygon(29% 0,71% 0,100% 29%,100% 71%,71% 100%,29% 100%,0 71%,0 29%)";

export type OceanBadgeProps = { badgeId: string; size: number; pips?: boolean; className?: string; label?: string };

export const OceanBadge = ({ badgeId, size, pips = false, className, label }: OceanBadgeProps) => {
  const look = OCEAN_LOOKS[badgeId];
  if (!look) return null;
  const clip = look.shape === "oct" ? OCT : HEX;
  const inset = size >= 40 ? 3 : 1.5;
  const mask = `url(/icons/ocean/${look.icon}.svg) center / contain no-repeat`;
  return (
    // without a label the emblem is decoration (its title is next to it): hidden from screen readers
    <span className={cn("inline-flex flex-col items-center", className)} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <span className="relative block" style={{ width: size, height: size, filter: look.glow ? `drop-shadow(0 0 ${size >= 40 ? 12 : 4}px ${look.glow}99)` : undefined }}>
        <span className="absolute inset-0 overflow-hidden" style={{ clipPath: clip, background: look.border }}>
          {look.shine && <span aria-hidden className="cosmetic-anim absolute -inset-[40%]" style={{ background: "conic-gradient(transparent 0 290deg, #FFFFFFcc 340deg, transparent 360deg)", animation: "cosmetic-spin 3s linear infinite" }} />}
        </span>
        <span className="absolute grid place-items-center" style={{ inset, clipPath: clip, background: "radial-gradient(circle at 50% 35%, #2a2635, #110F18 75%)" }}>
          <span aria-hidden className="block size-[58%]" style={{ background: look.iconColor, mask, WebkitMask: mask }} />
        </span>
      </span>
      {pips && (
        <span aria-hidden className="mt-2 flex gap-[3px]">
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} className="block size-[5px] rounded-[1px]" style={i < look.rank ? { background: look.glow ?? look.iconColor, boxShadow: `0 0 6px ${look.glow ?? look.iconColor}` } : { background: "color-mix(in srgb, currentColor 18%, transparent)" }} />
          ))}
        </span>
      )}
    </span>
  );
};
