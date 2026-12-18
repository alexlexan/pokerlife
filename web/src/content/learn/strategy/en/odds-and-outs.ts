// Strategy article "Poker odds and outs". Keep the structure identical to ru/odds-and-outs.ts; claims live in
// claims/odds-and-outs.ts (shared by both).
import { CLAIMS } from "../claims/odds-and-outs";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "odds-and-outs",
  group: "basics",
  title: "Odds and outs",
  h1: "Poker odds and outs: chart and the rule of 2 and 4",
  level: "beginner",
  minutes: 12,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "How to count outs, turn them into percentages with the rule of 2 and 4, and tell whether a call with a draw pays.",
  lead: "Poker odds and outs are the arithmetic behind one question: call or fold when your hand isn't made yet. Here is what [outs](/learn/glossary/outs) are, how to count them and which ones are \"dirty\", a chart of your chances on the turn and river, the rule of 2 and 4, and a worked example of comparing your chances with the pot.",
  takeaways: [
    "An out is a card that will probably make your hand the best one. A flush draw has 9 outs, an open-ended straight draw 8, a gutshot 4.",
    "The rule of 2 and 4: outs × 2 is your chance on the next card, outs × 4 by the river if you are sure to see both cards. With many outs it overshoots: 15 × 4 = 60%, but the real figure is about 54%.",
    "A call pays off if your chance of winning is at least your call's share of the final pot: call / (pot + bet + call).",
    "Count only clean outs: a card that completes your draw but gives the opponent a better hand is not an out.",
  ],
  sections: [
    {
      id: "what",
      title: "What outs are",
      blocks: [
        {
          t: "p",
          text: "An out is a card left in the deck that will probably make your hand the best one at the table. Until an out comes, you have a [draw](/learn/glossary/draw): an unfinished hand that is one or two cards short of a straight or a flush.",
        },
        {
          t: "p",
          text: "An example. You hold {Jh}{Th} and the flop is {Kh}{7h}{2c}. Right now you have nothing, not even a pair. But you can see four hearts, two in your hand and two on the board, and any heart that comes next makes a flush. That's a [flush draw](/learn/glossary/flush-draw). There are 13 hearts in the deck and you can see four, so 9 of the cards you need are left: you have 9 outs.",
        },
        {
          t: "cards",
          cards: ["Jh", "Th", "Kh", "7h", "2c"],
          caption: "A flush draw: {Jh}{Th} on {Kh}{7h}{2c}. 13 hearts, 4 in sight: 9 outs.",
        },
        {
          t: "p",
          text: "Why count them? The number of outs turns into percentages almost at once: it tells you how often the draw comes in on the turn, on the river or by the end of the hand. And percentages can be compared with the price of a call, which is what the second half of this article is about.",
        },
      ],
    },
    {
      id: "count",
      title: "How to count outs: examples",
      toc: "How to count outs",
      blocks: [
        {
          t: "p",
          text: "The method is the same for any hand: decide which hand you need, list the cards that make it, and take away the ones you can already see, in your hand and on the board. You don't know your opponents' cards, so you don't take those away: for you they are still \"in the deck\".",
        },
        { t: "h3", text: "Open-ended straight draw: 8 outs" },
        {
          t: "cards",
          cards: ["9c", "8d", "7s", "6h", "2c"],
          caption: "{9c}{8d} on {7s}{6h}{2c}: any ten or five makes a straight, 4 + 4 = 8 outs.",
        },
        {
          t: "p",
          text: "Four cards in a row that can be completed at either end are an [open-ended straight draw](/learn/glossary/open-ended-straight-draw) (OESD). All four tens and all four fives do the job.",
        },
        { t: "h3", text: "Gutshot: 4 outs" },
        {
          t: "cards",
          cards: ["9c", "8d", "Js", "7h", "2c"],
          caption: "{9c}{8d} on {Js}{7h}{2c}: only a ten in the middle is missing, 4 outs.",
        },
        {
          t: "p",
          text: "When a straight is missing a card in the middle, only one rank helps: that's a [gutshot](/learn/glossary/gutshot). It has half the outs of an open-ender and gets there much less often.",
        },
        { t: "h3", text: "Combo draw: 15 outs" },
        {
          t: "cards",
          cards: ["8h", "7h", "9h", "6c", "2h"],
          caption: "{8h}{7h} on {9h}{6c}{2h}: 9 hearts + 3 tens + 3 fives = 15 outs.",
        },
        {
          t: "p",
          text: "Here you have two draws at once, to a flush and to a straight: a [combo draw](/learn/glossary/combo-draw). The key is not to count a card twice. There are 9 hearts and four each of tens and fives, but {Th} and {5h} are already among the hearts. So it's 9 + 3 + 3 = 15, not 9 + 8 = 17. A draw like this is the favourite even against an [overpair](/learn/glossary/overpair): against {Ks}{Kd} its [equity](/learn/glossary/equity) (your share of the pot by chance of winning) is 56.3%.",
        },
        { t: "h3", text: "Backdoor: two cards in a row" },
        {
          t: "cards",
          cards: ["Ks", "Qs", "9s", "5d", "2c"],
          caption: "{Ks}{Qs} on {9s}{5d}{2c}: the flush needs two spades in a row, on the turn and on the river.",
        },
        {
          t: "p",
          text: "When a hand is two cards short, it's a [backdoor draw](/learn/glossary/backdoor-draw), and a hand made by two needed cards in a row is [runner-runner](/learn/glossary/runner-runner). There are 10 spades left, so the chance is 10/47 on the turn × 9/46 on the river = 90 / 2162 ≈ 4%. A backdoor isn't counted as an out of its own, but it adds a little on top.",
        },
      ],
    },
    {
      id: "dirty",
      title: "Dirty outs: what to take away",
      toc: "Dirty outs",
      blocks: [
        {
          t: "p",
          text: "A card is an out only if you win after it comes. A card that completes your draw but also gives the opponent a better hand is a \"dirty\" out. If the opponent already has a hand that no card can beat, you are [drawing dead](/learn/glossary/drawing-dead), however many outs you counted.",
        },
        { t: "h3", text: "Overcards: 6 outs or almost none" },
        {
          t: "cards",
          cards: ["Ac", "Qd", "Jh", "8s", "3c"],
          caption: "{Ac}{Qd} on {Jh}{8s}{3c}: an ace or a queen gives you a pair above the jack, 6 outs on paper.",
        },
        {
          t: "p",
          text: "Two [overcards](/learn/glossary/overcard) against [top pair](/learn/glossary/top-pair) means 3 aces and 3 queens. Against {Js}{Tc} they work: ace-queen's equity is 23.3%, close to the 24.1% the chart gives for 6 outs. But against {Jd}{8d} the opponent already has [two pair](/learn/glossary/two-pair), and your pair of aces loses to it. Not a single out is left: all of the 6.6% equity comes from runner-runner hands.",
        },
        { t: "h3", text: "A straight draw against the opponent's flush draw" },
        {
          t: "p",
          text: "You hold {9c}{8c} on {7h}{6h}{Kd}: an open-ended straight draw, 8 outs. But if the opponent holds {Kh}{Qh}, then {Th} and {5h} make your straight and their flush. You have 6 clean outs, and even after making the straight on the turn you can still lose to a flush on the river. The calculator shows 20.3%. Against {Ks}{Qd} on a board without two hearts ({7h}{6s}{Kd}), the same draw is worth 34.2%: more than one and a half times as much. It's all down to the opponent's flush draw: two dirty outs plus the risk of a flush on the river.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "When you can't see the opponent's cards.",
          text: "A rough rule of thumb: count in full only the outs to a strong hand that is hard to beat. Count overcards and outs to a low flush or straight that may also make the opponent's hand as half, or not at all if the opponent is aggressive and likely to have a strong hand.",
        },
      ],
    },
    {
      id: "chart",
      title: "Outs chart: your chances on the turn and river",
      toc: "Outs chart",
      blocks: [
        {
          t: "p",
          text: "The chart counts from the cards you can't see: 47 on the flop (52 minus your two and the three on the board), 46 on the turn. The chance on one card is outs / 47 or outs / 46. The chance by the river is one minus the chance of missing twice: 1 − (47 − outs) / 47 × (46 − outs) / 46.",
        },
        {
          t: "table",
          head: ["Outs", "Typical draw", "Flop → turn", "Turn → river", "Flop → river"],
          rows: [
            ["2", "Pocket pair to a set", "4.3%", "4.3%", "8.4%"],
            ["4", "Gutshot; two pair to a full house", "8.5%", "8.7%", "16.5%"],
            ["6", "Two overcards", "12.8%", "13.0%", "24.1%"],
            ["8", "Open-ended straight draw", "17.0%", "17.4%", "31.5%"],
            ["9", "Flush draw", "19.1%", "19.6%", "35.0%"],
            ["12", "Flush draw + gutshot", "25.5%", "26.1%", "45.0%"],
            ["15", "Flush draw + open-ended straight draw", "31.9%", "32.6%", "54.1%"],
          ],
          caption: "\"Flop → turn\" and \"Turn → river\" are the chance on the next card. \"Flop → river\" assumes you see both cards, for example when the opponent is already all-in.",
        },
        {
          t: "p",
          text: "Look at the last column: the chance over two cards is not the sum of the first two columns. If the turn makes your hand, you don't need the river, so 19.1% + 19.6% is more than the flush draw's real 35.0%. And most important: the chance \"by the river\" only matters if you won't have to pay again after the turn. If the opponent will bet the turn too, decide on the flop by the \"Flop → turn\" column.",
        },
      ],
    },
    {
      id: "rule",
      title: "The rule of 2 and 4",
      blocks: [
        {
          t: "p",
          text: "You don't have to memorise the chart to use it at the table. There is a quick approximation: multiply your outs by 2 for the chance on the next card, and by 4 for the chance by the river from the flop if you are sure to see both cards. A flush draw on the flop: 9 × 4 = 36%, almost the exact 35.0%.",
        },
        {
          t: "table",
          head: ["Spot", "Rule", "Exact"],
          rows: [
            ["9 outs, flop → turn", "9 × 2 = 18%", "19.1%"],
            ["9 outs, turn → river", "9 × 2 = 18%", "19.6%"],
            ["9 outs, flop → river", "9 × 4 = 36%", "35.0%"],
            ["4 outs, flop → river", "4 × 4 = 16%", "16.5%"],
            ["15 outs, flop → river", "15 × 4 = 60%", "54.1%"],
          ],
          caption: "The rule of 2 and 4 against the exact numbers.",
        },
        {
          t: "p",
          text: "With few outs the rule is off by about 1–2 percentage points, but the more outs you have, the more \"× 4\" overshoots: with a 15-out combo draw it promises 60%, while the truth is 54.1%. The reason is the same as above: the turn and the river don't add up, because you can't make an already made hand a second time. So for big draws take the number from the chart, and keep the rule for quick estimates.",
        },
      ],
    },
    {
      id: "equity",
      title: "Outs and equity: what the calculator shows",
      toc: "Outs and equity",
      blocks: [
        {
          t: "p",
          text: "Outs are a quick way to estimate equity: your share of the pot by chance of winning if all the cards were dealt out. A calculator gives the exact equity against a specific hand by running through every turn and river.",
        },
        {
          t: "p",
          text: "Our flush draw {Jh}{Th} on {Kh}{7h}{2c} wins 39.5% against {As}{Kd} in the calculator: more than the chart's 35.0%. There are two reasons. First, the calculator knows the opponent's two cards, so on the flop there are 45 unknown cards rather than 47, and the chance of making the flush by the river is 1 − 36/45 × 35/44 ≈ 36.4%. Second, runner-runner hands: two pair or trips with jacks and tens, straights with a queen and an ace or a queen and a nine. On the {4s} turn only the first reason is left: 44 unknown cards rather than 46, so the calculator shows 9 / 44 ≈ 20.5% while the chart says 19.6%. At the table you can't see the opponent's cards, which is why the chart counts from 47 and 46.",
        },
        {
          t: "tool",
          tool: "equity",
          text: "A flush draw against top pair on the flop: change the turn or the opponent's hand and watch the equity move.",
          href: "/learn/tools/equity?g=nlh&h=JhTh,AsKd&b=Kh7h2c",
        },
      ],
    },
    {
      id: "pot-odds",
      title: "Pot odds: when a call pays off",
      toc: "Pot odds",
      blocks: [
        {
          t: "p",
          text: "Knowing your chance to make the hand is not enough: you have to compare it with the price. That's what [pot odds](/learn/glossary/pot-odds) are; the basics are in the [hold'em rules](/learn/texas-holdem#pot-odds). A call pays off in the long run if your equity is at least your call's share of the final pot:",
        },
        {
          t: "steps",
          items: [
            { title: "Work out the final pot", text: "The pot before the bet + the opponent's bet + your call." },
            { title: "Find the equity you need", text: "Call / final pot. This is the smallest chance of winning at which the call doesn't lose money." },
            { title: "Compare it with your chance to hit", text: "Take the percentage from the chart (or the rule of 2 and 4) for clean outs only. More than you need: call. Less: fold, unless you have other reasons to pay." },
          ],
        },
        { t: "h3", text: "An example on the turn" },
        {
          t: "pokerTable",
          street: "Turn",
          pot: "150",
          board: ["Kh", "7h", "2c", "4s"],
          seats: [
            { pos: 1, name: "You", stack: "950", state: "active", cards: ["Jh", "Th"] },
            { pos: 4, name: "Opponent", stack: "900", bet: "50", cards: ["xx", "xx"] },
          ],
          caption: "The pot was 100 and the opponent bets 50. You have a flush draw: 9 outs on the river.",
        },
        {
          t: "p",
          text: "Final pot: 100 + 50 + 50 = 200. Equity needed: 50 / 200 = 25%. Your chance to make the flush on the river is 19.6%. That's less than 25%, so on pot odds alone the call loses: in the long run you'll pay more than you win.",
        },
        {
          t: "p",
          text: "Now the opponent bets 25 instead of 50. Final pot: 100 + 25 + 25 = 150, equity needed: 25 / 150 ≈ 16.7%. The same 19.6% is now more than that, so the call pays. Same draw, different decision, all because of the bet size.",
        },
        { t: "h3", text: "An example on the flop: the opponent is all-in" },
        {
          t: "p",
          text: "With the same flush draw on a {Kh}{7h}{2c} flop, the pot is 100 and the opponent goes all-in for another 100; you have the same stack. Final pot: 100 + 100 + 100 = 300, equity needed: 100 / 300 ≈ 33.3%. There will be no more betting and you'll see both the turn and the river, so take the \"Flop → river\" column: 35.0%, a call, if only just. Against {As}{Kd} the calculator gives even 39.5%.",
        },
        { t: "h3", text: "Chances as a ratio" },
        {
          t: "p",
          text: "Chances are often written not as percentages but as a ratio, [odds](/learn/glossary/odds): how many times you miss for each time you hit. With a flush draw on the turn, with one card to come, you miss with 46 − 9 = 37 cards and hit with 9: 37 to 9 ≈ 4.1 to 1. A bet of 50 into 100 lays you 150 to 50 = 3 to 1. The odds against you (4.1 to 1) are longer than the pot offers (3 to 1), so you fold, just as with percentages. Converting a ratio to a percentage is easy: 3 to 1 is 1 / (3 + 1) = 25%.",
        },
      ],
    },
    {
      id: "implied",
      title: "Implied odds: money on later streets",
      toc: "Implied odds",
      blocks: [
        {
          t: "p",
          text: "Pot odds only count what is already on the table. But if the flush comes in, the opponent may pay more, and that future money is called [implied odds](/learn/glossary/implied-odds). How much you need to win later is easy to work out: your call must be no more than your chance times the total you win.",
        },
        {
          t: "p",
          text: "In the turn example you call 50 with a 9 / 46 chance. To break even, the total you win must be at least 50 / (9 / 46) = 50 × 46 / 9 ≈ 256. The pot after your call is 200, so when the flush comes you need to win about 56 more on the river on average. If the opponent often pays bets like that, the call becomes profitable; if everyone can see the flush on the river and nobody pays, it doesn't.",
        },
        {
          t: "p",
          text: "It works the other way too. [Reverse implied odds](/learn/glossary/reverse-implied-odds) are the risk that, having made your hand, you lose even more: for example, by making a lower flush against a higher one. With a [nut flush draw](/learn/glossary/nut-flush-draw) (a flush draw with the ace of the suit) there is no such risk, but with {6h}{5h} the flush you make can be the second-best hand at the table and cost you more than a fold on the turn would have.",
        },
      ],
    },
    {
      id: "mistakes",
      title: "Common mistakes",
      blocks: [
        {
          t: "callout",
          tone: "warn",
          title: "Multiplying by 4 when there's another bet to come",
          text: "35% by the river with a flush draw is your chance if you see both cards for one price. If the opponent will bet the turn too, on the flop you are paying for one card only: use outs × 2 or the \"Flop → turn\" column, 19.1%.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Counting a card twice, or counting dirty outs",
          text: "A combo draw has 15 outs, not 17: the ten and the five of hearts are already among the hearts. And cards that also make the opponent's hand are not outs at all.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Calling \"because it's a draw\"",
          text: "A draw is worth nothing by itself; what matters is the price of the call. First work out the equity you need, call / (pot + bet + call), and only then look at the chart.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "How do you count outs in poker?",
      a: "Decide which hand you need, list the cards that make it, and take away those you can already see, in your hand and on the board. A flush draw has 13 − 4 = 9 outs, an open-ended straight draw 4 + 4 = 8, a gutshot 4. Don't count cards that also make the opponent's hand.",
    },
    {
      q: "What is the rule of 2 and 4?",
      a: "A quick estimate: outs × 2 is your chance to make the hand on the next card, outs × 4 by the river from the flop if you see both cards. With 9 outs the rule gives 36% against the exact 35.0%, with 15 outs 60% against 54.1%: the more outs, the more it overshoots.",
    },
    {
      q: "What are the odds of making a flush?",
      a: "With a flush draw (9 outs): 19.1% from the flop on the turn, 19.6% from the turn on the river if the turn missed, and 35.0% from the flop by the river if you see both cards. With a backdoor flush draw on the flop: about 4%, 10/47 × 9/46.",
    },
    {
      q: "What are the odds of making a straight?",
      a: "With an open-ended straight draw (8 outs): 17.0% from the flop on the turn, 17.4% from the turn on the river and 31.5% from the flop by the river. With a gutshot (4 outs): 8.5%, 8.7% and 16.5%.",
    },
    {
      q: "How do you compare your odds with the pot?",
      a: "Divide your call by the final pot (pot + bet + call): that's the equity you need. A bet of 50 into 100: 50 / 200 = 25%. If your chance of winning is higher, call; if it's lower, fold, unless you expect to win more on later streets.",
    },
  ],
  related: ["starting-hands", "bankroll", "positions"],
  terms: [
    "outs",
    "odds",
    "pot-odds",
    "implied-odds",
    "reverse-implied-odds",
    "equity",
    "draw",
    "flush-draw",
    "open-ended-straight-draw",
    "gutshot",
    "combo-draw",
    "backdoor-draw",
    "runner-runner",
    "drawing-dead",
    "nut-flush-draw",
  ],
  claims: CLAIMS,
  sources: [
    "Chances by outs: combinatorics, 47 unknown cards on the flop and 46 on the turn, with the opponents' cards treated as unknown.",
    "Equity of specific hands: our [equity calculator](/learn/tools/equity), an exact run through every turn and river.",
    "Term definitions: the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "Poker odds and outs: chart and rule of 2 and 4",
    description: "Poker odds and outs: how to count outs, a chart of turn and river odds, the rule of 2 and 4, and how to use pot odds to call or fold.",
  },
};

export default page;
