// Frame hbV_WtO62y (desktop) / loOF3pJNHP (mobile). Keep the structure identical to ru/texas-holdem.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "texas-holdem",
  title: "Texas Hold'em",
  h1: "Texas Hold'em: rules for beginners",
  level: "beginner",
  minutes: 12,
  updated: "2026-12-11",
  lead: "Hold'em is the game you see in the WSOP Main Event (the flagship tournament of the World Series of Poker in Las Vegas), on Triton (a high-roller tour with the biggest buy-ins) and at every home game. The rules fit into a single hand: two hole cards for each player, five face-up cards on the board and four betting rounds. Below we go through it step by step on one example table.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "steps",
          items: [
            { title: "Two cards", text: "Everyone gets two cards face down: only you can see them." },
            { title: "Five on the board", text: "The dealer deals the community cards face up: three, then one, then one more." },
            { title: "Four betting rounds", text: "Before the [flop](/learn/glossary/flop), after the flop, after the [turn](/learn/glossary/turn) and after the [river](/learn/glossary/river)." },
            { title: "Best five", text: "You make the strongest hand from any five of your seven cards." },
          ],
        },
        {
          t: "p",
          text: "The pot goes to the best hand at [showdown](/learn/glossary/showdown), or to the last player left when everyone else has folded. That is why you can win in Hold'em even with bad cards, as long as your opponents believe your bet.",
        },
      ],
    },
    {
      id: "what",
      title: "What is Texas Hold'em?",
      blocks: [
        {
          t: "p",
          text: "Texas Hold'em is a community-card poker game: some of the cards are shared by all players, and each player builds a hand from them. Two to ten people sit at the table, most often six or nine. The most popular form is **No-Limit Hold'em**: you can bet any amount up to all your chips: that is an [all-in](/learn/glossary/all-in).",
        },
        {
          t: "p",
          text: "There are two ways to play for chips. In a **tournament** everyone pays the same entry fee and gets the same stack (the chips in front of a player), the [blinds](/learn/glossary/blinds) go up in levels, and the prizes go to those who last the longest. In a [cash game](/learn/glossary/cash-game) chips are money, the blinds stay the same and you can leave the table at any moment.",
        },
      ],
    },
    {
      id: "blinds",
      title: "The button and the blinds",
      blocks: [
        {
          t: "p",
          text: "Before the hand, one player gets a white disc, **D, the button**. It marks the nominal dealer: cards are dealt starting with the player to the left of the [button](/learn/glossary/button), and the order of action is counted from it too. After each hand the button moves one seat clockwise, so everyone takes a turn in the best seat: acting last. In home games without a dealer, the player on the button usually deals the cards.",
        },
        {
          t: "p",
          text: "The two players to the left of the button post forced bets before the cards are dealt: the **small blind (SB)**, usually half the minimum bet, and the **big blind (BB)**, a full minimum bet. Without blinds you could wait for aces and lose nothing; the blinds build a pot worth fighting for. Later in a tournament an **ante** is added, most often a [big blind ante](/learn/glossary/big-blind-ante): the player in the big blind pays it for the whole table.",
        },
        {
          t: "p",
          text: "When only two players are left (heads-up), the button posts the small blind: that player acts first [preflop](/learn/glossary/preflop) and last after the flop.",
        },
        {
          t: "pokerTable",
          street: "Before the deal",
          pot: "150",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "10,000", cards: [] },
            { pos: 2, name: "Player 2", stack: "10,000", cards: [] },
            { pos: 3, name: "Player 3", stack: "10,000", marker: "D", cards: [] },
            { pos: 4, name: "Player 4", stack: "9,950", bet: "50", marker: "SB", cards: [] },
            { pos: 5, name: "Player 5", stack: "9,900", bet: "100", marker: "BB", cards: [] },
            { pos: 6, name: "Player 6", stack: "10,000", cards: [] },
          ],
          caption: "Blinds 50/100: the small blind sits to the left of the button, the big blind next to it.",
        },
      ],
    },
    {
      id: "preflop",
      title: "Preflop",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "Everyone is dealt two cards face down: this is your **hand**. The player to the left of the big blind acts first, and the action moves clockwise. Preflop the blinds act last, because they have already put chips in.",
        },
        {
          t: "grid",
          items: [
            { title: "Fold", text: "Throw your cards away and leave the hand." },
            { title: "Call", text: "Match the current bet." },
            { title: "Raise", text: "Increase the bet by at least the size of the previous bet or raise." },
            {
              title: "Check",
              text: "Pass the action when nobody has bet yet. Preflop only the big blind can, if nobody raised.",
            },
            { title: "Bet", text: "Be the first to put chips in on this street. Preflop there is already a bet: the big blind." },
          ],
        },
        {
          t: "p",
          text: "The round ends when everyone still in the hand has put in the same amount. If everyone but one player folds, that player takes the pot without a showdown.",
        },
        {
          t: "pokerTable",
          street: "Preflop",
          pot: "650",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "9,700", bet: "300", state: "active", cards: ["Ah", "Kh"] },
            { pos: 2, name: "Player 2", stack: "10,000", state: "folded", cards: [] },
            { pos: 3, name: "Player 3", stack: "10,000", marker: "D", state: "folded", cards: [] },
            { pos: 4, name: "Player 4", stack: "9,950", marker: "SB", state: "folded", cards: [] },
            { pos: 5, name: "Player 5", stack: "9,700", bet: "300", marker: "BB", cards: ["xx", "xx"] },
            { pos: 6, name: "Player 6", stack: "10,000", state: "folded", cards: [] },
          ],
          caption:
            "You raised to 300 with {Ah} {Kh}, the big blind called and the rest folded. The pot is 650: 300 each from you and the big blind, plus the 50 small blind.",
        },
      ],
    },
    {
      id: "flop",
      title: "Flop",
      badge: "Round 2",
      blocks: [
        {
          t: "p",
          text: "The dealer turns over three community cards: the **flop**. From now on the first player still in the hand to the left of the button acts first, and the button acts last. Acting last is the best spot: you see what every opponent has done.",
        },
        {
          t: "pokerTable",
          street: "Flop", // not set in the frame: the component's default label shows
          pot: "850",
          board: ["Ks", "9h", "4h"],
          seats: [
            { pos: 1, name: "You", stack: "9,600", bet: "100", state: "active", cards: ["Ah", "Kh"] },
            { pos: 5, name: "Player 5", stack: "9,600", bet: "100", marker: "BB", cards: ["xx", "xx"] },
          ],
          caption:
            "You have a pair of kings with an ace [kicker](/learn/glossary/kicker) (the kicker is a side card that breaks ties between equal pairs) and four hearts to a flush. The big blind acts first and checks, you bet 100, and they call: the pot is 850.",
        },
      ],
    },
    {
      id: "turn",
      title: "Turn",
      badge: "Round 3",
      blocks: [
        {
          t: "p",
          text: "The fourth community card is dealt: the **turn**. Betting works the same way as on the flop. In limit games the bets double on the turn and river; in No-Limit Hold'em you can still bet any amount.",
        },
      ],
    },
    {
      id: "river",
      title: "River",
      badge: "Round 4",
      blocks: [
        {
          t: "p",
          text: "The fifth and last community card is the **river**. The final betting round follows. No more cards are coming: whatever you have made is what you take to showdown.",
        },
        {
          t: "pokerTable",
          street: "River",
          pot: "2,650",
          board: ["Ks", "9h", "4h", "2c", "7h"],
          seats: [
            { pos: 1, name: "You", stack: "8,700", state: "active", cards: ["Ah", "Kh"] },
            { pos: 5, name: "Player 5", stack: "8,700", marker: "BB", cards: ["xx", "xx"] },
          ],
          caption:
            "Turn {2c}, river {7h}: you have the ace-high flush. Each player put in 300 on the turn and 600 on the river, 900 each over two streets: the pot is 2,650.",
        },
      ],
    },
    {
      id: "showdown",
      title: "Showdown",
      blocks: [
        {
          t: "p",
          text: "If two or more players are still in after the river, they turn their cards over: this is the **showdown**. The last player to bet or raise shows first; if everyone checked the river, the first player in turn shows first. A losing player may muck their cards without showing them.",
        },
        {
          t: "p",
          text: "Everyone makes the best five-card hand out of seven cards: their two and the five on the board. You can use both hole cards, one or none; with none you \"play the board\": your hand is the five community cards. If the hands are equal, the pot is split evenly.",
        },
        {
          t: "pokerTable",
          street: "Showdown",
          pot: "2,650",
          board: [
            { c: "Ks", state: "dim" },
            { c: "9h", state: "win" },
            { c: "4h", state: "win" },
            { c: "2c", state: "dim" },
            { c: "7h", state: "win" },
          ],
          seats: [
            {
              pos: 1,
              name: "You · flush",
              stack: "11,350",
              state: "winner",
              cards: [
                { c: "Ah", state: "win" },
                { c: "Kh", state: "win" },
              ],
            },
            { pos: 5, name: "Player 5 · two pair", stack: "8,700", marker: "BB", cards: ["Kc", "9d"] },
          ],
          caption:
            "A flush beats two pair, so you take the 2,650 pot. You put in 1,300 of it yourself, so your net win is +1,350 and your stack grows to 11,350. The five cards that make the winning hand are highlighted.",
        },
      ],
    },
    {
      id: "limits",
      title: "Betting limits",
      blocks: [
        { t: "p", text: "Hold'em comes in three forms, and the only difference is how much you can bet at a time." },
        {
          t: "grid",
          items: [
            {
              title: "No-Limit (NL)",
              text: "A bet is anything from the big blind to your whole stack. Almost every tournament is played this way, the WSOP Main Event included.",
            },
            { title: "Pot-Limit (PL)", text: "The maximum is the size of the pot including your call. The classic format for Omaha." },
            {
              title: "Fixed-Limit (FL)",
              text: "Fixed bet sizes: a small bet preflop and on the flop, a double bet on the turn and river; no more than four bets per round.",
            },
          ],
        },
        {
          t: "p",
          text: "The minimum raise in No-Limit is the size of the previous bet or raise. If someone bets 100, you can raise to at least 200; if someone raised from 100 to 300, the next raise must be to at least 500.",
        },
      ],
    },
    {
      id: "all-in",
      title: "All-in and side pots",
      blocks: [
        {
          t: "p",
          text: "If a player doesn't have enough chips to call a bet, they go **all-in** with whatever they have and stay in the hand until showdown. They can win only the part of the pot they contributed to: no more than their own stack from each opponent. The rest of the bets go into a [side pot](/learn/glossary/side-pot), which only the players with chips left compete for.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Example.",
          text: "Anna has 1,000, Boris and you have 5,000 each. All three go all-in. The main pot is 3,000 and all three play for it. The side pot is 8,000, only for you and Boris. If Anna has the best hand, she takes 3,000, and the side pot goes to whichever of you and Boris has the better hand.",
        },
      ],
    },
    {
      id: "pot-odds",
      title: "When to fold: pot odds",
      toc: "Pot odds",
      blocks: [
        {
          t: "p",
          text: "Before calling, compare two things: how much you have to put in and how big the pot will be if you win. These are your [pot odds](/learn/glossary/pot-odds). A call pays off in the long run (that is, on average, if you repeat it many times) when your chance of winning the hand (your [equity](/learn/glossary/equity)) is at least your call's share of the final pot. If it is lower, folding is better, even when you're \"almost there\". Sometimes a call is still justified by the money you expect to win on later streets if you hit: those are your [implied odds](/learn/glossary/implied-odds). How to count outs and odds: [Poker odds and outs](/learn/strategy/odds-and-outs).",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Example.",
          text: "The pot is 300 and your opponent bets 100, so now it is 400. You need to call 100, and the final pot will be 500: the call pays off if you win at least 100 / 500 = 20% of the time. With a flush draw (four cards of one suit, one short of a flush) on the turn, your chance to hit the flush on the river is about 20%: the call is right on the edge. On the flop, if you're guaranteed to see both the turn and the river (say, your opponent is already all-in), the chance is about 35%, so the call is profitable.",
        },
      ],
    },
    {
      id: "positions",
      title: "Positions at the table",
      toc: "Positions",
      blocks: [
        {
          t: "p",
          text: "[Position](/learn/glossary/position) is your seat relative to the button. The later you act, the more information you have, so experienced players play more hands from late position and fewer from early position. More in [Poker positions](/learn/strategy/positions).",
        },
        {
          t: "grid",
          items: [
            {
              title: "Early",
              text: "UTG (under the gun) and UTG+1, directly to the left of the blinds. They act first preflop: you need strong hands here.",
            },
            {
              title: "Middle",
              text: "MP (middle, also called the [lojack](/learn/glossary/lojack), LJ) and HJ (the hijack, two seats to the right of the button), you can add more suited connectors and offsuit Broadway cards (two cards ten or higher).",
            },
            {
              title: "Late",
              text: "CO (the cutoff, the seat directly to the right of the button) and the button (BTN). After the flop the button always acts last, the cutoff does if the button has folded.",
            },
          ],
        },
      ],
    },
    {
      id: "starting-hands",
      title: "Starting hands",
      blocks: [
        {
          t: "p",
          text: "Of the 169 distinct starting hands, only a small share makes money in the long run. Beginners do best with a narrow range (the set of hands you are willing to play a certain way) that widens towards the button. A table of every group by position is in [Poker starting hands](/learn/strategy/starting-hands).",
        },
        {
          t: "grid",
          items: [
            { title: "Premium", cards: ["As", "Ah"], text: "AA, KK, QQ, AK: raise with them from any position." },
            { title: "Strong", cards: ["Jc", "Jd"], text: "JJ, TT, AQ, AJ, KQ." },
            {
              title: "Speculative",
              cards: ["7h", "6h"],
              text: "Small pairs and suited connectors (consecutive cards like 7-6): mostly from late position; in our charts some of them are opened from early and middle seats already.",
            },
            { title: "Fold", cards: ["9c", "3d"], text: "Offsuit \"junk\" with no pair and no connection: almost always a fold." },
          ],
        },
      ],
    },
    {
      id: "etiquette",
      title: "Rules at the table",
      blocks: [
        {
          t: "p",
          text: "**Speak and act in turn.** Acting out of turn may be binding once the action gets to you.",
        },
        {
          t: "p",
          text: "**Announce your bet out loud or put it in with one motion.** Pushing chips forward in parts without announcing is a \"string bet\", and only the first part counts.",
        },
        {
          t: "p",
          text: "**Cards stay on the table** and aren't shown to just one opponent. Show one player, and the dealer may ask you to show everyone.",
        },
        {
          t: "p",
          text: "**Cards speak at showdown.** Even if you misdeclare your hand, the dealer reads the cards you turned over. But a mucked hand can't be brought back.",
        },
      ],
    },
    {
      id: "hands",
      title: "Hand rankings",
      blocks: [
        {
          t: "p",
          text: "Hand rankings are the same in almost every form of poker. From strongest to weakest: **royal flush, straight flush, four of a kind, full house, flush, straight, three of a kind (a set if you hold a pocket pair), two pair, one pair, high card**. Suits are all equal: a heart flush is no stronger than a spade flush.",
        },
        {
          t: "handRanks",
          compact: true,
          rows: [
            { name: "Royal flush", text: "A-K-Q-J-10 of one suit", cards: ["As", "Ks", "Qs", "Js", "Ts"] },
            { name: "Straight flush", text: "Five in a row of one suit", cards: ["9h", "8h", "7h", "6h", "5h"] },
            { name: "Four of a kind", text: "Four cards of one rank", cards: ["Qc", "Qh", "Qd", "Qs", "4d"] },
            { name: "Full house", text: "Three of a kind plus a pair", cards: ["Th", "Tc", "Td", "7s", "7h"] },
            { name: "Flush", text: "Five cards of one suit, not in a row", cards: ["Ad", "Jd", "8d", "6d", "2d"] },
            { name: "Straight", text: "Five in a row, mixed suits", cards: ["9c", "8h", "7s", "6d", "5c"] },
            { name: "Three of a kind", text: "Three cards of one rank", cards: ["8s", "8h", "8c", "Kd", "3s"] },
            { name: "Two pair", text: "Two different pairs", cards: ["Jh", "Jc", "5s", "5d", "Ac"] },
            { name: "One pair", text: "Two cards of one rank", cards: ["Ah", "As", "Qc", "9d", "4h"] },
            { name: "High card", text: "No made hand", cards: ["Ac", "Jd", "8h", "6s", "3c"] },
          ],
        },
        { t: "p", text: "[More on hand rankings: kickers, split pots, tricky cases →](/learn/hand-rankings)" },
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
      q: "How many players do you need for Hold'em?",
      a: "Two to ten. A one-on-one game is called heads-up, a six-seat table is 6-max and a nine-seat table is full ring.",
    },
    {
      q: "Do I have to use both of my hole cards?",
      a: "No. You take the best five of seven: both of yours, one or none. Omaha is different: there you must use exactly two of yours and three from the board.",
    },
    {
      q: "What happens if I run out of chips in the middle of a hand?",
      a: "You are all-in and play for the part of the pot you managed to match. Any bets above it go into a side pot that the other players fight for.",
    },
    {
      q: "How is a tournament different from a cash game?",
      a: "In a tournament chips aren't money, the blinds go up, and the prizes go to the best finishers. In a cash game chips are money, the blinds stay the same and you can leave whenever you like.",
    },
    {
      q: "What does \"burning a card\" mean?",
      a: "Before the flop, the turn and the river, the dealer sets the top card aside face down. That way nobody can glimpse the next card or read a marked back.",
    },
    {
      q: "Who wins if the hands are the same?",
      a: "The pot is split evenly. A suit never decides whose hand is stronger. In Hold'em the odd chip in a split usually goes to the first player to the left of the button; in stud, suits decide only two things: who posts the bring-in and, in a split pot, who gets the odd chip.",
    },
    {
      q: "Can I check and then raise?",
      a: "Yes, that is a check-raise, a perfectly legal and common move. Only a house rule can ban it, as in some home games and small casinos.",
    },
    {
      q: "How often do you get pocket aces?",
      a: "Once every 221 hands. You'll be dealt a pocket pair roughly once every 17 hands.",
    },
  ],
  related: ["omaha", "short-deck", "hand-rankings"],
  tile: {
    text: "Two cards in your hand, five on the board. The most popular poker game in the world.",
    tone: "green",
    cards: ["As", "Ah"],
    abbr: "NL",
  },
  seo: {
    title: "Texas Hold'em rules: how to play for beginners",
    description:
      "How to play Texas Hold'em: blinds, the four betting rounds, showdown, limits, all-ins and starting hands, explained step by step on one example hand.",
  },
} satisfies LearnPage;

export default page;
