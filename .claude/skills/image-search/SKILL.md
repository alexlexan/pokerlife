---
name: image-search
description: Find a real photo on the internet through Google Images in the user's Chrome (never fetch/curl), get the ORIGINAL file URL and its source page, check it visually, and store it in the PokerLife media library. Use for festival covers, player photos and post images — by hand or from the photo-editor / data-desk agents.
---

# Поиск картинок через Google Images (Chrome)

Только Chrome (claude-in-chrome). Никаких fetch/curl/WebFetch по сайтам. Загрузка в библиотеку — через `NR media upload` (CLI сам скачивает файл).
`NR` = `cd /Users/aleks/Documents/PokerLife/parser && npm run -s newsroom -- `.

## 1. Сначала своя библиотека

`NR media find --player <slug>` / `--festival <slug>` / `--tag <cover|portrait|…>` — если подходящее уже есть, бери его и не ищи.

## 2. Запрос

Открой в своей вкладке (tabs_create_mcp → navigate):

```
https://www.google.com/search?q=<запрос через +>&udm=2&tbs=isz:l
```

- `udm=2` — вкладка «Картинки», `tbs=isz:l` — только большие.
- Запрос — конкретный: серия + площадка + «poker» (`WPT World Championship Wynn Las Vegas poker room`), игрок — полное имя латиницей + `poker` (`Nikita Kuznetsov poker Triton`). Для СНГ попробуй и по-русски (`Russian Poker Tour Минск 22HUB`).
- Сделай скриншот выдачи (`computer` → screenshot, scale 0.5) и выбери 2–3 кандидата глазами: источник под миниатюрой должен быть официальным (сайт серии, PokerNews, PokerStars Blog, Triton, WSOP, сайт площадки) или крупным медиа.

## 3. Оригинал и страница-источник

Кликни по миниатюре (`computer` → left_click по её центру), подожди 2 с, затем `javascript_tool`:

```js
[...document.querySelectorAll('img')]
  .filter(i => i.src.startsWith('http') && !/gstatic|google|ggpht/.test(i.src) && i.naturalWidth > 300)
  .map(i => ({ src: i.src, w: i.naturalWidth, h: i.naturalHeight, page: (i.closest('a') || {}).href }))
```

- `src` — прямой URL оригинала, `page` — страница, где картинка опубликована (для `--source-url` и подписи).
- Пустой результат — картинка ещё грузится: подожди и повтори; всё равно пусто — открой `page` и возьми картинку там (`og:image` через `document.querySelector('meta[property="og:image"]').content` или большой `<img>` статьи).
- `src` с `encrypted-tbn…gstatic` — это превью Google, не годится.
- Ширина `w` < 1000 — ищи кадр крупнее (для обложки серии; для аватара игрока хватит 400).

## 4. Проверка глазами — обязательно

Открой `src` во вкладке и сделай скриншот. Проверь:

- на фото именно то, что нужно: этот игрок / эта серия или её площадка (официальный баннер серии с её названием или фото её победителей — подходит);
- не сток, не баннер другой серии или этапа, не коллаж с датами чужого события, не логотип на пустом фоне;
- нет рекламы покер-румов крупным планом (логотип организатора тура — можно);
- не размыто и не обрезано по лицу.

Сомневаешься — не бери. Пустая обложка лучше чужой.

## 5. Загрузка

```
NR media upload "<src>" --festival <slug> | --player <slug> --credit "Фото: <домен page>" --source-url "<page>" --tag cover|portrait|post
```

Ответ содержит `url` в нашем CDN — его и ставь: `NR festivals update <slug> --json '{"coverUrl":"<url>"}'` или в карточку/игрока по инструкции своего агента.
`upload` упал (403, hotlink, не картинка) → возьми этот же кадр со страницы `page` или следующий кандидат. Не больше 3 кандидатов на одну картинку.

## 6. Уборка

Закрой свои вкладки (tabs_close_mcp).
