// web/src/entities/cosmetic/lib/looks.ts — how every profile cosmetic looks (design vSeHaMmtJP). Ids = API lib/shop/catalog.ts.
export type Suit = "spade" | "heart" | "club" | "diamond";

export type FrameLook =
  | { kind: "ring"; background: string; padding?: number; glow?: string; notches?: number; notchColor?: string; sweep?: boolean; dashed?: string }
  | { kind: "chip"; color: string }
  | { kind: "hex"; background: string }
  | { kind: "hud" }
  | { kind: "scan" }
  | { kind: "suit"; suit: Suit; color: string };

const metal = (dark: string, light: string, shine: string) => `conic-gradient(from 30deg, ${dark}, ${light}, ${dark}, ${shine}, ${dark})`;
const BRONZE = metal("#6B4426", "#D9A06B", "#E8B98A");
const SILVER = metal("#6E7884", "#E8EDF2", "#F7F9FB");
const GOLD = metal("#8A6A2A", "#F5DFA0", "#FFF1B8");

export const FRAME_LOOKS: Record<string, FrameLook> = {
  "frame-felt": { kind: "ring", background: "#1F6B45", dashed: "#7FD3A3" },
  "frame-bronze": { kind: "ring", background: BRONZE, notches: 1, notchColor: "#D9A06B" },
  "frame-silver": { kind: "ring", background: SILVER, notches: 2, notchColor: "#E8EDF2" },
  "frame-gold": { kind: "ring", background: GOLD, notches: 3, notchColor: "#F7D774" },
  "frame-champion": { kind: "ring", background: "#2B2638", notches: 4, notchColor: "#F7D774", sweep: true },
  "frame-neon": { kind: "ring", background: "var(--accent-brand)", padding: 3, glow: "0 0 14px color-mix(in srgb, var(--accent-brand) 55%, transparent)" },
  "frame-chip": { kind: "chip", color: "var(--ink)" },
  "frame-chip-color": { kind: "chip", color: "var(--accent-brand)" },
  "frame-hex": { kind: "hex", background: "var(--accent-brand)" },
  "frame-hex-gold": { kind: "hex", background: GOLD },
  "frame-hud": { kind: "hud" },
  "frame-scan": { kind: "scan" },
  "frame-spade": { kind: "suit", suit: "spade", color: "#F4F1FA" },
  "frame-heart": { kind: "suit", suit: "heart", color: "#FF3D8B" },
  "frame-club": { kind: "suit", suit: "club", color: "#3DDC97" },
  "frame-diamond": { kind: "suit", suit: "diamond", color: "#FFB547" },
};

export type NickLook = { color?: string; gradient?: string; shine?: boolean; caps?: boolean; glow?: string };

export const NICK_LOOKS: Record<string, NickLook> = {
  "nick-pink": { color: "#FF3D8B", glow: "0 0 12px #FF3D8B99" },
  "nick-amber": { color: "#FFB547" },
  "nick-mint": { color: "#3DDC97" },
  "nick-ice": { color: "#7CC8FF" },
  "nick-sunset": { gradient: "linear-gradient(90deg, #FF3D8B, #FFB547)" },
  "nick-felt": { gradient: "linear-gradient(90deg, #3DDC97, #F7D774)" },
  "nick-gold": { gradient: "linear-gradient(90deg, #B8862B, #FFF1B8, #B8862B, #FFF1B8)", shine: true },
  "nick-caps": { caps: true },
};

export type OceanLook = { rank: number; icon: string; shape: "hex" | "oct"; border: string; iconColor: string; glow: string | null; shine: boolean };

const o = (rank: number, icon: string, border: string, iconColor: string, glow: string | null = null, shine = false): OceanLook =>
  ({ rank, icon, shape: rank >= 5 ? "oct" : "hex", border, iconColor, glow, shine });

export const OCEAN_LOOKS: Record<string, OceanLook> = {
  "ocean-shrimp": o(1, "shrimp", "#5B5670", "#C9C3D6"),
  "ocean-fish": o(2, "tropical-fish", BRONZE, "#E8B98A"),
  "ocean-crab": o(3, "crab", SILVER, "#F7F9FB"),
  "ocean-starfish": o(4, "sea-star", GOLD, "#F5DFA0"),
  "ocean-jellyfish": o(5, "jellyfish", "#3DDC97", "#7FF0BE", "#3DDC97"),
  "ocean-turtle": o(6, "turtle", "#5FB4FF", "#A8D8FF", "#5FB4FF"),
  "ocean-octopus": o(7, "octopus", "#A675FF", "#CDB0FF", "#A675FF", true),
  "ocean-dolphin": o(8, "dolphin", "conic-gradient(#5FB4FF, #A675FF, #5FB4FF)", "#D6E4FF", "#7C9BFF", true),
  "ocean-whale": o(9, "sperm-whale", "conic-gradient(from 30deg, #8A6A2A, #FFF1B8, #5FB4FF, #FFF1B8, #8A6A2A)", "#FFF1B8", "#FFE08A", true),
  "ocean-shark": o(10, "shark-fin", "conic-gradient(#FF3D8B, #FFB547, #FF3D8B)", "#FFFFFF", "#FF3D8B", true),
};

export const lookKind = (id: string): "FRAME" | "NICK" | "BADGE" | null =>
  id in FRAME_LOOKS ? "FRAME" : id in NICK_LOOKS ? "NICK" : id in OCEAN_LOOKS ? "BADGE" : null;

/** Nickname in cosmetic previews when nobody is signed in. */
export const PREVIEW_NICK = "pokerfox";
