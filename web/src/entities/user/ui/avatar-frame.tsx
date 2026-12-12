// web/src/entities/user/ui/avatar-frame.tsx — an avatar wearing a frame (or none). Design vSeHaMmtJP 1–16.
import type { CSSProperties, ReactNode } from "react";
import { Club, Diamond, Heart, Spade } from "lucide-react";
import { cn } from "@/lib/utils";
import { FRAME_LOOKS, type Suit } from "../lib/looks";

const HEX = "polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)";
const SUIT_ICON: Record<Suit, typeof Spade> = { spade: Spade, heart: Heart, club: Club, diamond: Diamond };

export type AvatarFrameProps = { frameId: string | null; size: number; children: ReactNode; className?: string };

export const AvatarFrame = ({ frameId, size, children, className }: AvatarFrameProps) => {
  const look = frameId ? FRAME_LOOKS[frameId] : undefined;
  const box: CSSProperties = { width: size, height: size };
  // no frame: an inline circle like a bare <Avatar>, so a user without a frame looks exactly as before frames existed
  if (!look) return <span className={cn("relative inline-grid shrink-0 overflow-hidden rounded-full", className)} style={box}>{children}</span>;

  if (look.kind === "hex") {
    return (
      <div className={cn("relative grid shrink-0 place-items-center", className)} style={{ ...box, clipPath: HEX, background: look.background }}>
        <div className="overflow-hidden" style={{ width: size - 8, height: size - 8, clipPath: HEX }}>{children}</div>
      </div>
    );
  }
  if (look.kind === "hud") {
    const c = Math.round(size * 0.17);
    const corner = "absolute border-2 border-brand";
    return (
      <div className={cn("relative grid shrink-0 place-items-center", className)} style={box}>
        <div className="overflow-hidden rounded-xl" style={{ width: size * 0.76, height: size * 0.76 }}>{children}</div>
        <i className={cn(corner, "top-0 left-0 border-r-0 border-b-0")} style={{ width: c, height: c }} />
        <i className={cn(corner, "top-0 right-0 border-b-0 border-l-0")} style={{ width: c, height: c }} />
        <i className={cn(corner, "bottom-0 left-0 border-t-0 border-r-0")} style={{ width: c, height: c }} />
        <i className={cn(corner, "right-0 bottom-0 border-t-0 border-l-0")} style={{ width: c, height: c }} />
      </div>
    );
  }

  const ring: CSSProperties = { ...box, padding: look.kind === "ring" ? look.padding ?? 4 : look.kind === "suit" ? 3 : 4 };
  if (look.kind === "ring") {
    ring.background = look.background;
    if (look.glow) ring.boxShadow = look.glow;
    if (look.dashed) { ring.outline = `1px dashed ${look.dashed}`; ring.outlineOffset = -3; }
  }
  if (look.kind === "chip") ring.background = `repeating-conic-gradient(${look.color} 0 14deg, transparent 14deg 22.5deg)`;
  if (look.kind === "scan") ring.background = "color-mix(in srgb, var(--ink) 10%, transparent)";
  if (look.kind === "suit") ring.background = look.color;
  const Mark = look.kind === "suit" ? SUIT_ICON[look.suit] : null;

  return (
    <div className={cn("relative shrink-0 rounded-full", className)} style={ring}>
      {look.kind === "ring" && look.sweep && (
        <span aria-hidden className="cosmetic-anim absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 0deg, #2B2638 0 300deg, #F7D774 340deg, #2B2638 360deg)", animation: "cosmetic-spin 3.5s linear infinite" }} />
      )}
      {look.kind === "scan" && (
        <span aria-hidden className="cosmetic-anim absolute inset-0 rounded-full border-[3px] border-transparent" style={{ borderTopColor: "var(--accent-brand)", borderRightColor: "color-mix(in srgb, var(--accent-brand) 40%, transparent)", animation: "cosmetic-spin 1.8s linear infinite" }} />
      )}
      <div className="relative z-[1] size-full overflow-hidden rounded-full border-2 border-surface-2">{children}</div>
      {look.kind === "ring" && look.notches ? (
        <span aria-hidden className="absolute -top-[3px] left-1/2 z-[2] flex -translate-x-1/2 gap-[3px]">
          {Array.from({ length: look.notches }, (_, i) => <i key={i} className="block h-[9px] w-1 rounded-[1px]" style={{ background: look.notchColor, boxShadow: "0 0 0 2px var(--surface-2)" }} />)}
        </span>
      ) : null}
      {Mark && look.kind === "suit" && (
        <span aria-hidden className="absolute right-[-2px] bottom-[2px] z-[2] grid place-items-center rounded-full border-2 border-surface-2" style={{ width: size * 0.29, height: size * 0.29, background: look.color }}>
          <Mark className="fill-ground text-ground" style={{ width: size * 0.15, height: size * 0.15 }} />
        </span>
      )}
    </div>
  );
};
