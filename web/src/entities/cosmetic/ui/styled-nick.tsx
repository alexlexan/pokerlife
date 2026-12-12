// web/src/entities/cosmetic/ui/styled-nick.tsx — a nickname in its bought style (design vSeHaMmtJP 17–24).
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { NICK_LOOKS } from "../lib/looks";

export type StyledNickProps = { styleId: string | null; children: string; className?: string };

export const StyledNick = ({ styleId, children, className }: StyledNickProps) => {
  const look = styleId ? NICK_LOOKS[styleId] : undefined;
  if (!look) return <span className={className}>{children}</span>;
  const s: CSSProperties = {};
  if (look.color) s.color = look.color;
  if (look.glow) s.textShadow = look.glow;
  if (look.gradient) Object.assign(s, { background: look.gradient, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" });
  if (look.shine) Object.assign(s, { backgroundSize: "200% 100%", animation: "cosmetic-shine 3s linear infinite" });
  return <span className={cn(look.caps && "uppercase tracking-[0.12em]", look.shine && "cosmetic-anim", className)} style={s}>{children}</span>;
};
