// Frame LrKCcNftsi (desktop) / JqbzF8_XBQ (mobile). Keep the structure identical to ru/razz.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "razz",
  title: "Razz",
  h1: "Razz: the stud game where the worst hand wins",
  level: "intermediate",
  minutes: 14,
  updated: "2026-12-11",
  prereq: "The Seven Card Stud rules will help",
  lead: "Razz works like Seven Card Stud, only in reverse: the pot goes to the **lowest** hand. Pairs are a disaster here, the ace is the best card, and you can forget about straights and flushes. It is the \"R\" in the HORSE mix and the simplest game in which to learn to count low hands.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "7", title: "Cards of your own", text: "Three face down and four face up, no community cards, as in stud." },
            { value: "A", title: "The ace is one", text: "The best hand is 5-4-3-2-A, called the [wheel](/learn/glossary/wheel)." },
            { value: "K", title: "The high card brings it in", text: "The highest [upcard](/learn/glossary/upcard-downcard) pays the first bet." },
            { value: "FL", title: "Limit", text: "Fixed bets, from two to eight players at the table." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Razz?",
      blocks: [
        {
          t: "p",
          text: "The deal is the same as in Seven Card Stud: [antes](/learn/glossary/ante), three cards to start, then an upcard on each [street](/learn/glossary/street) and the last card face down. There are five betting rounds in all. From their seven cards each player picks their **five lowest**, and that hand plays for the whole pot: there is no split as in hi-lo.",
        },
        {
          t: "p",
          text: "The ranking system is called **A-5 lowball**: the ace is always the lowest card, and [straights](/learn/glossary/straight) and [flushes](/learn/glossary/flush) don't count. There is no qualifier either: if everyone has a bad hand, the pot goes to the least bad one, even with a king on top.",
        },
      ],
    },
    {
      id: "counting",
      title: "How hands are counted",
      blocks: [
        {
          t: "p",
          text: "To rate a hand in Razz, ignore the rest and keep the **five lowest cards of different ranks**. Pairs don't help: of two cards of the same rank only one goes into the hand.",
        },
        {
          t: "cards",
          cards: [
            { c: "Ac", state: "win" },
            { c: "9h", state: "dim" },
            { c: "3d", state: "win" },
            { c: "3s", state: "dim" },
            { c: "6h", state: "win" },
            { c: "2c", state: "win" },
            { c: "7s", state: "win" },
          ],
          caption:
            "Seven cards. **The hand is 7-6-3-2-A.** The second three isn't needed: it would make a pair. The nine doesn't play: you already have five lower cards.",
        },
        {
          t: "table",
          head: ["Card or hand", "In Razz"],
          rows: [
            ["Ace", "Always one, the lowest card"],
            ["King", "The highest and therefore the worst card"],
            ["Straight and flush", "Ignored: 5♥ 4♥ 3♥ 2♥ A♥ is simply the best hand"],
            ["Pair, [two pair](/learn/glossary/two-pair), three of a kind", "They spoil a hand. Any hand without a pair beats any hand with a pair"],
          ],
        },
      ],
    },
    {
      id: "compare",
      title: "How to compare hands",
      blocks: [
        {
          t: "p",
          text: "Hands are compared **from the highest card down**. First look at the highest card of each hand: whoever has the lower one wins. If they are equal, compare the next ones. That is why hands are named by their top card: a six, a seven, an eight.",
        },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: [
                { c: "8s", state: "dim" },
                { c: "4h", state: "dim" },
                { c: "3c", state: "dim" },
                { c: "2d", state: "dim" },
                { c: "As", state: "dim" },
              ],
              title: "Hand 1",
              note: "",
            },
            {
              cards: [
                { c: "7d", state: "win" },
                { c: "6c", state: "win" },
                { c: "5h", state: "win" },
                { c: "4s", state: "win" },
                { c: "3d", state: "win" },
              ],
              title: "Hand 2",
              note: "",
            },
          ],
          caption:
            "**7-6-5-4-3 wins.** A seven is lower than an eight, so there is no need to look further. The ace and deuce in the first hand don't help.",
        },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: [
                { c: "8h", state: "win" },
                { c: "6s", state: "win" },
                { c: "4c", state: "win" },
                { c: "2h", state: "win" },
                { c: "Ad", state: "win" },
              ],
              title: "Hand 1",
              note: "",
            },
            {
              cards: [
                { c: "8c", state: "dim" },
                { c: "6d", state: "dim" },
                { c: "5s", state: "dim" },
                { c: "2s", state: "dim" },
                { c: "Ac", state: "dim" },
              ],
              title: "Hand 2",
              note: "",
            },
          ],
          caption:
            "**8-6-4-2-A wins.** The eights and sixes are equal, so the third card decides: a four is lower than a five.",
        },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: [
                { c: "Ks", state: "win" },
                { c: "Qd", state: "win" },
                { c: "Jc", state: "win" },
                { c: "Th", state: "win" },
                { c: "9s", state: "win" },
              ],
              title: "Hand 1",
              note: "",
            },
            {
              cards: [
                { c: "4h", state: "dim" },
                { c: "4c", state: "dim" },
                { c: "3d", state: "dim" },
                { c: "2s", state: "dim" },
                { c: "Ah", state: "dim" },
              ],
              title: "Hand 2",
              note: "",
            },
          ],
          caption:
            "**K-Q-J-10-9 wins.** The worst hand without a pair still beats any hand with a pair. And the fact that in Hold'em this would be a straight means nothing in Razz.",
        },
        {
          t: "table",
          head: ["Hand", "What it is called", "How good it is"],
          rows: [
            ["5-4-3-2-A", "The wheel", "The best hand in the game"],
            ["6-4-3-2-A", "The best six", "Almost unbeatable"],
            ["7-4-3-2-A", "A smooth seven", "A strong hand: the cards under the seven are small"],
            ["7-6-5-4-3", "A rough seven", "Also a seven, but it loses to any seven with smaller cards"],
            [
              "8-x-x-x-x",
              "An eight: \"x\" is any four different cards below the eight",
              "A middling hand, often wins a heads-up pot",
            ],
            ["K-Q-J-10-9", "—", "The worst hand without a pair"],
          ],
        },
      ],
    },
    {
      id: "ante",
      title: "Ante and bring-in",
      blocks: [
        {
          t: "p",
          text: "Before the deal everyone posts an **ante**. When each player has three cards, the player with the **highest upcard** (the first upcard is called the [door card](/learn/glossary/door-card)) must make the first bet, the [bring-in](/learn/glossary/bring-in). It is the mirror image of stud: there the lowest card pays, here the highest. The king is the highest card and the ace the lowest, so a player showing an ace almost never pays the bring-in, only when every player shows an ace.",
        },
        {
          t: "p",
          text: "If the highest upcards are tied, suit decides: the player with the **higher suit** pays. The suit order is the same as in stud, from clubs up to spades:",
        },
        { t: "p", text: "{Kc} clubs < {Kd} diamonds < {Kh} hearts < {Ks} spades: pays the bring-in" },
        {
          t: "p",
          text: "The bring-in is smaller than a normal bet; instead of posting it, the player may [complete](/learn/glossary/complete): bet the full small bet straight away.",
        },
      ],
    },
    {
      id: "street-3",
      title: "Third street",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "Each player gets two cards face down and one face up. The bring-in opens the betting, and then it goes clockwise: fold, call the bring-in, complete to the small bet or raise.",
        },
        {
          t: "pokerTable",
          street: "Third street · limit 100/200",
          pot: "110",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "4,980", state: "active", cards: ["As", "3h", "5c"] },
            { pos: 3, name: "Anna", stack: "4,980", cards: ["xx", "xx", "Kd"] },
            { pos: 4, name: "Boris · bring-in", stack: "4,950", bet: "30", cards: ["xx", "xx", "Ks"] },
            { pos: 5, name: "Vika", stack: "4,980", cards: ["xx", "xx", "4h"] },
          ],
          caption:
            "Antes 20, bring-in 30. Two kings are showing: the K♦ for Anna and the K♠ for Boris. Spades are higher than diamonds, so Boris pays the bring-in. You have A-3-5, an excellent start.",
        },
      ],
    },
    {
      id: "street-4",
      title: "Fourth street",
      badge: "Round 2",
      blocks: [
        {
          t: "p",
          text: "Everyone gets one more upcard. Now the player with the **lowest showing hand** acts first, compared by the same rules as at [showdown](/learn/glossary/showdown). A pair showing is bad: it is worse than any two different cards. If the showing hands are equal, the player closest to the dealer's left acts first. There is no bring-in anymore, so checking is allowed.",
        },
        {
          t: "pokerTable",
          street: "Fourth street",
          pot: "380",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "4,880", cards: ["As", "3h", "5c", "8d"] },
            { pos: 3, name: "Anna", stack: "4,980", state: "folded", cards: [] },
            { pos: 4, name: "Boris", stack: "4,880", cards: ["xx", "xx", "Ks", "7c"] },
            { pos: 5, name: "Vika · acts first", stack: "4,880", state: "active", cards: ["xx", "xx", "4h", "6s"] },
          ],
          caption:
            "On [third street](/learn/glossary/third-street) Vika completed to 100, you and Boris called, and Anna folded: 80 in antes + 300 = 380. Showing: Vika 6-4, you 8-5, Boris K-7. The lowest is 6-4, so Vika speaks first.",
        },
      ],
    },
    {
      id: "street-5-7",
      title: "Fifth through seventh streets",
      toc: "Fifth to seventh",
      badge: "Rounds 3–5",
      blocks: [
        {
          t: "p",
          text: "On fifth and sixth streets one more upcard arrives each time, and the bet doubles: it is now the **big bet**. The upcards decide the order each time: the lowest showing hand speaks first. The seventh card comes **face down**, so whoever acted first on sixth street also acts first on seventh.",
        },
      ],
    },
    {
      id: "limits",
      title: "Betting limits",
      blocks: [
        {
          t: "p",
          text: "Razz is almost always played with **fixed bets**, like stud. The structure is written as two numbers, for example 100/200.",
        },
        {
          t: "table",
          head: ["Street", "Bet and raise size", "Example at 100/200"],
          rows: [
            ["Ante", "A small contribution from everyone before the deal", "20"],
            ["3rd", "Bring-in or the full small bet", "30 or 100"],
            ["4th", "Small bet, even if somebody shows a pair", "100"],
            ["5th, 6th, 7th", "Big bet", "200"],
          ],
        },
        {
          t: "p",
          text: "One bet and up to three raises per round; in many casinos, when two players are left, raising is unlimited (except in tournaments). In stud an [open pair](/learn/glossary/open-pair) on fourth street allows an immediate big bet, but not in Razz: a pair here makes a hand weaker, not stronger.",
        },
      ],
    },
    {
      id: "showdown",
      title: "Showdown",
      blocks: [
        {
          t: "p",
          text: "After the last round the remaining players turn up all seven cards. The player who made the last bet or raise shows first. Each player picks their five lowest different cards; the best low hand takes the whole pot, and equal hands split it.",
        },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: [
                { c: "As", state: "win" },
                { c: "3h", state: "win" },
                { c: "5c", state: "win" },
                { c: "8d", state: "dim" },
                { c: "2c", state: "win" },
                { c: "Qh", state: "dim" },
                { c: "7s", state: "win" },
              ],
              title: "You · 7-5-3-2-A",
              note: "",
              win: true,
            },
            {
              cards: [
                { c: "9d", state: "dim" },
                { c: "2s", state: "win" },
                { c: "4h", state: "win" },
                { c: "6s", state: "win" },
                { c: "4c", state: "dim" },
                { c: "3d", state: "win" },
                { c: "8h", state: "win" },
              ],
              title: "Vika · 8-6-4-3-2",
              note: "",
            },
          ],
          caption:
            "Cards in order: two face down, four face up, the last one face down. Your seven beats Vika's eight. Vika doesn't use her second four or the nine.",
        },
      ],
    },
    {
      id: "starting",
      title: "Starting hands",
      blocks: [
        {
          t: "p",
          text: "In Razz the first three cards decide a lot. A good start is **three different cards no higher than an eight**, preferably with an ace and no pair. The lower the highest of the three, the better.",
        },
        {
          t: "grid",
          items: [
            {
              title: "The best",
              cards: ["Ac", "2d", "3s"],
              text: "Three different cards five or lower, especially with an ace: you are already well on the way to a wheel.",
            },
            {
              title: "Good",
              cards: ["Ah", "4s", "7d"],
              text: "Three different cards seven or lower. With an eight on top, play more carefully.",
            },
            {
              title: "Fold these",
              cards: ["9c", "9d", "2s"],
              text: "A pair or a card above an eight: a good hand is too far away.",
            },
          ],
        },
      ],
    },
    {
      id: "strategy",
      title: "Beginner strategy",
      blocks: [
        {
          t: "p",
          text: "**Be strict at the start.** Most hands should be folded at once. Three different low cards are a reason to play; anything else usually isn't.",
        },
        {
          t: "p",
          text: "**Watch the upcards.** If the cards you need are already showing on your opponents' boards, you can't get them. Lots of high cards on your opponents' boards are good news for you: there are more low cards left in the deck.",
        },
        {
          t: "p",
          text: "**Attack the bring-in.** If everyone before you folded, your upcard is low, and everyone who acts after you, including the bring-in, shows high cards, complete the bet even with a weaker hand: opponents often fold, and you take the antes and the bring-in.",
        },
        {
          t: "p",
          text: "**Compare the upcards.** On fourth and fifth streets look at whose upcards are better. If you catch a pair or a king while your opponent shows three low cards, folding is often right.",
        },
        {
          t: "p",
          text: "**Dead cards.** You have A-2-4, and your opponents show three fives and two threes. Of the four fives one is left, of the four threes two: making a wheel is almost impossible, so your hand is weaker than it looks.",
        },
      ],
    },
    {
      id: "nuts",
      title: "The best hands and the lock",
      blocks: [
        {
          t: "p",
          text: "There aren't many top hands in Razz, and they are worth knowing by heart. After the wheel come the sixes, and only then the sevens. The comparison is the same: from the highest card down.",
        },
        {
          t: "table",
          head: ["Hand", "Why it ranks here"],
          rows: [
            ["5-4-3-2-A", "The wheel: it can't be better"],
            ["6-4-3-2-A", "The best six: the smallest cards beneath it"],
            ["6-5-3-2-A", "The second card is a five, not a four"],
            ["6-5-4-2-A", "The first two match, the third decides: a four is higher than a three"],
            ["6-5-4-3-A", "Three cards match, the fourth decides: a three is higher than a two"],
            ["6-5-4-3-2", "The worst six: a deuce is higher than an ace. That it is a straight doesn't matter"],
            ["7-4-3-2-A", "The best seven, which loses to any six"],
          ],
        },
        {
          t: "p",
          text: "A **lock** is when your hand is already better than anything your opponent can make, whatever their hole cards are. You can check it from their upcards. A player has only three hole cards, so their five-card hand must include at least two upcards, their two lowest different ones. The best they can hope for is those two cards plus an ace, a deuce and a three in the hole.",
        },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: [
                { c: "3h", state: "win" },
                { c: "Ac", state: "win" },
                { c: "2s", state: "win" },
                { c: "7c", state: "win" },
                { c: "5h", state: "win" },
                { c: "Qc", state: "dim" },
              ],
              title: "You",
              note: "Made 7-5-3-2-A",
            },
            {
              cards: ["xx", "xx", "8d", "6c", { c: "Ks", state: "dim" }, { c: "Kd", state: "dim" }],
              title: "Opponent",
              note: "At best 8-6-3-2-A",
            },
          ],
          caption:
            "**Sixth street, and you have the lock.** The opponent's kings are no use for a low hand, so it will certainly contain the eight and the six. Even if both hole cards and the last card turn out to be an ace, a deuce and a three, their 8-6-3-2-A loses to your seven. Raise on every street: you can no longer lose this hand.",
        },
      ],
    },
    {
      id: "history",
      title: "History",
      blocks: [
        {
          t: "p",
          text: "Razz is one of the old forms of poker. Games for the lowest hand, or [lowball](/learn/glossary/lowball), have been known since the early 20th century, and Razz is lowball played by the rules of Seven Card Stud. The first Razz tournament at the WSOP was held in 1971 and won by Jimmy Casella. Since then Razz has missed only two series: 1972, when the WSOP ran just two events, and 1976, when it was left off the schedule.",
        },
        {
          t: "p",
          text: "In the 1990s and early 2000s Razz lost popularity, but mixed games brought it back: it became the \"R\" in HORSE. After ESPN aired a WSOP Razz event in 2004, large online rooms added the game. In 2014 the WSOP held its first $10,000 [buy-in](/learn/glossary/buy-in) Razz event, the most expensive tournament in this game at the time. It is now held every year as the Razz Championship.",
        },
      ],
    },
    {
      id: "where",
      title: "Where it is played",
      blocks: [
        {
          t: "p",
          text: "**WSOP.** Razz is on the schedule every year, including the $10,000 Razz Championship. It is also one of the games in the $50,000 Poker Players Championship, the WSOP's flagship mixed-game event.",
        },
        {
          t: "p",
          text: "**Mixed games.** Razz is the \"R\" in HORSE (Hold'em, Omaha Hi-Lo, Razz, Stud, Stud Hi-Lo) and one of the games in 8-Game, a rotation of eight games where 2-7 Triple Draw, no-limit Hold'em and pot-limit Omaha are added to HORSE. On its own it is less common: it is mostly played by stud fans. In home games Razz shows up in dealer's choice, a format where players take turns picking the game for a hand or an orbit.",
        },
        {
          t: "p",
          text: "**Similar games.** **Stud hi-lo**: the pot is split between the high and low hands, and the low must be an eight or better. **2-7 lowball** counts differently: the ace is a high card, and straights and flushes count against you, so the best hand there is 7-5-4-3-2.",
        },
      ],
    },
    {
      id: "quiz",
      title: "Test yourself",
      blocks: [
        {
          t: "quizBanner",
          title: "Whose hand is lower?",
          text: "10 razz hands at showdown: find the lowest five-card hand.",
          href: "/learn/quiz/razz",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Do straights and flushes count in Razz?",
      a: "No. 5-4-3-2-A is the best hand even if all the cards are the same suit. Only the ranks of the cards and the absence of pairs matter.",
    },
    {
      q: "Is the ace always the lowest card?",
      a: "Yes. In Razz the ace is one, below the deuce. That is why an ace at the start is the best card, and a player showing an ace almost never pays the bring-in.",
    },
    {
      q: "Do you need an eight or better, as in hi-lo?",
      a: "No, there is no qualifier. The pot always goes to the lowest hand at the table, even if it is a nine or a king.",
    },
    {
      q: "Who pays the bring-in if two kings are showing?",
      a: "The player with the higher suit: spades are higher than hearts, hearts higher than diamonds, diamonds higher than clubs. The king of spades pays before everyone.",
    },
    {
      q: "What if you can't avoid a pair?",
      a: "Then your hand includes a pair: such a hand loses to any hand without a pair. Of two hands with a pair, the one with the lower pair wins, and one pair is better than two pair.",
    },
    {
      q: "Who acts first if the showing hands are equal?",
      a: "The player closest to the dealer's left. Suits are compared only for the bring-in.",
    },
    {
      q: "How many people can play?",
      a: "From two to eight. If all eight reach seventh street and there aren't enough cards, the last card is dealt as one community card, face up in the middle of the table.",
    },
    {
      q: "How is Razz different from Stud Hi-Lo?",
      a: "In Stud Hi-Lo the pot is split between the high and low hands, and the low must be an eight or better. In Razz only the low hand plays, with no qualifier, and it takes the whole pot.",
    },
  ],
  related: ["seven-card-stud", "stud-hi-lo", "2-7-triple-draw", "badugi"],
  tile: {
    text: "Stud in reverse: the lowest hand takes the pot. The ace is the best card, and straights and flushes don't count.",
    tone: "red",
    cards: ["Ac", "2d", "3s"],
    abbr: "R",
  },
  seo: {
    title: "Razz poker rules: how to play A-5 lowball",
    description:
      "Razz rules: the stud game where the lowest A-5 hand wins. Counting and comparing hands, the bring-in, streets, limits, starting hands and strategy.",
  },
} satisfies LearnPage;

export default page;
