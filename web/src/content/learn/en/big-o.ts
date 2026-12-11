// Frame PlogsUksLK (desktop) / kVS_C_3SnR (mobile). Keep the structure identical to ru/big-o.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "big-o",
  title: "Big O",
  h1: "Big O: five cards and a pot split two ways",
  subtitle: "5-Card Pot-Limit Omaha Hi-Lo 8 or Better · five-card Omaha hi-lo",
  level: "advanced",
  minutes: 12,
  prereq: "Read the Omaha Hi-Lo rules first: Big O is built on them",
  updated: "2026-12-11",
  lead: "Big O is Omaha hi-lo with five hole cards instead of four. The rule is the same (exactly two cards from your hand and three from the board), and the pot is split the same way between the best high hand and the best low hand. The fifth card turns it into one of the most action-packed games in poker: everyone has strong hands, the pots are big, and it is very easy to misread your hand at [showdown](/learn/glossary/showdown).",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            {
              title: "Cards in hand",
              text: "Five hole cards and five community cards on the board.",
              value: "5",
            },
            {
              title: "Exactly two and three",
              text: "Two from your hand and three from the board, separately for the high and the low.",
              value: "2+3",
            },
            {
              title: "Pot-limit",
              text: "A bet can't be larger than the pot.",
              value: "PL",
            },
            {
              title: "Low qualifier",
              text: "Five different cards, eight or lower. No low, and the whole pot goes to the high.",
              value: "8",
            },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Big O?",
      blocks: [
        {
          t: "p",
          text: "Big O is a variant of [Omaha](/learn/omaha) with community cards, a [button](/learn/glossary/button) and [blinds](/learn/glossary/blinds). Each player gets **five hole cards**, and the board comes as [flop](/learn/glossary/flop), turn and river. It is played [pot-limit](/learn/glossary/nl-pl-fl) (a bet can't be larger than the pot) and always **hi-lo**: half the pot goes to the best high hand and half to the best low hand, if there is one. How the low hand works and how the pot is split is covered in detail in the [Omaha hi-lo rules](/learn/omaha-hi-lo).",
        },
        {
          t: "p",
          text: "Five cards give **10 two-card combinations**, versus six in regular Omaha. Every opponent has almost twice as many ways to make a strong hand, so [two pair](/learn/glossary/two-pair) and trips rarely win at showdown, and the pot usually goes to a straight, a [flush](/learn/glossary/flush) or better.",
        },
      ],
    },
    {
      id: "name",
      title: "Where the name comes from",
      blocks: [
        {
          t: "p",
          text: "The full name of the game is **5-Card Pot-Limit Omaha Hi-Lo 8 or Better**: five-card pot-limit Omaha hi-lo with an eight-or-better [qualifier](/learn/glossary/qualifier). That's a mouthful at the table, so players shortened it to **Big O**: \"big\" because you hold more cards than in regular four-card Omaha.",
        },
      ],
    },
    {
      id: "rule23",
      title: "The 2 + 3 rule",
      blocks: [
        {
          t: "p",
          text: "Your hand is always made of **exactly two hole cards** and **exactly three board cards**, separately for the high hand and the low hand, and the two hole cards can be different for each. Holding five cards doesn't let you use three: the extra three simply don't play.",
        },
        {
          t: "cards",
          cards: ["As", "2d", "6c", "9h", "Kc"],
          size: "sm",
          caption: "**Hand**",
        },
        {
          t: "cards",
          cards: ["Qs", "8s", "4s", "3s", "Jd"],
          size: "sm",
          caption: "**Board**",
        },
        {
          t: "cards",
          cards: ["As", "Kc", "Qs", "Jd", "8s"],
          size: "sm",
          caption: "**High**: ace high, not a flush",
        },
        {
          t: "cards",
          cards: ["8s", "4s", "3s", "2d", "As"],
          size: "sm",
          caption: "**Low**: 8-4-3-2-A, with A♠ 2♦ from the hand",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Not a flush and not 6-4-3-2-A.",
          text: "There are four spades on the board, but you hold only one spade, so there is no ace-high flush. For the low you would like to use A-2-6 from your hand and 3-4 from the board, but exactly two hole cards are allowed: the best low is A♠ 2♦ plus 8♠ 4♠ 3♠, which is 8-4-3-2-A. If you could use any five cards, as in hold'em, the same cards would make the nut flush and 6-4-3-2-A.",
        },
      ],
    },
    {
      id: "flow",
      title: "Hand flow and pot-limit betting",
      blocks: [
        {
          t: "p",
          text: "The order is as in hold'em and Omaha: the button, the small and big blinds, four betting rounds. [Preflop](/learn/glossary/preflop) the player to the left of the big blind acts first; from the flop on, the first active player to the left of the button acts first. After the [river](/learn/glossary/river) comes the showdown and the split.",
        },
        {
          t: "p",
          text: "The maximum bet is **the size of the pot**. If someone has already bet in front of you, first count a call in your head, then raise by the whole resulting pot.",
        },
        {
          t: "table",
          head: ["Situation", "How to count", "Maximum"],
          rows: [
            [
              "Preflop, blinds 50/100, you act first",
              "Call 100 → pot is 250 → raise by 250",
              "Raise to 350",
            ],
            [
              "Flop, pot is 850, no bets yet",
              "A bet the size of the pot",
              "Bet 850",
            ],
            [
              "Flop, pot is 850, an opponent bet 500",
              "Call 500 → pot is 1,850 → raise by 1,850",
              "Raise to 2,350",
            ],
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Why pot-limit.",
          text: "Five cards give so many draws and strong hands that in no-limit the game would come down to preflop all-ins. Limiting bets to the size of the pot leaves room for decisions on every [street](/learn/glossary/street).",
        },
      ],
    },
    {
      id: "hilo",
      title: "High and low hand",
      blocks: [
        {
          t: "p",
          text: "The high hand is made by the usual hand rankings. The low must pass the \"8 or Better\" qualifier:",
        },
        {
          t: "list",
          items: [
            "five cards of **different ranks**: pairs don't count;",
            "the highest card is **an eight or lower**;",
            "the ace counts as one, and straights and flushes don't hurt a low. The best low is 5-4-3-2-A, the [wheel](/learn/glossary/wheel).",
          ],
        },
        {
          t: "p",
          text: "Lows are compared starting from the highest card: 7-5-3-2-A beats 8-4-3-2-A. For a low you need **three different cards eight or lower on the board** and two more such cards in your hand. If there are fewer than three different low cards on the board, nobody has a low and the whole pot goes to the high hand. When the pot doesn't split evenly, the odd chip goes to the high hand. If the lows are equal, the low half is split and each player gets a quarter of the pot: they're [quartered](/learn/glossary/quartering).",
        },
      ],
    },
    {
      id: "example",
      title: "Hand walkthrough: a flush against the nut low",
      blocks: [
        {
          t: "p",
          text: "Blinds 50/100, everyone has 10,000. Anna opens with a pot-sized raise to 350. You call on the button, the blinds fold: the pot is **850**.",
        },
        {
          t: "cards",
          cards: ["Ad", "2c", "3d", "Kh", "Qc"],
          size: "sm",
          caption: "**You**: A-2-3, the makings of the best low",
        },
        {
          t: "cards",
          cards: ["Ks", "Qs", "Jd", "Th", "6d"],
          size: "sm",
          caption: "**Anna**: high connected cards and two spades",
        },
      ],
    },
    {
      id: "flop",
      title: "4♠ 7♠ J♣ · pot 850",
      badge: "Flop",
      blocks: [
        {
          t: "p",
          text: "Two low cards: nobody has a low yet, but any A, 2, 3, 5, 6 or 8 will give you one, since you'd play two of your A-2-3 that don't pair the board. Anna has a pair of jacks and a flush draw. Anna bets 500, you call: the pot is **1,850**.",
        },
      ],
    },
    {
      id: "turn",
      title: "5♠ · pot 1,850",
      badge: "Turn",
      blocks: [
        {
          t: "p",
          text: "The five is the third low card. You now have the **nut low**, the best possible low: A♦ 2♣ from your hand plus 4♠ 5♠ 7♠, for 7-5-4-2-A. Anna has made a flush: K♠ Q♠ plus three spades on the board. Anna bets 1,000, you call: the pot is **3,850**. There is no reason for you to raise: you have no high hand, and you can't win more than half the pot.",
        },
        {
          t: "pokerTable",
          street: "River · showdown",
          pot: "3,850",
          board: [
            "4s",
            "7s",
            { c: "Jc", state: "dim" },
            "5s",
            { c: "9d", state: "dim" },
          ],
          seats: [
            {
              pos: 1,
              name: "You · low",
              stack: "collect 1,925",
              marker: "D",
              state: "winner",
              cards: [
                { c: "Ad", state: "win" },
                { c: "2c", state: "win" },
                { c: "3d", state: "dim" },
                { c: "Kh", state: "dim" },
                { c: "Qc", state: "dim" },
              ],
            },
            {
              pos: 4,
              name: "Anna · high",
              stack: "collects 1,925",
              state: "winner",
              cards: [
                { c: "Ks", state: "win" },
                { c: "Qs", state: "win" },
                { c: "Jd", state: "dim" },
                { c: "Th", state: "dim" },
                { c: "6d", state: "dim" },
              ],
            },
          ],
          caption:
            "The river is the 9♦, both check. Anna: king-high flush (K♠ Q♠ + 4♠ 7♠ 5♠). You: 7-5-4-2-A (A♦ 2♣ + 4♠ 5♠ 7♠). Anna's only card eight or lower is the 6♦, so she has no low.",
        },
        {
          t: "table",
          head: ["Player", "Put in", "High half", "Low half", "Result"],
          rows: [
            ["Anna", "1,850", "1,925", "—", "+75"],
            ["You", "1,850", "—", "1,925", "+75"],
            ["Blinds", "150", "—", "—", "−150"],
          ],
          caption: "Pot 3,850: who put in how much and got back how much",
        },
        {
          t: "p",
          text: "Both hands are the best in their half, yet each player made only 75, half of the blinds. That is a typical split in Big O: the money is made in hands where one player takes the whole pot, a [scoop](/learn/glossary/scoop).",
        },
      ],
    },
    {
      id: "traps",
      title: "Common traps",
      blocks: [
        {
          t: "h3",
          text: "A wheel in your hand isn't a wheel",
        },
        {
          t: "cards",
          cards: ["Ah", "2h", "3c", "4d", "5s"],
          size: "sm",
          caption: "**Hand**",
        },
        {
          t: "cards",
          cards: ["Kc", "Qd", "9s", "8h", "6c"],
          size: "sm",
          caption: "**Board**",
        },
        {
          t: "callout",
          tone: "warn",
          title: "No straight and no low.",
          text: "You hold A-2-3-4-5, but only two cards from your hand can be used. There are only two cards of eight or lower on the board (8♥ and 6♣), and you need three, so there is no low. There is no straight either. The best hand is **ace high**.",
        },
        {
          t: "h3",
          text: "Two pair and trips are weak hands",
        },
        {
          t: "p",
          text: "With ten two-card combos in each hand, your opponents far more often have a straight or a flush. If there are three or four players in the pot and big bets are going in, two pair or trips are usually behind.",
        },
        {
          t: "h3",
          text: "Counterfeited low",
        },
        {
          t: "p",
          text: "If your low relies on a single pair of cards, say A-2, a deuce on the board counterfeits it: the deuce is now a community card, and an opponent with A-3 or A-4 now beats you. Protecting yourself is easier in Big O than in regular Omaha: keep three or four different low cards in your hand (A-2-3, A-2-4-5), and when you're counterfeited, you have a backup.",
        },
        {
          t: "h3",
          text: "Quartering",
        },
        {
          t: "p",
          text: "A-2 in your hand comes up more often in Big O than in regular Omaha, so identical lows are common. Two equal lows split the low half, and each gets a quarter of the pot. Playing only for the low with no chance at the high is a sure way to lose money even with the nut low.",
        },
      ],
    },
    {
      id: "starting",
      title: "Starting hands",
      blocks: [
        {
          t: "p",
          text: "The best hands play **both ways**: an ace with one or two small cards for the low, and suits or high connected cards for the high. All five cards should work together: a fifth dead card only weakens the hand.",
        },
        {
          t: "grid",
          items: [
            {
              title: "Strong",
              text: "Two aces, A-2-3, and double-suited hands with an ace: both the low and the nut flush.",
              value: "",
              cards: ["As", "Ah", "2s", "3h", "Kc"],
            },
            {
              title: "High only",
              text: "Playable if there are few low cards on the flop. On a low flop, fold.",
              value: "",
              cards: ["Ks", "Qs", "Jd", "Td", "9c"],
            },
            {
              title: "Fold",
              text: "Middle cards: a low without an ace is weak, and your straights tend to be the low (idiot) end.",
              value: "",
              cards: ["9h", "8d", "7s", "6c", "6h"],
            },
          ],
        },
      ],
    },
    {
      id: "vs",
      title: "Big O and Omaha hi-lo",
      blocks: [
        {
          t: "table",
          head: ["", "Omaha hi-lo", "Big O"],
          rows: [
            ["Cards in hand", "4", "5"],
            ["Two-card combos", "6", "10"],
            ["Different starting hands", "270,725", "2,598,960"],
            ["Rule", "Exactly 2 from the hand + 3 from the board", "Same"],
            ["Limit", "Limit or pot-limit", "Pot-limit"],
            [
              "What wins",
              "Two pair and trips win noticeably more often",
              "Usually you need a straight, a flush or better",
            ],
          ],
        },
      ],
    },
    {
      id: "wsop",
      title: "Big O at the WSOP",
      blocks: [
        {
          t: "table",
          head: ["Year", "What happened"],
          rows: [
            [
              "2015",
              "Big O first appears at the WSOP, as one of the games in the Dealer's Choice event, where players take turns picking the game",
            ],
            [
              "2016",
              "The Omaha Mix event: PLO hi-lo, limit Omaha hi-lo and Big O in rotation",
            ],
            ["2017", "Big O joins the Big Bet Mix event"],
            [
              "2023",
              "The first stand-alone Big O bracelet event: $1,500, 1,458 entrants. Scott Abrams won $315,203",
            ],
            [
              "2024",
              "The first $10,000 Big O championship: 332 entrants. John Fauver won $681,998",
            ],
            [
              "2025",
              "The $10,000 championship drew 402 entrants. Veerachai Wongsaiburana won $784,353",
            ],
            [
              "2026",
              "The $10,000 championship drew 456 entrants. Daniel Aharoni won $861,287",
            ],
          ],
        },
        {
          t: "p",
          text: "Similar games: [Omaha](/learn/omaha), four cards, high hand only; [Omaha hi-lo](/learn/omaha-hi-lo), four cards and the same split; [stud hi-lo](/learn/stud-hi-lo), the split and the eight qualifier without community cards.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Can I use three hole cards, since I have five?",
      a: "No. Exactly two from your hand and exactly three from the board, for the high hand and, separately, for the low.",
    },
    {
      q: "Is Big O always played hi-lo?",
      a: "Yes, the name itself means five-card Omaha hi-lo. Five-card Omaha for the high hand only goes by another name: 5-Card PLO, or PLO5.",
    },
    {
      q: "What if nobody has a low?",
      a: "The pot isn't split: the best high hand takes all of it. This happens if there are fewer than three different cards eight or lower on the board, or nobody has two suitable cards in their hand.",
    },
    {
      q: "Can I use different hole cards for the high and the low?",
      a: "Yes. The hands are made independently: each uses its own two hole cards and its own three board cards.",
    },
    {
      q: "How many players can sit at the table?",
      a: "Up to eight. Nine players would need 45 cards for hands, 5 for the board and 3 burn cards: 53, and the deck has only 52. At the WSOP Big O is played at eight-handed tables (8-max). The fewer the players, the easier it is to read the hand.",
    },
    {
      q: "Why are the pots in Big O so big?",
      a: "Everyone has strong hands and lots of draws, and the game is pot-limit: bets grow with the pot, and several players often reach the river.",
    },
    {
      q: "Where should I start if I haven't played Omaha?",
      a: "With regular Omaha and Omaha hi-lo: the 2 + 3 rule and the low hand are the same there, but with fewer cards mistakes are easier to spot and cheaper.",
    },
  ],
  related: ["omaha-hi-lo", "omaha", "big-bet-mix"],
  tile: {
    text: "Omaha hi-lo with five hole cards: two from your hand, three from the board, the pot split in half.",
    tone: "blue",
    cards: ["As", "2d", "3c"],
    abbr: "5O",
  },
  seo: {
    title: "Big O poker rules: five-card Omaha Hi-Lo",
    description:
      "Big O rules: five hole cards, the two-plus-three rule, pot-limit betting, the high and low hand, and how it differs from Omaha Hi-Lo, with a sample hand.",
  },
} satisfies LearnPage;

export default page;
