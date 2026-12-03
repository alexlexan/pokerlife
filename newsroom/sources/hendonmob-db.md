---
site: hendonmob-db
kind: data
lang: en
status: active
url: https://pokerdb.thehendonmob.com/
---
Работаем по договорённости с владельцем, но берём только нужное (coverage.md): наши игроки, фестивали из нашего календаря и точечный поиск по имени любого игрока, о котором мы пишем (упомянут в карточке или посте), или нового активного игрока из итогов серии охвата. Никогда не обходим базу целиком, не листаем рейтинги и чужие фестивали.
Cloudflare-проверка проходит сама за ~10 секунд — подожди, ничего не нажимай.
Поиск игрока: поле «Player Name» в шапке → список → профиль /player.php?a=r&n=<id> (id = hendonmobId). Форма ведёт на выдачу `https://www.thehendonmob.com/search/?q=<фамилия латиницей>` — этот адрес можно открывать сразу через navigate (так быстрее; `fetch` к pokerdb.thehendonmob.com/search отдаёт 404). Профиль открывай кликом по имени в выдаче (`find` → `computer` left_click), id бери из адреса вкладки (`tabs_context_mcp`); после клика снова Cloudflare на ~8–10 секунд — подожди. Скриптом не возвращай адреса с `?` (location.href, outerHTML): расширение заменяет их на «[BLOCKED: Cookie/query string data]»; число id из ссылки вернуть можно. `hendonmobUrl` игрока — всегда `https://pokerdb.thehendonmob.com/player.php?a=r&n=<id>`. В профиле: Total Live Earnings, Best Live Cash, All Time Money List, национальный рейтинг, GPI, ниже таблица результатов (дата, событие, место, приз). externalId = "hm-<id турнира из ссылки event.php>" (id события общий для всех игроков, уникален только в паре с игроком); если ссылки нет — externalId не ставь (тогда сработает сопоставление по дате+месту+призу, название турнира не учитывается).

Результаты игрока: бери ОБЕ таблицы — live и вкладку «Online Results» — за последние 2 года, все строки, без фильтра по сумме. Онлайн-строки отправляй с `"online": true`. `tournamentName` — ровно как на Hendon Mob. Большую онлайн-историю можно слать несколькими вызовами results-add по ≤500 строк.
Фестиваль: блок «Tournament Spotlight» на главной показывает только текущие и ближайшие; итоги завершившихся серий бери с официальных сайтов серий и из новостей, а не с Hendon Mob.

Неизвестное место — `position` не передавай (будет null), не 0.

**Чтение таблицы результатов.** Вывод `javascript_tool` обрезается примерно на 1000 символах (`[TRUNCATED]`) — так в прогоне 2026-12-02 из 45 строк за 2 года в базу попало 8. Не возвращай всю таблицу одним ответом и не полагайся на get_page_text для длинной истории. Сначала сложи компактные строки в переменную страницы и верни только их число и длину текста:
```js
const FROM='<дата 2 года назад, YYYY-MM-DD; для «всей истории» — 1970-01-01>';
const M={Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
window.__hm=[...document.querySelectorAll('tr')].filter(tr=>tr.querySelector('a[href*="event.php"]')).map(tr=>{const c=n=>[...tr.children].filter(t=>t.className.startsWith(n));const a=tr.querySelector('a[href*="event.php"]');const [d,m,y]=c('date')[0].innerText.trim().split('-');const cur=c('currency').map(x=>x.innerText.trim()).filter(Boolean);const tn=a.innerText.trim();return [(a.getAttribute('href').match(/[?&]n=(\d+)/)||[])[1],y+'-'+M[m]+'-'+d,parseInt(c('place')[0].innerText)||'',parseInt((cur.at(-1)||'').replace(/\D/g,''))||0,c('venue_flag')[0].innerText.trim(),tn,c('event_name')[0].innerText.replace(tn,'').replace(/\s+/g,' ').trim()].join('|')}).filter(s=>s.split('|')[1]>=FROM).join('\n'); [window.__hm.split('\n').length, window.__hm.length]
```
Строка: `id события|дата|место (пусто — неизвестно)|приз|страна|турнир|серия`. Затем читай кусками: `window.__hm.slice(0,900)`, `window.__hm.slice(900,1800)`, … до длины из первого ответа (45 строк за 2 года ≈ 7000 символов ≈ 8 вызовов; строку, разрезанную на границе куска, склей); собери строки и сверь их число с первым ответом. Переменная живёт до перехода на другую страницу. То же — для вкладки «Online Results» (открой её кликом, затем тот же приём). Не уверен в колонках — сначала одной строкой проверь `[...tr.children].map(td=>td.className+'::'+td.innerText)` (колонки: date, venue_flag, event_name, place, currency×2 — берётся последняя, USD).
