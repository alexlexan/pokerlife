---
site: pokerru
kind: news
lang: ru
status: active
url: https://poker.ru/novosti-pokera/
---
Лента новостей сверху, у каждой даты. Много про игроков СНГ на Triton/GG. Справа и в статьях — блоки румов с бонусами: игнорируй их полностью. «Еженедельные результаты воскресников» онлайн-румов — пропускать. «Новости недели» — дайджест: используй как наводку на отдельные события, отдельной карточкой не бери. og:image есть у статей.
get_page_text на статьях poker.ru возвращает пусто («No text content found») — читай текст скриптом `javascript_tool`: текст статьи лежит в `.typography-content` (тегов article/main на странице нет; проверено 2026-12-02): `window.__t=document.querySelector('.typography-content')?.innerText; window.__t?.length`, затем кусками по 900 символов (вывод скрипта обрезается ~1000); не вышло — прокрути и прочитай со скриншотов (`newsroom/sources/README.md`, «Если get_page_text пустой»). Латиницы имён в статьях обычно нет — не придумывай её.
