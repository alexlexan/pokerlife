// Frame A2QLrER95E (desktop) / Hdogkeni7p (mobile). Keep the structure identical to ru/stud-hi-lo.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "stud-hi-lo",
  title: "Stud Hi-Lo",
  h1: "Stud Hi-Lo: seven cards and a pot split two ways",
  subtitle: "Seven Card Stud Hi-Lo · Stud 8 or Better",
  level: "advanced",
  minutes: 14,
  updated: "2026-12-11",
  lead: "The cards are dealt as in regular Seven Card Stud: [antes](/learn/glossary/ante), a [bring-in](/learn/glossary/bring-in), three cards face down and four face up, five betting rounds. But the pot is split as in Omaha Hi-Lo: half goes to the best high hand, half to the best low hand, if anyone has one. Each player makes two hands out of their seven cards, and the same cards can work for both.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            {
              title: "Your own cards",
              text: "Three face down and four face up. No community cards.",
              value: "7",
            },
            {
              title: "Pot split in half",
              text: "One half goes to the high hand, the other to the low.",
              value: "½",
            },
            {
              title: "Low qualifier",
              text: "Five different cards, eight or lower.",
              value: "8",
            },
            {
              title: "For each hand",
              text: "Any five cards for the high and any five for the low.",
              value: "5 of 7",
            },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Stud Hi-Lo?",
      blocks: [
        {
          t: "p",
          text: "The game goes by several names: **Seven Card Stud Hi-Lo**, **Stud 8 or Better**, or **Stud/8** for short. Eight-or-better is the key condition: a low hand counts only if it has no card higher than an eight. In the HORSE mix, Stud Hi-Lo is the letter \"E\" (for eight-or-better).",
        },
        {
          t: "p",
          text: "There are no community cards, and no button or blinds either. Everything you need to know about dealing and exposed cards is in the [Seven Card Stud rules](/learn/seven-card-stud); everything about the low hand and the split is in the [Omaha Hi-Lo rules](/learn/omaha-hi-lo). Here is how these two parts work together and how Stud Hi-Lo differs from both games.",
        },
        {
          t: "p",
          text: "Two to eight players can play. If all eight reach seventh [street](/learn/glossary/street), the deck runs out: the last card is dealt face up in the middle of the table as a single community card shared by everyone.",
        },
        {
          t: "cards",
          cards: ["Ad", "3c", "5h", "2s", "Jc", "7d", "Ts"],
          size: "sm",
          caption:
            "1: down; 2: down; 3: up · third street; 4: up · fourth; 5: up · fifth; 6: up · sixth; 7: down · seventh.",
        },
        {
          t: "p",
          text: "Your seven cards from the walkthrough below. Your opponents see only 5♥ 2♠ J♣ 7♦, which already tells them you're going low.",
        },
      ],
    },
    {
      id: "ante",
      title: "Antes and the bring-in",
      blocks: [
        {
          t: "p",
          text: "Before the deal everyone posts an **ante**, a small forced bet, usually about a fifth of the small bet. Then each player gets two cards face down and one face up. The player with the **lowest upcard** must open the betting with the **bring-in**. The bring-in is a partial bet. Instead of posting it, that player may bet the full small bet, which is called **completing** (a [completion](/learn/glossary/complete)).",
        },
        {
          t: "p",
          text: "**For the bring-in the ace is a high card.** In hi-lo the ace is almost always valuable for the low, but when choosing the bring-in it counts as higher than the king. If two players share the lowest [upcard](/learn/glossary/upcard-downcard), under the rules of many rooms suit breaks the tie (some rooms use seat order instead: the player closest to the dealer's left pays):",
        },
        {
          t: "p",
          text: "{2c} clubs < {2d} diamonds < {2h} hearts < {2s} spades",
        },
      ],
    },
    {
      id: "street3",
      title: "Third street",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "The bring-in opens the betting, then action goes clockwise: you can fold, call the bring-in, complete or raise.",
        },
        {
          t: "pokerTable",
          street: "Third street · limit 100/200",
          pot: "410",
          board: [],
          seats: [
            {
              pos: 1,
              name: "You",
              stack: "4,880",
              bet: "100",
              state: "active",
              cards: ["Ad", "3c", "5h"],
            },
            {
              pos: 3,
              name: "Anna",
              stack: "4,880",
              bet: "100",
              cards: ["xx", "xx", "9c"],
            },
            {
              pos: 4,
              name: "Boris · bring-in",
              stack: "folded",
              state: "folded",
              cards: ["xx", "xx", "2d"],
            },
            {
              pos: 5,
              name: "Vika · completes",
              stack: "4,880",
              bet: "100",
              cards: ["xx", "xx", "As"],
            },
          ],
          caption:
            "Limit 100/200, ante 20, bring-in 30. Boris's 2♦ is the lowest upcard: Vika's ace counts as high for the bring-in. Boris posts 30, Vika completes to 100, you and Anna call, Boris folds. The pot is 410.",
        },
      ],
    },
    {
      id: "order",
      title: "Streets and the order of action",
      blocks: [
        {
          t: "p",
          text: "In stud, a **street** is each new card plus the betting round that follows. Streets are named after the number of cards each player holds: three on third street, seven on seventh.",
        },
      ],
    },
    {
      id: "street4",
      title: "Fourth street",
      badge: "Round 2",
      blocks: [
        {
          t: "p",
          text: "Everyone gets one more upcard. From this round until the end of the hand, **the player showing the best high hand acts first**. Low upcards don't affect the order of action, and the ace is high here too. If two boards tie, the one closest to the dealer's left acts first. There's no bring-in anymore, so the first player can check.",
        },
        {
          t: "pokerTable",
          street: "Fourth street",
          pot: "710",
          board: [],
          seats: [
            {
              pos: 1,
              name: "You",
              stack: "4,780",
              bet: "100",
              state: "active",
              cards: ["Ad", "3c", "5h", "2s"],
            },
            {
              pos: 3,
              name: "Anna",
              stack: "4,780",
              bet: "100",
              cards: ["xx", "xx", "9c", "Qh"],
            },
            {
              pos: 4,
              name: "Boris",
              stack: "4,950",
              state: "folded",
              cards: [],
            },
            {
              pos: 5,
              name: "Vika · acts first",
              stack: "4,780",
              bet: "100",
              state: "active",
              cards: ["xx", "xx", "As", "8d"],
            },
          ],
          caption:
            "Nobody has a pair, so the high cards are compared: Vika's A-8 beats Anna's Q-9 and your 5-2. Vika bets 100, you and Anna call: the pot is 710. Your 5♥ 2♠ are great cards for the low, but they don't change the order of action.",
        },
      ],
    },
    {
      id: "street56",
      title: "Fifth and sixth streets",
      badge: "Rounds 3–4",
      blocks: [
        {
          t: "p",
          text: "One more upcard on each street and a betting round after each. From fifth street on, the bet doubles to the **big bet**. The best showing hand still acts first, and the order can change from street to street: if someone pairs their board, they act first from then on.",
        },
      ],
    },
    {
      id: "street7",
      title: "Seventh street",
      badge: "Round 5",
      blocks: [
        {
          t: "p",
          text: "The last card comes **face down**. Whoever acted first on sixth street acts first again. After the last betting round comes the [showdown](/learn/glossary/showdown).",
        },
      ],
    },
    {
      id: "bets",
      title: "Betting",
      blocks: [
        {
          t: "p",
          text: "Stud hi-lo is almost always played with **fixed bets** (limit). Stakes are written as two numbers, the small bet and the big bet: for example, 100/200.",
        },
        {
          t: "table",
          head: ["Street", "Bet and raise size", "Example at 100/200"],
          rows: [
            [
              "Ante",
              "A small contribution from everyone before the deal",
              "20",
            ],
            ["3rd", "Bring-in, or a completion to the small bet", "30 or 100"],
            ["4th", "Small bet, even if someone shows a pair", "100"],
            ["5th, 6th, 7th", "Big bet", "200"],
          ],
        },
        {
          t: "p",
          text: "One bet and up to three raises per round. **Difference from regular stud:** in regular stud an [open pair](/learn/glossary/open-pair) on fourth street lets players bet the big bet; in Stud Hi-Lo (under Robert's Rules of Poker) it doesn't. Some rooms still allow the big bet here, so check the house rules before you play.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Why limit.",
          text: "The pot here is often split, and it is hard to take it all. Fixed bets make the game calmer: a mistake costs one bet, not a whole stack. But the pot grows fast: by sixth street one bet is usually only a small share of it.",
        },
      ],
    },
    {
      id: "hilo",
      title: "High and low hand",
      blocks: [
        {
          t: "p",
          text: "At showdown each player makes **two hands** out of seven cards: the best high hand (\"hi\") by the usual hand rankings and the best low hand (\"lo\"). The two hands can use different cards or share some. Unlike Omaha, there is no \"two from your hand and three from the board\" rule: any five of your seven cards work, whether face up or face down. A player who wins neither half may throw their cards away without showing them; online, auto-muck does this for you.",
        },
        {
          t: "p",
          text: "Conditions for the low hand:",
        },
        {
          t: "list",
          items: [
            "all five cards are **of different ranks**: a pair is no good for a low;",
            "the highest card is **an eight or lower**;",
            "the ace counts as one, and straights and flushes don't hurt a low.",
          ],
        },
        {
          t: "cards",
          cards: ["Ad", "3c", "5h", "2s", "Jc", "7d", "Ts"],
          size: "sm",
          caption: "**Your 7 cards**",
        },
        {
          t: "cards",
          cards: ["Ad", "Jc", "Ts", "7d", "5h"],
          size: "sm",
          caption: "**High**: ace high",
        },
        {
          t: "cards",
          cards: ["7d", "5h", "3c", "2s", "Ad"],
          size: "sm",
          caption:
            "**Low**: 7-5-3-2-A, five different cards eight or lower",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Two hands from the same cards.",
          text: "The A♦, 7♦ and 5♥ work for both the high and the low, and that's allowed. For the high you have only an ace, but the low 7-5-3-2-A is strong: it can be beaten only by the [wheel](/learn/glossary/wheel), any six-low and 7-4-3-2-A.",
        },
        {
          t: "p",
          text: "Lows are compared **starting from the highest card**: the one whose highest card is lower wins, and if they are equal, the next cards are compared. For details and examples, see the [Omaha Hi-Lo rules](/learn/omaha-hi-lo).",
        },
        {
          t: "table",
          head: ["Low hand", "What to know about it"],
          rows: [
            [
              "5-4-3-2-A",
              "The wheel: the best low and also a straight for the high hand",
            ],
            ["6-4-3-2-A", "The best six-low"],
            ["7-5-3-2-A", "Your hand from the example: a strong seven-low"],
            ["8-7-6-5-4", "The weakest hand that still makes the qualifier"],
            ["9-4-3-2-A", "Not a low: the nine is above the qualifier"],
            ["8-8-4-2-A", "Not a low: a pair leaves only four different cards"],
          ],
        },
      ],
    },
    {
      id: "example",
      title: "Hand walkthrough: one half to you, the other to Anna",
      blocks: [
        {
          t: "p",
          text: "Let's follow the hand from third street. On fifth street Vika catches the 8♣ for an open pair of eights, and now she acts first. Fifth and sixth streets: Vika bets 200, you and Anna call. On seventh Vika checks, you bet 200, both opponents call. Each of the three put in 820 (ante 20, then 100, 100, 200, 200 and 200), plus Boris's ante and bring-in: the pot is **2,510**.",
        },
        {
          t: "p",
          text: "The last player to bet or raise shows first (that's you), then the others clockwise. Each player looks for both a high and a low hand.",
        },
        {
          t: "cards",
          cards: [
            { c: "Ks", state: "win" },
            { c: "Kd", state: "win" },
            { c: "9c", state: "win" },
            { c: "Qh", state: "dim" },
            { c: "Kc", state: "win" },
            { c: "4s", state: "dim" },
            { c: "9d", state: "win" },
          ],
          size: "sm",
          caption: "**Anna · high**: a full house, kings full of nines",
        },
        {
          t: "cards",
          cards: [
            { c: "Ad", state: "win" },
            { c: "3c", state: "win" },
            { c: "5h", state: "win" },
            { c: "2s", state: "win" },
            { c: "Jc", state: "dim" },
            { c: "7d", state: "win" },
            { c: "Ts", state: "dim" },
          ],
          size: "sm",
          caption: "**You · low**: 7-5-3-2-A",
        },
        {
          t: "cards",
          cards: [
            { c: "Qc", state: "dim" },
            { c: "Jd", state: "dim" },
            { c: "As", state: "dim" },
            { c: "8d", state: "dim" },
            { c: "8c", state: "dim" },
            { c: "6h", state: "dim" },
            { c: "3h", state: "dim" },
          ],
          size: "sm",
          caption: "**Vika · nothing**: a pair of eights, no low",
        },
        {
          t: "p",
          text: "The cards that won their half are highlighted. The 2,510 pot is split: Anna and you get 1,255 each.",
        },
        {
          t: "p",
          text: "**High.** Anna's full house (K♠ K♦ K♣ 9♣ 9♦) beats Vika's pair of eights and your ace. The best high hand is Anna's.",
        },
        {
          t: "p",
          text: "**Low.** Anna's only card eight or lower is the 4♠, so she has no low. Vika has A♠ 3♥ 6♥ 8♦ 8♣, but only four different cards: the pair of eights doesn't count. Only you have a low: 7-5-3-2-A.",
        },
        {
          t: "table",
          head: ["Player", "Put in", "High half", "Low half", "Result"],
          rows: [
            ["Anna", "820", "1,255", "—", "1,255 · **+435**"],
            ["You", "820", "—", "1,255", "1,255 · **+435**"],
            ["Vika", "820", "—", "—", "0 · **−820**"],
            ["Boris", "50", "—", "—", "0 · **−50**"],
          ],
          caption: "Pot 2,510: who put in how much and got back how much",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Vika's mistake.",
          text: "An open ace and a pair of eights looked like a hand \"both ways\", but no low came, and the pair is too weak for the high. In hi-lo the worst thing you can do is pay all the way to seventh street with no chance at either half.",
        },
      ],
    },
    {
      id: "nolow",
      title: "If there is no low",
      blocks: [
        {
          t: "p",
          text: "If nobody has five different cards of eight or lower, the pot is **not split**: the best high hand takes all of it. In stud this happens more often than you'd think: pair just one of your low cards and you no longer have five different ones.",
        },
        {
          t: "cards",
          cards: ["Qs", "Qd", "Jh", "9c", "4d", "6s", "Th"],
          size: "sm",
          caption: "**Pyotr**: a pair of queens",
        },
        {
          t: "cards",
          cards: ["Ac", "7h", "8s", "2c", "Kh", "9d", "7c"],
          size: "sm",
          caption: "**Gleb**: a pair of sevens",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Nobody has a low.",
          text: "Gleb has five cards eight or lower (A, 2, 7, 7, 8), but only four different ranks among them. He was just one small card short, a three for example. Pyotr's only cards eight or lower are the 4♦ and 6♠. The whole pot goes to Pyotr: a pair of queens is higher than a pair of sevens.",
        },
        {
          t: "h3",
          text: "The odd chip",
        },
        {
          t: "p",
          text: "If the pot doesn't split evenly, the odd chip goes to the **high hand**. With a 1,005 pot and a smallest chip of 5, the high half gets 505 and the low half 500.",
        },
      ],
    },
    {
      id: "quarter",
      title: "Quartering",
      blocks: [
        {
          t: "p",
          text: "If the low hands tie down to the last card, the low half is split between them, and each gets **a quarter of the pot**. This is called getting [quartered](/learn/glossary/quartering). Suits don't break the tie.",
        },
        {
          t: "cards",
          cards: ["Ah", "2h", "4h", "6h", "Kh", "8c", "9s"],
          size: "sm",
          caption: "**Anna**: high, ace-high flush · low, 8-6-4-2-A",
        },
        {
          t: "cards",
          cards: ["Ad", "2c", "4c", "6d", "Qs", "8d", "Jh"],
          size: "sm",
          caption: "**Boris**: high, ace high · low, 8-6-4-2-A",
        },
        {
          t: "table",
          head: ["Player", "Put in", "High half", "Low half", "Result"],
          rows: [
            ["Anna", "600", "600", "300", "900 · **+300**"],
            ["Boris", "600", "—", "300", "300 · **−300**"],
          ],
          caption: "Pot 1,200: who put in how much and got back how much",
        },
        {
          t: "p",
          text: "Boris made the same low as Anna, but got back only half of his money. That is why playing only for the low with no chance at the high is expensive.",
        },
      ],
    },
    {
      id: "starting",
      title: "Starting hands",
      blocks: [
        {
          t: "p",
          text: "The main decision comes on [third street](/learn/glossary/third-street). The best hands give a chance at **both halves**: small cards with an ace for the low and the possibility of a flush, a straight or a high pair for the high. The ace is the most valuable: it is both the lowest card and the highest.",
        },
        {
          t: "table",
          head: ["Hand", "Example", "What to do"],
          rows: [
            [
              "Three low cards with an ace",
              "{Ac} {2d} {3s}",
              "The best start: a chance at the wheel and a strong low. Play actively",
            ],
            [
              "Three low suited cards",
              "{As} {4s} {6s}",
              "Play: a low plus a flush, a hand that can [scoop](/learn/glossary/scoop) (win the whole pot)",
            ],
            [
              "A pair of aces",
              "{Ah} {Ad} {5c}",
              "A strong hand both ways, especially with a small third card",
            ],
            [
              "A high pair",
              "{Kc} {Kh} {9d}",
              "Plays only for the high. Raise to get heads-up; be more careful against several low upcards",
            ],
            [
              "Middle cards",
              "{9s} {Tc} {Jd}",
              "Fold: too high for a low, too weak for a high",
            ],
          ],
        },
        {
          t: "p",
          text: "**Read the upcards.** Three low upcards on an opponent (say, 2-5-7) probably mean they're going low and may also make a straight. High upcards, on the other hand, all but rule out a low, and then your low may be the only one.",
        },
        {
          t: "p",
          text: "**Don't chase half the pot.** If after fifth street you can only win one half, you're not drawing to the best hand for it, and the bets are big, fold more often. The best hands are those where you have a chance at the whole pot.",
        },
      ],
    },
    {
      id: "where",
      title: "Where to play",
      blocks: [
        {
          t: "p",
          text: "**WSOP.** Every summer the schedule has Stud Hi-Lo events, including the $10,000 Seven Card Stud Hi-Lo 8 or Better Championship. Matt Grapenthien won it in 2026 from a record 190 entrants: his second bracelet, after the $10,000 Seven Card Stud Championship in 2014.",
        },
        {
          t: "p",
          text: "**Mixed games.** Stud hi-lo is part of both main mixes, where the games rotate every few hands. **HORSE** is five limit games: Hold'em (H), Omaha Hi-Lo (O), Razz (R), Seven Card Stud (S) and Stud Hi-Lo (E, eight-or-better). **8-Game** is eight games: the same five plus 2-7 Triple Draw, no-limit Hold'em and [pot-limit](/learn/glossary/nl-pl-fl) Omaha.",
        },
        {
          t: "p",
          text: "Similar games: [Seven Card Stud](/learn/seven-card-stud), high hand only; [Razz](/learn/razz), low hand only; [Omaha Hi-Lo](/learn/omaha-hi-lo), the same split and eight [qualifier](/learn/glossary/qualifier), but with community cards.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Do I have to declare which half I'm playing for?",
      a: "No. The [cards speak](/learn/glossary/cards-speak) for themselves: at showdown the dealer finds each player's best high and best low hand. The pot can't be split by agreement between players.",
    },
    {
      q: "Can I play for both halves with the same cards?",
      a: "Yes. The high and the low are made independently from any five of the seven cards, and one card can work for both hands.",
    },
    {
      q: "Is the ace high or low?",
      a: "In a hand it is both: in the high it ranks above the king, in the low it counts as one. When picking the bring-in and the order of action, the ace is high.",
    },
    {
      q: "Who acts first from fourth street?",
      a: "The player with the strongest upcards as a high hand. Upcards of 2-3-4 don't change the order of action, but an open pair of deuces does.",
    },
    {
      q: "What if nobody has a low?",
      a: "The pot isn't split: the best high hand takes all of it.",
    },
    {
      q: "Do straights and flushes hurt a low hand?",
      a: "No. 5♣ 4♣ 3♣ 2♣ A♣ is the best low and at the same time a [straight flush](/learn/glossary/straight-flush) for the high. Only pairs and cards higher than an eight hurt.",
    },
    {
      q: "How does Stud Hi-Lo differ from Omaha Hi-Lo?",
      a: "The qualifier and the split are the same, but there are no community cards, and no \"two from your hand and three from the board\" rule either: any five of your seven cards work. On the other hand, some of your opponents' cards are face up.",
    },
  ],
  related: ["seven-card-stud", "omaha-hi-lo", "razz", "horse"],
  tile: {
    text: "Seven cards of stud and a pot split in half: half to the high hand, half to the low.",
    tone: "red",
    cards: ["Ad", "2s", "3c"],
    abbr: "S8",
  },
  seo: {
    title: "Stud Hi-Lo (Stud 8) rules: how to play",
    description:
      "Stud Hi-Lo rules: antes and the bring-in, streets, the high and low hand, the eight-or-better qualifier and the split pot, with a hand walkthrough.",
  },
} satisfies LearnPage;

export default page;
