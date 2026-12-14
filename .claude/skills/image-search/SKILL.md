---
name: image-search
description: Find a real photo on the internet through Google Images in the user's Chrome (never fetch/curl), get the ORIGINAL file URL and its source page, check it visually, and store it in the PokerLife media library. Use for festival covers, player photos and post images — by hand or from the photo-editor / data-desk agents.
---

# Поиск картинок через Google Images (Chrome)

Только Chrome (claude-in-chrome). Никаких fetch/curl/WebFetch по сайтам. Загрузка в библиотеку — через `NR media upload` (CLI сам скачивает файл).
`NR` = `/Users/aleks/Documents/PokerLife/parser/bin/nr` (в Bash — полный путь, одна команда на вызов, см. `newsroom/guides/_agent-preamble.md`).

Что такое хорошая картинка и в каком порядке искать — `newsroom/guides/photos.md` (прочитай его первым). Здесь — только как искать в Google Images.

## 1. Своя библиотека (для портретов и обложек)

Портрет: `NR media find --player <slug> --tag portrait --min-width 500`, затем у каждой записи посмотри и `width`, и `height`: короткая сторона (меньшее из двух) должна быть ≥ 500 — `--min-width` проверяет только ширину, а вертикальный кадр 500×400 тоже не годится. Обложка серии: `NR media find --festival <slug> --min-width 750 --since <YYYY>-01-01` (размеры — photos.md). Если подходящее (тот же игрок/серия, это издание, крупное) уже есть, бери его и не ищи. Для картинки к посту фоторедактор идёт в библиотеку только после поиска (порядок — в photos.md).

## 2. Запрос

Открой в своей вкладке (tabs_create_mcp → navigate):

```
https://www.google.com/search?q=<запрос через +>&udm=2&tbs=isz:l,qdr:y
```

- `udm=2` — вкладка «Картинки», `isz:l` — только большие, `qdr:y` — только за последний год (картинка к посту, обложка). Для портрета начинай с `qdr:y`, ничего не нашлось — без него (`tbs=isz:l`): свежесть портрета считается по photos.md, проверяй год по странице-источнику.
- Шаблоны запроса:
  - история игрока: `"<Имя Фамилия латиницей>" <серия> <год>` (`"Nikita Kuznetsov" Triton Jeju 2026`);
  - портрет игрока: `"<Имя Фамилия латиницей>" poker`;
  - обложка/история серии: `<серия> <город> <год>` (`EPT Prague 2026`, `WPT World Championship Las Vegas 2026`).
  Для СНГ попробуй и по-русски (`Russian Poker Tour Минск 2026`).
- Сделай скриншот выдачи (`computer` → screenshot, scale 0.5) и выбери 2–3 кандидата глазами: источник под миниатюрой должен быть официальным (сайт серии, PokerNews, PokerStars Blog, Triton, WSOP, сайт площадки, Hendon Mob) или крупным медиа.

**Капча.** Google Images — основной источник. Сколько агентов ищут одновременно — photos.md, «Сколько агентов ищут картинки одновременно»; сам не делай больше 6 запросов подряд — между ними открывай кандидатов. Если Google показал «я не робот» (страница google.com/sorry, reCAPTCHA) — ничего не нажимай и не обходи, сразу продолжай тот же запрос в Bing Images: `https://www.bing.com/images/search?q=<запрос>&qft=+filterui:imagesize-large` (свежесть: `+filterui:age-lt525600` — последний год). В отчёте отметь «Google: капча → Bing». Капча и в Bing — переходи к следующему пункту порядка поиска photos.md.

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
- Размер — по photos.md («Что такое хорошая картинка»). Меньше — ищи кадр крупнее (`media upload` всё равно откажет: «too small …» / «wrong shape …»).

## 4. Проверка глазами — обязательно

Открой `src` во вкладке и сделай скриншот. Отбрасывай:

- не тот объект: другой игрок, «похожий» человек, другая серия или этап (LAPC вместо WPT World Championship), прошлогоднее издание, сток, логотип на пустом фоне;
- не свежее для своей роли — по photos.md (картинка к посту — этого турнира и года; портрет — свои правила свежести там же);
- не фото: скриншот трансляции/лобби, скан, документ, инфографика, сетка турнира, баннер или коллаж с текстом и датами, превью ~600 px;
- рекламу: рекламный баннер/промо рума крупным планом (логотип организатора тура на фоне — можно);
- размытое, обрезанное по лицу, с водяным знаком медиа или канала (логотип серии или организатора в углу — можно, photos.md); для портрета — лицо мелко (нужны голова и плечи).

Официальный баннер серии этого года с её названием — подходит для обложки серии до старта (не для поста-истории). Сомневаешься — не бери этот кадр; чем заменить — photos.md «Обложки серий».

## 5. Загрузка

```
NR media upload "<src>" --festival <slug> | --player <slug> --credit "<домен page>" --source-url "<page>" --tag cover|portrait|post
```

Ответ содержит `url` в нашем CDN — его и ставь: `NR festivals update <slug> --json '{"coverUrl":"<url>"}'` или в карточку/игрока по инструкции своего агента.
`upload` упал (403, hotlink, не картинка) → возьми этот же кадр со страницы `page` или следующий кандидат. `upload` ответил «too small …» / «wrong shape …» — кадр не годится для этой роли, бери следующий (флаг `--allow-small` — только для оператора). Не больше 3 кандидатов на одну картинку. Окно свежести и под какими именами искать портрет — photos.md «Портреты игроков»: при расхождении главнее он.

## 6. Уборка

Закрой свои вкладки (tabs_close_mcp).
