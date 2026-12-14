// Hub texts, frame XrvYXOgsJD (desktop) / oDK8crUyIy (mobile). Game tiles come from the pages (registry).
import type { LearnHub } from "../types";

const hub = {
  title: "How to play poker",
  lead: "Rules, hand rankings and your first decisions at the table, in plain language and with example hands. No poker-room sign-ups, no bonuses: just enough to follow what's happening on streams and at tournaments.",
  cta: [
    { label: "Start with Hold'em", href: "/learn/texas-holdem" },
    { label: "Hand rankings", href: "/learn/hand-rankings" },
  ],
  stats: [
    { value: "20", label: "games" },
    { value: "10", label: "hands" },
    { value: "280+", label: "terms" },
  ],
  table: {
    // the frame's instance sets neither, so the component's defaults show: «Флоп», «Банк 1 200»
    street: "Flop",
    pot: "1,200",
    board: ["Ks", "9h", "4c", "xx", "xx"],
    seats: [
      { pos: 1, name: "You", stack: "9,600", marker: "D", state: "active", cards: ["Ah", "Kh"] },
      { pos: 3, name: "Anna", stack: "12,400", marker: "SB", cards: ["xx", "xx"] },
      { pos: 5, name: "Boris", stack: "7,900", bet: "400", marker: "BB", cards: ["xx", "xx"] },
    ],
  },
  start: {
    title: "Where to start",
    items: [
      {
        title: "Learn the hand rankings",
        text: "Ten hands from a royal flush down to high card. Nothing else makes sense without them.",
        href: "/learn/hand-rankings",
      },
      {
        title: "Walk through a Hold'em hand",
        text: "Blinds, four betting rounds and the showdown, on one table, step by step.",
        href: "/learn/texas-holdem",
      },
      {
        title: "Test yourself",
        text: "Quizzes on Hold'em, Omaha, short deck and razz: look at the table and pick the winner. Your first 10 of 10 in each quiz earns +10 points.",
        href: "/learn/quiz",
      },
    ],
  },
  games: { title: "Game rules" },
  rules: {
    title: "Rules common to every game",
    note: "Hold'em, Omaha, stud and draw games work the same way: only the way the cards are dealt differs",
    items: [
      {
        title: "The goal is to win the pot",
        text: "The pot is all the chips bet in a hand. There are two ways to win it: show the best hand at showdown, or bet so that every opponent folds. In the second case you don't have to show your cards.",
      },
      {
        title: "Hand rankings",
        text: "Almost every game uses the same ranking, from a royal flush down to high card, and only five cards count. The exceptions are **lowball** games (Razz, 2-7, Badugi), where the weakest hand wins (in Badugi suits matter too), and **Short Deck**, where a flush beats a full house.",
        pills: [{ label: "10 hands", note: "→", href: "/learn/hand-rankings" }],
      },
      {
        title: "Forced bets",
        text: "To make sure there's always something to play for, some chips go into the pot before the deal. The **blinds**, small and big, are posted by the two players to the left of the button. An **ante** is a small contribution from everyone. Tournaments most often use a **big blind ante**: the player in the big blind pays it for the whole table. Stud has a **bring-in** instead of blinds: the player with the lowest upcard pays it, and in Razz it is the other way round, the highest.",
        pills: [
          { label: "SB", note: "50" },
          { label: "BB", note: "100" },
          { label: "Ante", note: "100" },
          { label: "written as 50/100/100", tone: "plain" },
        ],
      },
      {
        title: "Player actions",
        text: "When the action gets to you, you choose what to do. If nobody has bet yet, you **check** (decline to bet) or **bet**. If there is already a bet, you **call** (match it), **raise** (increase it) or **fold** (throw your cards away and leave the hand). Putting in all your chips is going **all-in**.",
        pills: [
          { label: "Check" },
          { label: "Bet" },
          { label: "Call" },
          { label: "Raise" },
          { label: "Fold" },
          { label: "All-in", tone: "accent" },
        ],
      },
      {
        title: "Betting rounds",
        text: "Players act in turn, clockwise. A round ends when everyone still in has put in the same amount or everyone but one has folded. The number of rounds depends on the game: four in Hold'em and Omaha, five in Seven Card Stud, two to four in draw games, between the draws.",
      },
      {
        title: "Betting limits",
        text: "The same game comes in three formats. **No-Limit**: bet up to your whole stack. **Pot-Limit**: no more than the size of the pot. **Fixed-Limit**: bets of a fixed size and no more than four per round. The format goes before the game's name: NLHE, PLO, FL Stud.",
        pills: [
          { label: "NL", note: "no-limit" },
          { label: "PL", note: "pot-limit" },
          { label: "FL", note: "fixed-limit" },
        ],
      },
      {
        title: "Table stakes",
        text: "Only the chips you had in front of you when the hand began are in play. You can't take money out of your pocket or rebuy in the middle of a hand. If you don't have enough to call, you go all-in with what you have, and your opponents' extra bets go into a **side pot** that you can't win.",
      },
      {
        title: "Showdown",
        text: "If more than one player is left after the last round, the cards are turned over. The last player to bet or raise shows first; if everyone checked, the first player to the left of the button does (in games with a button; in stud the upcards set the order). The others can show or quietly muck. Cards speak: the dealer reads the hand, even if you called it wrong.",
      },
      {
        title: "Cash games and tournaments",
        text: "In a **cash game** chips are money, the blinds don't go up, and you can sit down or leave at any moment. In a **tournament** everyone pays the same buy-in and gets the same stack, the blinds go up in levels, and play goes on until one player has all the chips. Usually the top 10–15% get paid.",
      },
      {
        title: "Table etiquette",
        text: "Act in turn: acting out of turn may be binding. Announce your bet out loud or move your chips in one motion. Don't show your cards to just one opponent, and don't discuss a hand you aren't in: it gives away information to the players still in the hand.",
      },
    ],
  },
  ranks: {
    title: "Hand rankings",
    all: "All 10",
    rows: [
      { name: "Royal flush", text: "The ace-high straight flush", cards: ["As", "Ks", "Qs", "Js", "Ts"] },
      { name: "Straight flush", text: "Five in a row of one suit", cards: ["9h", "8h", "7h", "6h", "5h"] },
      { name: "Four of a kind", text: "Four cards of one rank", cards: ["Qc", "Qh", "Qd", "Qs", "4d"] },
      { name: "Full house", text: "Three of a kind plus a pair", cards: ["Th", "Tc", "Td", "7s", "7h"] },
    ],
  },
  glossary: {
    title: "Poker glossary",
    all: "All terms",
    lead: "The words you hear on streams and read in our news, explained.",
    terms: [
      "Button",
      "Blinds",
      "Ante",
      "All-in",
      "Cash game",
      "Bubble",
      "Final table",
      "Re-entry",
      "Overcard",
      "Nuts",
      "Kicker",
      "Split pot",
      "Bad beat",
      "Stack",
    ],
    featured: {
      term: "Kicker",
      text: "A side card that breaks the tie between otherwise equal hands: {Ac} {Kh} beats {As} {Qd} on a board with an ace, unless the board plays.",
    },
  },
  quiz: {
    title: "Quizzes: Who Won?",
    text: "Hold'em, Omaha, short deck and razz, 10 hands each. You get +10 points once per quiz: the first time you score 10 out of 10 in it. They go to your PokerLife points balance (you can stake them on predictions).",
    cta: "Take the quiz",
    cards: [{ c: "Jc", state: "dim" }, { c: "Jd", state: "win" }, "xx"],
  },
  seo: {
    title: "Poker rules for beginners: how to play",
    description:
      "How to play poker: rules of Hold'em, Omaha, Stud and 17 more games, hand rankings in order, a glossary of 280+ terms and a quiz, all in plain language.",
  },
} satisfies LearnHub;

export default hub;
