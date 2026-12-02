// parser/src/newsroom/imageRules.ts — how big an image must be for the slot it will fill (checked by `media upload`).
export type Role = "post" | "cover" | "portrait" | "avatar";

/** Role from library tags: what slot the image will fill decides how big it must be. */
export function roleOf(tags: string[]): Role {
  if (tags.includes("portrait")) return "portrait";
  if (tags.includes("avatar")) return "avatar";
  if (tags.includes("cover")) return "cover";
  return "post";
}

const ROLE_HINT = "(role comes from --tag; player photo → --tag portrait, channel avatar → --tag avatar)";

/** null = fine; otherwise the reason (shown to the agent, which then looks for a better image). */
export function checkSize(role: Role, width: number, height: number): string | null {
  const short = Math.min(width, height);
  if (role === "portrait") return short >= 500 ? null : `too small for a portrait: ${width}×${height}, need the shorter side ≥ 500`;
  if (role === "avatar") return short >= 200 ? null : `too small for an avatar: ${width}×${height}, need ≥ 200`;
  const minWidth = role === "cover" ? 750 : 1200; // series covers: official banners are often ~750 wide and show at ≤ 640 px
  if (width < minWidth) return `too small for a ${role} image: ${width}×${height}, need width ≥ ${minWidth} ${ROLE_HINT}`;
  const ratio = width / height;
  if (ratio < 1.2 || ratio > 2.4) return `wrong shape for a ${role} image: ${width}×${height} (ratio ${ratio.toFixed(2)}), need a landscape 1.2–2.4 ${ROLE_HINT}`;
  return null;
}
