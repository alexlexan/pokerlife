# Источники

**Кому:** scout (читает только свой файл), `/source` (оператор), оркестратор `/newsroom` (шапки); writer, publisher, proofreader — раздел «Если get_page_text пустой» и файл сайта источника, когда страница не читается.

Один файл = один сайт. Поля в шапке обязательны, кроме `relevance`.

---
site: <id, латиница без точек, совпадает с именем файла>
kind: news | data | live
lang: ru | en
status: active | paused
relevance: irrelevant   # необязательно, только вместе со status: paused
series: <тур>           # необязательно, только kind: live — какие live-серии обходит (Triton); нет — любые
url: <страница-лента, с которой начинать>
---

Ниже свободным текстом: как на странице найти новые статьи, что пропускать, где картинка, особенности (баннеры, cookie, медленная загрузка).

## Поля
- `kind`:
  - `news` — лента новостей, обходит обычный скаут (seen-ключ `scout:<site>`);
  - `live` — live-репортажи, обходят live-скауты по сериям из `NR festivals list --live`, seen-ключ `scout:<site>-<slug серии>`;
  - `data` — справочник для data-desk (PokerDiscover и календарь фестивалей Hendon Mob — серии; Hendon Mob — игроки), скауты его не обходят.
- `status: paused` — источник не обходят; причина паузы — первой строкой текста.
- `series` (только `kind: live`) — live-скаут запускается только для live-серий этого тура (поле `series` серии в `NR festivals list`); без поля — для любых.
- `relevance: irrelevant` (вместе с `status: paused`) — источник признан нерелевантным, причина — первым абзацем файла. Его не обходят ни скауты, ни `/source check`. Вернуть — только `/source resume` с подтверждением владельца.

## Как добавить и выключить
- Добавить сайт — `/source add <url>`. Команда пишет файл со `status: paused` и делает пробный обход (скаут «режим: пробный», без записи карточек). Если находки хорошие — `status: active`.
- Выключить — `/source pause <site>`.
- Проверить все источники — `/source check`.

## Если get_page_text пустой
Некоторые сайты (poker.ru) отдают get_page_text пустым («No text content found»), хотя статья на экране есть; у других нужный блок скрыт во вкладке (PokerDiscover — `pokerdiscover.md`). Порядок:
1. Текст скриптом `javascript_tool`: `window.__t=(document.querySelector('article, main, .post-content, .entry-content, .typography-content')||[...document.querySelectorAll('p')].sort((a,b)=>b.innerText.length-a.innerText.length)[0]?.parentElement||document.body).innerText; window.__t.length`.
2. Вывод скрипта обрезается примерно на 1000 символах (`[TRUNCATED]`) — читай кусками: `window.__t.slice(0,900)`, `window.__t.slice(900,1800)`, … до длины из п. 1. Переменная живёт до перехода на другую страницу.
3. Скрипт ничего не дал — прокрути страницу (`computer` scroll) и прочитай статью со скриншотов.
4. Баннеры румов, бонусы и промокоды внутри статьи — не её текст, игнорируй.
Только если не сработало ничего — источник считается непрочитанным.
