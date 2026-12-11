<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Architecture: Feature-Sliced Design

`src/app` is Next routing only (pages, layouts, metadata). Code lives in layers; a layer imports only layers below it:

- `src/shared` — no domain: `lib` (hooks like useMediaQuery, useNow), `api` (useAccessToken, useAuthGuard), `ui` (markdown, image carousel).
- `src/entities/<x>` — a domain object: `api` (queries + hooks), `model` (cache helpers, view hooks), `lib` (pure functions + tests), `ui`.
- `src/features/<x>` — one user action (like-post, subscribe, comments, open-post, feed-view).
- `src/widgets/<x>` — a self-contained block composing features and entities (post-modal, posts-feed, player-profile, players-list, player-posts-strip).

Rules (ESLint enforces them): import a slice only through its `index.ts` (`@/entities/post`); slices of one layer don't
import each other; inside a slice use relative paths. Components are `export const X = ({ … }: XProps) => …` with a named
`type XxxProps`; `type`, not `interface`; a `.tsx` over 200 lines gets split. `src/components`, `src/hooks`, `src/lib` are
the legacy code not yet moved: new layers may import it; move a domain in when you touch it.
