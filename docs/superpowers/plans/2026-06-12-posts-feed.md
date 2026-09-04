# Posts Feed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the section grid placeholder on the home page with a live news feed of posts with category/player filters, collapsed cards, and a modal for full post view.

**Architecture:** Four focused components (`FeedFilters`, `PostCard`, `PostModal`, `PostsFeed`) wired together in `PostsFeed`. Data flows from `useInfiniteQuery` → `PostsFeed` → cards. Filters are state owned by `PostsFeed`. Infinite scroll via `IntersectionObserver` on a sentinel div.

**Tech Stack:** Next.js 16 App Router, React 19, TanStack Query v5 (`useInfiniteQuery`), next-intl v4, Tailwind v4, TypeScript

---

## File Map

| Action | File | Purpose |
|--------|------|---------|
| Modify | `web/src/types/api.ts` | Add `player` field to `Post` type |
| Modify | `web/messages/ru.json` | Add `feed` translations |
| Modify | `web/messages/en.json` | Add `feed` translations |
| Create | `web/src/hooks/use-posts.ts` | `useInfiniteQuery` wrapper |
| Create | `web/src/components/feed/category-colors.ts` | Shared category color map |
| Create | `web/src/components/feed/feed-filters.tsx` | Category chips + player dropdown |
| Create | `web/src/components/feed/post-card.tsx` | Collapsed post card |
| Create | `web/src/components/feed/post-modal.tsx` | Full post modal overlay |
| Create | `web/src/components/feed/posts-feed.tsx` | Top-level feed with infinite scroll |
| Modify | `web/src/app/[locale]/page.tsx` | Replace section grid with `<PostsFeed />` |

---

## Task 1: Types + i18n

**Files:**
- Modify: `web/src/types/api.ts`
- Modify: `web/messages/ru.json`
- Modify: `web/messages/en.json`

- [ ] **Step 1: Add `player` field to `Post` type**

In `web/src/types/api.ts`, replace the existing `Post` interface:

```ts
export interface Post {
  id: string;
  slug: string;
  category: string;
  titleRu: string | null;
  titleEn: string | null;
  bodyRu: string | null;
  bodyEn: string | null;
  mediaUrls: string[];
  createdAt: string;
  reactions: Array<{ emoji: string; userId: string }>;
  player: {
    slug: string;
    nameEn: string;
    nameRu: string | null;
    photoUrl: string | null;
  } | null;
}
```

- [ ] **Step 2: Add feed translations to ru.json**

In `web/messages/ru.json`, add inside the root object:

```json
"feed": {
  "title": "Лента",
  "all": "Все",
  "allPlayers": "Все игроки",
  "readMore": "читать дальше →",
  "player": "Игрок",
  "categories": {
    "EVENTS": "🏆 События",
    "EDUCATION": "📚 Обучение",
    "HIGHLIGHTS": "🎯 Хайлайты",
    "OFFLINE": "🎰 Оффлайн",
    "LIFE": "✈️ Жизнь",
    "ANALYSIS": "🔍 Анализ"
  }
}
```

- [ ] **Step 3: Add feed translations to en.json**

In `web/messages/en.json`, add inside the root object:

```json
"feed": {
  "title": "Feed",
  "all": "All",
  "allPlayers": "All players",
  "readMore": "read more →",
  "player": "Player",
  "categories": {
    "EVENTS": "🏆 Events",
    "EDUCATION": "📚 Education",
    "HIGHLIGHTS": "🎯 Highlights",
    "OFFLINE": "🎰 Offline",
    "LIFE": "✈️ Life",
    "ANALYSIS": "🔍 Analysis"
  }
}
```

- [ ] **Step 4: Verify TypeScript is happy**

```bash
cd web && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors related to `Post.player`.

- [ ] **Step 5: Commit**

```bash
cd web && git add src/types/api.ts messages/ru.json messages/en.json
git commit -m "feat(feed): add Post.player type and feed i18n strings"
```

---

## Task 2: `usePosts` hook

**Files:**
- Create: `web/src/hooks/use-posts.ts`

- [ ] **Step 1: Create the hook**

Create `web/src/hooks/use-posts.ts`:

```ts
"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Post } from "@/types/api";

interface PostsFilters {
  category?: string;
  playerId?: string;
}

export function usePosts(filters: PostsFilters = {}) {
  return useInfiniteQuery({
    queryKey: ["posts", filters],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "20" });
      if (filters.category) params.set("category", filters.category);
      if (filters.playerId) params.set("playerId", filters.playerId);
      if (pageParam) params.set("cursor", pageParam);
      return apiFetch<Post[]>(`/posts?${params}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.length === 20 ? lastPage[lastPage.length - 1].id : undefined,
    staleTime: 2 * 60 * 1000,
  });
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd web && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd web && git add src/hooks/use-posts.ts
git commit -m "feat(feed): add usePosts infinite query hook"
```

---

## Task 3: Shared category colors

**Files:**
- Create: `web/src/components/feed/category-colors.ts`

- [ ] **Step 1: Create shared color map**

Create `web/src/components/feed/category-colors.ts`:

```ts
export const CATEGORY_COLORS: Record<string, { bg: string; color: string }> = {
  EVENTS:    { bg: "#1a2a1a", color: "#4ade80" },
  EDUCATION: { bg: "#1a1a2e", color: "#818cf8" },
  HIGHLIGHTS:{ bg: "#2a1e0a", color: "#fbbf24" },
  OFFLINE:   { bg: "#2a0f0f", color: "#f87171" },
  LIFE:      { bg: "#0a1e2a", color: "#38bdf8" },
  ANALYSIS:  { bg: "#161a1f", color: "#94a3b8" },
};

export const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;
export type Category = typeof CATEGORIES[number];
```

- [ ] **Step 2: Commit**

```bash
cd web && git add src/components/feed/category-colors.ts
git commit -m "feat(feed): add shared category colors"
```

---

## Task 4: `FeedFilters` component

**Files:**
- Create: `web/src/components/feed/feed-filters.tsx`

- [ ] **Step 1: Create the component**

Create `web/src/components/feed/feed-filters.tsx`:

```tsx
"use client";

import { useTranslations } from "next-intl";
import { usePlayers } from "@/hooks/use-players";
import { CATEGORIES } from "./category-colors";

interface Props {
  category: string | undefined;
  playerId: string | undefined;
  onCategoryChange: (category: string | undefined) => void;
  onPlayerChange: (playerId: string | undefined) => void;
}

export function FeedFilters({ category, playerId, onCategoryChange, onPlayerChange }: Props) {
  const t = useTranslations("feed");
  const { data: players } = usePlayers();

  return (
    <div className="flex items-center gap-2 overflow-x-auto py-1" style={{ scrollbarWidth: "none" }}>
      {/* Category chips */}
      <button
        onClick={() => onCategoryChange(undefined)}
        className={[
          "shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors",
          !category
            ? "bg-primary text-white"
            : "border border-border bg-transparent text-muted-foreground hover:text-foreground",
        ].join(" ")}
      >
        {t("all")}
      </button>

      {CATEGORIES.map((cat) => (
        <button
          key={cat}
          onClick={() => onCategoryChange(cat === category ? undefined : cat)}
          className={[
            "shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap",
            category === cat
              ? "bg-primary text-white"
              : "border border-border bg-transparent text-muted-foreground hover:text-foreground",
          ].join(" ")}
        >
          {t(`categories.${cat}` as any)}
        </button>
      ))}

      {/* Divider */}
      <div className="mx-1 h-5 w-px shrink-0 bg-border" />

      {/* Player dropdown */}
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="text-[11px] text-muted-foreground whitespace-nowrap">{t("player")}</span>
        <select
          value={playerId ?? ""}
          onChange={(e) => onPlayerChange(e.target.value || undefined)}
          className="rounded-lg border border-border bg-background px-3 py-1.5 text-[11px] text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
        >
          <option value="">{t("allPlayers")}</option>
          {players?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nameRu ?? p.nameEn}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd web && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd web && git add src/components/feed/feed-filters.tsx
git commit -m "feat(feed): add FeedFilters component"
```

---

## Task 4: `PostCard` component

**Files:**
- Create: `web/src/components/feed/post-card.tsx`

- [ ] **Step 1: Create the component**

Create `web/src/components/feed/post-card.tsx`:

```tsx
"use client";

import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import type { Post } from "@/types/api";
import { CATEGORY_COLORS } from "./category-colors";

const TRUNCATE_AT = 500;

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}м`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}ч`;
  return `${Math.floor(h / 24)}д`;
}

function getInitials(name: string): string {
  return name.split(" ").slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();
}

interface Props {
  post: Post;
  onExpand: () => void;
}

export function PostCard({ post, onExpand }: Props) {
  const t = useTranslations("feed");
  const locale = useLocale();

  const playerName = post.player?.nameRu ?? post.player?.nameEn ?? "PokerLife";
  const title = locale === "ru" ? post.titleRu : post.titleEn;
  const body = locale === "ru" ? post.bodyRu : post.bodyEn;
  const bodyText = body ?? "";
  const isTruncated = bodyText.length > TRUNCATE_AT;
  const displayText = isTruncated ? bodyText.slice(0, TRUNCATE_AT) + "…" : bodyText;

  const badge = CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS.ANALYSIS;

  const reactionCounts = post.reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <article
      className="overflow-hidden rounded-[14px] border border-border bg-card cursor-pointer transition-colors hover:border-border/80"
      onClick={onExpand}
    >
      {/* Header */}
      <div className="px-[18px] pt-4 pb-0">
        <div className="flex items-center gap-2.5 mb-3">
          {/* Avatar */}
          {post.player?.photoUrl ? (
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full">
              <Image src={post.player.photoUrl} alt={playerName} fill className="object-cover" />
            </div>
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[11px] font-semibold text-primary">
              {getInitials(playerName)}
            </div>
          )}

          {/* Name + time */}
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-foreground">{playerName}</div>
            <div className="text-[11px] text-muted-foreground">{relativeTime(post.createdAt)}</div>
          </div>

          {/* Category badge */}
          <span
            className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold"
            style={{ background: badge.bg, color: badge.color }}
          >
            {t(`categories.${post.category}` as any)}
          </span>
        </div>

        {/* Title */}
        {title && (
          <h3 className="mb-2 text-[15px] font-semibold leading-snug text-foreground">{title}</h3>
        )}

        {/* Body */}
        {displayText && (
          <div className="mb-2">
            <p className="text-[13px] leading-relaxed text-muted-foreground">{displayText}</p>
            {isTruncated && (
              <span className="text-[12px] font-medium text-primary">{t("readMore")}</span>
            )}
          </div>
        )}
      </div>

      {/* Image preview */}
      {post.mediaUrls[0] && (
        <div className="mx-[18px] mb-3 mt-2 overflow-hidden rounded-[10px] border border-border">
          <div className="relative h-[180px] w-full">
            <Image
              src={post.mediaUrls[0]}
              alt={title ?? playerName}
              fill
              className="object-cover"
            />
          </div>
        </div>
      )}

      {/* Reactions */}
      {Object.keys(reactionCounts).length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-[18px] pb-4 pt-1">
          {Object.entries(reactionCounts).map(([emoji, count]) => (
            <span
              key={emoji}
              className="rounded-full border border-border bg-background px-3 py-1 text-[12px] text-foreground"
            >
              {emoji} {count}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd web && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd web && git add src/components/feed/post-card.tsx
git commit -m "feat(feed): add PostCard collapsed component"
```

---

## Task 5: `PostModal` component

**Files:**
- Create: `web/src/components/feed/post-modal.tsx`

- [ ] **Step 1: Create the component**

Create `web/src/components/feed/post-modal.tsx`:

```tsx
"use client";

import { useEffect } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type { Post } from "@/types/api";
import { CATEGORY_COLORS } from "./category-colors";

function getInitials(name: string): string {
  return name.split(" ").slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();
}

interface Props {
  post: Post;
  onClose: () => void;
}

export function PostModal({ post, onClose }: Props) {
  const locale = useLocale();
  const t = useTranslations("feed");

  const playerName = post.player?.nameRu ?? post.player?.nameEn ?? "PokerLife";
  const title = locale === "ru" ? post.titleRu : post.titleEn;
  const body = locale === "ru" ? post.bodyRu : post.bodyEn;
  const badge = CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS.ANALYSIS;

  const reactionCounts = post.reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-4 py-8"
      onClick={onClose}
    >
      <article
        className="w-full max-w-[640px] overflow-hidden rounded-[16px] border border-border bg-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-0">
          {post.player?.photoUrl ? (
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full">
              <Image src={post.player.photoUrl} alt={playerName} fill className="object-cover" />
            </div>
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[12px] font-semibold text-primary">
              {getInitials(playerName)}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-semibold text-foreground">{playerName}</div>
          </div>
          <span
            className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold"
            style={{ background: badge.bg, color: badge.color }}
          >
            {t(`categories.${post.category}` as any)}
          </span>
          <button
            onClick={onClose}
            className="ml-2 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            aria-label="Закрыть"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="px-5 py-4">
          {title && (
            <h2 className="mb-3 text-[17px] font-bold leading-snug text-foreground">{title}</h2>
          )}
          {body && (
            <p className="text-[14px] leading-relaxed text-muted-foreground whitespace-pre-wrap">{body}</p>
          )}
        </div>

        {/* Images */}
        {post.mediaUrls.length > 0 && (
          <div className="flex flex-col gap-2 px-5 pb-4">
            {post.mediaUrls.map((url, i) => (
              <div key={i} className="relative w-full overflow-hidden rounded-[10px] border border-border" style={{ paddingBottom: "56.25%" }}>
                <Image src={url} alt={`Media ${i + 1}`} fill className="object-cover" />
              </div>
            ))}
          </div>
        )}

        {/* Reactions */}
        {Object.keys(reactionCounts).length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t border-border px-5 py-4">
            {Object.entries(reactionCounts).map(([emoji, count]) => (
              <span
                key={emoji}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-[13px] text-foreground"
              >
                {emoji} {count}
              </span>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd web && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd web && git add src/components/feed/post-modal.tsx
git commit -m "feat(feed): add PostModal overlay component"
```

---

## Task 6: `PostsFeed` top-level component

**Files:**
- Create: `web/src/components/feed/posts-feed.tsx`

- [ ] **Step 1: Create the component**

Create `web/src/components/feed/posts-feed.tsx`:

```tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import { usePosts } from "@/hooks/use-posts";
import { FeedFilters } from "./feed-filters";
import { PostCard } from "./post-card";
import { PostModal } from "./post-modal";
import type { Post } from "@/types/api";

export function PostsFeed() {
  const t = useTranslations("feed");
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [playerId, setPlayerId] = useState<string | undefined>(undefined);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } = usePosts({
    category,
    playerId,
  });

  const posts = data?.pages.flat() ?? [];

  // Infinite scroll
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <section className="container mx-auto px-4 py-10">
      {/* Section header */}
      <div className="mb-5 flex items-center gap-2">
        <div className="h-5 w-0.5 shrink-0 rounded-sm bg-primary" />
        <span className="text-[11px] font-semibold uppercase tracking-[2px] text-primary">
          {t("title")}
        </span>
      </div>

      {/* Filters */}
      <div className="mb-6">
        <FeedFilters
          category={category}
          playerId={playerId}
          onCategoryChange={setCategory}
          onPlayerChange={setPlayerId}
        />
      </div>

      {/* Posts list */}
      {isLoading ? (
        <FeedSkeleton />
      ) : posts.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Постов пока нет</p>
      ) : (
        <div className="flex flex-col gap-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} onExpand={() => setSelectedPost(post)} />
          ))}
          {/* Sentinel for infinite scroll */}
          <div ref={sentinelRef} className="h-1" />
          {isFetchingNextPage && <FeedSkeleton count={2} />}
        </div>
      )}

      {/* Modal */}
      {selectedPost && (
        <PostModal post={selectedPost} onClose={() => setSelectedPost(null)} />
      )}
    </section>
  );
}

function FeedSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-[14px] border border-border bg-card p-[18px]">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
            <div className="flex-1">
              <div className="mb-1.5 h-3 w-28 animate-pulse rounded bg-muted" />
              <div className="h-2.5 w-16 animate-pulse rounded bg-muted" />
            </div>
            <div className="h-5 w-20 animate-pulse rounded-full bg-muted" />
          </div>
          <div className="mb-2 h-4 w-3/4 animate-pulse rounded bg-muted" />
          <div className="space-y-1.5">
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
            <div className="h-3 w-4/6 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd web && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd web && git add src/components/feed/posts-feed.tsx
git commit -m "feat(feed): add PostsFeed with infinite scroll and filters"
```

---

## Task 7: Wire into home page

**Files:**
- Modify: `web/src/app/[locale]/page.tsx`

- [ ] **Step 1: Replace section grid with PostsFeed**

Replace the entire content of `web/src/app/[locale]/page.tsx` with:

```tsx
import { StoriesSection } from "@/components/stories/stories-section";
import { HeroSection } from "@/components/hero-section";
import { PostsFeed } from "@/components/feed/posts-feed";

export default function HomePage() {
  return (
    <div>
      <HeroSection />
      <StoriesSection />
      <PostsFeed />
    </div>
  );
}
```

- [ ] **Step 2: Run build to verify no errors**

```bash
cd web && npm run build 2>&1 | tail -20
```

Expected: `✓ Compiled successfully` (or similar). Fix any TypeScript/build errors before continuing.

- [ ] **Step 3: Start dev server and verify visually**

```bash
cd web && npm run dev
```

Open http://localhost:3000. Verify:
- Feed section appears below Stories
- Category chips render and are clickable
- Player dropdown populates from API
- Post cards render with correct layout (if posts exist in DB)
- Clicking a card opens the modal
- Modal closes on overlay click and Escape key

- [ ] **Step 4: Commit**

```bash
cd web && git add src/app/[locale]/page.tsx
git commit -m "feat(feed): replace section grid with PostsFeed on home page"
```
