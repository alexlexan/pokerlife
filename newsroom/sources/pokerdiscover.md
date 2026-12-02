---
site: pokerdiscover
kind: data
lang: en
status: active
url: https://pokerdiscover.com/series
---
Календарь серий на год: строки «даты · название | город, даты | гарантия · площадка · страна». Ссылка серии: /series/<slug>. На странице серии вкладка «Tournaments» — таблица: дата+время, название турнира (в нём GTD, формат, Re-entry, день/флайт), бай-ин. **get_page_text её не видит** (вкладка скрыта, отдельного адреса нет: `#tournaments` в URL ничего не открывает). Но таблица уже лежит в странице (`#tab-tournaments`, ~100 строк у EPT) — читай её скриптом `javascript_tool`, кликать не нужно:
```js
window.__pd=[...document.querySelectorAll('#tab-tournaments .custom-table__row')].map(r=>[...r.querySelectorAll('*')].filter(x=>!x.children.length).map(x=>x.textContent.trim()).filter(Boolean).join(' | ')).join('\n'); [window.__pd.split('\n').length, window.__pd.length]
```
Строка: `ДД.ММ ЧЧ:ММ | название, игра, формат | бай-ин | стек, LR <конец поздней регистрации>` (у дней 2+ бай-ина нет — «Registration closed»). Вывод скрипта обрезается примерно на 1000 символах, поэтому дальше читай кусками `window.__pd.slice(0,900)`, `slice(900,1800)`, … или сразу фильтруй: `window.__pd.split('\n').filter(s=>/Main Event|High Roller/i.test(s)&&!/Qualifier/i.test(s)).join('\n').slice(0,900)`. Скрипт вернул 0 строк — запасной путь: `find` «Tournaments tab» → `computer` left_click по ней → читай скриншоты с прокруткой. Ссылок на турниры у строк нет (externalId не передавай). Время показано в поясе браузера (подписи пояса нет) — переводи по правилу data-desk шага 3. Cookie-баннер: жми «Only essentials». Отбор серий — по coverage.md.
