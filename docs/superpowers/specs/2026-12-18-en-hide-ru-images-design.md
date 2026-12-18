# EN version: hide images with Russian text

## Problem
Post text is translated to English, images are not. TG posts (and some web/data posts) carry banners, screenshots and
infographics with Russian text; on `/en` they look foreign and push English readers away.

## Decision (owner, 2026-12-18)
On `/en` such images are hidden. Not replaced, not translated. A post that means nothing without its images is not
shown in the English feeds at all.

## Data
- `Post.mediaHiddenEn String[] @default([])` — a subset of `mediaUrls` with Russian text.
- `Post.hideEn Boolean @default(false)` — the post is left out of English lists.
- Notion card properties `MediaHiddenEn` (rich text, JSON list like `MediaUrls`) and `HideEn` (checkbox).
  Agents set them with `nr cards update` (`mediaHiddenEn`, `hideEn`); `validate.ts` checks every URL is one of the
  card's images (`tg.mediaUrls`, section media, `image`).

## Who decides — the translator
Every card with images (TG channel media, section `media`, the photo-editor image): download each non-video image,
look at it (Read), list the URLs where noticeable Russian text carries meaning (a banner headline, a results
screenshot, an infographic, a poster). Not hidden: a small watermark, a logo, Latin text, digits on chips/boards.
`hideEn = true` only when all images are hidden and the English text says nothing on its own. The rule lives in one
place: `newsroom/guides/photos.md` «Картинки на английской версии»; `translator.md` only has the step and a link.

## Publish and API
- `publish.ts` sends `mediaHiddenEn` (intersected with the final `mediaUrls`) and `hideEn`.
- `POST /posts/sync` stores them; `nr posts edit` accepts both (agent posts edit route).
- Public post lists exclude `hideEn` posts when the request has `lang=en`; the web sends `lang` for its locale.

## Web
One helper `visibleMedia(post, locale)` removes `mediaHiddenEn` URLs on `en`; every place that reads `mediaUrls`
uses it. Nothing left → the post renders as text-only, like a post without media today.

## Old posts
`nr posts list --with-media [--since DATE] [--limit N]` — published posts with images (not video-only). `/post`
gets the scenario «проверить картинки для EN»: the same check, written with `posts edit`. Run once, owner-confirmed.

## Tests
validate (subset rule), publish payload, API `lang=en` filter, web `visibleMedia` for both locales.
