---
site: hendonmob-db
kind: data
lang: en
status: active
url: https://pokerdb.thehendonmob.com/
---
Работаем по договорённости с владельцем, но берём только нужное (coverage.md): наши игроки, фестивали из нашего календаря и точечный поиск по имени любого игрока, о котором мы пишем (упомянут в карточке или посте), или нового активного игрока из итогов серии охвата. Никогда не обходим базу целиком, не листаем рейтинги и чужие фестивали (исключение — список будущих фестивалей для календаря, раздел «Календарь фестивалей» ниже).
Cloudflare-проверка проходит сама за ~10 секунд — подожди, ничего не нажимай. Не прошла за минуту или встаёт на каждой странице — Hendon Mob нас ограничил: в этой сессии на него больше не заходи (ожидание только съедает время), оставшееся перечисли в errors с пометкой «Hendon Mob: проверка на бота», в отчёте `"hmBlocked": true`, части без Hendon Mob (портреты, PokerDiscover) доделай.
Поиск игрока: поле «Player Name» в шапке → список → профиль /player.php?a=r&n=<id> (id = hendonmobId). Форма ведёт на выдачу `https://www.thehendonmob.com/search/?q=<фамилия латиницей>` — этот адрес можно открывать сразу через navigate (так быстрее; `fetch` к pokerdb.thehendonmob.com/search отдаёт 404). Профиль открывай кликом по имени в выдаче (`find` → `computer` left_click), id бери из адреса вкладки (`tabs_context_mcp`); после клика снова Cloudflare на ~8–10 секунд — подожди. Скриптом не возвращай адреса с `?` (location.href, outerHTML): расширение заменяет их на «[BLOCKED: Cookie/query string data]» — **это не ограничение со стороны Hendon Mob**: сайт работает, просто адрес скрыт; продолжай (id бери числом из ссылки) и не ставь `hmBlocked` из-за этой строки; число id из ссылки вернуть можно. `hendonmobUrl` игрока — всегда `https://pokerdb.thehendonmob.com/player.php?a=r&n=<id>`. В профиле: Total Live Earnings, Best Live Cash, All Time Money List, национальный рейтинг, GPI, ниже таблица результатов (дата, событие, место, приз). externalId = "hm-<id турнира из ссылки event.php>" (id события общий для всех игроков, уникален только в паре с игроком); если ссылки нет — externalId не ставь (тогда сработает сопоставление по дате+месту+призу, название турнира не учитывается).

Результаты игрока: бери ОБЕ таблицы — live и вкладку «Online Results» — за последние 2 года, все строки, без фильтра по сумме. Онлайн-строки отправляй с `"online": true`. `tournamentName` — ровно как на Hendon Mob. Большую онлайн-историю можно слать несколькими вызовами results-add по ≤500 строк.
Фестиваль: блок «Tournament Spotlight» на главной показывает только текущие и ближайшие; итоги завершившихся серий бери с официальных сайтов серий и из новостей, а не с Hendon Mob.

**Календарь фестивалей (data-desk, раздел A; решение владельца 11.12.2026 — исключение из «не листаем чужие фестивали»: только список будущих, для отбора по coverage.md).**
- Список по месяцам: `https://pokerdb.thehendonmob.com/festival.php?a=l&y=<год>&m=<месяц 1–12>` (~60–180 строк на месяц). Открой по очереди 3–4 месяца, покрывающие 90 дней вперёд; после открытия подожди ~8 с (Cloudflare).
- Строки — `tr.db-list__entry`: ячейки `db-list__date` (даты), `db-list__flag` (страна), `db-list__name` («Тур - Серия, город»). Id фестиваля — `n` из ссылки `festival.php?a=r&n=<id>` (у серий тура первая ссылка ведёт на `circuit.php` — бери ссылку `festival.php`). Читай скриптом и возвращай частями (вывод обрезается на ~1000 символах), годовые и регулярные строки отсей:
```js
await new Promise(r=>setTimeout(r,8000));
window.__hm=[...document.querySelectorAll('tr.db-list__entry')].map(tr=>{const c=[...tr.children].map(x=>x.textContent.trim());const a=[...tr.querySelectorAll('a')].find(x=>/festival\.php/.test(x.getAttribute('href')||''));return c.join(' | ')+' #'+((a?.getAttribute('href')||'').match(/n=(\d+)/)?.[1]||'')}).filter(s=>!/1 Jan - 31 Dec|Recurring|Monthly|Weekly|Season \d/i.test(s)).join('\n');
[window.__hm.split('\n').length, window.__hm.length]
```
  затем `window.__hm.slice(0,900)`, `slice(900,1800)`, … до конца — каждую строку сверь с coverage.md (белый список, СНГ по стране, остальные — по порогу: гарантию смотри на странице фестиваля или PokerDiscover).
- Страница фестиваля `festival.php?a=r&n=<id>`: площадка, даты, «Schedule (N)» — таблица `table tr` с ячейками `date` («Fri 19 - Thu 25 Feb at 6.00 pm»), `name` («€ 1,000 No Limit Hold'em - Mystery Bounty Main Event - Day 1A»: бай-ин, игра, название, день). Время — местное время площадки (при сомнении сверь один турнир с официальным сайтом). «Full schedule TBA» — расписания ещё нет. Адрес со `?` скрипт не вернёт (расширение его скрывает) — собирай сам: `https://pokerdb.thehendonmob.com/festival.php?a=r&n=<id>`; `hendonmobId` серии = `<id>`.

Неизвестное место — `position` не передавай (будет null), не 0.

**Чтение таблицы результатов.** Вывод `javascript_tool` обрезается примерно на 1000 символах (`[TRUNCATED]`) — так в прогоне 2026-12-02 из 45 строк за 2 года в базу попало 8. Не возвращай всю таблицу одним ответом и не полагайся на get_page_text для длинной истории. Сначала сложи компактные строки в переменную страницы и верни только их число и длину текста:
```js
const FROM='<дата 2 года назад, YYYY-MM-DD; для «всей истории» — 1970-01-01>';
const M={Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
window.__hm=[...document.querySelectorAll('tr')].filter(tr=>tr.querySelector('a[href*="event.php"]')).map(tr=>{const c=n=>[...tr.children].filter(t=>t.className.startsWith(n));const a=tr.querySelector('a[href*="event.php"]');const [d,m,y]=c('date')[0].innerText.trim().split('-');const cur=c('currency').map(x=>x.innerText.trim()).filter(Boolean);const tn=a.innerText.trim();return [(a.getAttribute('href').match(/[?&]n=(\d+)/)||[])[1],y+'-'+M[m]+'-'+d,parseInt(c('place')[0].innerText)||'',parseInt((cur.at(-1)||'').replace(/\D/g,''))||0,c('venue_flag')[0].innerText.trim(),tn,c('event_name')[0].innerText.replace(tn,'').replace(/\s+/g,' ').trim()].join('|')}).filter(s=>s.split('|')[1]>=FROM).join('\n'); [window.__hm.split('\n').length, window.__hm.length]
```
Строка: `id события|дата|место (пусто — неизвестно)|приз|страна|турнир|серия`. Затем читай кусками: `window.__hm.slice(0,900)`, `window.__hm.slice(900,1800)`, … до длины из первого ответа (45 строк за 2 года ≈ 7000 символов ≈ 8 вызовов; строку, разрезанную на границе куска, склей); собери строки и сверь их число с первым ответом. Переменная живёт до перехода на другую страницу. То же — для вкладки «Online Results» (открой её кликом, затем тот же приём). Не уверен в колонках — сначала одной строкой проверь `[...tr.children].map(td=>td.className+'::'+td.innerText)` (колонки: date, venue_flag, event_name, place, currency×2 — берётся последняя, USD).
