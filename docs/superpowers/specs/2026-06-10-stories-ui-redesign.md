# Stories UI Redesign

**Date:** 2026-06-10
**Status:** Approved

## Summary

Redesign the stories section on the homepage: add a "Жизнь" header, switch from circular to rectangular 9:16 cards, hide the scrollbar, and fix the dark overlay on the story viewer.

## Design

### StoriesSection

- Section header `<h2>Жизнь</h2>` above the cards row (bold, ~20px)
- Horizontal scroll row with `scrollbar-width: none` / `::-webkit-scrollbar { display: none }` to hide the native scrollbar
- Cards have `gap: 10px`, `overflow-x: auto`

### StoryCircle → StoryCard

Replace circular `w-16 h-16` with rectangular cards:

- Size: `96×130px`, `border-radius: 14px`
- Background: video thumbnail (`<video preload="metadata">` seeked to 0.1s)
- Gradient overlay from bottom: `linear-gradient(to top, rgba(0,0,0,0.6), transparent 50%)`
- Player name inside card, bottom-left, white text, 11px semi-bold
- "New" indicator: small colored dot top-right (8px, `border-radius: 50%`, colored when `isNew`, hidden when not)
- Component renamed from `StoryCircle` to `StoryCard`

### StoryViewer

- Fix: remove white flash / white background — ensure the `<video>` has `background: black` and the container uses `bg-black` (not `bg-black/90` which may let white show through on load)
- Keep existing navigation (keyboard, prev/next buttons, click-outside to close)
- Player info overlay (avatar + name) stays top-left
- Close button stays top-right
- Video: `max-h-[80vh] max-w-[90vw] rounded-2xl bg-black`

### Skeleton

Update skeleton to match new card shape: `96×130px` rounded rectangles instead of circles.

## Files to Change

- `web/src/components/stories/stories-section.tsx` — add header, hide scrollbar
- `web/src/components/stories/story-circle.tsx` → rename to `story-card.tsx`, new card design
- `web/src/components/stories/story-viewer.tsx` — fix white background
