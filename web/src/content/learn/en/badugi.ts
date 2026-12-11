// Frame zs-SmbLNBI (desktop) / S-q5LYiwjG (mobile). Keep the structure identical to ru/badugi.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "badugi",
  title: "Badugi",
  h1: "Badugi: four cards, four suits",
  level: "intermediate",
  minutes: 14,
  updated: "2026-12-11",
  prereq: "It helps to know 2-7 Triple Draw",
  lead: "Badugi is the most unusual of the popular poker games. You hold only four cards, there are no hands like a [flush](/learn/glossary/flush) or a [full house](/learn/glossary/full-house), and the winner is the lowest hand in which all suits and all ranks are different. Three draws and four betting rounds, as in 2-7 Triple Draw.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "4", title: "Cards in hand", text: "All face down, no community cards." },
            { value: "3", title: "Draws", text: "Three times you can replace any of your cards." },
            { value: "A-4", title: "The best hand", text: "A-2-3-4 of four different suits." },
            { value: "A", title: "The ace is low", text: "There are no straights, and the ace is the smallest card." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Badugi?",
      blocks: [
        {
          t: "p",
          text: "The goal is to make **four cards of four different suits and four different ranks**. Such a hand is called a \"badugi\". Among badugis the one with the lower cards is better: the ace is always low here, so the perfect hand is A-2-3-4 in spades, hearts, diamonds and clubs.",
        },
        {
          t: "p",
          text: "If two cards share a suit or a rank, one of them \"doesn't play\", and the hand becomes a three-card hand or less, which loses to any badugi. There are no straights or flushes in Badugi at all: the sequence A-2-3-4 isn't penalized in any way.",
        },
        {
          t: "p",
          text: "The game came from Asia, by the most common account from Korea. Apparently that is where the name comes from: the Korean word \"baduk\" means a black-and-white pattern (and also the game of Go), and \"badugi\" is a common nickname for a black-and-white spotted dog. From two to six people play.",
        },
      ],
    },
    {
      id: "blinds",
      title: "Blinds and the deal",
      blocks: [
        {
          t: "p",
          text: "The table is set up as in Hold'em: a [button](/learn/glossary/button), a **small blind** and a **big blind**. The button is the token of the nominal dealer: after every hand it passes to the next player clockwise and sets the order of action. The two players to the left of the button post [forced bets](/learn/glossary/forced-bet) before the deal: the small [blind](/learn/glossary/blinds) is half the small bet, the big blind is the whole small bet. That way there is already something in the pot to play for. Each player gets four cards face down. The player to the left of the big blind acts first.",
        },
        {
          t: "pokerTable",
          street: "First round · limit 100/200",
          pot: "450",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "4,800", bet: "200", marker: "BB", state: "active", cards: ["Ac", "4h", "9h", "6d"] },
            { pos: 2, name: "Anna", stack: "5,000", state: "folded", cards: [] },
            { pos: 3, name: "Vika", stack: "5,000", state: "folded", cards: [] },
            { pos: 4, name: "Boris", stack: "4,800", bet: "200", cards: ["xx", "xx", "xx", "xx"] },
            { pos: 5, name: "Gleb", stack: "5,000", marker: "D", state: "folded", cards: [] },
            { pos: 6, name: "Dasha", stack: "4,950", bet: "50", marker: "SB", state: "folded", cards: [] },
          ],
          caption:
            "Blinds 50/100. Anna and Vika folded, Boris raised to 200, Gleb on the button and Dasha in the small blind folded, and you called in the big blind. You have two hearts, so for now it is a three-card hand, 6-4-A.",
        },
      ],
    },
    {
      id: "draws",
      title: "Draws and betting rounds",
      blocks: [
        {
          t: "p",
          text: "Four betting rounds with three draws between them. At a draw a player discards from zero to four cards face down and receives the same number of new ones. Drawing no cards is called **standing pat**.",
        },
      ],
    },
    {
      id: "round-1",
      title: "Before the first draw",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "Betting on the cards that were dealt, with small bets. The player to the left of the big blind acts first.",
        },
      ],
    },
    {
      id: "draw-1",
      title: "The first draw",
      badge: "Draw 1 · Round 2",
      blocks: [
        {
          t: "p",
          text: "Players draw in turn, starting with the first remaining player to the left of the button; the button draws last. After the draw comes a round of small bets. From now on the first player to the left of the button always acts first.",
        },
        {
          t: "cards",
          cards: ["Ac", "4h", { c: "9h", state: "dim" }, "6d"],
          caption: "Two hearts: you discard the higher one, the 9♥. You are left with 6-4-A of three suits.",
        },
        {
          t: "cards",
          cards: ["Ac", "4h", { c: "3s", state: "win" }, "6d"],
          caption:
            "You get the 3♠: the right suit and a new rank. You have a badugi, 6-4-3-A. You took one card. The new card is highlighted, the dimmed one is discarded.",
        },
      ],
    },
    {
      id: "draw-2",
      title: "The second draw",
      badge: "Draw 2 · Round 3",
      blocks: [
        {
          t: "p",
          text: "Another draw in the same order and a betting round. From here the bets are **big**, twice the small ones.",
        },
      ],
    },
    {
      id: "draw-3",
      title: "The third draw",
      badge: "Draw 3 · Round 4",
      blocks: [
        {
          t: "p",
          text: "The last draw, then a final round of big bets and the [showdown](/learn/glossary/showdown). If all opponents folded earlier, the player left takes the pot without showing.",
        },
      ],
    },
    {
      id: "limits",
      title: "Betting limits",
      blocks: [
        {
          t: "p",
          text: "Badugi is most often played with **fixed bets**. The small blind is usually half the small bet and the big blind is the whole small bet. Pot-limit is occasionally seen.",
        },
        {
          t: "table",
          head: ["Round", "When", "Bet and raise", "At 100/200"],
          rows: [
            ["1", "After the deal, before the draws", "Small", "100"],
            ["2", "After the first draw", "Small", "100"],
            ["3", "After the second draw", "Big", "200"],
            ["4", "After the third draw", "Big", "200"],
          ],
        },
        { t: "p", text: "Usually one bet and three raises are allowed per round." },
      ],
    },
    {
      id: "hands",
      title: "Hand rankings",
      blocks: [
        {
          t: "p",
          text: "What matters most is **how many cards play**. First count the cards left after removing the matches, and only then look at the ranks.",
        },
        {
          t: "table",
          head: ["Rank", "Hand", "What it is", "The best one"],
          rows: [
            ["1", "Badugi", "Four cards: all suits and all ranks different", "A-2-3-4"],
            ["2", "Three-card hand", "Three cards play, one is dead", "A-2-3"],
            ["3", "Two-card hand", "Two cards play", "A-2"],
            ["4", "One-card hand", "All four of one suit or one rank ([quads](/learn/glossary/quads))", "A"],
          ],
        },
        {
          t: "p",
          text: "**Remember.** The weakest badugi, K-Q-J-10 of different suits, still beats the best three-card hand, A-2-3. The number of cards matters more than their rank.",
        },
      ],
    },
    {
      id: "remove",
      title: "Which cards don't play",
      blocks: [
        {
          t: "p",
          text: "If two cards share a suit or a rank, one of them doesn't play. Drop whichever card leaves the better hand, usually the higher one. Here are four typical cases.",
        },
        {
          t: "cards",
          cards: [{ c: "As", state: "win" }, { c: "2h", state: "win" }, { c: "3h", state: "dim" }, { c: "8d", state: "win" }],
          caption: "**Two cards of one suit.** Two hearts: the 3♥ doesn't play and the 2♥ stays, as it is lower. The hand is the three-card 8-2-A.",
        },
        {
          t: "cards",
          cards: [{ c: "Ks", state: "win" }, { c: "6d", state: "win" }, { c: "6h", state: "dim" }, { c: "4c", state: "win" }],
          caption: "**A pair.** Two sixes: only one plays. The hand is the three-card K-6-4.",
        },
        {
          t: "cards",
          cards: [{ c: "2s", state: "win" }, { c: "4s", state: "dim" }, { c: "3h", state: "win" }, { c: "3d", state: "dim" }],
          caption: "**Two matches at once.** Two spades and two threes. We remove the 4♠ and one three, leaving the two-card 3-2.",
        },
        {
          t: "cards",
          cards: [{ c: "Kc", state: "dim" }, { c: "8c", state: "dim" }, { c: "5c", state: "dim" }, { c: "2c", state: "win" }],
          caption: "**All of one suit.** Four clubs: one card plays, the lowest. The worst kind of hand, a one-card deuce.",
        },
      ],
    },
    {
      id: "compare",
      title: "How to compare hands",
      blocks: [
        {
          t: "p",
          text: "First compare the **number of playing cards**: a badugi beats a three-card hand, and a three-card hand beats a two-card hand. If the number is the same, compare the **highest cards**: the lower one wins. If they are equal, look at the next one, and so on to the end.",
        },
        { t: "p", text: "**Example 1. Four cards against three**" },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: [
                { c: "Ks", state: "win" },
                { c: "Qh", state: "win" },
                { c: "Jd", state: "win" },
                { c: "Tc", state: "win" },
              ],
              title: "You",
              note: "king-high badugi · Win",
              win: true,
            },
            {
              cards: ["As", "2h", "3d", { c: "5d", state: "dim" }],
              title: "Anna",
              note: "three-card 3-2-A · Loss",
            },
          ],
          caption:
            "Anna has two diamonds, so the five doesn't play. Four cards beat three: your hand wins, even though all your cards are higher.",
        },
        { t: "p", text: "**Example 2. Badugi against badugi**" },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: [
                { c: "8s", state: "win" },
                { c: "5h", state: "win" },
                { c: "3d", state: "win" },
                { c: "2c", state: "win" },
              ],
              title: "Boris",
              note: "eight-high badugi · Win",
              win: true,
            },
            { cards: ["9c", "4d", "3h", "As"], title: "Vika", note: "nine-high badugi · Loss" },
          ],
          caption:
            "Both hands are badugis. Boris's highest card is an eight, Vika's a nine. The eight is lower, so Boris wins, even though Vika has an ace.",
        },
        { t: "p", text: "**Example 3. The highest cards are equal**" },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            { cards: ["7c", "6d", "3h", "2s"], title: "Gleb", note: "7-6-3-2 · Loss" },
            {
              cards: [
                { c: "7d", state: "win" },
                { c: "5s", state: "win" },
                { c: "4h", state: "win" },
                { c: "3c", state: "win" },
              ],
              title: "Dasha",
              note: "7-5-4-3 · Win",
              win: true,
            },
          ],
          caption: "The sevens are equal, then a six against a five. The five is lower, so Dasha wins.",
        },
        { t: "p", text: "**Example 4. Three cards against three**" },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: ["6s", "4h", "Ad", { c: "9d", state: "dim" }],
              title: "You",
              note: "three-card 6-4-A · Loss",
            },
            {
              cards: [
                { c: "5c", state: "win" },
                { c: "3s", state: "win" },
                { c: "2h", state: "win" },
                { c: "Kc", state: "dim" },
              ],
              title: "Boris",
              note: "three-card 5-3-2 · Win",
              win: true,
            },
          ],
          caption:
            "Both have three playing cards. Your highest is a six, Boris's a five, so his hand is better despite your ace.",
        },
      ],
    },
    {
      id: "showdown",
      title: "Showdown",
      blocks: [
        {
          t: "p",
          text: "After the last betting round the remaining players show their cards. The player who made the last bet or raise shows first. It is good manners to name the hand aloud, \"a seven-high badugi\" or \"three cards, five high\", but the cards on the table decide.",
        },
        {
          t: "p",
          text: "Suits are never compared with each other. If two players have the same ranks and the same number of playing cards, the pot is split equally.",
        },
      ],
    },
    {
      id: "starting",
      title: "Starting hands",
      blocks: [
        {
          t: "p",
          text: "A made badugi right after the deal is rare. Usually you are judging **three good cards of different suits** and how low they are. The lower the three cards, the better the badugi you will make after the draw.",
        },
        {
          t: "grid",
          items: [
            {
              title: "Strong",
              cards: ["Ac", "2d", "3h"],
              text: "Three low cards of three suits: you draw one. Or a made badugi, eight-high or better.",
            },
            {
              title: "Playable",
              cards: ["9s", "6h", "4d", "2c"],
              text: "A made badugi, nine or ten high, or three cards six-high or better, especially on the button.",
            },
            {
              title: "Careful",
              cards: ["Kc", "Qd"],
              text: "Only two cards play, and both are high. To make a badugi you will have to draw two or three cards.",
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
          text: "**Draw fewer cards than your opponent.** The player drawing one card is almost always ahead of the one drawing two. Watch how many cards the others take.",
        },
        {
          t: "p",
          text: "**Count your outs.** With A♣ 2♦ 3♥ you need a spade, and not an ace, deuce or three. There are ten such spades and 48 cards unknown to you. So the chance is about 21% in one draw and roughly half over three draws.",
        },
        {
          t: "p",
          text: "**Position matters.** The button draws last and knows how many cards everyone took. Out of [position](/learn/glossary/position), play tighter.",
        },
        {
          t: "p",
          text: "**Don't chase a badugi at any price.** A high badugi like K-Q-J-10 beats three-card hands but loses to any lower badugi. If an opponent stands pat after two draws, they most likely have a [made hand](/learn/glossary/made-hand).",
        },
        {
          t: "p",
          text: "**Bluffing by standing pat.** It is also called a **snow**: a player with a bad hand draws no cards and then bets every round, pretending to hold a made badugi. The trick works best heads-up against someone drawing two or three cards, and with small cards in your hand: your opponent needs them, so they are harder for them to get. A beginner only needs to recognize a snow, and to give opponents who stand pat more credit.",
        },
      ],
    },
    {
      id: "top-10",
      title: "The top 10 hands",
      blocks: [
        {
          t: "p",
          text: "Badugis are compared with each other by rank: first the highest card, then the next. So 2-3-4-5 is better than A-2-3-6: a five is lower than a six, and the ace doesn't help here. All the suits in these hands are, of course, different.",
        },
        {
          t: "table",
          head: ["Rank", "Hand", "Why it is here"],
          rows: [
            ["1", "A-2-3-4", "The best hand in the game, often called a wheel"],
            ["2", "A-2-3-5", "The highest card is a five; known as a five perfect"],
            ["3", "A-2-4-5", "Also five-high, the second card is a four"],
            ["4", "A-3-4-5", "The second card is a four, the third a three"],
            ["5", "2-3-4-5", "The last five-high hand, no ace"],
            ["6", "A-2-3-6", "The best six-high hand; known as a six perfect"],
            ["7", "A-2-4-6", "Six-high, the second card is a four"],
            ["8", "A-3-4-6", "The second card is a four, the third a three"],
            ["9", "2-3-4-6", "The same without an ace: a deuce is higher than an ace"],
            ["10", "A-2-5-6", "The second card is already a five"],
          ],
        },
        {
          t: "p",
          text: "At the other end are high badugis like K-Q-J-10. They are called **high badugis**: against one opponent such a hand can still win, but in a multiway pot it almost always loses.",
        },
      ],
    },
    {
      id: "play",
      title: "Which hands to play",
      blocks: [
        {
          t: "p",
          text: "**From any position**: three-card hands with a low top card, A-2-3, A-2-4, A-3-4 or 2-3-4 of three different suits. You need just one card of the fourth suit, and there are three draws ahead. Made badugis, eight-high or better, belong here too.",
        },
        {
          t: "p",
          text: "**Only from late positions and the blinds**: two-card hands like A-2. They need two cards, and any opponent ahead has three good ones. From the button, when everyone before you has folded, or in the big blind, when it is cheap to call, you can play such a hand; from early position, fold.",
        },
        { t: "p", text: "**Example. Three cards against two**" },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: ["As", "2h", "4d", { c: "Kd", state: "dim" }],
              title: "Hand 1",
              note: "three-card 4-2-A · Raise from anywhere",
            },
            {
              cards: ["Ac", "2d", { c: "9d", state: "dim" }, { c: "Qc", state: "dim" }],
              title: "Hand 2",
              note: "two-card 2-A · Only late",
            },
          ],
          caption:
            "A♠ 2♥ 4♦ K♦: two diamonds, the king doesn't play, so it is the three-card 4-2-A and you draw one, discarding the K♦. Open such a hand from any seat. A♣ 2♦ 9♦ Q♣: two clubs and two diamonds, only the A♣ and 2♦ play, so it is the two-card 2-A and you must draw two cards. From the button or a blind you can play it; from early position, fold.",
        },
      ],
    },
    {
      id: "where",
      title: "Where it is played",
      blocks: [
        {
          t: "p",
          text: "**WSOP.** Badugi is part of the Dealer's Choice events of the World Series, where players take turns choosing the game. Since 2023 the schedule has also included a separate bracelet event in Badugi every year, with a $1,500 [buy-in](/learn/glossary/buy-in). Its champions are Michael Rodrigues of Portugal (2023), David Prochak of the USA (2024), Aloisio Dorado of Brazil (2025) and Michael Casella of the USA (2026).",
        },
        {
          t: "p",
          text: "**Mixed games.** Badugi isn't part of the classic 8-Game mix, but it is often added to custom mixes and to dealer's choice in high-stakes [cash games](/learn/glossary/cash-game).",
        },
        {
          t: "p",
          text: "**Hybrids.** There are games where the pot is split between the best badugi hand and the best five-card low hand: **Badeucy** (with a 2-7 hand) and **Badacey** (with an [A-5](/learn/glossary/ace-to-five) hand). The badugi half follows the usual badugi rules.",
        },
        {
          t: "p",
          text: "**Online.** Badugi tables can be found in the mixed games sections of a number of big rooms.",
        },
      ],
    },
    {
      id: "quiz",
      title: "Test yourself",
      blocks: [
        { t: "quizBanner" },
      ],
    },
  ],
  faq: [
    {
      q: "Does a straight count in Badugi?",
      a: "No. There are no [straights](/learn/glossary/straight) or flushes in Badugi. A-2-3-4 of different suits is the best hand in the game, not a straight.",
    },
    {
      q: "Is the ace high or low?",
      a: "Always low, the smallest card in the deck. A hand with an ace is better than the same hand with a deuce.",
    },
    {
      q: "What do you do with a pair in your hand?",
      a: "One card of the pair doesn't play, and the hand becomes a three-card hand. At the draw you usually discard the paired card.",
    },
    {
      q: "Can a three-card hand beat a badugi?",
      a: "No. Any badugi, even K-Q-J-10, beats any three-card hand, even A-2-3.",
    },
    {
      q: "How many players can sit at the table?",
      a: "Usually from two to six. If the deck runs out during a draw, the dealer usually shuffles the earlier discards and deals from them, except the cards the drawing player has just thrown away. Whether the burn cards go in too depends on the house rules.",
    },
    {
      q: "Do you have to draw?",
      a: "No. You can stand pat at any draw, for example if you already have a badugi.",
    },
    {
      q: "How is Badugi different from 2-7 Triple Draw?",
      a: "The mechanics are the same: blinds, three draws, four rounds of limit betting. But in 2-7 there are five cards, the ace is high, and straights and flushes hurt. In Badugi there are four cards, the ace is low, and what hurts is matching suits and ranks.",
    },
  ],
  related: ["2-7-triple-draw", "razz", "dealers-choice"],
  tile: {
    text: "Four cards, four suits: the best hand is A-2-3-4 of different suits. Three draws, as in 2-7.",
    tone: "violet",
    cards: ["Ac", "2d", "3h"],
    abbr: "B",
  },
  seo: {
    title: "Badugi poker rules: how to play",
    description:
      "Badugi rules: four cards of four suits, three draws and limit betting. What hands there are, how to drop duplicate cards and compare hands at showdown.",
  },
} satisfies LearnPage;

export default page;
