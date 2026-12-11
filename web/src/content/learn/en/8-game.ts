// Frame VYSLGMXU6u (desktop) / JNsQHu0VxH (mobile). Keep the structure identical to ru/8-game.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "8-game",
  title: "8-Game",
  h1: "8-Game: eight games in one session",
  level: "advanced",
  minutes: 14,
  updated: "2026-12-11",
  lead: "8-Game is the fullest of the popular mixes. To the five HORSE games it adds 2-7 Triple Draw, no-limit Hold'em and [pot-limit](/learn/glossary/nl-pl-fl) Omaha. The games rotate, and the betting structure changes with them: from careful fixed limit to stacking off in one hand.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "8", title: "Games in turn", text: "Flop games, stud games and one draw game." },
            {
              value: "6+2",
              title: "Limit and no-limit games",
              text: "Six fixed-limit games, plus NL (no-limit) and PL (pot-limit).",
            },
            { value: "↻", title: "The game changes", text: "After each orbit or each new level." },
            { value: "$50K", title: "Players Championship", text: "The main mixed-games event at the [WSOP](/learn/glossary/wsop) since 2010." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is 8-Game?",
      blocks: [
        {
          t: "p",
          text: "It is a mix of eight forms of poker at one table. It includes all the HORSE games, one draw game and two games without a fixed limit (NL and PL), where you can bet a lot at once. The games most often run in this order: **2-7 Triple Draw, limit Hold'em, Omaha Hi-Lo, Razz, Stud, Stud Hi-Lo, no-limit Hold'em, pot-limit Omaha**. That is how the WSOP deals them; elsewhere the order may differ a little. The WSOP's main mixed-games event, the Poker Players Championship, has been played in nine games since 2021: no-limit 2-7 Single Draw was added to the eight (the same lowball game, but with one draw instead of three).",
        },
        {
          t: "p",
          text: "The mix has all the main families of poker. In the **flop** games the community cards lie on the table. In the **stud** games everyone has their own cards, some face up. In the **draw** game all the cards are hidden and you can draw new ones. There are games for the high hand, for the low hand and with a split pot.",
        },
      ],
    },
    {
      id: "why",
      title: "Why mixed games exist",
      blocks: [
        {
          t: "p",
          text: "A player can get by on one game; a mix tests the whole set of skills: reading opponents, counting [outs](/learn/glossary/outs), playing for low, managing your [stack](/learn/glossary/stack). And switching between limit and no-limit adds one more skill: shifting gears and adjusting how much you risk.",
        },
        {
          t: "p",
          text: "That is why high-stakes pros love 8-Game. Winning it is regarded as the mark of a truly versatile player.",
        },
      ],
    },
    {
      id: "games",
      title: "The eight games",
      blocks: [
        {
          t: "p",
          text: "Below is each game in a line, with a link to the full rules. The games are listed in the usual order of rotation.",
        },
        {
          t: "grid",
          items: [
            {
              value: "2-7",
              title: "2-7 Triple Draw · limit",
              cards: ["7c", "5d", "4s", "3h", "2c"],
              text: "Five hidden cards and three draws. The weakest hand wins. The ace is always high, and [straights](/learn/glossary/straight) and [flushes](/learn/glossary/flush) hurt you. [Rules →](/learn/2-7-triple-draw)",
            },
            {
              value: "H",
              title: "Limit Hold'em · limit",
              cards: ["As", "Kh"],
              text: "The familiar Hold'em, but with fixed bets. [Rules →](/learn/texas-holdem)",
            },
            {
              value: "O8",
              title: "Omaha Hi-Lo · limit",
              cards: ["As", "2d", "3c", "Kh"],
              text: "Four cards in your hand, exactly two of them in play. The high hand and the low hand split the pot. [Rules →](/learn/omaha-hi-lo)",
            },
            {
              value: "R",
              title: "Razz · limit",
              cards: ["5c", "4h", "3s", "2d", "Ac"],
              text: "Stud for the lowest hand. The best hand is 5-4-3-2-A. [Rules →](/learn/razz)",
            },
            {
              value: "S",
              title: "Seven Card Stud · limit",
              cards: ["Kc", "Kd", "7s"],
              text: "Seven cards each, four face up. No community cards and no [blinds](/learn/glossary/blinds). [Rules →](/learn/seven-card-stud)",
            },
            {
              value: "S8",
              title: "Stud hi-lo · limit",
              cards: ["Ah", "2c", "3d"],
              text: "Stud with a split pot. A low hand is five different cards, eight or lower. [Rules →](/learn/stud-hi-lo)",
            },
            {
              value: "NL",
              title: "No-limit Hold'em · no-limit",
              cards: ["Qs", "Qh"],
              text: "The best-known form of poker. You can bet any amount, up to your whole stack. [Rules →](/learn/texas-holdem)",
            },
            {
              value: "PL",
              title: "Pot-limit Omaha · pot-limit",
              cards: ["As", "Ah", "Ks", "Jh"],
              text: "Four cards, exactly two in play. A bet can't exceed the pot. It is played for the high hand only. [Rules →](/learn/omaha)",
            },
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Two different kinds of low hand.",
          text: "In Razz and the hi-lo games the ace is a low card, and straights and flushes don't count. In 2-7 it is the other way round: the ace is always high, and a straight or flush ruins your hand. That is why the best hand there is 7-5-4-3-2 of mixed suits.",
        },
        { t: "h3", text: "How a hand of 2-7 Triple Draw plays" },
        {
          t: "p",
          text: "This is the only draw game in the mix, so here is a short run-through of a hand. Two players post the small and big blinds, and everyone gets **five hidden cards**. There are no community cards.",
        },
        {
          t: "p",
          text: "A hand has **four betting rounds and three draws**. The first round comes right after the deal, started by the player to the left of the big blind. Then comes a draw: everyone still in the hand discards **from 0 to 5 cards** and receives the same number of new ones from the deck. After each of the three draws there is a new betting round, started by the first remaining player to the left of the [button](/learn/glossary/button) (usually the small blind). The button draws last and sees how many cards the others took. The first two rounds use the small bet, the last two the big bet.",
        },
      ],
    },
    {
      id: "rotation",
      title: "How the game changes",
      blocks: [
        {
          t: "p",
          text: "The games run in rotation, always in the same order, and each lasts the same length. The dashed ones are the games without a fixed limit (NL and PL).",
        },
        {
          t: "grid",
          items: [
            { value: "2-7", title: "Triple draw", text: "limit" },
            { value: "H", title: "Hold'em", text: "limit" },
            { value: "O8", title: "Omaha Hi-Lo", text: "limit" },
            { value: "R", title: "Razz", text: "limit" },
            { value: "S", title: "Stud", text: "limit" },
            { value: "S8", title: "Stud hi-lo", text: "limit" },
            { value: "NL", title: "Hold'em", text: "no-limit" },
            { value: "PL", title: "Omaha", text: "pot-limit" },
          ],
        },
        { t: "p", text: "↻ After pot-limit Omaha it's back to 2-7 Triple Draw, and so on until the game ends" },
        {
          t: "grid",
          items: [
            {
              title: "Live cash",
              text: "The game usually changes after a full orbit of the button. In the stud games you play as many hands as there are players at the table.",
            },
            {
              title: "Online cash",
              text: "The game changes after a fixed number of hands, usually equal to the number of seats at the table. The number of hands left before the switch is shown in the table window.",
            },
            {
              title: "Tournaments",
              text: "Most often the game changes with the level. The exact rule is in the tournament structure sheet.",
            },
          ],
        },
      ],
    },
    {
      id: "betting",
      title: "Betting structure",
      blocks: [
        {
          t: "p",
          text: "Six of the eight games are fixed-limit: a small bet on the early [streets](/learn/glossary/street) and a big bet, twice as large, on the later ones. No-limit Hold'em and pot-limit Omaha are played with blinds, and there the size of a bet is capped only by your stack or the pot.",
        },
        {
          t: "table",
          head: ["Game", "Structure", "Forced bets", "Pot"],
          rows: [
            [
              "2-7 Triple Draw",
              "Limit: the small bet in the first two rounds, the big bet in the last two",
              "Blinds",
              "Low hand",
            ],
            ["Limit Hold'em", "Limit", "Blinds", "High hand"],
            ["Omaha Hi-Lo", "Limit", "Blinds", "Split in half"],
            ["Razz", "Limit", "Ante and bring-in", "Low hand"],
            ["Stud", "Limit", "Ante and bring-in", "High hand"],
            ["Stud hi-lo", "Limit", "Ante and bring-in", "Split in half"],
            ["No-limit Hold'em", "No-limit", "Blinds", "High hand"],
            ["Pot-limit Omaha", "Pot-limit", "Blinds", "High hand"],
          ],
        },
        {
          t: "p",
          text: "**Pot-limit** means a bet can be as large as the pot. When you raise, work it out like this: first you call your opponent's bet, then you can add as much as is then in the pot.",
        },
        {
          t: "p",
          text: "**Example.** The pot is 100 and your opponent bets 50. You call 50, the pot becomes 200, and you add another 200. The maximum raise is **to 250**: 50 to call plus 200 on top.",
        },
      ],
    },
    {
      id: "practice",
      title: "At the table",
      blocks: [
        {
          t: "p",
          text: "**The button.** The flop games and 2-7 Triple Draw use it. The stud games don't need one: the order of action is set by the [upcards](/learn/glossary/upcard-downcard). When the stud games end, the button carries on from where it stopped.",
        },
        {
          t: "p",
          text: "**Blinds and antes.** Five of the games use blinds; the three stud games use an [ante](/learn/glossary/ante) and a [bring-in](/learn/glossary/bring-in). In a tournament's level schedule each group of games has its own figures: limits, blinds for NL and PL, antes for the stud games.",
        },
        {
          t: "p",
          text: "**A change of pace.** After six fixed-limit games your stack drains slowly. In no-limit Hold'em and pot-limit Omaha you can lose your whole stack in a single hand. Don't carry the limit habit of \"call, it's cheap\" into those rounds.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Watch the sign.",
          text: "The dealer puts a sign with the current game on the table, and online its name is shown in the corner of the table. Before each hand check what you are playing and what the limit is.",
        },
      ],
    },
    {
      id: "where",
      title: "Where it's played",
      blocks: [
        {
          t: "p",
          text: "8-Game is offered in cash games and tournaments at big online rooms, and live in Las Vegas casinos and at major festivals. The main event is the **$50,000 Poker Players Championship** at the World Series of Poker.",
        },
        {
          t: "table",
          head: ["Year", "Event"],
          rows: [
            ["2006", "The WSOP introduced a $50,000 HORSE tournament. Chip Reese was the first champion."],
            [
              "2010",
              "The event was renamed the Poker Players Championship and switched to a mix of eight games. Michael Mizrachi won, and Russia's Vladimir Shchemelev finished second.",
            ],
            [
              "2011",
              "Brian Rast beat Phil Hellmuth [heads-up](/learn/glossary/heads-up). Rast later won the title twice more, in 2016 and 2023.",
            ],
            ["2012, 2018", "Mizrachi won twice more and became a three-time champion."],
            [
              "2015",
              "The only year the mix grew to ten games, with Badugi and no-limit 2-7 Single Draw added. Mike Gorodinsky won, and a year later the event went back to eight games.",
            ],
            ["2021, 2022", "Dan Cates won twice in a row, which nobody had done before him."],
            ["2024", "Daniel Negreanu became champion."],
            ["2025", "Mizrachi won for the fourth time; nobody has more titles."],
            [
              "2026",
              "Benny Glaser beat Josh Arieh heads-up and took his ninth career bracelet (a bracelet is the prize for winning a WSOP event).",
            ],
            [
              "Today",
              "The winner receives a bracelet and the Chip Reese trophy. Since 2021 the mix has had nine games: no-limit 2-7 Single Draw has been added to the eight (one draw instead of three). Classic 8-Game remains the core of the event.",
            ],
          ],
        },
        {
          t: "p",
          text: "Besides the main event, the WSOP schedule has mixed-game tournaments with lower buy-ins. It is a good way to try the mix in a live game.",
        },
      ],
    },
    {
      id: "others",
      title: "Other mixes",
      blocks: [
        {
          t: "grid",
          items: [
            {
              value: "5",
              title: "HORSE",
              text: "Five fixed-limit games: Hold'em, Omaha Hi-Lo, Razz, Stud, Stud Hi-Lo.",
            },
            { value: "4", title: "HOSE", text: "The same as HORSE, only without Razz." },
            { value: "?", title: "Dealer's choice", text: "The players take turns choosing the game from a set list." },
          ],
        },
        {
          t: "p",
          text: "There are also mixes of nine or ten games: to the eight they add, for example, Badugi (a lowball draw game with four cards of different suits) or other draw games. The make-up of such mixes depends on the organizer.",
        },
      ],
    },
    {
      id: "start",
      title: "Where to start",
      blocks: [
        { t: "p", text: "Move from the familiar to the new. Each step builds on the one before." },
        {
          t: "grid",
          items: [
            {
              value: "1",
              title: "Hold'em and PLO",
              text: "You already know no-limit Hold'em. Limit Hold'em and PLO (pot-limit Omaha) are easier to learn than the rest, but they have their own subtleties too.",
            },
            {
              value: "2",
              title: "Stud, Razz, hi-lo",
              text: "Stud is the foundation. Then Razz, then Omaha and Stud Hi-Lo with their split pots.",
            },
            {
              value: "3",
              title: "2-7 Triple Draw",
              text: "The most unfamiliar game in the mix. First learn which hands are strong in it.",
            },
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Tip.",
          text: "If you already play HORSE, you only have 2-7 Triple Draw and pot-limit Omaha left to learn. Many opponents in mixes are clearly weaker in one or two games: look for them in your strong rounds.",
        },
      ],
    },
    {
      id: "strategy",
      title: "Beginner strategy",
      blocks: [
        {
          t: "p",
          text: "Knowing the rules of eight games is only the start. Here is what helps you avoid losing money in a mix from your first sessions.",
        },
        { t: "h3", text: "Mix strategy" },
        {
          t: "grid",
          items: [
            {
              value: "1",
              title: "Find your weak game",
              text: "Be honest about which game is your worst and study it first. Until you've caught up, play few hands in it and avoid risky calls.",
            },
            {
              value: "2",
              title: "Shift gears",
              text: "After six fixed-limit games come no-limit and pot-limit. Here, watch stack sizes: one mistake can now cost you a whole stack, not just a bet.",
            },
            {
              value: "3",
              title: "Recalibrate hand strength",
              text: "The ace is the best card in Hold'em and the worst in 2-7, and in Razz it is the best low card. Before each hand, recall which hands are strong right now.",
            },
            {
              value: "4",
              title: "Note who is weak where",
              text: "Note who struggles in which game: who pays off too much in hi-lo, who folds too often in Razz. In those rounds play more actively against them. Your best game isn't always your most profitable one: the money often comes from the game where the table is weakest.",
            },
            {
              value: "5",
              title: "No tricks in your strong game",
              text: "In your best game don't get fancy. With a strong hand just bet and raise: weak opponents will pay you off anyway.",
            },
            {
              value: "6",
              title: "Keep a bankroll cushion",
              text: "In a mix results swing a lot: eight games, split pots, big-bet rounds where your whole stack is at stake. Choose limits where one session is a small part of your bankroll.",
            },
          ],
        },
        {
          t: "p",
          text: "**Avoid the strong players.** Don't tangle with the best players at the table unnecessarily: it is more profitable to play against those who make more mistakes. **Mind your table image.** Opponents remember your play: after a long quiet spell your bet looks strong, and after a run of aggressive hands you will get paid more readily.",
        },
        { t: "h3", text: "A walkthrough: which hand is better in 2-7" },
        { t: "p", text: "In 2-7 Triple Draw two hands are shown down after three draws. Neither has a pair, a straight or a flush." },
        {
          t: "cards",
          cards: ["8s", "6d", "4c", "3h", "2s"],
          size: "sm",
          caption: "**Hand A wins.** 8-6-4-3-2",
        },
        { t: "cards", cards: ["8h", "7c", "4s", "3s", "2c"], size: "sm", caption: "**Hand B.** 8-7-4-3-2" },
        {
          t: "p",
          text: "Hands are compared from the highest card down. Both have an eight, so it's a tie and we look further. The second card: a six against a seven. The six is lower, so hand A takes the pot.",
        },
        {
          t: "table",
          head: ["Trap", "Hand", "Why it's bad"],
          rows: [
            [
              "Straight",
              "{7s} {6c} {5h} {4h} {3c}",
              "The cards are small, but it is a straight. It loses to both hand A and hand B.",
            ],
            [
              "Flush",
              "{7d} {5d} {4d} {3d} {2d}",
              "The best ranks in the game, but all the same suit: that's a flush. It loses to both as well.",
            ],
            [
              "Ace",
              "{Ac} {8d} {6s} {5s} {2h}",
              "The ace here is a high card, not a low one. This is an [ace-high hand](/learn/glossary/high-card), and it is worse even than 8-7-4-3-2.",
            ],
          ],
        },
      ],
    },
    {
      id: "quiz",
      title: "Test yourself",
      blocks: [{ t: "quizBanner" }],
    },
  ],
  faq: [
    {
      q: "Which games are in 8-Game?",
      a: "2-7 Triple Draw, limit Hold'em, Omaha Hi-Lo, Razz, Seven Card Stud, Stud Hi-Lo, no-limit Hold'em and pot-limit Omaha.",
    },
    {
      q: "How is 8-Game different from HORSE?",
      a: "HORSE has five games, all fixed-limit. 8-Game adds 2-7 Triple Draw, no-limit Hold'em and pot-limit Omaha, so here you can face bets for your whole stack.",
    },
    {
      q: "Is the order of the games always the same?",
      a: "No. The order in this article is the most common one, the way the WSOP plays it. A given table's order is stated in its description or rules.",
    },
    {
      q: "How often does the game change?",
      a: "In live cash games, usually after an orbit of the button; online, after a set number of hands; in tournaments, most often with every level.",
    },
    {
      q: "Which game is hardest for a beginner?",
      a: "Usually 2-7 Triple Draw: its hand rankings are unfamiliar. Second come the hi-lo games, where you have to think about two halves of the pot at once.",
    },
    {
      q: "Why is 7-5-4-3-2 the best hand in 2-7?",
      a: "In this game the ace is always high, and a straight or flush counts as a made hand and ruins yours. The lowest five cards that don't form a straight are seven, five, four, three and deuce of mixed suits.",
    },
    {
      q: "Where can I play 8-Game?",
      a: "The big online rooms have cash tables and tournaments, especially during online series. Live, it is in Las Vegas casinos and at the WSOP.",
    },
  ],
  related: ["horse", "2-7-triple-draw", "dealers-choice", "big-bet-mix"],
  tile: {
    text: "Eight games in rotation: from careful fixed limit to all-in pots.",
    tone: "brown",
    cards: ["7c", "5d", "4s", "3h", "2c"],
    abbr: "8",
  },
  seo: {
    title: "8-Game poker rules: the eight-game mix",
    description:
      "8-Game rules: the eight games in the mix and their order, limit, no-limit and pot-limit at one table, and how a beginner can prepare.",
  },
} satisfies LearnPage;

export default page;
