# Posts Feed — Design Spec

**Date:** 2026-06-12
**Status:** Approved

## Overview

Replace the section grid placeholder on the home page with a live news feed of posts. Feed style inspired by Threads — collapsed cards with inline image preview, expandable via modal.

## What Changes

- `web/src/app/[locale]/page.tsx` — remove `SECTIONS` grid, add `<PostsFeed />`
- New components: `PostsFeed`, `PostCard`, `PostModal`, `FeedFilters`
- New hook: `usePosts` (infinite scroll via `useInfiniteQuery`)
- New type extensions in `types/api.ts`

## Components

### `PostsFeed`

Top-level client component. Owns filter state (selected category, selected playerId). Renders `FeedFilters` + infinite list of `PostCard` + `PostModal` when a post is selected.

Infinite scroll: use `IntersectionObserver` on a sentinel div at the bottom of the list. When sentinel enters viewport, call `fetchNextPage()`. Cursor = last post's `id`.

### `FeedFilters`

Single row. Left side: horizontally scrollable category chips. After a divider: player dropdown.

- **Category chips:** "Все" + one chip per category (`EVENTS | EDUCATION | HIGHLIGHTS | OFFLINE | LIFE | ANALYSIS`). Active chip = red background. Clicking "Все" clears category filter.
- **Player dropdown:** native `<select>` or custom dropdown. Options: "Все игроки" + list of players fetched via existing `usePlayers` hook. Shows player name only (no avatar in dropdown trigger — keeps the row clean).

### `PostCard`

Collapsed state only. Props: `post`, `onExpand`.

Layout (top to bottom):
1. Header row: avatar circle (fallback = initials) + player name + relative time + category badge (right-aligned)
2. Title (`titleRu` / `titleEn` based on locale) — bold, if present
3. Body text truncated at 500 chars with "читать дальше →" link (shown only if text exceeds limit)
4. Image preview: if `mediaUrls[0]` exists — show as `<img>` with `object-fit: cover`, fixed height 180px, rounded corners
5. Reaction chips row: grouped emoji counts, read-only in collapsed state

Category badge colors:
- EVENTS → green (`#1a2a1a` bg, `#4ade80` text)
- EDUCATION → indigo (`#1a1a2e` bg, `#818cf8` text)
- HIGHLIGHTS → amber (`#2a1e0a` bg, `#fbbf24` text)
- OFFLINE → red (`#2a0f0f` bg, `#f87171` text)
- LIFE → sky (`#0a1e2a` bg, `#38bdf8` text)
- ANALYSIS → slate (`#161a1f` bg, `#94a3b8` text)

### `PostModal`

Opens as overlay when user clicks card or "читать дальше →".

- Dark overlay (`bg-black/70`)
- Centered scrollable container, max-width 640px
- Full post content: header, title, full body text, all images (vertical stack)
- Reaction chips — interactive (auth required to react, same as existing `/posts/:id/reactions` API)
- Close on overlay click or Escape key

## Data

### Hook: `usePosts`

```ts
usePosts(filters: { category?: string; playerId?: string })
```

Uses `useInfiniteQuery`. Each page: `GET /posts?limit=20&cursor=<lastId>&category=&playerId=`

Page param = last item's `id` from previous page. Stop when page returns < 20 items.

### Types

Add `player` field to `Post` type in `types/api.ts`:

```ts
player: { slug: string; nameEn: string; nameRu: string | null; photoUrl: string | null } | null;
```

(Already returned by API, just not typed.)

## i18n

Add to `web/messages/ru.json` and `web/messages/en.json`:

```json
"feed": {
  "all": "Все",
  "allPlayers": "Все игроки",
  "readMore": "читать дальше →",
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

## API

No changes needed. `GET /posts?category=&playerId=&limit=20&cursor=` already exists and returns the correct shape including `player` relation.

## File Structure

```
web/src/
  components/
    feed/
      posts-feed.tsx       # top-level client component
      post-card.tsx        # collapsed card
      post-modal.tsx       # expanded modal
      feed-filters.tsx     # category chips + player dropdown
  hooks/
    use-posts.ts           # useInfiniteQuery wrapper
```

## Out of Scope

- Post detail page (`/posts/[slug]`) — not in this iteration
- Write/create posts from UI
- Comment system
- Notifications
