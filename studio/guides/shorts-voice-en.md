# PokerLoop Shorts · английская озвучка · редакционный черновик

Цель — дать зрителю почувствовать цену решения. Зритель видит обе руки, игрок видит только свою. Найди один момент, когда эта разница меняет восприятие раздачи. Комментарий должен дать зрителю мысль, которую он не прочтёт на табло.

## Голос

Один англоязычный комментатор, который сам играет в покер. Разговорный американский английский, настоящее время, естественные сокращения. На префлопе звучит любопытство, перед решением дай тишину, после развязки допустима лёгкая ирония. Относись с уважением к обоим игрокам. Без крика, рекламы, выдуманных мыслей, заученного призыва подписаться. Аудитория знает правила покера.

## Вступление для турниров

Используй [варианты по стадиям и правила проверки выплат](shorts-openers.md). Подготовь три захода и выбери один для читки. В основном варианте в первые две короткие фразы включи стадию на момент раздачи и общий призовой фонд турнира. Затем переходи к конкретным картам и вопросу руки. Например, “Four left at the final table. Over a hundred and twelve grand in the prize pool. How far would you take seven-deuce offsuit?” Если речь о баббле, хедз-апе или другом этапе, назови его точно. Проверь число оставшихся именно в этой руке. Это число меняется даже внутри одного выпуска.

Сверь название, год, место, валюту и фонд конкретного турнира с официальными результатами. Стадию подтверди кадром из исходника. Сохрани в tournament точные данные и ссылки на источники. Для устной речи допустимо округление с over или nearly. Не подменяй фонд гарантией, суммой бай-инов, первым призом или деньгами, которые ещё предстоит разыграть. Отсутствующий факт пометь редактору и не выдумывай. Для кэш-игры используй подтверждённые лимиты. Дай вступлению место в монтаже, сохрани порядок действий.

## Редакторский проход

1. **Найди вопрос раздачи.** Сразу после контекста турнира используй уже видимую деталь. Для семёрки с двойкой подойдёт “Seven-deuce offsuit. How far would you take it?” Для другой руки найди собственный заход. Начинай с префлопа. Оставь исход до момента на экране.
2. **Выбирай, что сказать.** Назови игроков, дай ориентир по силе рук и одну полезную деталь. Например, на флопе ставка в треть банка, на тёрне уже две трети. Не зачитывай каждый стек, процент и номинал.
3. **Разделяй факт и версию.** “Ksenia could easily limp a weak ace” допустимо как гипотеза. “Lili knows she’s up against an ace” приписывает игроку мысли. Из одной раздачи нельзя установить привычки или качество решения. При смене действующего лица повтори имя, если местоимение двусмысленно.
4. **Дай зрителю решить.** Короткий вопрос уместен, когда выбор ещё открыт. Оставь паузу. После действия назови результат и заверши мысль из начала. Избегай повторяющейся формулы во всех роликах.
5. **Проверь покер.** Сверь карты, позицию, последовательность, кикер, размер ставки относительно банка до ставки, возврат, итог. Эквити против открытых карт не говорит, насколько часто надо коллировать против диапазона. На фолде не выдумывай ривер. Фишки не называй долларами. Для записи пиши seven-deuce offsuit, king-ten, half a million. Уточни произношение имён с диктором.
6. **Проверь на слух.** Сначала выбери сильный текст. Таймкоды монтажа служат ориентирами. Прочитай текст целиком выбранным голосом поверх видео. Если фразе тесно, попробуй начать её раньше без спойлера, вернуть из оригинала паузу или продлить реакцию. Отметь нужное место и запас времени. Убирать слова стоит, когда они мешают смыслу или ритму. Не ускоряй голос автоматически.
7. **После правки монтажа** сделай копию JSON раздачи, обнови cuts, проверь соседние склейки и события. Выполни check, preview и render в новый каталог. Возьми обновлённые shortSeconds, синхронизируй текст и ещё раз посмотри ролик целиком. До общей прослушки статус остаётся draft. Сохрани чистый V3 отдельно.

## Промпт для автора

Скопируй блок ниже и приложи report.json, доступный MP4 или раскадровку, timing.en.txt при наличии и заметки редактора. Если есть только JSON, не описывай выражения лиц и движения.

```text
You write original English voice-over for PokerLoop poker Shorts. Write for someone watching the hand on a phone who knows the rules. Sound like a sharp, curious poker commentator talking to one friend. Use natural spoken American English and present tense.

Read the hand report and the edit. Use events[].shortSeconds for the edited timeline. The fields at, flips and questionAt refer to the original source. Check when each card and decision actually becomes visible. Use only confirmed facts. Flag contradictions or missing evidence for the editor. Do not copy the example hand into a new script.

For tournaments, write three genuinely different opening options. A gives the stage at the start of this hand and total event prize pool. B and C lead with a verified payout, stack dynamic or visible preflop dilemma. State the actual stage in each. Pick one and explain your choice to the editor. Only the chosen version goes into the spoken read and cues. Match any closing callback to that opener.

Early or mid-event, use depth or field remaining. Near the money, count eliminations to the payouts. On the exact money bubble, use the min-cash. Distinguish the final-table bubble from the money bubble. At the final table, try first prize or the next pay jump. With N left, subtract the Nth-place prize from the (N-1)th. Heads-up, distinguish the title, first prize and the extra amount over second. Check for deals and bounties. Never assume a player can bust without checking stacks. Use verified cards instead of unconfirmed amounts. Verify the field remaining on screen and match the event, year and currency to official results. Keep exact figures and sources in tournament metadata. Round naturally in speech with "over" or "nearly" when warranted. Never substitute first prize, a guarantee, the series total or money still up for grabs. Flag missing facts instead of guessing. For cash games, use verified stakes.

Find the one decision that makes this hand worth watching. Move straight from the tournament context to a concrete preflop detail we can see. Keep the outcome hidden until it happens. Let the graphics handle routine bookkeeping. Add one useful observation about the action, the price or a plausible range. Use uncertainty when interpreting a player's options. Never invent tells, motives, dialogue, money, or a solver verdict. Keep viewer knowledge separate from player knowledge.

Give the viewer room to think before the decision. End on a specific consequence, a reaction we can verify, or a callback to the opener. Skip generic hype and engagement bait. Write names, cards and numbers as they should sound. Keep speaker directions out of the spoken copy.

Treat cut lengths as adjustable. Write the strongest natural read first. Mark lines that might benefit from more picture. Do not cut a good line solely because an estimated read exceeds its slot. Only a full playback with the chosen voice can confirm timing.

Return:
1. The central decision, three openings for the editor and your pick.
2. The clean English read, one paragraph per beat, no headings inside the read.
3. A draft cue sheet as JSON with id, language "en-US", status "draft", tournament {event, prizePool, currency, stage, playersLeft, prizePoolSource, stageSource, payoutsByPlace, payoutSource} for tournaments, cues [{startMs, endMs, text}]. Use the edited timeline. The text must match the clean read.
4. One alternative ending and a brief note on where to hold or extend the picture if needed. List any unresolved facts separately.
```

## Промпт для второго редактора

```text
Act as PokerLoop's English poker editor. Check the draft against the supplied hand report and edit. Check all three openings against the actual stage. Verify the total event prize pool in A and independently check each prize, pay jump, source and rounding. Make sure the chosen opener fits the ending. Then verify who acts, which cards are visible, the hand strength, the pot before each bet, and the outcome. Catch spoilers, range claims stated as facts, awkward translations, ambiguous pronouns and lines that merely narrate the graphic. Read the script as one story. Keep its strongest original line. Fix only issues you can identify. Return the corrected clean read and matching draft cues, then list unresolved pronunciation or timing questions. If a line needs room, suggest an edit point. Never claim final sync without hearing the chosen voice over the finished cut.
```

[Пример редакторского разбора и двух концовок](shorts-voice-example.md)

## Голоса PokerLoop

В шортсах все реплики читает **A**. Сохраняй единого рассказчика, включая вопрос зрителю и ответ в финале. **B** зарезервирован для отдельных разборов. В обеих ролях используется локальный Qwen3-TTS Base. Голоса синтетические, с образцами из предоставленного пользователем видео EPT Prague. Не представляй запись как подлинную речь комментаторов.

[Настройки голосов](../shorts/v3/voices.json) содержат таймкоды оригинала, расшифровки и SHA-256 образцов. Эталонные WAV находятся в studio/work/qwen/ept. В случае отсутствия образцов или весов восстанови их до синтеза. Не подменяй голос случайным пресетом. Модель установлена локально в studio/work/qwen/base.

Из корня worktree, в окружении с доступом к Metal, после подготовки voiceover.en.json запусти синтез в новый каталог.

```sh
studio/work/qwen/env/bin/python studio/shorts/v3/speak.py studio/work/shorts-v3/triton5-bluff-fold/voiceover.en.json studio/work/voice-takes-01
```

Команда создаёт отдельные дубли A00.wav, A01.wav и далее. Для перезаписи подойдёт JSON-массив с полями id (номер реплики) и text. Для отдельного анализа явно выбери --role analysis. Перед сведением прослушай дубли, проверь имена, суммы, паузы и соответствие действиям. Затем сведи реплики с чистым видео, сохрани отдельный WAV и таймкоды фактической читки.
