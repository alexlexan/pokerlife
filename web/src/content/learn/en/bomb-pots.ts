// Frame a5Uzvi31X3 (desktop) / SzqPLWMJHj (mobile). Keep the structure identical to ru/bomb-pots.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "bomb-pots",
  title: "Bomb Pots",
  h1: "Bomb Pot: a hand where everyone sees the flop",
  level: "beginner",
  minutes: 8,
  updated: "2026-12-11",
  prereq: "You need to know the hold'em rules",
  lead: "A bomb pot is a special hand in a cash game. Every player at the table puts the same amount into the pot in advance, there is no betting before the [flop](/learn/glossary/flop), and everyone sees the flop. The pot is big from the first card and many players are involved, which is why tables add them for **action**, players' word for big pots and lots of betting.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "1", title: "Everyone antes", text: "Each player puts the same agreed amount into the pot." },
            { value: "2", title: "No preflop", text: "Cards are dealt, but there is no betting before the flop: nobody folds." },
            { value: "3", title: "Betting from the flop", text: "The flop, turn and river are ordinary betting rounds." },
            { value: "×2", title: "Sometimes two boards", text: "Then the pot is usually split in half: one half for each board." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is a bomb pot?",
      blocks: [
        {
          t: "p",
          text: "It isn't a separate game but a format for a single hand. You can play a bomb pot in [hold'em](/learn/texas-holdem), but it is especially popular in [Pot-Limit Omaha](/learn/omaha) (PLO): everyone has four cards, strong hands come together more often, and pots grow even faster.",
        },
        {
          t: "p",
          text: "In an ordinary hand most players fold before the flop. In a bomb pot you can't fold before the flop: there is no betting, so everyone who paid the [ante](/learn/glossary/ante) sees the flop. The result is a multiway pot: five, six or even nine players fighting for it at once.",
        },
        {
          t: "p",
          text: "The rules of a bomb pot are agreed by the table: how much to pay, how often to play these hands, on one board or two. All of this is settled in advance, before the deal.",
        },
      ],
    },
    {
      id: "ante",
      title: "The ante and the button",
      blocks: [
        {
          t: "p",
          text: "The **ante** is a mandatory contribution to the pot before the cards are dealt. In a bomb pot every player at the table pays it, and the amount is the same for everyone. The table chooses the size; the bigger it is, the bigger the pot is by the flop.",
        },
        {
          t: "p",
          text: "The [button](/learn/glossary/button) (the dealer chip) sets the order of action. If a bomb pot is played once per orbit, a **separate bomb-pot button** is often used: it moves only between bomb pots, while the regular button moves in all other hands. That way everyone takes a turn on the button in bomb pots too.",
        },
        { t: "h3", text: "How much to pay and whether you can sit out" },
        {
          t: "p",
          text: "**The size of the ante.** Most often a bomb-pot ante is 2 to 5 big [blinds](/learn/glossary/blinds) from each player; PokerNews calls five big blinds typical: in a 1/3 game that is 15 from each.",
        },
        {
          t: "p",
          text: "**If you have fewer chips than the ante.** By the general [all-in](/learn/glossary/all-in) rule, the player puts in everything they have and then plays only for the part of the pot they covered; the rest goes into a [side pot](/learn/glossary/side-pot). Exactly how this is handled in a bomb pot depends on the table's or the room's rules.",
        },
        {
          t: "p",
          text: "**Whether you can skip a bomb pot.** This also depends on the table's or the room's rules. Often the rule is: either you pay the ante, or you skip this hand and sit out without cards.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Position decides.",
          text: "After the flop the player on the button acts last. In a multiway pot this is especially valuable: you see the decisions of all your opponents before you put in a single chip.",
        },
      ],
    },
    {
      id: "flow",
      title: "How a hand plays",
      blocks: [
        {
          t: "p",
          text: "The hand plays like a regular one, just without betting before the flop: everyone posts the ante, gets their cards, and the flop comes straight away.",
        },
      ],
    },
    {
      id: "flow-ante",
      title: "Ante",
      badge: "Before the cards",
      blocks: [{ t: "p", text: "Everyone puts the agreed amount into the pot. With six players at the table and an ante of 300, the pot before the deal is 1,800." }],
    },
    {
      id: "flow-deal",
      title: "The deal",
      badge: "No betting",
      blocks: [{ t: "p", text: "Everyone is dealt cards: two in hold'em, four in PLO. There is no betting round before the flop: the flop is turned over straight away." }],
    },
    {
      id: "flow-flop",
      title: "Flop",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "The first betting round. The first active player to the left of the button starts, then action goes clockwise. You can check, bet, call, raise or fold, as in an ordinary hand after the flop.",
        },
      ],
    },
    {
      id: "flow-turn-river",
      title: "Turn and river",
      badge: "Rounds 2–3",
      blocks: [{ t: "p", text: "Two more community cards and two betting rounds by the usual rules." }],
    },
    {
      id: "flow-showdown",
      title: "Showdown",
      badge: "Final",
      blocks: [{ t: "p", text: "The pot goes to the best hand by the usual hand rankings. With equal hands the pot is split evenly." }],
    },
    {
      id: "example",
      title: "An example at the table",
      blocks: [
        { t: "p", text: "Hold'em, six players, each with 10,000. The table agreed on a bomb pot with a 300 ante. Player 3 has the button." },
        {
          t: "pokerTable",
          street: "Before the flop",
          pot: "1,800",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "9,700", bet: "300", state: "active", cards: ["8s", "7s"] },
            { pos: 2, name: "Player 2", stack: "9,700", bet: "300", cards: ["xx", "xx"] },
            { pos: 3, name: "Player 3", stack: "9,700", bet: "300", marker: "D", cards: ["xx", "xx"] },
            { pos: 4, name: "Player 4", stack: "9,700", bet: "300", cards: ["xx", "xx"] },
            { pos: 5, name: "Player 5", stack: "9,700", bet: "300", cards: ["xx", "xx"] },
            { pos: 6, name: "Player 6", stack: "9,700", bet: "300", cards: ["xx", "xx"] },
          ],
          caption:
            "All six put in 300: the pot is 1,800. You hold 8♠ 7♠: in an ordinary hand you would often fold this before the flop, but here the flop is already paid for by the ante.",
        },
      ],
    },
    {
      id: "example-flop",
      title: "8♥ 7♦ 2♣: two pair",
      badge: "Flop",
      blocks: [
        {
          t: "p",
          text: "Player 4, to the left of the button, speaks first: check. Player 5 bets 900, half the pot. Player 6 folds, you call, Player 2 folds, the button (Player 3) calls, Player 4 folds. The pot is 1,800 + 3 × 900 = **4,500**.",
        },
        {
          t: "pokerTable",
          pot: "4,500",
          board: ["8h", "7d", "2c"],
          seats: [
            { pos: 1, name: "You", stack: "8,800", bet: "900", state: "active", cards: ["8s", "7s"] },
            { pos: 2, name: "Player 2", stack: "9,700", state: "folded", cards: [] },
            { pos: 3, name: "Player 3", stack: "8,800", bet: "900", marker: "D", cards: ["xx", "xx"] },
            { pos: 4, name: "Player 4", stack: "9,700", state: "folded", cards: [] },
            { pos: 5, name: "Player 5", stack: "8,800", bet: "900", cards: ["xx", "xx"] },
            { pos: 6, name: "Player 6", stack: "9,700", state: "folded", cards: [] },
          ],
          caption: "Three players are left after the flop. The players who folded lost only the ante, 300 each.",
        },
      ],
    },
    {
      id: "example-showdown",
      title: "3♠, then J♦",
      badge: "Turn and river",
      blocks: [
        {
          t: "p",
          text: "The [turn](/learn/glossary/turn) is the 3♠. Player 5 checks, you bet 3,000, the button folds, Player 5 calls: the pot is 4,500 + 2 × 3,000 = **10,500**. The [river](/learn/glossary/river) is the J♦: both check and show their cards.",
        },
        {
          t: "pokerTable",
          street: "Showdown",
          pot: "10,500",
          board: [{ c: "8h", state: "win" }, { c: "7d", state: "win" }, { c: "2c", state: "dim" }, { c: "3s", state: "dim" }, { c: "Jd", state: "win" }],
          seats: [
            { pos: 1, name: "You · two pair", stack: "16,300", state: "winner", cards: [{ c: "8s", state: "win" }, { c: "7s", state: "win" }] },
            { pos: 2, name: "Player 2", stack: "9,700", state: "folded", cards: [] },
            { pos: 3, name: "Player 3", stack: "8,800", marker: "D", state: "folded", cards: [] },
            { pos: 4, name: "Player 4", stack: "9,700", state: "folded", cards: [] },
            { pos: 5, name: "Player 5 · pair", stack: "5,800", cards: ["Ah", "8c"] },
            { pos: 6, name: "Player 6", stack: "9,700", state: "folded", cards: [] },
          ],
          caption: "Two pair, eights and sevens, beats a pair of eights with an ace. The five cards of the winning hand are highlighted.",
        },
        {
          t: "table",
          head: ["Who", "Put in", "Received", "Result"],
          rows: [
            ["You", "300 + 900 + 3,000 = 4,200", "10,500", "+6,300, stack 16,300"],
            ["Player 5", "300 + 900 + 3,000 = 4,200", "—", "−4,200, stack 5,800"],
            ["Player 3 (button)", "300 + 900 = 1,200", "—", "−1,200, stack 8,800"],
            ["Players 2, 4, 6", "300 each", "—", "−300 each"],
          ],
        },
        {
          t: "p",
          text: "To check the math: 4,200 + 1,200 + 3 × 300 = 6,300, exactly what you won on top of your own investment. Notice that a hand you would often fold in an ordinary hand won a big pot: in a bomb pot any hand can turn out strong.",
        },
      ],
    },
    {
      id: "variants",
      title: "Variants",
      blocks: [
        {
          t: "table",
          head: ["Variant", "Cards in hand", "What is different"],
          rows: [
            ["Hold'em", "2", "The basic version: one board, the best five of seven cards."],
            ["PLO", "4", "An especially popular variant. Exactly two cards from your hand and three from the board, and bets are capped at the pot."],
            ["Two boards", "2 or 4", "Two flops, two turns and two rivers are dealt. The pot is usually split in half: one half for the top board, one for the bottom."],
          ],
        },
        {
          t: "p",
          text: "In a **PLO bomb pot** all the rules of [Omaha](/learn/omaha) apply: everyone has four cards, exactly two of them make the hand, and you can bet no more than the pot ([pot-limit](/learn/glossary/nl-pl-fl)). Four cards in hand plus a flop everyone sees: that is why straights, flushes and full houses are common at the [showdown](/learn/glossary/showdown) of such hands.",
        },
        {
          t: "p",
          text: "A **double-board bomb pot** is played in both hold'em and PLO. Betting is shared across both boards, but at the end the pot is split by board.",
        },
      ],
    },
    {
      id: "double-board",
      title: "Two boards: splitting the pot",
      blocks: [
        {
          t: "p",
          text: "The dealer [burns a card](/learn/glossary/burn-card) and deals two flops, one under the other, then a turn and a river for each board. Each player makes a hand separately with each board, using the same cards in hand.",
        },
        {
          t: "pokerTable",
          street: "Showdown · two boards",
          pot: "6,000",
          board: ["Qs", "Ts", "4h", "4c", "9d"],
          board2: ["Ad", "7h", "3c", "Kc", "2d"],
          seats: [
            { pos: 2, name: "Anya · straight on top", stack: "10,600", state: "winner", cards: [{ c: "Jc", state: "win" }, { c: "8c", state: "win" }] },
            { pos: 6, name: "Boris · two pair on the bottom", stack: "10,600", state: "winner", cards: [{ c: "Ac", state: "win" }, { c: "Kh", state: "win" }] },
          ],
          caption: "Hold'em on two boards, two players reached the showdown. Top board: Q♠ 10♠ 4♥ 4♣ 9♦. Bottom board: A♦ 7♥ 3♣ K♣ 2♦.",
        },
        {
          t: "table",
          head: ["Board", "Anya · J♣ 8♣", "Boris · A♣ K♥", "Who gets the half"],
          rows: [
            ["Top", "Queen-high straight: Q-J-10-9-8", "Pair of fours", "Anya: 3,000"],
            ["Bottom", "Ace high", "Two pair: aces and kings", "Boris: 3,000"],
          ],
        },
        {
          t: "p",
          text: "The 6,000 pot is divided into two halves of 3,000. Each put in 2,400 (300 ante, 700 on the flop, 1,400 on the turn): both are up 600, paid for by the four players who folded after the ante.",
        },
        {
          t: "p",
          text: "A [scoop](/learn/glossary/scoop) is when one player wins both boards and takes the whole pot. That is why people play two boards: winning half is good, winning all of it is much better.",
        },
        {
          t: "p",
          text: "**A tie on one board.** If two players have equal hands on a board, they split that half: each gets a quarter of the pot. Under Asian Poker Tour rules the odd chip when splitting goes to the winner of the top board, and to the first player to the left of the button when a board is tied. In a home game, settle this in advance.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "One winner for two boards.",
          text: "There is another format: the pot isn't split, and the best hand made from either of the two boards takes all of it. Agree on the format before the deal.",
        },
      ],
    },
    {
      id: "tips",
      title: "Tips",
      blocks: [
        {
          t: "p",
          text: "**Hand values change.** Everyone sees the flop, so top pair in a multiway pot is worth much less than usual. Strong made hands and draws to [the nuts](/learn/glossary/nuts) (the best possible hand on that board) win.",
        },
        {
          t: "p",
          text: "**Use position.** The later you act, the more you see. From the button it is easier both to get value with a strong hand (win more chips with bets your opponents call) and to get out in time with a weak one.",
        },
        {
          t: "p",
          text: "**Control the pot.** With a marginal hand (a medium one that may be ahead or behind), don't inflate the pot against four or five players. A check and a cheap showdown are often better than a bet.",
        },
        {
          t: "p",
          text: "**Change gears.** Against cautious opponents bet more often; against players who never fold, value-bet your strong hands: they'll pay you off.",
        },
        {
          t: "p",
          text: "**Read the board texture.** A paired [board](/learn/glossary/board), three cards of one suit or connected cards in a bomb pot almost certainly helped someone. Work out your [pot odds](/learn/texas-holdem#pot-odds) before every call.",
        },
        {
          t: "p",
          text: "**On two boards, play for the scoop.** A hand that is strong on one board and missing on the other risks winning only half. Bet big when you are ahead on both.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Can I fold before the flop?",
      a: "No. The ante is already in the pot and there is no betting before the flop, so everyone sees it. You can fold on the flop when the action gets to you.",
    },
    {
      q: "How much do you pay into a bomb pot?",
      a: "As much as the table agreed. Most often it is 2–5 big blinds from each player. The main thing is that the amount is the same for everyone and known in advance.",
    },
    {
      q: "Who acts first on the flop?",
      a: "The first active player to the left of the button, as in any hand after the flop. The button acts last.",
    },
    {
      q: "Does the button move?",
      a: "If a bomb pot is played once per orbit, a separate bomb-pot button is often used. The regular button moves as always in the other hands.",
    },
    {
      q: "How is the pot split on two boards?",
      a: "Usually in half: one half goes to the best hand on the top board, the other to the best on the bottom. If you win both, you take the whole pot.",
    },
    {
      q: "How do you win a bomb pot?",
      a: "The same way as an ordinary hand: with the best hand at the showdown or with a bet after which everyone folds. The difference is that there are more opponents and the pot is bigger from the first card.",
    },
    {
      q: "How many betting rounds are there in a bomb pot?",
      a: "Three: on the flop, turn and river. The ante that everyone pays in advance replaces the round before the flop.",
    },
  ],
  related: ["omaha", "texas-holdem", "big-o"],
  tile: {
    text: "Everyone antes and there is no betting before the flop: everyone sees it. The pot is big from the first card, and there is more action.",
    tone: "green",
    cards: ["8s", "7s"],
    abbr: "BP",
  },
  seo: {
    title: "Bomb pot poker rules: antes and two boards",
    description:
      "What a bomb pot is: everyone antes and sees the flop, often on two boards. How the hand plays, how the pot is split and how to play these spots.",
  },
} satisfies LearnPage;

export default page;
