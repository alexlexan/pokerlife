// Frame pApS3wdofU (desktop) / m_D_pyZ90d (mobile). Keep the structure identical to ru/short-deck.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "short-deck",
  title: "Short Deck",
  h1: "Short Deck: Hold'em with a shorter deck",
  subtitle: "Short Deck · 6+ Hold'em",
  level: "intermediate",
  minutes: 10,
  prereq: "You need to know the Hold'em rules",
  updated: "2026-12-11",
  lead: "Short Deck, or 6+ Hold'em, is Hold'em without the twos, threes, fours and fives. With fewer cards, strong hands show up more often, pots grow faster, and the hand rankings change in one important place. The game grew out of high-stakes games in Asia, especially in Macau, and became famous through Triton, a series of high-roller tournaments and cash games with some of the highest buy-ins in poker: in 2018 the series ran the first broadcast Short Deck tournaments. Since 2019 Short Deck has also appeared on the WSOP schedule (the World Series of Poker, the biggest series in the world, held every summer in Las Vegas).",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "36", title: "Cards in the deck", text: "Every card from the two to the five is removed." },
            { value: "2+5", title: "Like Hold'em", text: "Two hole cards, five on the board, four betting rounds." },
            { value: "♥", title: "A flush beats a full house", text: "A [flush](/learn/glossary/flush) is harder to make, so it ranks higher." },
            { value: "A", title: "Everyone antes", text: "Usually no small and big [blinds](/learn/glossary/blinds): everyone posts an [ante](/learn/glossary/ante) before the deal." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Short Deck?",
      blocks: [
        {
          t: "p",
          text: "Everything you know about Hold'em works here: the [button](/learn/glossary/button), four betting rounds, the best five cards out of seven, and you can play one of your cards or play the board. Only the deck, the ranking of two hands and the [forced bets](/learn/glossary/forced-bet) change. Short Deck is most often played no-limit, usually six-handed, and sometimes with eight or nine players at the table.",
        },
      ],
    },
    {
      id: "deck",
      title: "The 36-card deck",
      blocks: [
        {
          t: "p",
          text: "Sixteen cards are removed from a regular deck: all the twos, threes, fours and fives. That leaves nine ranks, from the six up to the ace.",
        },
        {
          t: "cards",
          size: "sm",
          cards: [
            { c: "2s", state: "dim" },
            { c: "3h", state: "dim" },
            { c: "4c", state: "dim" },
            { c: "5d", state: "dim" },
            "6s",
            "7h",
            "8c",
            "9d",
            "Ts",
            "Jh",
            "Qc",
            "Kd",
            "As",
          ],
          caption: "× 4 suits = 36 cards",
        },
        {
          t: "p",
          text: "The ace can still play low, but now it stands in for the five: the lowest [straight](/learn/glossary/straight) is **A-6-7-8-9**.",
        },
      ],
    },
    {
      id: "ranking",
      title: "Hand rankings",
      blocks: [
        {
          t: "p",
          text: "In a Short Deck there are only nine cards of each suit, so a flush is harder to make than a [full house](/learn/glossary/full-house). Since the rarer hand ranks higher, **a flush ranks above a full house**. This is the main change, accepted almost everywhere.",
        },
        {
          t: "table",
          head: ["Rank", "Hold'em", "Short Deck"],
          rows: [
            ["1", "Royal flush", "Royal flush"],
            ["2", "Straight flush", "Straight flush"],
            ["3", "Four of a kind", "Four of a kind"],
            ["4", "Full house", "**Flush**"],
            ["5", "Flush", "**Full house**"],
            ["6", "Straight", "Straight (in some games, three of a kind)"],
            ["7", "Three of a kind", "Three of a kind (in some games, a straight)"],
            ["8–10", "Two pair, one pair, [high card](/learn/glossary/high-card)", "Unchanged"],
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Straight or trips?",
          text: "In a Short Deck a straight comes about twice as often as three of a kind: out of seven cards, roughly 14% against 7%. Even so, in most games **a straight beats three of a kind**, as in regular Hold'em. In some games trips rank higher, because they are rarer. Check the table rules before you play.",
        },
        { t: "h3", text: "An example with cards" },
        {
          t: "versus",
          sep: "vs",
          sides: [
            { cards: ["As", "8s"], title: "Anna", note: "ace-high flush", win: true },
            { cards: ["9h", "9d"], title: "Boris", note: "full house: nines full of kings" },
          ],
          board: ["Ks", "Kd", "9s", "7s", "6h"],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Anna wins.",
          text: "In Hold'em Boris's full house would take the pot, but in Short Deck a flush is higher.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            { cards: ["Ts", "9c"], title: "Anna", note: "queen-high straight", win: true },
            { cards: ["8d", "8c"], title: "Boris", note: "three eights" },
          ],
          board: ["Qc", "Jd", "8h", "7c", "6d"],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Anna usually wins.",
          text: "In most games a straight beats three of a kind, as in Hold'em. But if the table rules rank trips above a straight, Boris takes the pot.",
        },
      ],
    },
    {
      id: "ante",
      title: "Antes instead of blinds",
      blocks: [
        {
          t: "p",
          text: "The most common format is **ante only**: before the deal every player posts the same small amount, and the button adds one more, **the button blind**, usually worth one or two antes. The minimum bet is the size of the button blind. [Preflop](/learn/glossary/preflop) the player to the left of the button acts first and the button acts last, as on every later street.",
        },
        {
          t: "p",
          text: "There is also a version with regular blinds, as in Hold'em, in which case betting works exactly as in Hold'em.",
        },
        {
          t: "pokerTable",
          street: "Preflop · ante 100",
          pot: "800",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "9,900", bet: "100", state: "active", cards: ["As", "Ks"] },
            { pos: 2, name: "Player 2", stack: "9,900", bet: "100", cards: [] },
            { pos: 3, name: "Player 3", stack: "9,900", bet: "100", cards: [] },
            { pos: 4, name: "Player 4", stack: "9,700", bet: "300", marker: "D", cards: [] },
            { pos: 5, name: "Player 5", stack: "9,900", bet: "100", cards: [] },
            { pos: 6, name: "Player 6", stack: "9,900", bet: "100", cards: [] },
          ],
          caption: "Six players post an ante of 100 each, and the button adds a button blind of 200. The pot is 800 before the first bet.",
        },
      ],
    },
    {
      id: "flow",
      title: "How a hand plays out",
      blocks: [
        {
          t: "p",
          text: "From here it is regular Hold'em: two cards to each player, a betting round, the [flop](/learn/glossary/flop), a betting round, the [turn](/learn/glossary/turn), the [river](/learn/glossary/river) and the [showdown](/learn/glossary/showdown). The pot goes to the best five-card hand by the Short Deck rankings, or to the player whose bet nobody called.",
        },
      ],
    },
    {
      id: "third-card",
      title: "The third-card variant",
      blocks: [
        {
          t: "p",
          text: "There is a popular variation in which the river isn't dealt. Instead of a fifth community card, everyone gets **a third hole card**, and the last betting round is played with it. Four community cards stay on the board, and the hand is built as in Omaha: **exactly two** of your three hole cards and **exactly three** of the four board cards. Check which version is being played before you start.",
        },
        { t: "p", text: "**Board** {Ks} {Qd} {9c} {7h}" },
        { t: "p", text: "**Anna** {Ah} {Jc} {Td}: a king-high straight" },
        {
          t: "callout",
          tone: "tip",
          title: "A king-high straight, not an ace-high one.",
          text: "Anna uses J♣ 10♦ from her hand and K♠ Q♦ 9♣ from the board. For an ace-high straight she would need three cards from her hand, the A, J and 10, and only two are allowed.",
        },
      ],
    },
    {
      id: "odds",
      title: "Why the odds change",
      blocks: [
        {
          t: "p",
          text: "With the small cards gone, most of the junk hands are gone too. Pairs and strong **draws** (hands that need one more card to make a straight or a flush) arrive far more often, so hands run closer in strength and preflop all-ins happen constantly. The odds of completing a draw change as well. [Outs](/learn/glossary/outs) are the cards that improve your hand.",
        },
        {
          t: "table",
          head: ["After the flop you have…", "Hold'em, by the river", "Short Deck, by the river"],
          rows: [
            ["An open-ended straight draw (8 outs)", "≈ 32%", "≈ 46%"],
            ["A flush draw", "≈ 35%", "≈ 30%: only five outs"],
            ["Different starting hands", "1,326", "630"],
          ],
        },
        {
          t: "p",
          text: "The takeaway: an open-ended straight draw in Short Deck comes in by the river about 46% of the time, so against a made hand it is often close to a coin flip, around 50-50, while a flush draw is clearly weaker than Hold'em experience suggests.",
        },
        {
          t: "p",
          text: "Strong pocket pairs arrive more often too. Of the 630 starting hands, six are pocket aces, so AA comes up in about 0.95% of hands against 0.45% in Hold'em, more than twice as often. But **top pair** (a pair with the highest board card) is worth less than in Hold'em: your opponents make two pair and straights much more often.",
        },
      ],
    },
    {
      id: "starting-hands",
      title: "Starting hands",
      blocks: [
        {
          t: "p",
          text: "High cards that make straights are valuable: **connected Broadway cards** like A-K, K-Q and Q-J, especially suited. Broadway cards are the ten and higher, and connected means neighbors in rank. Middle pairs lose value: your opponent makes a straight far more often than in Hold'em.",
        },
        {
          t: "grid",
          items: [
            { title: "Strong", cards: ["As", "Ks"], text: "AA, KK, AK, suited AQ, suited KQ." },
            { title: "Playable", cards: ["Jh", "Th"], text: "Connected cards ten or higher; pairs of queens or better." },
            { title: "Careful", cards: ["7c", "7d"], text: "Small pairs and gapped cards often lose to a straight." },
          ],
        },
      ],
    },
    {
      id: "quiz",
      title: "Test yourself",
      blocks: [
        {
          t: "quizBanner",
          title: "Who won at short deck?",
          text: "10 showdown hands: a flush beats a full house and A-6-7-8-9 is a straight.",
          href: "/learn/quiz/short-deck",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Why does a flush beat a full house?",
      a: "Each suit has nine cards left instead of thirteen, so five cards of one suit are now harder to make than a full house. The hand that comes up less often ranks higher.",
    },
    {
      q: "What does the lowest straight look like?",
      a: "A-6-7-8-9: the ace stands in for the missing five. The highest is the usual 10-J-Q-K-A.",
    },
    {
      q: "Does three of a kind rank above or below a straight?",
      a: "Below in most games: a straight beats trips, as in regular Hold'em. In some games trips rank higher, because they are rarer. Check the table rules.",
    },
    {
      q: "How many people play at the table?",
      a: "Usually six: that's the norm, with more action and deep stacks. Sometimes eight or nine sit down, and there are still enough cards: nine players need 18 cards for hands, 5 for the board and 3 burned, 26 of the 36 in all.",
    },
    {
      q: "Is Short Deck easier than Hold'em?",
      a: "The rules are almost the same, but the usual math stops working: straight draws are stronger, flush draws are weaker and pairs lose value. Experienced Hold'em players have to relearn.",
    },
    {
      q: "Where is Short Deck played?",
      a: "Mostly in Triton series tournaments and in online cash games. Short Deck has appeared at the WSOP since 2019, though not every year.",
    },
  ],
  related: ["texas-holdem", "hand-rankings", "omaha"],
  tile: {
    text: "36 cards, no twos to fives. A flush beats a full house, and the ace also makes the low straight A-6-7-8-9.",
    tone: "violet",
    cards: ["6h", "7h"],
    abbr: "6+",
  },
  seo: {
    title: "Short Deck poker rules (6+ Hold'em)",
    description:
      "Short Deck rules: a 36-card deck, a flush beats a full house, the A-6-7-8-9 straight and antes instead of blinds. How the odds change and what to play.",
  },
} satisfies LearnPage;

export default page;
