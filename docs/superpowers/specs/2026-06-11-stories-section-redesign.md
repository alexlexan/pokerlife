# Stories Section Redesign

## Goal

Improve how the Stories section integrates visually on the home page — cleaner header, names below circles instead of inside, and a gradient ring for new stories instead of a dot.

## Affected Files

- Modify: `web/src/components/stories/story-card.tsx`
- Modify: `web/src/components/stories/stories-section.tsx`

No other files change.

---

## StoriesSection (`stories-section.tsx`)

### Section wrapper
- Replace `<section className="container mx-auto px-4 py-4">` with a wrapper that has `border-t border-b border-border` and `py-5`.
- Keep `container mx-auto px-4` for horizontal padding.

### Header
Replace the current `<h2 className="text-xl font-bold mb-4">Жизнь</h2>` with a badge-style header matching the Hero section's "POKERLIFE" badge:

```tsx
<div className="mb-4 flex items-center gap-2">
  <div className="h-5 w-0.5 shrink-0 rounded-sm bg-primary" />
  <span className="text-[11px] font-semibold uppercase tracking-[2px] text-primary">
    Истории
  </span>
</div>
```

No "See all" link (no dedicated stories page exists yet).

### Stories row
Keep the existing `flex gap-3 overflow-x-auto` row. Each item becomes a flex column with the circle on top and name below — this is handled in `StoryCard` itself, so no changes needed here beyond what the card renders.

---

## StoryCard (`story-card.tsx`)

### Remove name from inside the circle
Delete the `<span>` overlay with the player name and the bottom gradient overlay (`bg-linear-to-t from-black/65 to-transparent`).

### New: gradient ring for new stories
When `isNew === true`, apply a CSS gradient border trick using `bg-clip`:

```tsx
// new story ring
className="... p-[2.5px] bg-linear-to-br from-primary to-orange-500 rounded-full"
// inner circle (clips the padding, creating the ring effect)
<div className="w-full h-full rounded-full overflow-hidden bg-background">
  <video ... />
</div>
```

When `isNew === false`, use a plain `border border-border rounded-full` wrapper.

Remove the `<span>` new-indicator dot (replaced by the ring).

### New: name below the circle
After the circle wrapper, render:

```tsx
<span className="mt-1.5 max-w-[72px] truncate text-center text-[10px] text-muted-foreground">
  {displayName}
</span>
```

### Updated outer button shape
The button wraps both circle and name, so it should not clip overflow and should be `flex flex-col items-center`:

```tsx
<button
  onClick={onClick}
  className="flex shrink-0 flex-col items-center focus:outline-none"
>
  {/* ring wrapper + video */}
  {/* name */}
</button>
```

### Circle size
Keep `w-[72px] h-[72px]` (72px diameter).

---

## Skeleton (`StoriesSkeleton`)

Update skeleton items to match new shape: circle pulse + a small rectangle below for the name.

```tsx
<div className="flex flex-col items-center gap-1.5 shrink-0">
  <div className="w-[72px] h-[72px] rounded-full bg-muted animate-pulse" />
  <div className="w-12 h-2.5 rounded bg-muted animate-pulse" />
</div>
```

---

## Design Constraints

- Do not change `StoryViewer` — it's unrelated to this redesign.
- Do not add navigation arrows or pagination to the stories row.
- Do not add a "see all stories" page or link — out of scope.
- Keep the `isNew` threshold at 48 hours (already defined in `stories-section.tsx`).
