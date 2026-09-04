# Typography & Theme Design

**Date:** 2026-06-10
**Status:** Approved

## Summary

Replace the current Geist font (Latin-only) with Golos Text (Cyrillic + Latin), and replace the default shadcn grey palette with a Crimson Red accent theme supporting both dark and light modes.

## Font

**Golos Text** (Google Fonts)
- Subsets: `latin`, `cyrillic`
- Weights: 400, 600, 700
- Applied as the single `--font-sans` variable site-wide
- Import via `next/font/google` in `web/src/app/[locale]/layout.tsx`

```ts
import { Golos_Text } from "next/font/google";

const golosText = Golos_Text({
  variable: "--font-sans",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "600", "700"],
});
```

Replace `geist.variable` with `golosText.variable` on the `<html>` element.

## Color Palette

### Accent
- Primary: `#E8273A` (Crimson Red)
- Primary foreground: `#FFFFFF`

### Dark theme (`.dark`)
- Background: `#111111`
- Card: `#1E1E1E`
- Border: `rgba(255,255,255,0.08)`
- Muted: `#1E1E1E`
- Muted foreground: `#888888`

### Light theme (`:root`)
- Background: `#F9F9F9`
- Card: `#FFFFFF`
- Border: `#EEEEEE`
- Muted: `#F0F0F0`
- Muted foreground: `#999999`

## Implementation

All colors go into `web/src/app/globals.css` as CSS custom properties in oklch format (required by shadcn/Tailwind v4):

- `#E8273A` → `oklch(0.474 0.223 21.5)`
- `#111111` → `oklch(0.145 0 0)` (already close to current dark bg)
- `#1E1E1E` → `oklch(0.205 0 0)` (already close to current card)
- `#F9F9F9` → `oklch(0.984 0 0)`
- `#FFFFFF` → `oklch(1 0 0)`

The key change is `--primary` switching from neutral grey to Crimson Red in both themes.

## Files to Change

- `web/src/app/[locale]/layout.tsx` — swap Geist for Golos Text
- `web/src/app/globals.css` — update `--primary`, `--primary-foreground`, background, card, border, muted tokens
