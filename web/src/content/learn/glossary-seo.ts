// web/src/content/learn/glossary-seo.ts — hand-written <title> and meta description for the most searched terms
// (SEO plan, top 20). Every other term gets them from the template in lib/learn/term-seo.ts. A description may only
// promise what the term page shows: the definition, the example, related terms and «Где почитать».
// The second block only fixes a thin template description (or title). Titles ≤48 chars (the layout adds
// " | PokerLoop"), descriptions ≤155; term-seo.test.ts checks both.
type Meta = { title?: string; description?: string };

export const TERM_SEO: Record<string, { ru?: Meta; en?: Meta }> = {
  nuts: {
    ru: {
      title: "Натс (nuts) — что это в покере",
      description:
        "Натс — лучшая возможная рука на данном столе. Например, на столе с тремя червами натс — обычно флеш с тузом этой масти. Значение и связанные термины.",
    },
    en: {
      title: "The nuts in poker: what it means",
      description:
        "The nuts is the best possible hand on a given board. On a board with three hearts, it is usually the ace-high flush. Meaning and related terms.",
    },
  },
  kicker: {
    ru: {
      title: "Кикер в покере: что это и когда он играет",
      description:
        "Кикер — карта вне комбинации, которая решает спор при равных руках. Когда кикер играет, а когда банк делят, — с примером на картах.",
    },
    en: {
      title: "Kicker in poker: what it is and when it plays",
      description:
        "A kicker is a card outside your made hand that breaks ties between equal hands. When the kicker plays and when the pot is split, with a card example.",
    },
  },
  gutshot: {
    ru: {
      title: "Гатшот (gutshot) — что это в покере",
      description:
        "Гатшот — дро на стрит, которому не хватает карты в середине: всего 4 аута. Шансы собрать стрит, отличие от двустороннего стрит-дро и примеры с картами.",
    },
    en: {
      title: "Gutshot in poker: meaning, outs and odds",
      description:
        "A gutshot is a straight draw missing one inside card: only four outs. The odds of hitting it, how it differs from an open-ender, and card examples.",
    },
  },
  outs: {
    ru: {
      title: "Ауты (outs) — что это в покере",
      description:
        "Ауты — карты, после которых ваша рука, скорее всего, станет лучшей. Например, у флеш-дро девять аутов. Пример с картами и связанные термины.",
    },
    en: {
      title: "What are outs in poker?",
      description:
        "Outs are the unseen cards that improve your hand to the likely winner. A flush draw, for example, has nine outs. With a card example and related terms.",
    },
  },
  set: {
    ru: {
      title: "Сет в покере: что это и чем отличается от трипса",
      description:
        "Сет — тройка из карманной пары и одной карты на столе. Чем сет отличается от трипса — с примером на картах и связанными терминами.",
    },
    en: {
      title: "Set in poker: meaning and set vs trips",
      description:
        "A set is three of a kind made with a pocket pair and one board card. How it differs from trips, with a card example and related terms.",
    },
  },
  trips: {
    ru: {
      title: "Трипс в покере: что это и чем отличается от сета",
      description:
        "Трипс — тройка, где две карты лежат на столе, а третья у вас на руке. Если же пара у вас на руках, это сет. Значение и связанные термины.",
    },
    en: {
      title: "Trips in poker: meaning and trips vs set",
      description:
        "Trips is three of a kind with two of the cards on the board and the third in your hand. With a pocket pair it would be a set. Meaning and related terms.",
    },
  },
  "flush-draw": {
    ru: {
      title: "Флеш-дро в покере: ауты и шансы",
      description:
        "Флеш-дро — четыре карты одной масти, до флеша не хватает пятой. Девять аутов: около 19% на тёрне и около 35% к риверу. Пример с картами.",
    },
    en: {
      title: "Flush draw in poker: outs and odds",
      description:
        "A flush draw is four cards of one suit, one short of a flush. It has nine outs: about 19% on the turn and about 35% by the river. With a card example.",
    },
  },
  "open-ended-straight-draw": {
    ru: {
      title: "Двустороннее стрит-дро (OESD): ауты и шансы",
      description:
        "Двустороннее стрит-дро — четыре карты подряд, которые закрывает карта с любого края. Восемь аутов, вдвое больше, чем у гатшота. Пример с картами.",
    },
    en: {
      title: "Open-ended straight draw (OESD): outs, odds",
      description:
        "An open-ended straight draw is four in a row that a card at either end completes. It has eight outs, twice as many as a gutshot. With a card example.",
    },
  },
  "pot-odds": {
    ru: {
      title: "Пот-оддсы (шансы банка) в покере",
      description:
        "Пот-оддсы — соотношение банка и суммы, которую нужно уравнять. На простом примере: когда колл окупается и как часто для этого нужно выигрывать.",
    },
    en: {
      title: "Pot odds in poker: how to calculate them",
      description:
        "Pot odds compare the size of the pot with the amount you have to call. A simple example shows when a call pays off and how often you need to win.",
    },
  },
  "c-bet": {
    ru: {
      title: "Контбет (c-bet) в покере: что это",
      description:
        "Контбет — ставка на флопе от игрока, который последним повышал на префлопе. Почему он срабатывает так часто. Значение и связанные термины.",
    },
    en: {
      title: "C-bet in poker: what a continuation bet is",
      description:
        "A c-bet is a flop bet by the player who made the last raise preflop. Why it works so often, plus related terms like the donk bet and the dry board.",
    },
  },
  "3-bet": {
    ru: {
      title: "3-бет в покере: что это",
      description:
        "3-бет — второе повышение в круге ставок. Почему на префлопе любой ре-рейз после рейза уже считается 3-бетом и что такое 4-бет.",
    },
    en: {
      title: "3-bet in poker: what it means",
      description:
        "A 3-bet is the second raise in a betting round. Why the first re-raise preflop is already a 3-bet, and what a 4-bet is.",
    },
  },
  "check-raise": {
    ru: {
      title: "Чек-рейз в покере: что это",
      description:
        "Чек-рейз — сначала чек, а после ставки соперника повышение в том же круге. Ход показывает силу или служит блефом. Значение и связанные термины.",
    },
    en: {
      title: "Check-raise in poker: what it means",
      description:
        "A check-raise is checking first, then raising when an opponent bets in the same round. It shows strength or works as a bluff. Meaning and related terms.",
    },
  },
  "donk-bet": {
    ru: {
      title: "Донк-бет в покере: что это",
      description:
        "Донк-бет — ставка «в лоб» агрессору прошлой улицы: вы коллировали его рейз, а на флопе ставите первым, не дав ему сделать контбет.",
    },
    en: {
      title: "Donk bet in poker: what it means",
      description:
        "A donk bet is a bet into the previous street's aggressor: you called their raise, then lead the flop before they can c-bet. Meaning and related terms.",
    },
  },
  slowplay: {
    ru: {
      title: "Слоуплей в покере: что это",
      description:
        "Слоуплей — пассивный розыгрыш очень сильной руки чеком и коллом, чтобы соперник вложил больше. Почему это опасно на мокрых бордах.",
    },
    en: {
      title: "Slowplay in poker: what it means",
      description:
        "Slowplaying is playing a very strong hand passively, by checking and calling, so the opponent puts in more. Why it is risky on wet boards.",
    },
  },
  limp: {
    ru: {
      title: "Лимп в покере: что это",
      description:
        "Лимп — вход в раздачу на префлопе простым уравниванием большого блайнда, без повышения. Почему лимп считают пассивным ходом и что такое лимп-рейз.",
    },
    en: {
      title: "Limp in poker: what limping means",
      description:
        "A limp is entering the pot preflop by just calling the big blind instead of raising. Why it is seen as a passive play. Meaning and related terms.",
    },
  },
  tilt: {
    ru: {
      title: "Тилт в покере: что это",
      description:
        "Тилт — когда эмоции, чаще всего злость после неудачи, сбивают игрока с обычной игры: он ставит лишнее и не сбрасывает слабые руки. Значение термина.",
    },
    en: {
      title: "Tilt in poker: what it means",
      description:
        "Tilt is when emotions, most often anger after a setback, knock a player off their game: betting too much and not folding weak hands. Meaning in poker.",
    },
  },
  bankroll: {
    ru: {
      title: "Банкролл в покере: что это и сколько нужно",
      description:
        "Банкролл — деньги, отложенные только на покер. Сколько бай-инов держать: для кэша часто советуют 20–30, для турниров — сотню и больше.",
    },
    en: {
      title: "Poker bankroll: what it is and how much you need",
      description:
        "A bankroll is money set aside for poker only. How many buy-ins to keep: 20–30 is common advice for cash games, a hundred or more for tournaments.",
    },
  },
  rake: {
    ru: {
      title: "Рейк в покере: что это",
      description:
        "Рейк — комиссия казино или рума с каждого банка в кэш-игре, а в турнирах она входит в бай-ин. Значение, рейкбэк и связанные термины.",
    },
    en: {
      title: "Rake in poker: what it is",
      description:
        "Rake is the commission a casino or poker room takes from each cash-game pot; in tournaments the fee is part of the buy-in. Meaning and rakeback.",
    },
  },
  cooler: {
    ru: {
      title: "Кулер в покере: что это",
      description:
        "Кулер — раздача, где у обоих очень сильные руки и проигрыш неизбежен: короли против тузов, фулл-хаус против каре. Чем кулер отличается от бэд-бита.",
    },
    en: {
      title: "Cooler in poker: what it means",
      description:
        "A cooler is a hand where both players hold very strong cards and the loss can't be avoided, like kings against aces. How it differs from a bad beat.",
    },
  },
  "bad-beat": {
    ru: {
      title: "Бэд-бит в покере: что это",
      description:
        "Бэд-бит — проигрыш с сильной рукой, когда соперник «доехал» на последних картах вопреки шансам. Пример с тузами и чем бэд-бит отличается от кулера.",
    },
    en: {
      title: "Bad beat in poker: what it means",
      description:
        "A bad beat is losing with a strong hand when the opponent hits on the last cards against long odds. With an example and related terms, like the cooler.",
    },
  },
  // template fixes: thin descriptions, a bad first Russian name
  barrel: {
    ru: {
      description:
        "Баррель — каждая очередная ставка на новой улице: контбет на флопе — первый баррель, ставка на тёрне — второй, на ривере — третий.",
    },
    en: {
      description:
        "A barrel is each bet you keep firing street after street: the flop c-bet is the first barrel, the turn bet the second and the river bet the third.",
    },
  },
  image: {
    ru: {
      description:
        "Имидж — то, каким вас видят соперники. Тайтовому игроку чаще верят, когда он ставит, а лузовому чаще платят. Значение и связанные термины.",
    },
    en: {
      description:
        "Your image is how opponents see you. A tight player's bets get more respect, while a loose player gets paid off more often. Meaning and related terms.",
    },
  },
  lowball: {
    en: {
      description:
        "Lowball is the family of games where the lowest hand wins. In 2-7 the best hand is 7-5-4-3-2; in A-5 it is the wheel, A-2-3-4-5.",
    },
  },
  "nl-pl-fl": {
    ru: {
      title: "Безлимит, пот-лимит, лимит (NL, PL, FL)",
      description:
        "Три структуры ставок: в безлимите можно поставить весь стек, в пот-лимите — не больше банка, а в лимите ставки фиксированного размера.",
    },
    en: { title: "What do NL, PL and FL mean in poker?" },
  },
  overbet: {
    en: {
      description:
        "An overbet is a bet larger than the pot. It is usually made with a polarized range, a very strong hand or a bluff. Meaning and related terms.",
    },
  },
  "tag-lag": {
    en: {
      description:
        "TAG and LAG are two aggressive styles: a tight-aggressive player plays few hands but plays them hard, a loose-aggressive one plays many.",
    },
  },
  "shot-clock": {
    ru: {
      description:
        "Шот-клок — лимит времени на ход, обычно 30 секунд. Не уложились и нет тайм-банка — ход засчитают как чек или фолд. Значение и связанные термины.",
    },
    en: {
      description:
        "A shot clock is a time limit per decision, usually 30 seconds. Run out without a time bank and your hand is checked or folded. Meaning and related terms.",
    },
  },
  "open-pair": {
    ru: {
      description:
        "Открытая пара — пара среди открытых карт в стаде. В семикарточном стаде на четвёртой улице она позволяет сразу ставить большую ставку.",
    },
    en: {
      description:
        "An open pair is a pair among your upcards in stud. In Seven Card Stud it lets a player make the big bet on fourth street right away.",
    },
  },
  "five-card-draw": {
    en: {
      description:
        "Five Card Draw is the best-known draw game: five hidden cards, one draw between two betting rounds, and the usual hand rankings.",
    },
  },
  // rich pages without card pictures: the template would promise a card example
  "bust-bust-out": {
    en: { description: "To bust is to lose all your chips. What it means in tournaments and cash games, an example on the bubble and when you can re-enter." },
  },
  "stack-off": {
    ru: { description: "Стек-офф — вложить весь стек в одной раздаче. Пример с расчётом SPR и когда топ-пары для этого достаточно." },
    en: { description: "To stack off is to put your whole stack in during one hand. An example with SPR, and when top pair is enough to do it." },
  },
  insurance: {
    en: { description: "Poker insurance is a side deal in an all-in: you pay for a guaranteed amount. How a fair price is worked out, with an example." },
  },
};
