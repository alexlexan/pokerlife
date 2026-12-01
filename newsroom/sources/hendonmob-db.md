---
site: hendonmob-db
kind: data
lang: en
status: active
url: https://pokerdb.thehendonmob.com/
---
Работаем по договорённости с владельцем, но берём только нужное (coverage.md): наши игроки и фестивали из нашего календаря. Никогда не обходим базу целиком.
Поиск игрока: поле «Player Name» в шапке → список → профиль /player.php?a=r&n=<id> (id = hendonmobId). В профиле: Total Live Earnings, Best Live Cash, All Time Money List, национальный рейтинг, GPI, ниже таблица результатов (дата, событие, место, приз). ID результата — из ссылки строки (externalId = "hm-<id результата>"); если ссылки нет — externalId не ставь (тогда сработает сопоставление по дате+турниру+месту).
Фестиваль: блок «Tournament Spotlight» на главной → страница фестиваля с турнирами и результатами.
