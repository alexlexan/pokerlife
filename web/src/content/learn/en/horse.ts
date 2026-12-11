// Frame b-Sh7VYTwH (desktop) / oY48CORskH (mobile). Keep the structure identical to ru/horse.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "horse",
  title: "HORSE",
  h1: "HORSE: five games at one table",
  level: "advanced",
  minutes: 12,
  updated: "2026-12-11",
  lead: "HORSE isn't a single game but a mix of five fixed-limit forms of poker. The players stay at one table while the game changes in rotation: hold'em, Omaha hi-lo, razz, stud and stud hi-lo. It rewards all-rounders, not specialists.",
  sections: [
    {
      id: "quick",
      title: "The game in a minute",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "5", title: "Games in turn", text: "Each letter of the name is one game." },
            { value: "FL", title: "Fixed limit only", text: "All five games have fixed bet sizes." },
            { value: "↻", title: "The game changes", text: "After each orbit or each new level." },
            {
              value: "$50K",
              title: "WSOP, 2006–2009",
              text: "A $50,000 HORSE tournament. Since 2010 it has been the Poker Players Championship.",
            },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is HORSE?",
      blocks: [
        {
          t: "p",
          text: "The name is made up of the first letters of the five games. **H** is hold'em, **O** is Omaha hi-lo, **R** is razz, **S** is Seven Card Stud and **E** is stud hi-lo, from \"eight or better\" (meaning the low hand must be no higher than an eight). The games run in exactly that order, and after the last one the first begins again.",
        },
        {
          t: "p",
          text: "Two of the games are flop games: the players hold hidden cards and the community cards lie on the table. Three are stud games: everyone has their own cards, some face up, and there are no community cards. Two of the games split the pot between the high hand and the low hand, and in razz only the lowest hand wins.",
        },
      ],
    },
    {
      id: "why",
      title: "Why mixed games exist",
      blocks: [
        {
          t: "p",
          text: "A player can get by on one game; a mix tests everything at once: reading opponents, counting outs, discipline and the ability to adapt quickly. That is why high-stakes pros have long loved [mixed games](/learn/glossary/mixed-games): the famous Big Game in Las Vegas ran mixes.",
        },
        {
          t: "p",
          text: "Fixed limits make a mix fairer. You rarely lose a whole stack in one hand: bets are capped, so the result depends on hundreds of small decisions rather than one risky [all-in](/learn/glossary/all-in).",
        },
      ],
    },
    {
      id: "games",
      title: "The five games",
      blocks: [
        { t: "p", text: "Each game is worth knowing separately. Below is the gist of each and a link to the full rules." },
        {
          t: "grid",
          items: [
            {
              value: "H",
              title: "Hold'em · limit",
              cards: ["As", "Kh"],
              text: "Two hole cards and five community cards. The best five-card hand wins. [Rules →](/learn/texas-holdem)",
            },
            {
              value: "O",
              title: "Omaha hi-lo · limit",
              cards: ["As", "2d", "3c", "Kh"],
              text: "Four cards in your hand; you use exactly two of them plus three from the board. The high hand and the low hand split the pot. [Rules →](/learn/omaha-hi-lo)",
            },
            {
              value: "R",
              title: "Razz · limit",
              cards: ["5c", "4h", "3s", "2d", "Ac"],
              text: "Stud in reverse: the lowest hand wins. The best hand is 5-4-3-2-A. [Rules →](/learn/razz)",
            },
            {
              value: "S",
              title: "Seven Card Stud · limit",
              cards: ["Kc", "Kd", "7s"],
              text: "Seven cards each, four of them face up. There are no community cards and no [blinds](/learn/glossary/blinds). [Rules →](/learn/seven-card-stud)",
            },
            {
              value: "E",
              title: "Stud hi-lo · limit",
              cards: ["Ah", "2c", "3d"],
              text: "Stud where the pot is split in half. A low hand is five different cards, eight or lower. [Rules →](/learn/stud-hi-lo)",
            },
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "\"Eight or better\".",
          text: "In Omaha hi-lo and stud hi-lo a hand qualifies for low only if it has five cards of different ranks from ace to eight. Straights and flushes don't hurt it. If nobody has such a hand, the high hand takes the whole pot.",
        },
        { t: "h3", text: "The best hand in each game" },
        {
          t: "table",
          head: ["Game", "High hand", "Low hand"],
          rows: [
            ["H · Hold'em", "Royal flush", "—"],
            ["O · Omaha hi-lo", "Royal flush", "5-4-3-2-A"],
            ["R · Razz", "—", "5-4-3-2-A"],
            ["S · Stud", "Royal flush", "—"],
            ["E · Stud hi-lo", "Royal flush", "5-4-3-2-A"],
          ],
        },
      ],
    },
    {
      id: "rotation",
      title: "How the game changes",
      blocks: [
        {
          t: "p",
          text: "The games run in rotation, always in the same order. Each lasts the same length, so no game gets an advantage.",
        },
        {
          t: "grid",
          items: [
            { value: "H", title: "Hold'em", text: "a round of hands" },
            { value: "O", title: "Omaha hi-lo", text: "a round of hands" },
            { value: "R", title: "Razz", text: "the same number of hands" },
            { value: "S", title: "Stud", text: "the same number of hands" },
            { value: "E", title: "Stud hi-lo", text: "the same number of hands" },
          ],
        },
        { t: "p", text: "↻ After stud hi-lo it's back to hold'em, and so on until the game ends" },
        {
          t: "grid",
          items: [
            {
              title: "Live cash",
              text: "The game usually changes after a full orbit of the [button](/learn/glossary/button), so everyone has played from every position. In the stud games you play as many hands as there are players at the table.",
            },
            {
              title: "Online cash",
              text: "The game changes after a fixed number of hands, usually equal to the number of seats at the table. The number of hands left before the switch is shown in the table window.",
            },
            {
              title: "Tournaments",
              text: "Most often the game changes with the blind level. The exact rule is in the tournament structure sheet.",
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
          text: "In all five games the bets are fixed. There is a **small bet** for the early streets and a **big bet**, twice as large, for the later ones. At 20/40 you bet and raise in increments of exactly 20, and later exactly 40. Usually a bet and three or four raises are allowed per round, depending on the casino.",
        },
        {
          t: "table",
          head: ["Game", "Forced bets", "Small bet", "Big bet"],
          rows: [
            ["Hold'em", "Small and big blind", "Preflop, flop", "Turn, river"],
            ["Omaha hi-lo", "Small and big blind", "Preflop, flop", "Turn, river"],
            ["Razz", "Ante and bring-in", "3rd and 4th street", "5th, 6th and 7th street"],
            ["Stud", "Ante and bring-in", "3rd and 4th street", "5th, 6th and 7th street"],
            ["Stud hi-lo", "Ante and bring-in", "3rd and 4th street", "5th, 6th and 7th street"],
          ],
        },
        {
          t: "p",
          text: "An [ante](/learn/glossary/ante) is a small forced contribution every player puts in before the hand. The [bring-in](/learn/glossary/bring-in) is a forced bet in the stud games. In stud and stud hi-lo it is made by the player with the lowest [upcard](/learn/glossary/upcard-downcard), in razz by the one with the highest.",
        },
        {
          t: "p",
          text: "There is one exception, only in stud (high): if someone shows a pair on 4th [street](/learn/glossary/street), players may bet the big bet right away. In razz and stud hi-lo this rule usually doesn't apply.",
        },
      ],
    },
    {
      id: "practice",
      title: "At the table",
      blocks: [
        {
          t: "p",
          text: "**The button.** In the flop games the button moves as usual. The stud games don't need it: the order of action is set by the upcards. When hold'em comes round again, the button carries on from where it stopped.",
        },
        {
          t: "p",
          text: "**Blinds and antes.** When the game moves to stud the blinds disappear and everyone posts an ante. When it returns to hold'em the blinds are paid again. Keep an eye on the switch: it is easy to get a forced bet wrong.",
        },
        {
          t: "p",
          text: "**Who acts first.** In the flop games, the player to the left of the big blind [preflop](/learn/glossary/preflop) and to the left of the button after that. In stud and stud hi-lo, from 4th street the strongest upcards act first; in razz, the best hand for that game, meaning the lowest upcards.",
        },
        {
          t: "p",
          text: "**Eight seats.** HORSE is usually played with at most eight players: in stud everyone can get up to seven cards, and at a full table the deck would otherwise run out. If by 7th street there still aren't enough cards for everyone, the dealer turns one community card face up in the middle, and everyone still in the hand uses it.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "The sign on the table.",
          text: "In live games the dealer puts a sign with the name of the current game on the table. Glance at it before every hand: betting out of habit from the previous game is a common beginner mistake.",
        },
      ],
    },
    {
      id: "where",
      title: "Where it's played",
      blocks: [
        {
          t: "p",
          text: "HORSE is offered at the big online rooms, in cash games and tournaments, especially during large online series. Live, it is dealt in Las Vegas casinos and at major festivals. The main stage is the World Series of Poker.",
        },
        {
          t: "table",
          head: ["Year", "Event"],
          rows: [
            [
              "2006",
              "The [WSOP](/learn/glossary/wsop) held its first $50,000 HORSE tournament. Chip Reese won, beating Andy Bloch in a long heads-up match.",
            ],
            ["2007–2009", "The champions were Freddy Deeb, Scotty Nguyen and David Bach."],
            ["2008", "The winner's trophy was named after Chip Reese, who died at the end of 2007."],
            [
              "2010",
              "The $50,000 event became the Poker Players Championship, a mix of eight games. In 2015 there were ten games, and since 2021 there have been nine.",
            ],
            [
              "Today",
              "The WSOP schedule has separate HORSE tournaments: from $1,500 and a $10,000 championship up to a $25,000 high roller. In 2025 the high roller was won by Chad Eveslage, his fourth WSOP bracelet.",
            ],
          ],
        },
        {
          t: "p",
          text: "Similar mixes exist too. **HOSE** is HORSE without razz. **8-Game** adds 2-7 triple draw, no-limit hold'em and [pot-limit](/learn/glossary/nl-pl-fl) Omaha to the five games. In **dealer's choice** the players take turns choosing the game from a set list.",
        },
      ],
    },
    {
      id: "start",
      title: "Where to start",
      blocks: [
        {
          t: "p",
          text: "Learn the games in order, from the familiar to the new. That way each game builds on the one before.",
        },
        {
          t: "grid",
          items: [
            {
              value: "1",
              title: "Limit hold'em",
              text: "You already know the rules. Get used to fixed bets and to folding being cheap.",
            },
            {
              value: "2",
              title: "Stud and razz",
              text: "Learn to remember the open cards. Razz is simpler: you want the lowest hand.",
            },
            {
              value: "3",
              title: "Hi-lo games",
              text: "Omaha and stud hi-lo are the hardest. Look for hands that can take both halves of the pot.",
            },
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Tip.",
          text: "Start with low buy-in tournaments or micro-limit cash games, the tables with the smallest bets. In mixes weak players often sit out the games they don't know; your edge is that you know all five.",
        },
      ],
    },
    {
      id: "strategy",
      title: "Beginner strategy",
      blocks: [
        {
          t: "p",
          text: "Rules are half the job. Below are one or two key ideas for each game and a walkthrough of a hand where the pot is split.",
        },
        { t: "h3", text: "The key idea in each game" },
        {
          t: "grid",
          items: [
            {
              value: "H",
              title: "Hold'em · limit",
              text: "Play fewer hands than in no-limit, and with a strong hand bet and raise yourself: a fixed bet costs your opponent little, and they often pay it all the way to [showdown](/learn/glossary/showdown), so a strong hand earns more. It is hard to push a player out with a bluff in limit. With a draw (a hand that needs one more card to be made) don't go to the [river](/learn/glossary/river) if the pot odds (the size of the pot compared with the price of a call) don't justify it.",
            },
            {
              value: "O",
              title: "Omaha hi-lo · limit",
              text: "Look for hands that can win both halves of the pot. The best start is A-2 plus another low card, for example A-2-3-K. High-only hands such as K-Q-J-9 are often weaker than they look: even when they win, they frequently take only half the pot.",
            },
            {
              value: "R",
              title: "Razz · limit",
              text: "Enter the pot with three cards eight or lower and no pairs. Watch your opponents' upcards: if the low cards you need are already in other hands, your chances are lower.",
            },
            {
              value: "S",
              title: "Seven Card Stud · limit",
              text: "Your main strength at the start is big pairs. Check whether your cards are live: if you have a pair of queens and one of the two remaining queens is already showing in an opponent's hand, your chance of making a third is cut in half.",
            },
            {
              value: "E",
              title: "Stud hi-lo · limit",
              text: "As in Omaha hi-lo, the aim is to scoop the whole pot, not half. Three low cards with an ace, such as A-2-4, make an excellent start: both a low hand and a straight can grow from them.",
            },
          ],
        },
        { t: "h3", text: "A walkthrough: how the pot is split in Omaha hi-lo" },
        {
          t: "p",
          text: "The pot is 1,200 and two players reach showdown. A reminder: in Omaha everyone uses exactly two cards from the hand and exactly three from the board.",
        },
        {
          t: "cards",
          cards: ["Ac", "2h", "Js", "Td"],
          size: "sm",
          caption: "**Player A.** The ace and the deuce are the start of a low hand.",
        },
        {
          t: "cards",
          cards: ["Kd", "Kc", "Qh", "Qs"],
          size: "sm",
          caption: "**Player B.** A pair of kings and a pair of queens: a high-only hand.",
        },
        {
          t: "table",
          head: ["Board", "High", "Low", "Pot of 1,200"],
          rows: [
            [
              "{Ks} {7d} {5c} {3h} {9s}",
              "B: set of kings, three of a kind from the pair in the hand and a card from the board (K-K + K)",
              "A: 7-5-3-2-A (A-2 from the hand + 7-5-3 from the board)",
              "600 to player B, 600 to player A",
            ],
            [
              "{Ks} {7d} {5c} {9s} {Jh}",
              "B: set of kings",
              "None: the board has only two cards eight or lower (7 and 5), and you need three",
              "All 1,200 to player B",
            ],
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Takeaway.",
          text: "With the same hole cards, player A took half the pot in the first hand and nothing in the second. A low hand doesn't always appear, so A-2 with no chance of a high hand is only half a hand. The best starts give you a chance at both parts of the pot.",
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
      q: "What do the letters H-O-R-S-E stand for?",
      a: "Hold'em, Omaha hi-lo, razz, Seven Card Stud and stud hi-lo (eight or better). The order of the letters is also the order of the games at the table.",
    },
    {
      q: "Do I need to know all five games well?",
      a: "You must know the rules, or you will lose money on mistakes. You don't have to be strong in every game: almost all of your opponents have weak spots.",
    },
    {
      q: "Why is there no no-limit in HORSE?",
      a: "Limit levels the games and lowers the risk. You rarely lose a whole stack in a single hand, since bets are capped, and skill shows over the long run.",
    },
    {
      q: "How often does the game change?",
      a: "In live cash games, usually after an orbit of the button; online, after a set number of hands; in tournaments, most often with every level. Each table shows its rule in the table info.",
    },
    {
      q: "What does \"eight or better\" mean?",
      a: "In the hi-lo games the low hand must be made of five different cards, eight or lower. For example, 8-6-4-2-A qualifies and 9-5-4-3-2 doesn't.",
    },
    {
      q: "How is HORSE different from 8-Game?",
      a: "8-Game adds 2-7 triple draw, no-limit hold'em and pot-limit Omaha to the five HORSE games. So it also has no-limit games, where you can bet your whole stack.",
    },
    {
      q: "Can one player win the whole pot in a hi-lo game?",
      a: "Yes. If they have the best high hand and the best low hand, or nobody has a low. This is called a [scoop](/learn/glossary/scoop), and it is the reason to play hands that are strong both ways.",
    },
  ],
  related: ["8-game", "stud-hi-lo", "razz", "omaha-hi-lo"],
  tile: {
    text: "Five fixed-limit games in rotation: hold'em, Omaha hi-lo, razz, stud and stud hi-lo.",
    tone: "brown",
    cards: ["5c", "4h", "3s"],
    abbr: "H",
  },
  seo: {
    title: "HORSE poker rules: the five-game mix",
    description:
      "What HORSE is: Hold'em, Omaha Hi-Lo, Razz, Stud and Stud Hi-Lo in rotation. How the games change, fixed-limit betting and where to start.",
  },
} satisfies LearnPage;

export default page;
