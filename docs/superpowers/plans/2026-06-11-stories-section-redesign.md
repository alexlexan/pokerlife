# Stories Section Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the plain "Жизнь" header and dot-indicator circles with a badge-style header, gradient rings for new stories, and player names below circles.

**Architecture:** Two self-contained component rewrites — `StoryCard` handles the circle + ring + name, `StoriesSection` handles the section wrapper + badge header + updated skeleton. No new files, no other files touched.

**Tech Stack:** Next.js 16 App Router, Tailwind v4 (use `bg-linear-to-br` not `bg-gradient-to-br`, use `border-y` for top+bottom border), TypeScript, React client components.

---

## Files

- Modify: `web/src/components/stories/story-card.tsx`
- Modify: `web/src/components/stories/stories-section.tsx`

---

### Task 1: Rewrite StoryCard

**Files:**
- Modify: `web/src/components/stories/story-card.tsx`

The card currently clips overflow on the button and renders the name as an absolute overlay inside the circle. We need to restructure so the button is a flex column containing the ring+circle on top and the name below.

- [ ] **Step 1: Replace the full contents of `story-card.tsx`**

```tsx
"use client";

import type { Story } from "@/types/api";

interface Props {
  story: Story;
  onClick: () => void;
  isNew: boolean;
}

export function StoryCard({ story, onClick, isNew }: Props) {
  const displayName = story.player?.nameRu ?? story.player?.nameEn ?? "—";

  const circle = (
    <div className="relative h-[72px] w-[72px] overflow-hidden rounded-full bg-background">
      <video
        src={story.s3Url}
        className="absolute inset-0 h-full w-full object-cover"
        preload="metadata"
        muted
        playsInline
        onLoadedMetadata={(e) => {
          (e.target as HTMLVideoElement).currentTime = 0.1;
        }}
      />
    </div>
  );

  return (
    <button
      onClick={onClick}
      aria-label={`Story by ${displayName}`}
      className="flex shrink-0 flex-col items-center gap-1.5 focus:outline-none"
    >
      {isNew ? (
        <div className="rounded-full bg-linear-to-br from-primary to-orange-500 p-[2.5px]">
          {circle}
        </div>
      ) : (
        <div className="rounded-full border border-border p-px">
          {circle}
        </div>
      )}
      <span className="w-[72px] truncate text-center text-[10px] text-muted-foreground">
        {displayName}
      </span>
    </button>
  );
}
```

- [ ] **Step 2: Verify visually**

Open http://localhost:3000 in the browser. The stories strip should show circles with:
- Gradient red→orange ring on stories newer than 48h
- Plain border on older stories
- Player name below each circle (not inside)
- No dot indicator, no gradient overlay inside the circle

- [ ] **Step 3: Commit**

```bash
cd /Users/aleks/Documents/PokerLife
git add web/src/components/stories/story-card.tsx
git commit -m "feat: redesign StoryCard — gradient ring, name below circle"
```

---

### Task 2: Rewrite StoriesSection header and skeleton

**Files:**
- Modify: `web/src/components/stories/stories-section.tsx`

Replace the plain `<h2>` header with a badge matching the Hero section style, add `border-y border-border` to visually separate the section from Hero and the grid below, and update the skeleton to match the new card shape (circle + name below).

- [ ] **Step 1: Replace the full contents of `stories-section.tsx`**

```tsx
"use client";

import { useMemo, useState } from "react";
import { useStories } from "@/hooks/use-stories";
import { StoryCard } from "./story-card";
import { StoryViewer } from "./story-viewer";

const TWO_DAYS_MS = 48 * 60 * 60 * 1000;

export function StoriesSection() {
  const { data: stories, isLoading } = useStories();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const now = useMemo(() => Date.now(), []);

  if (isLoading) return <StoriesSkeleton />;
  if (!stories?.length) return null;

  return (
    <section className="border-y border-border py-5">
      <div className="container mx-auto px-4">
        {/* Badge header */}
        <div className="mb-4 flex items-center gap-2">
          <div className="h-5 w-0.5 shrink-0 rounded-sm bg-primary" />
          <span className="text-[11px] font-semibold uppercase tracking-[2px] text-primary">
            Истории
          </span>
        </div>

        {/* Stories row */}
        <div
          className="flex gap-3 overflow-x-auto"
          style={{ scrollbarWidth: "none" }}
        >
          {stories.map((story, i) => (
            <StoryCard
              key={story.id}
              story={story}
              onClick={() => setViewerIndex(i)}
              isNew={now - new Date(story.date).getTime() < TWO_DAYS_MS}
            />
          ))}
        </div>
      </div>

      {viewerIndex !== null && (
        <StoryViewer
          stories={stories}
          currentIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onPrev={() =>
            setViewerIndex((prev) =>
              prev !== null && prev > 0 ? prev - 1 : prev
            )
          }
          onNext={() =>
            setViewerIndex((prev) => {
              if (prev === null) return null;
              return prev < stories.length - 1 ? prev + 1 : null;
            })
          }
        />
      )}
    </section>
  );
}

function StoriesSkeleton() {
  return (
    <section className="border-y border-border py-5">
      <div className="container mx-auto px-4">
        <div className="mb-4 flex items-center gap-2">
          <div className="h-5 w-0.5 animate-pulse rounded-sm bg-muted" />
          <div className="h-3 w-16 animate-pulse rounded bg-muted" />
        </div>
        <div
          className="flex gap-3 overflow-x-auto"
          style={{ scrollbarWidth: "none" }}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex shrink-0 flex-col items-center gap-1.5">
              <div className="h-[72px] w-[72px] animate-pulse rounded-full bg-muted" />
              <div className="h-2.5 w-12 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Verify visually**

Open http://localhost:3000. Check:
- Section has a top and bottom border (separates from Hero and the grid below)
- Header shows a red vertical bar + "ИСТОРИИ" in uppercase, no "Жизнь" heading
- Stories row is unchanged in behavior (click still opens viewer)
- Skeleton (temporarily set `isLoading` to `true` in code to preview, then revert) shows 6 circle+name placeholder items

- [ ] **Step 3: Commit**

```bash
cd /Users/aleks/Documents/PokerLife
git add web/src/components/stories/stories-section.tsx
git commit -m "feat: redesign StoriesSection — badge header, border-y separator, updated skeleton"
```
