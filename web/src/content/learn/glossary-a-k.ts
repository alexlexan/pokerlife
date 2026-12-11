// web/src/content/learn/glossary-a-k.ts — glossary terms A–K from frame OPK4V8rqib, in frame order.
// RU is transcribed from the frame; EN is our own. The other half is glossary-l-z.ts; glossary.ts joins them.
import type { GlossaryTerm } from "./types";

export const GLOSSARY_A_K: GlossaryTerm[] = [
  {
    slug: "add-on",
    en: "Add-on",
    ru: "аддон",
    cat: "tournaments",
    def: {
      ru: "Разовая докупка фишек в конце периода ребаев. Её может взять любой оставшийся игрок, независимо от размера стека.",
      en: "A one-time chip purchase at the end of the rebuy period. Any player still in the tournament can take it, whatever the size of their stack.",
    },
    see: ["rebuy", "freezeout"],
  },
  {
    slug: "aggressive-passive",
    en: "Aggressive / Passive",
    ru: "агрессивный и пассивный",
    cat: "slang",
    def: {
      ru: "Две манеры игры. Агрессивный игрок чаще ставит и повышает, пассивный — чаще чекает и уравнивает. Агрессия выгоднее: ставкой можно выиграть банк и без лучшей руки, коллом — нет.",
      en: "Two playing styles. An aggressive player bets and raises more often; a passive one checks and calls more. Aggression pays better: a bet can win the pot without the best hand, a call never can.",
    },
    see: ["tight", "loose", "calling-station"],
  },
  {
    slug: "air",
    en: "Air",
    ru: "эйр, пустая рука",
    cat: "hands",
    def: {
      ru: "Рука без всякой ценности: ни пары, ни дро. «Поставил с воздухом» — блефовал, когда в руке ничего нет.",
      en: 'A hand with no value at all: no pair, no draw. "He bet with air" means he was bluffing with nothing.',
    },
    see: ["bluff", "showdown-value"],
  },
  {
    slug: "all-in",
    en: "All-in",
    ru: "олл-ин",
    cat: "actions",
    def: {
      ru: "Поставить все свои фишки. Игрок в олл-ине остаётся в раздаче до вскрытия, но претендует только на ту часть банка, которую уравнял.",
      en: "Putting all your chips in. A player who is all-in stays in the hand until showdown but can only win the part of the pot they matched.",
    },
    see: ["shove", "side-pot"],
  },
  {
    slug: "angle-shooting",
    en: "Angle shooting",
    ru: "англшутинг",
    cat: "slang",
    def: {
      ru: "Нечестные уловки на грани правил: изобразить колл, чтобы посмотреть на реакцию соперника, спрятать крупные фишки, нарочно неясно объявить ставку. Формально не всегда запрещено, но за столом это презирают, а судьи могут наказать.",
      en: "Shady tricks on the edge of the rules: faking a call to read an opponent's reaction, hiding big chips, announcing a bet unclearly on purpose. Not always against the rules on paper, but players despise it and floor staff can penalize it.",
    },
    see: ["tell"],
  },
  {
    slug: "ante",
    en: "Ante",
    ru: "анте",
    cat: "table",
    def: {
      ru: "Небольшая обязательная ставка от каждого игрока до раздачи. В турнирах чаще платит один большой блайнд за весь стол — это анте большого блайнда.",
      en: "A small forced bet every player puts in before the deal. In tournaments the big blind usually posts it for the whole table: the big blind ante.",
    },
    see: ["blinds"],
    rules: ["learn"],
    hot: true,
  },
  {
    slug: "backdoor-draw",
    en: "Backdoor draw",
    ru: "бэкдор-дро",
    cat: "hands",
    def: {
      ru: "Дро, которому нужны две подходящие карты подряд — и на тёрне, и на ривере. Шанс невелик (у бэкдор-флеша около 4%), но он добавляет руке ценности для полублефа.",
      en: "A draw that needs two helpful cards in a row, on both the turn and the river. The chance is small (about 4% for a backdoor flush), but it adds value for a semi-bluff.",
    },
    see: ["draw", "semi-bluff"],
    example: {
      cards: ["Ks", "Qs", "9s", "5d", "2c"],
      caption: {
        ru: "Две пики на руке, одна на флопе: {Ks}{Qs} на {9s}{5d}{2c}",
        en: "Two spades in hand, one on the flop: {Ks}{Qs} on {9s}{5d}{2c}",
      },
    },
  },
  {
    slug: "backer",
    en: "Backer",
    ru: "бэкер, инвестор",
    cat: "tournaments",
    def: {
      ru: "Тот, кто оплачивает чужие бай-ины в обмен на долю выигрыша. Если игрок проигрывает, потери ложатся на бэкера.",
      en: "Someone who pays another player's buy-ins in exchange for a share of the winnings. If the player loses, the backer takes the loss.",
    },
    see: ["buy-in", "bankroll"],
  },
  {
    slug: "bad-beat",
    en: "Bad beat",
    ru: "бэд-бит",
    cat: "slang",
    def: {
      ru: "Проигрыш с сильной рукой, когда соперник «доехал» на последних картах, имея мало шансов. Например, тузы против семёрок, а на ривере пришла третья семёрка.",
      en: "Losing with a strong hand when the opponent hits on the last cards against long odds. For example, aces lose to sevens when a third seven comes on the river.",
    },
    see: ["cooler", "tilt"],
  },
  {
    slug: "badugi",
    en: "Badugi",
    ru: "бадуги",
    cat: "games",
    def: {
      ru: "Игра с обменом, где у каждого четыре карты. Нужна самая младшая рука из карт разных мастей и разных достоинств; лучшая — A-2-3-4 четырёх мастей. Карты одной масти или пары «выпадают» из руки.",
      en: "A draw game where everyone holds four cards. The goal is the lowest hand of different suits and different ranks; the best is A-2-3-4 in four suits. Cards of the same suit or paired cards drop out of the hand.",
    },
    see: ["draw", "lowball"],
  },
  {
    slug: "bankroll",
    en: "Bankroll",
    ru: "банкролл",
    cat: "slang",
    def: {
      ru: "Деньги, отложенные только на покер. Чтобы серия проигрышей не выбила из игры, бай-ин должен быть малой частью банкролла: для кэша часто советуют запас в 20–30 бай-инов, для турниров — сотню и больше.",
      en: "Money set aside for poker only. To survive losing streaks, keep each buy-in a small fraction of it: 20–30 buy-ins is common advice for cash games, a hundred or more for tournaments.",
    },
    see: ["buy-in", "tilt"],
  },
  {
    slug: "barrel",
    en: "Barrel",
    ru: "баррель, дабл-баррель",
    cat: "actions",
    def: {
      ru: "Продолжать ставить на следующих улицах. Контбет на флопе — первый баррель, ставка на тёрне вслед за ним — второй (double barrel), на ривере — третий (triple barrel).",
      en: "To keep betting on the next streets. A c-bet on the flop is the first barrel, a turn bet after it is the second (double barrel), a river bet the third (triple barrel).",
    },
    see: ["c-bet", "float"],
  },
  {
    slug: "bet",
    en: "Bet",
    ru: "бет, ставка",
    cat: "actions",
    def: {
      ru: "Первая ставка в круге торговли, когда до вас никто не ставил.",
      en: "The first wager in a betting round, when nobody has bet before you.",
    },
    see: ["c-bet", "donk-bet"],
  },
  {
    slug: "big-slick",
    en: "Big Slick",
    ru: "биг-слик, туз-король",
    cat: "hands",
    def: {
      ru: "Туз и король на руке, A-K. Сильная стартовая рука, но ещё не готовая: если флоп не дал пару, это всего лишь старшая карта.",
      en: "Ace-king in the hand, A-K. A strong starting hand but not a made one: if the flop brings no pair, it is just ace high.",
    },
    see: ["premium-hands", "coin-flip"],
  },
  {
    slug: "blank",
    en: "Blank",
    ru: "бланк, брик, пустая карта",
    cat: "hands",
    def: {
      ru: "Карта на тёрне или ривере, которая ничего не меняет: не закрывает дро, не спаривает борд и не помогает ни одной руке. Если вы ждали аут, а пришёл бланк, говорят «брик».",
      en: "A turn or river card that changes nothing: it completes no draw, doesn't pair the board and helps no one. When you were waiting for an out and a blank comes, players say you bricked.",
    },
    also: ["Brick"],
    see: ["outs", "runout"],
  },
  {
    slug: "blind-defense",
    en: "Blind defense",
    ru: "защита блайнда",
    cat: "actions",
    def: {
      ru: "Колл или рейз с блайнда против повышения, чаще всего против стила с поздней позиции. Часть денег уже в банке, поэтому защищаться можно шире обычного.",
      en: "Calling or raising from the blinds against a raise, most often against a steal from late position. Part of your money is already in the pot, so you can defend wider than usual.",
    },
    see: ["steal", "blinds"],
  },
  {
    slug: "blinds",
    en: "Blinds",
    ru: "блайнды",
    cat: "table",
    def: {
      ru: "Две обязательные ставки до раздачи: малый (SB) и большой (BB). Их ставят два игрока слева от баттона. «Блайнды 50/100» — малый 50, большой 100.",
      en: 'Two forced bets before the deal: the small blind (SB) and the big blind (BB), posted by the two players to the left of the button. "Blinds 50/100" means a 50 small blind and a 100 big blind.',
    },
    see: ["ante", "straddle"],
  },
  {
    slug: "blocker",
    en: "Blocker",
    ru: "блокер",
    cat: "hands",
    def: {
      ru: "Карта у вас на руке, которая уменьшает число сильных комбинаций у соперника. Если у вас туз червей, а на столе три червы, у соперника не может быть натс-флеша — хороший повод для блефа.",
      en: "A card in your hand that reduces the number of strong combinations your opponent can have. If you hold the ace of hearts and three hearts are on board, the opponent can't have the nut flush, which makes it a good spot to bluff.",
    },
    see: ["nuts", "4-bet"],
  },
  {
    slug: "blocking-bet",
    en: "Blocking bet",
    ru: "блок-бет",
    cat: "actions",
    def: {
      ru: "Небольшая ставка без позиции, чтобы соперник не поставил больше и следующую карту или вскрытие удалось увидеть дешевле. Внимательный соперник может ответить рейзом.",
      en: "A small bet out of position to stop the opponent from betting bigger and to see the next card or showdown more cheaply. An observant opponent may answer with a raise.",
    },
    see: ["value-bet", "position"],
  },
  {
    slug: "bluff",
    en: "Bluff",
    ru: "блеф",
    cat: "actions",
    def: {
      ru: "Ставка со слабой рукой, чтобы соперник сбросил лучшую. Работает, только если ваша история ставок выглядит правдоподобно.",
      en: "A bet with a weak hand to make the opponent fold a better one. It only works if your betting story looks believable.",
    },
    see: ["semi-bluff", "fold-equity"],
  },
  {
    slug: "bluff-catcher",
    en: "Bluff catcher",
    ru: "блефкетчер, ловец блефов",
    cat: "slang",
    def: {
      ru: "Рука, которая обыгрывает только блефы соперника и проигрывает всем его ставкам на вэлью. Колл с ней оправдан, если блефов в диапазоне соперника достаточно.",
      en: "A hand that beats only the opponent's bluffs and loses to all of their value bets. Calling with it is right when the opponent's range has enough bluffs.",
    },
    see: ["hero-call", "polarized"],
  },
  {
    slug: "board",
    en: "Board",
    ru: "борд, общие карты",
    cat: "table",
    def: {
      ru: "Открытые карты в центре стола, которые может использовать каждый игрок. В холдеме и омахе их пять: три на флопе, по одной на тёрне и ривере.",
      en: "The face-up cards in the middle of the table that every player can use. Hold'em and Omaha have five: three on the flop, one each on the turn and river.",
    },
    see: ["hole-cards", "board-texture"],
  },
  {
    slug: "board-texture",
    en: "Board texture",
    ru: "текстура борда",
    cat: "hands",
    def: {
      ru: "Насколько общие карты «связаны» между собой: есть ли пары, карты одной масти, карты подряд. От текстуры зависит, кому борд помог и каким размером ставить.",
      en: "How coordinated the community cards are: whether they include pairs, suited cards or connected ranks. Texture determines who the board helps and what bet size to use.",
    },
    also: ["Texture"],
    see: ["dry-board", "wet-board"],
  },
  {
    slug: "bomb-pot",
    en: "Bomb pot",
    ru: "бомб-пот",
    cat: "table",
    def: {
      ru: "Раздача, в которой все за столом заранее кладут в банк одинаковую сумму и сразу открывают флоп — торговли на префлопе нет. Часто её играют с двумя бордами.",
      en: "A hand in which everyone at the table puts the same amount into the pot in advance and the flop comes straight away, with no preflop betting. It is often played with two boards.",
    },
    see: ["ante", "straddle"],
    rules: ["bomb-pots"],
  },
  {
    slug: "bottom-pair",
    en: "Bottom pair",
    ru: "нижняя пара",
    cat: "hands",
    def: {
      ru: "Пара с самой младшей картой борда. Обычно слабая рука: её бьёт почти любая другая пара.",
      en: "A pair with the lowest card on the board. Usually a weak hand: almost any other pair beats it.",
    },
    see: ["middle-pair", "top-pair"],
  },
  {
    slug: "bounty",
    en: "Bounty",
    ru: "баунти, KO, PKO",
    cat: "tournaments",
    def: {
      ru: "Награда за выбивание соперника. В нокаут-турнире (KO) за каждого выбитого платят фиксированную сумму. В прогрессивном нокауте (PKO) половину баунти вы получаете деньгами, а вторая половина добавляется к награде за вашу голову.",
      en: "A reward for knocking out an opponent. In a knockout tournament (KO) each elimination pays a fixed amount. In a progressive knockout (PKO) you get half the bounty in cash, and the other half is added to the bounty on your own head.",
    },
    see: ["buy-in", "payouts"],
  },
  {
    slug: "bring-in",
    en: "Bring-in",
    ru: "бринг-ин",
    cat: "table",
    def: {
      ru: "Обязательная ставка в стаде вместо блайндов. Её делает игрок с самой младшей открытой картой на третьей улице. Ставка меньше полной: он сам или следующий игрок может повысить её до полной — это комплит. В раззе — наоборот: бринг-ин платит игрок с самой старшей открытой картой.",
      en: "The forced bet in stud instead of blinds. The player with the lowest upcard on third street makes it. It is smaller than a full bet: that player or the next one can raise it to a full bet, which is the complete. In razz it is the other way round: the highest upcard pays the bring-in.",
    },
    see: ["complete", "ante"],
  },
  {
    slug: "broadway",
    en: "Broadway",
    ru: "бродвей",
    cat: "hands",
    def: {
      ru: "Стрит от десятки до туза. Бродвейными картами называют десятку, валета, даму, короля и туза.",
      en: "A ten-to-ace straight. Ten, jack, queen, king and ace are called Broadway cards.",
    },
    see: ["wheel"],
    example: {
      cards: ["Ts", "Jh", "Qc", "Kd", "As"],
      caption: {
        ru: "{Ts}{Jh}{Qc}{Kd}{As}",
        en: "{Ts}{Jh}{Qc}{Kd}{As}",
      },
    },
  },
  {
    slug: "bubble",
    en: "Bubble",
    ru: "бабл",
    cat: "tournaments",
    def: {
      ru: "Момент в турнире, когда до призовых остаётся одно место. Вылетевший на бабле уходит без денег — самый обидный результат.",
      en: "The point in a tournament when one more elimination puts everyone left in the money. The player who busts on the bubble leaves with nothing, the most painful finish.",
    },
    see: ["itm", "icm"],
  },
  {
    slug: "burn-card",
    en: "Burn card",
    ru: "сжигаемая карта",
    cat: "table",
    def: {
      ru: "Карта, которую дилер в закрытую убирает перед флопом, тёрном и ривером. Так никто не узнает следующую карту, даже если верхнюю случайно засветили.",
      en: "The card the dealer removes face down before the flop, turn and river. That way nobody learns the next card, even if the top one was flashed by accident.",
    },
    also: ["Burn"],
    see: ["flop", "misdeal"],
  },
  {
    slug: "bust-bust-out",
    en: "Bust / Bust out",
    ru: "вылететь, вылет",
    cat: "tournaments",
    def: {
      ru: "Проиграть все фишки и выбыть из игры. В турнире это конец пути, если нет ри-энтри; в кэш-игре можно докупиться и играть дальше.",
      en: "To lose all your chips and leave the game. In a tournament that is the end unless there is a re-entry; in a cash game you can buy more chips and keep playing.",
    },
    see: ["re-entry", "bubble"],
  },
  {
    slug: "button",
    en: "Button",
    ru: "баттон, дилер",
    cat: "table",
    def: {
      ru: "Фишка «D», которая отмечает условного дилера. От неё считают блайнды и очередь хода; после флопа баттон ходит последним — это лучшая позиция.",
      en: 'The "D" puck that marks the nominal dealer. Blinds and the order of action are counted from it; after the flop the button acts last, which is the best position.',
    },
    see: ["cutoff", "late-position"],
  },
  {
    slug: "buy-in",
    en: "Buy-in",
    ru: "бай-ин",
    cat: "tournaments",
    def: {
      ru: "Стоимость участия в турнире или сумма, с которой садятся за кэш-стол. «Турнир с бай-ином $10 000» — взнос десять тысяч.",
      en: 'The cost of entering a tournament, or the amount you sit down with at a cash table. "A $10,000 buy-in tournament" costs $10,000 to enter.',
    },
    see: ["rebuy", "re-entry"],
  },
  {
    slug: "call",
    en: "Call",
    ru: "колл",
    cat: "actions",
    def: {
      ru: "Уравнять ставку соперника, ничего не добавляя сверху.",
      en: "To match the opponent's bet without adding anything on top.",
    },
    see: ["calling-station", "pot-odds"],
  },
  {
    slug: "calling-station",
    en: "Calling station",
    ru: "колл-стейшн",
    cat: "slang",
    def: {
      ru: "Игрок, который почти всегда уравнивает и редко сбрасывает. Блефовать против него бесполезно, зато сильные руки стоит разыгрывать ставками — он заплатит.",
      en: "A player who calls almost every time and rarely folds. Bluffing them is pointless, but strong hands should be played with bets: they will pay.",
    },
    see: ["fish", "aggressive-passive"],
  },
  {
    slug: "cash-game",
    en: "Cash game",
    ru: "кэш-игра, ринг",
    cat: "table",
    def: {
      ru: "Игра на фишки, которые равны деньгам. Блайнды постоянные, сесть и уйти можно в любой момент.",
      en: "A game where the chips are worth real money. The blinds stay the same, and you can sit down and leave at any time.",
    },
    also: ["Ring game"],
    see: ["cash-out", "rake"],
  },
  {
    slug: "cash-out",
    en: "Cash out",
    ru: "кэш-аут",
    cat: "table",
    def: {
      ru: "Встать из-за кэш-стола и обменять фишки на деньги или вывести деньги со счёта в покер-руме.",
      en: "To leave a cash table and exchange your chips for money, or withdraw money from a poker site account.",
    },
    see: ["cash-game", "bankroll"],
  },
  {
    slug: "c-bet",
    en: "C-bet",
    ru: "контбет",
    cat: "actions",
    def: {
      ru: "Ставка на флопе от игрока, который последним повышал на префлопе, — он «продолжает» свою историю силы. Срабатывает часто, потому что соперник обычно не попадает во флоп.",
      en: 'A flop bet by the player who made the last preflop raise: they "continue" their story of strength. It works often because the opponent usually misses the flop.',
    },
    also: ["Continuation bet"],
    see: ["donk-bet", "dry-board"],
  },
  {
    slug: "check",
    en: "Check",
    ru: "чек",
    cat: "actions",
    def: {
      ru: "Пропустить ход без ставки. Можно, только если в этом круге ещё никто не ставил.",
      en: "To pass the action without betting. Allowed only if nobody has bet in this round yet.",
    },
    see: ["check-raise"],
  },
  {
    slug: "check-raise",
    en: "Check-raise",
    ru: "чек-рейз",
    cat: "actions",
    def: {
      ru: "Сначала сделать чек, а когда соперник поставит — повысить. Показывает силу или служит блефом.",
      en: "To check first and then raise when the opponent bets. It shows strength or serves as a bluff.",
    },
    see: ["slowplay", "limp-raise"],
  },
  {
    slug: "chip-leader",
    en: "Chip leader",
    ru: "чиплидер, лидер по фишкам",
    cat: "tournaments",
    def: {
      ru: "Игрок с самым большим стеком в турнире или за финальным столом.",
      en: "The player with the biggest stack in the tournament or at the final table.",
    },
    also: ["Leader"],
    see: ["stack", "final-table"],
  },
  {
    slug: "chop",
    en: "Chop",
    ru: "чоп, сделка",
    cat: "tournaments",
    def: {
      ru: "Договорённость оставшихся игроков поделить призовые, не доигрывая турнир, — поровну или по размеру стеков и ICM. Часто часть денег и трофей всё же разыгрывают.",
      en: "An agreement among the remaining players to split the prize money without playing the tournament out: equally, or by stack size and ICM. Often some money and the trophy are still played for.",
    },
    see: ["icm", "final-table"],
  },
  {
    slug: "coin-flip",
    en: "Coin flip",
    ru: "флип",
    cat: "slang",
    def: {
      ru: "Олл-ин, где у соперников почти равные шансы, обычно пара против двух старших карт: дамы против туза с королём — примерно 55 на 45. Как подбросить монетку.",
      en: "An all-in where both sides have nearly equal chances, usually a pair against two overcards: queens against ace-king are about 55 to 45. Like tossing a coin.",
    },
    see: ["equity", "overcard"],
  },
  {
    slug: "cold-call",
    en: "Cold call",
    ru: "колд-колл",
    cat: "actions",
    def: {
      ru: "Уравнять повышение, не вложив до этого в банк ни одной фишки на этой улице. Например, кто-то открылся рейзом, а вы с баттона просто коллируете.",
      en: "To call a raise without having put a single chip into the pot on this street before. For example, someone opens with a raise and you simply call on the button.",
    },
    see: ["call", "open-raise"],
  },
  {
    slug: "collusion",
    en: "Collusion",
    ru: "сговор",
    cat: "slang",
    def: {
      ru: "Нечестная игра вдвоём или компанией против остальных: подсказывают друг другу карты, не ставят друг против друга, давят соперника ставками с двух сторон. Запрещено правилами, за сговор дисквалифицируют.",
      en: "Cheating as a pair or a group against the others: signaling cards to each other, not betting against each other, squeezing a third player with bets from both sides. It is against the rules and gets players disqualified.",
    },
    see: ["angle-shooting"],
  },
  {
    slug: "combo-draw",
    en: "Combo draw",
    ru: "комбо-дро",
    cat: "hands",
    def: {
      ru: "Два дро в одной руке сразу — обычно на стрит и на флеш. С 15 аутами на флопе рука собирается к риверу примерно в 54% случаев.",
      en: "Two draws in one hand at once, usually to a straight and a flush. With 15 outs on the flop the hand gets there by the river about 54% of the time.",
    },
    see: ["draw", "flush-draw", "semi-bluff"],
    example: {
      cards: ["8h", "7h", "9h", "6c", "2h"],
      caption: {
        ru: "15 аутов — любая черва, пятёрка или десятка: {8h}{7h} на {9h}{6c}{2h}",
        en: "15 outs: any heart, five or ten: {8h}{7h} on {9h}{6c}{2h}",
      },
    },
  },
  {
    slug: "complete",
    en: "Complete",
    ru: "комплит",
    cat: "actions",
    def: {
      ru: "В стаде — повысить вынужденную ставку бринг-ин до полной малой ставки. Считается не рейзом, а «доведением» ставки до нормы.",
      en: "In stud, raising the forced bring-in to a full small bet. It is not counted as a raise, just bringing the bet up to normal size.",
    },
    see: ["bring-in"],
  },
  {
    slug: "connectors",
    en: "Connectors",
    ru: "коннекторы",
    cat: "hands",
    def: {
      ru: "Две карты соседнего достоинства: 8-7, J-10. Одномастные коннекторы ценят за то, что они собирают стриты и флеши, которые соперник не ждёт.",
      en: "Two cards of adjacent rank: 8-7, J-10. Suited connectors are valued because they make straights and flushes the opponent doesn't expect.",
    },
    see: ["suited", "implied-odds"],
    example: {
      cards: ["Jc", "Tc"],
      caption: {
        ru: "Одномастные коннекторы: {Jc}{Tc}",
        en: "Suited connectors: {Jc}{Tc}",
      },
    },
  },
  {
    slug: "cooler",
    en: "Cooler",
    ru: "кулер",
    cat: "slang",
    def: {
      ru: "Раздача, где у обоих очень сильные руки и проигрыш неизбежен: короли против тузов, фулл-хаус против каре. В отличие от бэд-бита, ошибки здесь нет.",
      en: "A hand where both players hold very strong cards and the loss can't be avoided: kings against aces, a full house against quads. Unlike a bad beat, nobody made a mistake.",
    },
    see: ["bad-beat"],
  },
  {
    slug: "counterfeit",
    en: "Counterfeit",
    ru: "каунтерфит, обесценивание",
    cat: "hands",
    def: {
      ru: "Карта, которая обесценивает вашу руку, хотя ничего не даёт сопернику напрямую. Например, борд спаривается выше вашей младшей пары: две пары становятся «парой стола плюс ваша пара», и теперь решает кикер. В лоу-играх бывает так же: в омахе хай-лоу двойка на борде при ваших A-2 может лишить вас лучшего лоу — теперь его собирает и соперник с A-3.",
      en: "A card that devalues your hand even though it gives the opponent nothing directly. For example, the board pairs above your lower pair: your two pair becomes the board's pair plus your pair, and now the kicker decides. Low games have the same thing: in Omaha Hi-Lo a deuce on the board with your A-2 can take away your best low, because an opponent with A-3 now makes it too.",
    },
    see: ["two-pair", "kicker"],
    example: {
      cards: ["6s", "5s", "6d", "5c", "2h", "Jc", "Jd"],
      caption: {
        ru: "{6s}{5s} на {6d}{5c}{2h}{Jc}{Jd} — A-6 соперника выигрывает",
        en: "{6s}{5s} on {6d}{5c}{2h}{Jc}{Jd}: the opponent's A-6 wins",
      },
    },
  },
  {
    slug: "cutoff",
    en: "Cutoff",
    ru: "катофф, CO",
    cat: "table",
    def: {
      ru: "Место справа от баттона, вторая по силе позиция. Отсюда часто открывают широко, чтобы украсть блайнды.",
      en: "The seat to the right of the button, the second-best position. Players often open wide from here to steal the blinds.",
    },
    see: ["hijack", "steal", "late-position"],
  },
  {
    slug: "dead-money",
    en: "Dead money",
    ru: "мёртвые деньги",
    cat: "slang",
    def: {
      ru: "Фишки в банке от игроков, которые уже сбросили: забрать их обратно они не могут, а защищать некому. Из-за них иногда выгоден колл или блеф, который без них был бы в минус.",
      en: "Chips in the pot from players who have already folded: they can't take them back and nobody is defending them. Because of it, a call or a bluff that would otherwise lose money is sometimes profitable.",
    },
    see: ["steal", "squeeze"],
  },
  {
    slug: "deep-run",
    en: "Deep run",
    ru: "дип-ран",
    cat: "tournaments",
    def: {
      ru: "Глубокое прохождение в турнире — до последних столов или финала.",
      en: "A long run in a tournament, reaching the last few tables or the final table.",
    },
    see: ["final-table", "itm"],
  },
  {
    slug: "deepstack",
    en: "Deepstack",
    ru: "дипстек",
    cat: "tournaments",
    def: {
      ru: "Турнир с большим стартовым стеком относительно блайндов — например, 300 больших блайндов вместо обычных 100. Играть дольше, ошибки стоят меньше, мастерство важнее везения.",
      en: "A tournament with a big starting stack relative to the blinds, for example 300 big blinds instead of the usual 100. Play lasts longer, mistakes cost less and skill matters more than luck.",
    },
    see: ["turbo", "effective-stack"],
  },
  {
    slug: "dominated-hand",
    en: "Dominated hand",
    ru: "доминированная рука",
    cat: "hands",
    def: {
      ru: "Рука, у которой с более сильной рукой соперника общая карта, а вторая — младше. Выиграть она может почти только если придёт её младшая карта: у A-J против A-K лишь около четверти эквити.",
      en: "A hand that shares a card with the opponent's stronger hand while its other card is lower. It usually wins only by pairing its lower card: A-J against A-K has only about a quarter of the equity.",
    },
    see: ["kicker", "equity"],
    example: {
      cards: ["As", "Jd", "Ac", "Kh"],
      caption: {
        ru: "{As}{Jd} против {Ac}{Kh}",
        en: "{As}{Jd} vs {Ac}{Kh}",
      },
    },
  },
  {
    slug: "donk-bet",
    en: "Donk bet",
    ru: "донк-бет",
    cat: "actions",
    def: {
      ru: "Ставка «в лоб» игроку, который был агрессором на прошлой улице: вы коллировали его рейз, а на флопе ставите первым, не дав ему сделать контбет.",
      en: "Betting into the player who was the aggressor on the previous street: you called their raise, then lead the flop before they can c-bet.",
    },
    see: ["c-bet", "bet"],
  },
  {
    slug: "donkey",
    en: "Donkey",
    ru: "донк",
    cat: "slang",
    def: {
      ru: "Пренебрежительное прозвище слабого игрока, который делает грубые ошибки. Близко к «фишу», но звучит обиднее.",
      en: 'A dismissive nickname for a weak player who makes blatant mistakes. Close to "fish" but ruder.',
    },
    see: ["fish", "whale"],
  },
  {
    slug: "door-card",
    en: "Door card",
    ru: "дор-кард, первая открытая карта",
    cat: "table",
    def: {
      ru: "В стаде — первая открытая карта игрока, которую видят все за столом. В холдеме так иногда называют первую открытую карту флопа.",
      en: "In stud, a player's first upcard, visible to everyone at the table. In hold'em the term is sometimes used for the first exposed card of the flop.",
    },
    see: ["stud", "bring-in"],
  },
  {
    slug: "double-belly-buster",
    en: "Double belly buster",
    ru: "двойной гатшот",
    cat: "hands",
    def: {
      ru: "Два внутренних стрит-дро сразу: подходит карта одного из двух достоинств. Это 8 аутов — как у открытого дро, хотя на вид рука скромнее.",
      en: "Two inside straight draws at once: a card of either of two ranks completes it. That is 8 outs, the same as an open-ended draw, though the hand looks modest.",
    },
    also: ["Double gutshot"],
    see: ["gutshot", "open-ended-straight-draw"],
    example: {
      cards: ["Ts", "8s", "Qd", "9c", "6h"],
      caption: {
        ru: "Нужен валет или семёрка: {Ts}{8s} на {Qd}{9c}{6h}",
        en: "Needs a jack or a seven: {Ts}{8s} on {Qd}{9c}{6h}",
      },
    },
  },
  {
    slug: "double-up",
    en: "Double up",
    ru: "удвоиться, дабл-ап",
    cat: "tournaments",
    def: {
      ru: "Выиграть олл-ин против соперника, у которого фишек не меньше, и удвоить стек. Для шорт-стека дабл-ап — главный способ вернуться в игру.",
      en: "To win an all-in against an opponent who covers you and double your stack. For a short stack, doubling up is the main way back into the game.",
    },
    see: ["all-in", "short-stack"],
  },
  {
    slug: "downswing",
    en: "Downswing",
    ru: "даунсвинг",
    cat: "slang",
    def: {
      ru: "Затяжная полоса проигрышей, когда результаты заметно хуже ожидаемых. Обычное следствие дисперсии — переждать её помогает запас банкролла.",
      en: "A long losing stretch when results are clearly worse than expected. A normal result of variance; a big enough bankroll helps you ride it out.",
    },
    see: ["variance", "bankroll", "tilt"],
  },
  {
    slug: "draw",
    en: "Draw",
    ru: "дро",
    cat: "hands",
    def: {
      ru: "Незаконченная рука, которой не хватает одной-двух карт (бэкдор) до стрита, флеша или — в лоу-играх — младшей руки. Карты, которые её закрывают, называют аутами.",
      en: "An unfinished hand that needs one or two cards (backdoor) to make a straight, a flush or, in low games, a low hand. The cards that complete it are called outs.",
    },
    see: ["outs", "gutshot", "flush-draw"],
  },
  {
    slug: "drawing-dead",
    en: "Drawing dead",
    ru: "мёртвое дро, играть без шансов",
    cat: "slang",
    def: {
      ru: "Ни одна оставшаяся карта не даст вам выигрыша: даже если рука соберётся, у соперника уже сильнее. Например, вы ждёте флеш, а у соперника уже фулл-хаус (если у вас нет дро на стрит-флеш).",
      en: "No remaining card can make you the winner: even if your hand comes in, the opponent already has better. For example, you are drawing to a flush while the opponent already has a full house (unless you have a straight flush draw).",
    },
    see: ["outs", "draw"],
  },
  {
    slug: "draw-poker",
    en: "Draw poker",
    ru: "дро-покер, игры с обменом",
    cat: "games",
    def: {
      ru: "Игры без общих карт: у каждого своя закрытая рука, и между кругами торговли можно сбросить ненужные карты и получить взамен новые. Самая известная — Five-card Draw, а также 2-7 Triple Draw и бадуги.",
      en: "Games with no community cards: everyone has their own hidden hand, and between betting rounds you can discard unwanted cards and draw new ones. The best known is Five Card Draw, plus 2-7 Triple Draw and Badugi.",
    },
    see: ["five-card-draw", "stand-pat", "badugi"],
    rules: ["2-7-triple-draw", "badugi"],
  },
  {
    slug: "dry-board",
    en: "Dry board",
    ru: "сухой борд",
    cat: "hands",
    def: {
      ru: "Общие карты, которые почти не дают дро: разные масти, без пар и соседних достоинств, например K-7-2 трёх мастей. На таком борде у кого сильная рука, тот её и держит.",
      en: "Community cards that offer almost no draws: different suits, no pairs and no adjacent ranks, for example K-7-2 in three suits. On such a board, whoever is ahead on the flop usually stays ahead.",
    },
    see: ["wet-board", "board-texture"],
  },
  {
    slug: "early-position",
    en: "Early position",
    ru: "ранняя позиция",
    cat: "table",
    def: {
      ru: "Первые места после блайндов, начиная с UTG. На префлопе отсюда ходят первыми, а после флопа — раньше всех, кроме блайндов, поэтому играют только сильные руки.",
      en: "The first seats after the blinds, starting with UTG. They act first preflop and before everyone but the blinds after the flop, so only strong hands are played from here.",
    },
    see: ["utg", "late-position", "position"],
  },
  {
    slug: "effective-stack",
    en: "Effective stack",
    ru: "эффективный стек",
    cat: "table",
    def: {
      ru: "Меньший из стеков двух игроков в раздаче — больше этого никто из них проиграть друг другу не может. У вас 10 000, у соперника 4 000 — эффективный стек 4 000.",
      en: "The smaller of the two stacks in a hand: neither player can lose more than that to the other. You have 10,000, your opponent 4,000, so the effective stack is 4,000.",
    },
    see: ["stack", "spr"],
  },
  {
    slug: "equity",
    en: "Equity",
    ru: "эквити",
    cat: "slang",
    def: {
      ru: "Ваша доля банка по шансам на победу, если бы карты раздали до конца. У флеш-дро на флопе против топ-пары эквити около 35%.",
      en: "Your share of the pot according to your chances of winning if all the cards were dealt out. A flush draw on the flop against top pair has about 35% equity.",
    },
    see: ["ev", "fold-equity", "outs"],
  },
  {
    slug: "ev",
    en: "EV",
    ru: "матожидание",
    cat: "slang",
    def: {
      ru: "Сколько в среднем принесёт решение, если повторять его много раз. «+EV» — выгодный ход в долгую, даже если конкретная раздача проиграна; «−EV» — убыточный.",
      en: 'How much a decision earns on average if you repeat it many times. "+EV" is a profitable play in the long run even if this particular hand is lost; "−EV" is a losing one.',
    },
    also: ["Expected Value"],
    see: ["equity", "pot-odds"],
  },
  {
    slug: "even-money",
    en: "Even money",
    ru: "один к одному",
    cat: "slang",
    def: {
      ru: "Пари, где выигрыш равен ставке: рискуете 100, чтобы выиграть 100. Флип — почти ставка один к одному.",
      en: "A bet where the win equals the stake: you risk 100 to win 100. A coin flip is almost an even-money bet.",
    },
    see: ["coin-flip", "odds"],
  },
  {
    slug: "exploitative-play",
    en: "Exploitative play",
    ru: "эксплойт",
    cat: "slang",
    def: {
      ru: "Игра против ошибок конкретного соперника вместо сбалансированной стратегии: чаще блефовать против того, кто много сбрасывает, и чаще ставить на вэлью против того, кто много коллирует.",
      en: "Playing against a specific opponent's mistakes instead of a balanced strategy: bluffing more against someone who folds a lot, value betting more against someone who calls a lot.",
    },
    see: ["gto", "calling-station"],
  },
  {
    slug: "final-day",
    en: "Final day",
    ru: "финальный день",
    cat: "tournaments",
    def: {
      ru: "Последний игровой день турнира, когда разыгрывают финальный стол и главный приз. В больших сериях на него часто переносят и трансляцию.",
      en: "The last playing day of a tournament, when the final table and the top prize are decided. At big series, the live stream often covers that day.",
    },
    see: ["final-table", "flight"],
  },
  {
    slug: "final-table",
    en: "Final table",
    ru: "финальный стол",
    cat: "tournaments",
    def: {
      ru: "Последний стол турнира, обычно 6–10 игроков. Здесь самые большие призы и почти всегда трансляция.",
      en: "The last table of a tournament, usually 6–10 players. The biggest prizes are here, and there is almost always a stream.",
    },
    see: ["final-day", "chop"],
  },
  {
    slug: "fish",
    en: "Fish",
    ru: "фиш, рыба",
    cat: "slang",
    def: {
      ru: "Слабый игрок-любитель, который делает много ошибок и обычно проигрывает. Регуляры охотно садятся за его стол.",
      en: "A weak recreational player who makes lots of mistakes and usually loses. Regulars are happy to sit at their table.",
    },
    see: ["reg", "calling-station"],
  },
  {
    slug: "five-card-draw",
    en: "Five Card Draw",
    ru: "пятикарточное дро",
    cat: "games",
    def: {
      ru: "Самая известная игра с обменом: у каждого пять закрытых карт, после круга торговли их можно один раз поменять, затем ещё круг торговли и вскрытие. Комбинации обычные, как в холдеме.",
      en: "The best-known draw game: everyone gets five hidden cards, after a betting round, players can discard and draw once, followed by another betting round and the showdown. Hand rankings are the usual ones, as in hold'em.",
    },
    see: ["draw-poker", "stand-pat"],
  },
  {
    slug: "five-card-stud",
    en: "Five Card Stud",
    ru: "пятикарточный стад",
    cat: "games",
    def: {
      ru: "Старейший вариант стада: у каждого одна закрытая карта и четыре открытые, общих карт и обмена нет. Сегодня встречается редко — в основном в домашних играх.",
      en: "The oldest form of stud: each player has one hidden card and four face up, with no community cards and no draw. Rare today, mostly seen in home games.",
    },
    see: ["stud"],
    rules: ["five-card-stud"],
  },
  {
    slug: "flight",
    en: "Flight",
    ru: "флайт, день 1A",
    cat: "tournaments",
    def: {
      ru: "Один из стартовых дней большого турнира: Day 1A, 1B, 1C. Каждый флайт играет отдельно, а выжившие из всех флайтов вместе продолжают во втором дне.",
      en: "One of the starting days of a big tournament: Day 1A, 1B, 1C. Each flight plays separately, and the survivors of all flights continue together on Day 2.",
    },
    see: ["re-entry", "final-day"],
  },
  {
    slug: "float",
    en: "Float",
    ru: "флоат",
    cat: "actions",
    def: {
      ru: "Уравнять ставку (чаще контбет) в позиции со слабой рукой, чтобы отобрать банк ставкой на следующей улице, если соперник покажет слабость и сделает чек.",
      en: "To call a bet (usually a c-bet) in position with a weak hand, planning to take the pot with a bet on the next street if the opponent shows weakness and checks.",
    },
    see: ["c-bet", "position"],
  },
  {
    slug: "flop",
    en: "Flop",
    ru: "флоп",
    cat: "table",
    def: {
      ru: "Первые три общие карты, которые открывают одновременно, и второй круг ставок.",
      en: "The first three community cards, turned at the same time, and the second betting round.",
    },
    see: ["turn", "river"],
  },
  {
    slug: "flush",
    en: "Flush",
    ru: "флеш",
    cat: "hands",
    def: {
      ru: "Пять карт одной масти, не обязательно подряд. Старше стрита, но младше фулл-хауса; два флеша сравнивают по старшей карте, затем по следующей.",
      en: "Five cards of one suit, not necessarily in sequence. It beats a straight but loses to a full house; two flushes are compared by the highest card, then the next one.",
    },
    see: ["flush-draw", "straight-flush"],
  },
  {
    slug: "flush-draw",
    en: "Flush draw",
    ru: "флеш-дро",
    cat: "hands",
    def: {
      ru: "Четыре карты одной масти, до флеша не хватает пятой. На флопе у такого дро девять аутов: около 19% на тёрне и около 35% к риверу.",
      en: "Four cards of one suit, one short of a flush. On the flop such a draw has nine outs: about 19% on the turn and about 35% by the river.",
    },
    see: ["nut-flush-draw", "outs"],
    example: {
      cards: ["8h", "7h", "Kh", "Qh", "2c"],
      caption: {
        ru: "Девять аутов: {8h}{7h} на {Kh}{Qh}{2c}",
        en: "Nine outs: {8h}{7h} on {Kh}{Qh}{2c}",
      },
    },
  },
  {
    slug: "fold",
    en: "Fold",
    ru: "фолд",
    cat: "actions",
    def: {
      ru: "Сбросить карты и выйти из раздачи. Фишки, которые вы уже поставили, остаются в банке.",
      en: "To throw away your cards and leave the hand. Chips you have already bet stay in the pot.",
    },
    see: ["muck", "fold-equity"],
  },
  {
    slug: "fold-equity",
    en: "Fold equity",
    ru: "фолд-эквити",
    cat: "slang",
    def: {
      ru: "Дополнительная выгода ставки от того, что соперник может сбросить. Поэтому олл-ин с дро часто лучше колла: банк можно забрать сразу, а если уравняют — ещё есть шанс собрать руку.",
      en: "The extra value of a bet that comes from the chance the opponent folds. That is why moving all-in with a draw is often better than calling: you can win the pot right away, and if called you still have a chance to make your hand.",
    },
    see: ["semi-bluff", "equity"],
  },
  {
    slug: "free-card",
    en: "Free card",
    ru: "бесплатная карта",
    cat: "actions",
    def: {
      ru: "Карта, которую вы видите без доплаты, потому что на улице все прочекали. Рейз на флопе в позиции иногда делают ради неё: соперник на тёрне чекает, вы тоже чекаете и смотрите ривер бесплатно.",
      en: "A card you see without paying, because everyone checked the street. A flop raise in position is sometimes made for it: the opponent checks the turn, you check too and see the river for free.",
    },
    see: ["check", "draw"],
  },
  {
    slug: "freeroll",
    en: "Freeroll",
    ru: "фриролл",
    cat: "tournaments",
    def: {
      ru: "Турнир без бай-ина с реальными призами — его оплачивает организатор.",
      en: "A tournament with no buy-in and real prizes, paid for by the organizer.",
    },
    see: ["freerolling", "satellite"],
  },
  {
    slug: "freerolling",
    en: "Freerolling",
    ru: "фрироллить, быть на фрирролле",
    cat: "slang",
    def: {
      ru: "Ситуация в раздаче, когда вы не можете проиграть, но можете выиграть больше. У обоих одинаковый стрит, но у вас ещё и флеш-дро: в худшем случае банк делится, в лучшем — весь ваш.",
      en: "A spot in a hand where you can't lose but can win more. Both players have the same straight, but you also have a flush draw: at worst the pot is split, at best it's all yours.",
    },
    see: ["split-pot", "nuts"],
  },
  {
    slug: "freezeout",
    en: "Freezeout",
    ru: "фриз-аут",
    cat: "tournaments",
    def: {
      ru: "Турнир без ребаев и повторных входов: проиграл стек — вылетел окончательно.",
      en: "A tournament with no rebuys or re-entries: lose your stack and you are out for good.",
    },
    see: ["rebuy", "re-entry"],
  },
  {
    slug: "full-house",
    en: "Full house",
    ru: "фулл-хаус",
    cat: "hands",
    def: {
      ru: "Тройка плюс пара, например три дамы и две пятёрки. Два фулл-хауса сравнивают сначала по тройке, затем по паре.",
      en: "Three of a kind plus a pair, for example three queens and two fives. Two full houses are compared by the three of a kind first, then by the pair.",
    },
    also: ["Boat"],
    see: ["set", "quads"],
  },
  {
    slug: "grinder",
    en: "Grinder",
    ru: "гриндер",
    cat: "slang",
    def: {
      ru: "Игрок, который зарабатывает объёмом: много часов и столов, небольшой, но стабильный плюс. «Гриндить» — играть много и методично.",
      en: 'A player who earns through volume: many hours and tables, a small but steady profit. "Grinding" means playing a lot, methodically.',
    },
    see: ["reg", "rakeback"],
  },
  {
    slug: "gto",
    en: "GTO",
    ru: "оптимальная стратегия",
    cat: "slang",
    def: {
      ru: "Game theory optimal — стратегия, построенная по теории игр так, что соперник не может её «эксплуатировать». Такие стратегии считают программы-солверы; живые игроки используют их как ориентир.",
      en: "Game theory optimal: a strategy built on game theory so that the opponent can't exploit it. Such strategies are computed by solver programs; live players use them as a guide.",
    },
    see: ["range", "ev"],
  },
  {
    slug: "guarantee",
    en: "Guarantee",
    ru: "гарантия, GTD",
    cat: "tournaments",
    def: {
      ru: "Минимальный призовой фонд, который организатор обещает при любом числе участников. «$1M GTD» — разыграют не меньше миллиона.",
      en: 'The minimum prize pool the organizer promises whatever the number of entries. "$1M GTD" means at least a million will be paid out.',
    },
    see: ["overlay", "payouts"],
  },
  {
    slug: "gutshot",
    en: "Gutshot",
    ru: "гатшот",
    cat: "hands",
    def: {
      ru: "Дро на стрит, которому не хватает одной карты в середине. Подходят только четыре карты одного достоинства, поэтому собрать его трудно: около 8,5% на тёрне и около 16,5% к риверу. Столько же аутов у одностороннего дро A-2-3-4 или J-Q-K-A: его закрывает карта только с одной стороны.",
      en: "A straight draw missing one card in the middle. Only the four cards of one rank complete it, so it rarely gets there: about 8.5% on the turn and about 16.5% by the river. A one-way draw like A-2-3-4 or J-Q-K-A has the same number of outs: only a card on one side completes it.",
    },
    also: ["Belly buster", "Inside straight draw"],
    see: ["open-ended-straight-draw", "outs"],
    example: {
      cards: ["9s", "8s", "Jd", "7c", "2h"],
      caption: {
        ru: "Нужна десятка: {9s}{8s} на {Jd}{7c}{2h}",
        en: "Needs a ten: {9s}{8s} on {Jd}{7c}{2h}",
      },
    },
    hot: true,
    page: {
      names: "гатшот, дро на стрит с дыркой",
      lead: {
        ru: "Гатшот — дро на стрит, которому не хватает одной карты в середине. Закрыть «дыру» может только одно достоинство, то есть четыре карты в колоде. Поэтому гатшот собирается редко: платить ради него много обычно невыгодно.",
        en: "A gutshot is a straight draw missing one card in the middle. Only one rank can fill the gap, which means four cards in the deck. That is why a gutshot rarely comes in, and paying a lot to chase it is usually a losing play.",
      },
      ru: [
        {
          id: "example",
          title: "Пример",
          blocks: [
            {
              t: "p",
              text: "У вас 9♠ 8♠, на флопе J♦ 7♣ 2♥. До стрита 7-8-9-10-J не хватает десятки — это и есть «дыра». Аутов четыре: по одной десятке каждой масти.",
            },
            {
              t: "pokerTable",
              street: "Флоп",
              pot: "1 200",
              board: ["Jd", "7c", "2h"],
              seats: [
                {
                  pos: 1,
                  name: "Вы",
                  stack: "18 400",
                  marker: "D",
                  state: "active",
                  cards: ["9s", "8s"],
                },
                {
                  pos: 4,
                  name: "Соперник",
                  stack: "21 000",
                  bet: "600",
                  marker: "BB",
                  cards: ["xx", "xx"],
                },
              ],
            },
            {
              t: "grid",
              items: [
                { value: "4 аута", text: "десятки: 10♠ 10♥ 10♦ 10♣" },
                {
                  value: "≈ 8,5%",
                  text: "собрать стрит на тёрне — 4 из 47 неизвестных карт",
                },
                {
                  value: "≈ 16,5%",
                  text: "собрать к риверу, если увидеть обе карты",
                },
              ],
            },
            {
              t: "p",
              text: "Соперник ставит 600 в банк 1 200. Чтобы колл окупился, нужно выигрывать хотя бы в 25% случаев (600 из 2 400), а шанс на тёрне — около 8,5%. Стеки здесь глубокие — около 15 банков, — но и это не спасает: колл окупится, только если в тех редких случаях, когда придёт десятка, вы доберёте с соперника ещё примерно 4 700 — почти четыре банка сверху. Так много с одной парой платят редко, поэтому без дополнительных аутов лучше сбросить. Быстрая прикидка — «правило 2 и 4»: ауты × 2 ≈ шанс на следующей карте, ауты × 4 ≈ шанс к риверу.",
            },
          ],
        },
        {
          id: "stream",
          title: "Как говорят на стриме",
          blocks: [
            {
              t: "quotes",
              items: [
                "«У него всего лишь гатшот на десятку, но он ставит второй [баррель](/learn/glossary/barrel) — полублеф в чистом виде».",
                "«Десятка на ривере! Гатшот доехал, и [топ-пара](/learn/glossary/top-pair) соперника больше ничего не стоит».",
                "«Платить пот с гатшотом — дорого: колл ставки в размер банка требует 33% эквити, а у гатшота 8,5% на тёрне и 16,5% к риверу».",
              ],
            },
          ],
        },
        {
          id: "vs-open-ended",
          title: "Чем отличается от двустороннего стрит-дро",
          toc: "Против двустороннего дро",
          blocks: [
            {
              t: "p",
              text: "У двустороннего стрит-дро четыре карты идут подряд, и стрит закрывается с любого края. Аутов вдвое больше, значит, и шансы почти вдвое выше.",
            },
            {
              t: "table",
              head: ["", "Пример", "Ауты", "На тёрне", "К риверу"],
              rows: [
                ["**Gutshot**", "{9s}{8s} на {Jd}{7c}{2h}", "**4**", "≈ 8,5%", "≈ 16,5%"],
                ["**Open-ended**", "{9h}{8c} на {7s}{6d}{2c}", "**8**", "≈ 17%", "≈ 31,5%"],
              ],
            },
            {
              t: "p",
              text: "В омахе гатшот считают так же, только стрит собирается ровно из двух карт руки и трёх карт борда. У вас {Qs} {Jh} {6d} {2c}, на флопе {Kd} {9c} {3s}: стрит K-Q-J-10-9 закроет только десятка — те же 4 аута.",
            },
            {
              t: "p",
              text: "Гатшоты бывают и в стаде: там «дыру» закрывает не общая карта, а ваша следующая.",
            },
          ],
        },
      ],
      en: [
        {
          id: "example",
          title: "Example",
          blocks: [
            {
              t: "p",
              text: "You hold 9♠ 8♠ and the flop is J♦ 7♣ 2♥. The straight 7-8-9-10-J is missing a ten: that is the gap. You have four outs, one ten of each suit.",
            },
            {
              t: "pokerTable",
              street: "Flop",
              pot: "1,200",
              board: ["Jd", "7c", "2h"],
              seats: [
                {
                  pos: 1,
                  name: "You",
                  stack: "18,400",
                  marker: "D",
                  state: "active",
                  cards: ["9s", "8s"],
                },
                {
                  pos: 4,
                  name: "Opponent",
                  stack: "21,000",
                  bet: "600",
                  marker: "BB",
                  cards: ["xx", "xx"],
                },
              ],
            },
            {
              t: "grid",
              items: [
                { value: "4 outs", text: "the tens: 10♠ 10♥ 10♦ 10♣" },
                {
                  value: "≈ 8.5%",
                  text: "to make the straight on the turn: 4 of 47 unseen cards",
                },
                {
                  value: "≈ 16.5%",
                  text: "to make it by the river if you see both cards",
                },
              ],
            },
            {
              t: "p",
              text: "Your opponent bets 600 into a 1,200 pot. For a call to break even, you need to win at least 25% of the time (600 out of 2,400), while your chance on the turn is about 8.5%. Stacks are deep here, about 15 pots, but even that doesn't save the call: it only pays if, on the rare occasions the ten arrives, you win roughly 4,700 more from your opponent, almost four extra pots. Players rarely pay that much with one pair, so without extra outs you should fold. A quick estimate is the rule of 2 and 4: outs × 2 ≈ your chance on the next card, outs × 4 ≈ your chance by the river.",
            },
          ],
        },
        {
          id: "stream",
          title: "How commentators use it",
          blocks: [
            {
              t: "quotes",
              items: [
                '"He only has a gutshot, needing a ten, but he fires a second [barrel](/learn/glossary/barrel). A textbook semi-bluff."',
                '"Ten on the river! The gutshot gets there, and the opponent\'s [top pair](/learn/glossary/top-pair) is worth nothing now."',
                '"Calling a pot-sized bet with a gutshot is expensive: you need 33% equity, and a gutshot has 8.5% on the turn and 16.5% by the river."',
              ],
            },
          ],
        },
        {
          id: "vs-open-ended",
          title: "How it differs from an open-ended straight draw",
          toc: "Versus an open-ended draw",
          blocks: [
            {
              t: "p",
              text: "With an open-ended straight draw, four cards are in a row and the straight can be completed at either end. That is twice as many outs, so the chances are almost twice as high.",
            },
            {
              t: "table",
              head: ["", "Example", "Outs", "On the turn", "By the river"],
              rows: [
                ["**Gutshot**", "{9s}{8s} on {Jd}{7c}{2h}", "**4**", "≈ 8.5%", "≈ 16.5%"],
                ["**Open-ended**", "{9h}{8c} on {7s}{6d}{2c}", "**8**", "≈ 17%", "≈ 31.5%"],
              ],
            },
            {
              t: "p",
              text: "In Omaha a gutshot is counted the same way, except the straight must use exactly two cards from your hand and three from the board. You hold {Qs} {Jh} {6d} {2c} and the flop is {Kd} {9c} {3s}: only a ten completes the K-Q-J-10-9 straight, the same 4 outs.",
            },
            {
              t: "p",
              text: "Gutshots exist in stud too: there the gap is filled not by a community card but by your own next card.",
            },
          ],
        },
      ],
      faq: {
        ru: [
          {
            q: "Сколько аутов у гатшота?",
            a: "Четыре: стрит закрывает только одно достоинство, по карте каждой масти. Это около 8,5% на тёрне и 16,5% к риверу, если увидеть обе карты. Столько же аутов у одностороннего дро A-2-3-4 и J-Q-K-A.",
          },
          {
            q: "Что такое двойной гатшот?",
            a: "Double belly buster — рука с двумя «дырами» сразу: стрит закрывают два достоинства, поэтому аутов восемь, как у двустороннего дро. Например, {9s}{7s} на {Jd}{8c}{5h}: подходит десятка (7-8-9-10-J) и шестёрка (5-6-7-8-9).",
          },
          {
            q: "Стоит ли догонять гатшот?",
            a: "Обычно только дёшево. Прямых пот-оддсов почти никогда не хватает: даже колл ставки в полбанка требует 25% эквити, а у гатшота 8,5% на следующей карте. Колл оправдывают имплайд-оддсы — глубокие стеки и шанс много выиграть, если стрит соберётся, — или дополнительные ауты вроде [оверкарт](/learn/glossary/overcard) и [бэкдор-флеша](/learn/glossary/backdoor-draw).",
          },
          {
            q: "Чем гатшот в омахе отличается от холдема?",
            a: "С четырьмя картами на руке комбинаций больше: гатшот часто идёт вместе с другим стрит-дро и вместе они дают рап — до 20 аутов. А «голый» гатшот в омахе стоит ещё меньше: у соперников чаще собирается стрит старше вашего.",
          },
          {
            q: "Belly buster — это то же самое?",
            a: "Да. Belly buster, inside straight draw и «дро на стрит с дыркой» — всё это гатшот.",
          },
        ],
        en: [
          {
            q: "How many outs does a gutshot have?",
            a: "Four: only one rank completes the straight, one card of each suit. That is about 8.5% on the turn and 16.5% by the river if you see both cards. A one-way draw like A-2-3-4 or J-Q-K-A has the same number of outs.",
          },
          {
            q: "What is a double gutshot?",
            a: "A double belly buster is a hand with two gaps at once: two ranks complete the straight, so it has eight outs, like an open-ended draw. For example, {9s}{7s} on {Jd}{8c}{5h}: a ten (7-8-9-10-J) or a six (5-6-7-8-9) gets there.",
          },
          {
            q: "Should you chase a gutshot?",
            a: "Usually only when it's cheap. Direct pot odds are almost never enough: even calling a half-pot bet needs 25% equity, and a gutshot has 8.5% on the next card. A call is justified by implied odds (deep stacks and a chance to win big if the straight comes) or by extra outs such as [overcards](/learn/glossary/overcard) and a [backdoor flush](/learn/glossary/backdoor-draw).",
          },
          {
            q: "How is a gutshot in Omaha different from hold'em?",
            a: "With four cards in your hand there are more combinations: a gutshot often comes together with another straight draw, and together they make a wrap with up to 20 outs. A bare gutshot is worth even less in Omaha, because opponents more often make a higher straight than yours.",
          },
          {
            q: "Is a belly buster the same thing?",
            a: 'Yes. Belly buster and inside straight draw both mean a gutshot.',
          },
        ],
      },
      see: ["outs", "open-ended-straight-draw", "semi-bluff", "pot-odds"],
      reads: [
        {
          slug: "texas-holdem",
          title: { ru: "Правила холдема", en: "Hold'em rules" },
          text: {
            ru: "Как идут улицы торговли и почему флоп, тёрн и ривер решают судьбу дро.",
            en: "How the betting streets go, and why the flop, turn and river decide the fate of a draw.",
          },
        },
        {
          slug: "hand-rankings",
          title: { ru: "Покерные комбинации", en: "Poker hand rankings" },
          text: {
            ru: "Стрит и всё, что старше и младше его, с примерами и вероятностями.",
            en: "The straight and everything above and below it, with examples and odds.",
          },
        },
      ],
    },
  },
  {
    slug: "hand-for-hand",
    en: "Hand-for-hand",
    ru: "рука в руку",
    cat: "tournaments",
    def: {
      ru: "Режим игры на бабле: все столы раздают по одной руке и ждут, пока закончат остальные. Так никто не может тянуть время, чтобы дотянуть до призовых.",
      en: "A way of playing on the bubble: every table plays one hand at a time and waits for the others to finish. That way nobody can stall to sneak into the money.",
    },
    see: ["bubble", "itm"],
  },
  {
    slug: "heads-up",
    en: "Heads-up",
    ru: "хедз-ап",
    cat: "table",
    def: {
      ru: "Игра один на один. Финал турнира почти всегда — хедз-ап двух последних игроков.",
      en: "Playing one on one. A tournament almost always ends heads-up between the last two players.",
    },
    see: ["final-table"],
  },
  {
    slug: "hero-call",
    en: "Hero call",
    ru: "хиро-колл",
    cat: "actions",
    def: {
      ru: "Колл слабой рукой против крупной ставки в расчёте, что соперник блефует. Удачный хиро-колл — один из самых ярких моментов на стримах.",
      en: "Calling a big bet with a weak hand, betting that the opponent is bluffing. A successful hero call is one of the highlights on streams.",
    },
    see: ["bluff-catcher", "bluff"],
  },
  {
    slug: "hero-villain",
    en: "Hero / Villain",
    ru: "хиро и виллан",
    cat: "slang",
    def: {
      ru: "Так в разборах раздач называют рассказчика («герой») и его соперника («злодей»). Никакой оценки — просто кто есть кто.",
      en: "In hand reviews, the storyteller is called the hero and their opponent the villain. No judgment involved, it just says who is who.",
    },
    see: ["range"],
  },
  {
    slug: "high-card",
    en: "High card",
    ru: "старшая карта, хай-кард",
    cat: "hands",
    def: {
      ru: "Самая слабая рука: ни пары, ни другой комбинации. Победителя определяют по старшей карте, при равенстве — по следующей, и так до пятой.",
      en: "The weakest hand: no pair or any other made hand. The winner is decided by the highest card, then the next one, and so on down to the fifth.",
    },
    see: ["kicker"],
  },
  {
    slug: "high-roller",
    en: "High roller",
    ru: "хайроллер",
    cat: "tournaments",
    def: {
      ru: "Турнир с очень большим бай-ином — от $10 000 до $1 000 000 — или игрок, который в них играет. Пример — серия Triton.",
      en: "A tournament with a very large buy-in, from $10,000 to $1,000,000, or a player who plays them. The Triton series is one example.",
    },
    see: ["buy-in"],
  },
  {
    slug: "hijack",
    en: "Hijack",
    ru: "хайджек, HJ",
    cat: "table",
    def: {
      ru: "Средняя позиция перед катоффом (иногда её считают поздней), то есть второе место справа от баттона. Отсюда уже можно открывать заметно шире, чем из ранних позиций.",
      en: "The middle position before the cutoff (sometimes counted as late), i.e. the second seat to the right of the button. From here you can already open noticeably wider than from early positions.",
    },
    see: ["cutoff", "steal"],
  },
  {
    slug: "hi-lo",
    en: "Hi-Lo",
    ru: "хай-лоу",
    cat: "games",
    def: {
      ru: "Игры, где банк делят пополам: одна половина — лучшей старшей руке, другая — лучшей младшей. Обычно младшая должна состоять из пяти разных карт не старше восьмёрки («8 or better»), иначе старшая забирает всё.",
      en: 'Games where the pot is split in half: one half for the best high hand, the other for the best low. Usually the low must be five different cards no higher than an eight ("8 or better"); otherwise the high hand takes it all.',
    },
    see: ["scoop", "quartering", "wheel"],
  },
  {
    slug: "holdem",
    en: "Hold'em",
    ru: "холдем, техасский холдем",
    cat: "games",
    def: {
      ru: "Самая популярная разновидность покера: у каждого две закрытые карты, на стол выходят пять общих. Комбинацию собирают из любых пяти карт из семи.",
      en: "The most popular form of poker: everyone gets two hidden cards, and five community cards come out on the table. A hand is made from any five of the seven cards.",
    },
    see: ["nl-pl-fl"],
    rules: ["texas-holdem"],
  },
  {
    slug: "hole-cards",
    en: "Hole cards",
    ru: "карманные, закрытые карты",
    cat: "hands",
    def: {
      ru: "Карты, которые сдают лично вам рубашкой вверх. В холдеме их две, в омахе — четыре; остальные игроки увидят их только на вскрытии.",
      en: "The cards dealt to you personally, face down. Hold'em has two, Omaha four; other players see them only at showdown.",
    },
    see: ["board", "pocket-pair"],
  },
  {
    slug: "horse",
    en: "HORSE",
    ru: "хорс",
    cat: "games",
    def: {
      ru: "Микс из пяти игр, которые сменяют друг друга по кругу: холдем, омаха хай-лоу, разз, стад и стад хай-лоу. Название сложено из первых букв игр.",
      en: "A mix of five games played in rotation: hold'em, Omaha Hi-Lo, razz, stud and stud hi-lo. The name is made of the games' first letters.",
    },
    see: ["8-game", "mixed-games"],
    rules: ["horse"],
  },
  {
    slug: "hud",
    en: "HUD",
    ru: "худ, статистика на столе",
    cat: "slang",
    def: {
      ru: "Программа для онлайн-покера, которая выводит статистику соперников прямо поверх стола: VPIP, частоту рейзов и другое. На части покер-румов HUD запрещён.",
      en: "Software for online poker that shows opponents' stats right on top of the table: VPIP, raise frequency and more. Some poker sites ban HUDs.",
    },
    also: ["Heads-up display"],
    see: ["vpip", "reg"],
  },
  {
    slug: "icm",
    en: "ICM",
    ru: "модель ICM",
    cat: "tournaments",
    def: {
      ru: "Independent Chip Model — модель, которая переводит турнирные фишки в реальные деньги с учётом призовой сетки. Из-за ICM у бабла и за финальным столом вылет стоит дороже, чем выигрыш тех же фишек, — поэтому играют осторожнее.",
      en: "Independent Chip Model: a model that converts tournament chips into real money based on the payout structure. Because of ICM, near the bubble and at the final table losing your chips costs more than winning the same number of chips gains you, so players get more careful.",
    },
    see: ["bubble", "chop"],
  },
  {
    slug: "image",
    en: "Image",
    ru: "имидж",
    cat: "slang",
    def: {
      ru: "Каким вас видят соперники. Кто долго сбрасывает, получает тайтовый имидж — его ставкам больше верят; кто играет много рук, слывёт лузовым, и ему чаще платят.",
      en: "How opponents see you. A player who has been folding for a long time gets a tight image and their bets are believed more; one who plays lots of hands is seen as loose and gets paid off more often.",
    },
    see: ["tight", "loose"],
  },
  {
    slug: "implied-odds",
    en: "Implied odds",
    ru: "имплайд-оддсы",
    cat: "slang",
    def: {
      ru: "Пот-оддсы с учётом денег, которые вы выиграете позже, если соберёте руку. Колл с маленькой парой ради сета может быть невыгоден по текущему банку, но окупается, если соперник потом отдаст стек.",
      en: "Pot odds that include the money you will win later if you make your hand. Calling with a small pair to hit a set may be unprofitable for the current pot but pays off if the opponent later gives you their stack.",
    },
    see: ["pot-odds", "set-mining"],
  },
  {
    slug: "insurance",
    en: "Insurance",
    ru: "страховка",
    cat: "table",
    def: {
      ru: "Договорённость в олл-ине: игрок платит, чтобы при любом исходе получить гарантированную сумму. Обычно это сделка между игроками в частных играх; в казино её, как правило, не допускают.",
      en: "An all-in deal in which a player pays to receive a guaranteed amount whatever happens. Usually a deal between players in private games; casinos as a rule don't allow it.",
    },
    see: ["all-in", "run-it-twice"],
  },
  {
    slug: "isolation",
    en: "Isolation",
    ru: "изоляция, айсо-рейз",
    cat: "actions",
    def: {
      ru: "Рейз после лимпа слабого игрока, чтобы выбить остальных и сыграть с ним один на один, желательно в позиции.",
      en: "A raise after a weak player limps, to push the others out and play them heads-up, ideally in position.",
    },
    see: ["limp", "fish"],
  },
  {
    slug: "itm",
    en: "ITM",
    ru: "в деньгах",
    cat: "tournaments",
    def: {
      ru: "In the money — игрок прошёл в призовую зону турнира. «Вышел в ITM» значит, что уже гарантирован хоть какой-то приз.",
      en: 'In the money: the player has reached the paid places of a tournament. "Finishing ITM" (or "making the money") means some prize is already guaranteed.',
    },
    see: ["bubble", "payouts"],
  },
  {
    slug: "kicker",
    en: "Kicker",
    ru: "кикер",
    cat: "hands",
    def: {
      ru: "Карта, которая не входит в комбинацию, но решает спор при равных комбинациях — если она играет: в руку идут пять лучших карт, и борд может перебить ваш кикер, тогда банк делят. Кикеров бывает несколько: при одной паре или старшей карте их сравнивают по очереди.",
      en: "A card that is not part of your made hand but breaks ties between otherwise equal hands, if it plays: only the best five cards count, and the board can outrank your kicker, in which case the pot is split. There can be several kickers: with one pair or high card they are compared one by one.",
    },
    see: ["trips", "high-card", "split-pot"],
    example: {
      cards: ["Ac", "Kh", "As", "Qd"],
      caption: {
        ru: "{Ac}{Kh} бьёт {As}{Qd} на столе с тузом",
        en: "{Ac}{Kh} beats {As}{Qd} on an ace-high board",
      },
    },
    hot: true,
  },
];
