# Stories UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the homepage stories section with a "Жизнь" header, rectangular 9:16 cards, hidden scrollbar, and fix the white flash in the story viewer.

**Architecture:** Three focused component files — `StoryCard` replaces `StoryCircle`, `StoriesSection` gets header + scrollbar fix, `StoryViewer` gets bg-black fix. No new dependencies needed.

**Tech Stack:** Next.js 16, Tailwind v4, React

---

### Task 1: Replace StoryCircle with StoryCard

**Files:**
- Create: `web/src/components/stories/story-card.tsx`
- Delete (after task 2): `web/src/components/stories/story-circle.tsx`

- [ ] **Step 1: Create `story-card.tsx`**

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

  return (
    <button
      onClick={onClick}
      className="relative flex-shrink-0 focus:outline-none"
      style={{ width: 96, height: 130, borderRadius: 14, overflow: "hidden" }}
    >
      {/* Video thumbnail */}
      <video
        src={story.s3Url}
        className="absolute inset-0 w-full h-full object-cover"
        preload="metadata"
        muted
        playsInline
        onLoadedMetadata={(e) => {
          (e.target as HTMLVideoElement).currentTime = 0.1;
        }}
      />

      {/* Bottom gradient overlay */}
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(to top, rgba(0,0,0,0.65) 0%, transparent 50%)",
        }}
      />

      {/* Player name */}
      <span
        className="absolute bottom-2 left-2 right-2 text-white font-semibold truncate text-left"
        style={{ fontSize: 11 }}
      >
        {displayName}
      </span>

      {/* New indicator dot */}
      {isNew && (
        <span
          className="absolute top-2 right-2 bg-primary"
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            boxShadow: "0 0 0 2px hsl(var(--background))",
            display: "block",
          }}
        />
      )}
    </button>
  );
}
```

- [ ] **Step 2: Verify the file was created correctly**

```bash
head -5 web/src/components/stories/story-card.tsx
```
Expected output: `"use client";`

---

### Task 2: Update StoriesSection — header, scrollbar, skeleton

**Files:**
- Modify: `web/src/components/stories/stories-section.tsx`

- [ ] **Step 1: Replace the full file content**

```tsx
"use client";

import { useState } from "react";
import { useStories } from "@/hooks/use-stories";
import { StoryCard } from "./story-card";
import { StoryViewer } from "./story-viewer";

const TWO_DAYS_MS = 48 * 60 * 60 * 1000;

export function StoriesSection() {
  const { data: stories, isLoading } = useStories();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  if (isLoading) return <StoriesSkeleton />;
  if (!stories?.length) return null;

  return (
    <section className="container mx-auto px-4 py-4">
      <h2 className="text-xl font-bold mb-4">Жизнь</h2>

      <div
        className="flex gap-[10px] overflow-x-auto"
        style={{ scrollbarWidth: "none" }}
      >
        {stories.map((story, i) => (
          <StoryCard
            key={story.id}
            story={story}
            onClick={() => setViewerIndex(i)}
            isNew={Date.now() - new Date(story.date).getTime() < TWO_DAYS_MS}
          />
        ))}
      </div>

      {viewerIndex !== null && (
        <StoryViewer
          stories={stories}
          currentIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onPrev={() => setViewerIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev))}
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
    <section className="container mx-auto px-4 py-4">
      <div className="h-7 w-16 rounded bg-muted animate-pulse mb-4" />
      <div
        className="flex gap-[10px] overflow-x-auto"
        style={{ scrollbarWidth: "none" }}
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex-shrink-0 rounded-[14px] bg-muted animate-pulse"
            style={{ width: 96, height: 130 }}
          />
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Add webkit scrollbar hide to global CSS**

Find the global CSS file:
```bash
find web/src -name "globals.css" | head -1
```

Add this at the end of the file:
```css
.overflow-x-auto::-webkit-scrollbar {
  display: none;
}
```

- [ ] **Step 3: Delete the old story-circle file**

```bash
rm web/src/components/stories/story-circle.tsx
```

- [ ] **Step 4: Commit**

```bash
cd web && git add src/components/stories/
git commit -m "feat: redesign stories section with 9:16 cards and Жизнь header"
```

---

### Task 3: Fix white background in StoryViewer

**Files:**
- Modify: `web/src/components/stories/story-viewer.tsx`

- [ ] **Step 1: Replace the full file content**

```tsx
"use client";

import { useEffect, useRef } from "react";
import type { Story } from "@/types/api";

interface Props {
  stories: Story[];
  currentIndex: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function StoryViewer({ stories, currentIndex, onClose, onPrev, onNext }: Props) {
  const story = stories[currentIndex];
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    video.play().catch(() => {});
  }, [currentIndex]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && currentIndex > 0) onPrev();
      if (e.key === "ArrowRight" && currentIndex < stories.length - 1) onNext();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, onPrev, onNext, currentIndex, stories.length]);

  if (!story) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="relative flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Player info */}
        {story.player && (
          <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
            {story.player.photoUrl && (
              <img
                src={story.player.photoUrl}
                className="w-8 h-8 rounded-full object-cover"
                alt=""
              />
            )}
            <span className="text-white text-sm font-medium drop-shadow">
              {story.player.nameRu ?? story.player.nameEn}
            </span>
          </div>
        )}

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-white text-2xl leading-none z-10 hover:opacity-70"
          aria-label="Close"
        >
          ✕
        </button>

        {/* Prev button */}
        {currentIndex > 0 && (
          <button
            onClick={onPrev}
            className="absolute left-2 top-1/2 -translate-y-1/2 text-white text-4xl leading-none hover:opacity-70 z-10 bg-black/30 rounded-full px-2 py-1"
            aria-label="Previous"
          >
            ‹
          </button>
        )}

        {/* Next button */}
        {currentIndex < stories.length - 1 && (
          <button
            onClick={onNext}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-white text-4xl leading-none hover:opacity-70 z-10 bg-black/30 rounded-full px-2 py-1"
            aria-label="Next"
          >
            ›
          </button>
        )}

        {/* Video — bg-black prevents white flash while loading */}
        <video
          ref={videoRef}
          src={story.s3Url}
          className="max-h-[80vh] max-w-[90vw] rounded-2xl bg-black"
          autoPlay
          playsInline
          onEnded={currentIndex < stories.length - 1 ? onNext : onClose}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
cd web && git add src/components/stories/story-viewer.tsx
git commit -m "fix: remove white flash in story viewer"
```

---

### Task 4: Verify in browser

- [ ] **Step 1: Start dev server**

```bash
cd web && npm run dev
```

- [ ] **Step 2: Open http://localhost:3000 and check:**
  - "Жизнь" header appears above the stories row
  - Cards are rectangular (96×130px), not circular
  - Scrollbar is not visible when scrolling horizontally
  - Colored dot appears on recent stories
  - Clicking a story opens the viewer with black background (no white flash)
  - Prev/Next/Escape navigation works
