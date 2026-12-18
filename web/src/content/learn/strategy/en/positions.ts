// Strategy article "Poker positions" — frame v1YALQXqSr (desktop) / OZfTuFUAEd (mobile). Keep the structure identical
// to ru/positions.ts; claims live in claims/positions.ts (shared by both).
import { CLAIMS } from "../claims/positions";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "positions",
  group: "basics",
  title: "Poker positions",
  h1: "Poker positions: why the button is the best seat",
  level: "beginner",
  minutes: 9,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "What each seat at the table is called, and why you can play several times more hands on the button than under the gun.",
  lead: "Poker positions decide what your cards are worth. The same two cards are worth different amounts in different seats: king-nine offsuit is a fold under the gun and a clear raise on the [button](/learn/glossary/button). Here is what the seats are called, why acting last pays, and how many hands to play from each position.",
  takeaways: [
    "The later you act, the more you see, and the more hands you can play.",
    "From the button you open {{open:100:BTN}} of hands, from first position {{open:100:UTG}}: several times fewer.",
    "Out of position, play fewer hands and don't drag marginal ones to the river.",
  ],
  sections: [
    {
      id: "what",
      title: "What position is",
      blocks: [
        {
          t: "p",
          text: "[Position](/learn/glossary/position) is your seat relative to the button (the dealer puck). It sets the order in which you act. Preflop, the player to the left of the big blind goes first; after the flop the button always acts last, and the first to act is the nearest player still in the hand to its left. The [hold'em rules](/learn/texas-holdem#preflop) cover the order of action in detail.",
        },
        {
          t: "p",
          text: "Acting last means seeing what every opponent did before you decide. It is the biggest edge in poker that has nothing to do with your cards. That is what playing **in position** means. If your opponent acts after you, you are **out of position**, and on every street you decide blind.",
        },
        {
          t: "p",
          text: "The button moves one seat every hand, so everyone gets the good and the bad seats in turn. Each orbit, every player sits on the button once and pays the big blind once. The winners are the players who play more hands in the good seats and fewer in the bad ones: everyone gets the same cards, but position gives an extra edge to whoever uses it.",
        },
      ],
    },
    {
      id: "seats",
      title: "Seats at the table: position names",
      toc: "Seats at the table",
      blocks: [
        {
          t: "p",
          text: "At a six-seat table (6-max), every seat has a name. [UTG](/learn/glossary/utg) (under the gun) acts first preflop, followed by the [hijack](/learn/glossary/hijack) (HJ), the [cutoff](/learn/glossary/cutoff) (CO) and the button (BTN). The small and big [blinds](/learn/glossary/blinds), SB and BB, act last preflop.",
        },
        {
          t: "pokerTable",
          street: "Before the deal",
          pot: "1.5bb",
          board: [],
          seats: [
            { pos: 1, name: "BTN · button", stack: "100bb", marker: "D", cards: [] },
            { pos: 2, name: "SB · small blind", stack: "99.5bb", bet: "0.5", marker: "SB", cards: [] },
            { pos: 3, name: "BB · big blind", stack: "99bb", bet: "1", marker: "BB", cards: [] },
            { pos: 4, name: "UTG · first", stack: "100bb", cards: [] },
            { pos: 5, name: "HJ · hijack", stack: "100bb", cards: [] },
            { pos: 6, name: "CO · cutoff", stack: "100bb", cards: [] },
          ],
          caption: "A 6-max table. Preflop, UTG acts first and the big blind last. After the flop, the button always acts last.",
        },
        {
          t: "p",
          text: "Bigger tables have more players between UTG and the hijack. At eight seats, as in our charts, those are UTG+1 and the [lojack](/learn/glossary/lojack) (LJ, also called MP, middle position). A full nine-seat table adds UTG+2. Names count back from the button: the cutoff sits to its right, then the hijack, then the lojack. That is why the late seats have the same names at any table and only the number of early seats changes.",
        },
        {
          t: "table",
          head: ["Position", "Group", "6-max", "8-max", "9-max"],
          rows: [
            ["UTG", "early", "yes", "yes", "yes"],
            ["UTG+1", "early", "—", "yes", "yes"],
            ["UTG+2", "early", "—", "—", "yes"],
            ["LJ · lojack", "middle", "—", "yes", "yes"],
            ["HJ · hijack", "middle", "yes", "yes", "yes"],
            ["CO · cutoff", "late", "yes", "yes", "yes"],
            ["BTN · button", "late", "yes", "yes", "yes"],
            ["SB · small blind", "blinds", "yes", "yes", "yes"],
            ["BB · big blind", "blinds", "yes", "yes", "yes"],
          ],
          caption: "Position names at 6-, 8- and 9-seat tables. In 6-max the first seat is sometimes called the lojack too.",
        },
        {
          t: "p",
          text: "The seats fall into three groups. [Early position](/learn/glossary/early-position) is UTG and its neighbours to the left: they act first, with a full table still to come. [Middle position](/learn/glossary/middle-position) is the lojack and the hijack. [Late position](/learn/glossary/late-position) is the cutoff and the button. The blinds stand apart: they act last preflop and first after the flop.",
        },
      ],
    },
    {
      id: "how-many",
      title: "How many hands to play from each position",
      toc: "How many hands to play",
      blocks: [
        {
          t: "p",
          text: "The more players still to act behind you, the more likely one of them has a strong hand. So from early positions you open only strong hands, and towards the button your [range](/learn/glossary/range) (the set of hands you play this way) grows several times over. The table shows what share of all hands is [open-raised](/learn/glossary/open-raise) from each seat when everyone before you has folded, and the main hands each seat adds to the row above.",
        },
        {
          t: "openTable",
          stack: 100,
          rows: [
            { hero: "UTG", note: "Pairs from fours up, suited aces from A3, suited [broadways](/learn/glossary/broadway) (ten through ace), AJ+ and KQ offsuit" },
            { hero: "UTG1", note: "Threes, suited A2, AT and KJ offsuit, suited K9, J9, 9-8, 6-5" },
            { hero: "LJ", note: "[Suited connectors](/learn/glossary/suited-connectors) (consecutive ranks) 8-7, 7-6, 5-4, QJ offsuit" },
            { hero: "HJ", note: "Deuces, so now every pair, A9 and KT offsuit" },
            { hero: "CO", note: "A8, A7, A5, QT, JT offsuit, every suited king" },
            { hero: "BTN", note: "K9, K8, Q9, J9, T9 and all remaining offsuit aces, weak suited hands like J4 and T5" },
          ],
        },
        {
          t: "p",
          text: "Our charts are 8-max; at 6-max the first seat plays like the LJ row (same number of players behind).",
        },
        {
          t: "p",
          text: "Our 100bb open charts from UTG to the button are the amateur version: no tricky mixed decisions, every hand is either opened or folded. The open size grows towards the button too: to {{raise:100:UTG}} from early and middle seats, to {{raise:100:CO}} from the cutoff and to {{raise:100:BTN}} from the button.",
        },
        {
          t: "p",
          text: "Notice how the range grows: from UTG to the hijack it widens a little at a time, then jumps on the cutoff and the button. The reason is simple: on the cutoff only three players are left behind you, on the button only two, and both blinds will act before you after the flop. This is [stealing the blinds](/learn/glossary/steal): a raise from late position often takes the pot without a fight.",
        },
        {
          t: "tool",
          tool: "ranges",
          text: "Open UTG and then the button: the difference in ranges is obvious at a glance.",
          href: "/learn/tools/ranges?stack=100&sit=open&hero=UTG",
        },
      ],
    },
    {
      id: "why-last",
      title: "Why acting last pays",
      toc: "Why last is better",
      blocks: [
        { t: "h3", text: "You see more" },
        {
          t: "p",
          text: "Your opponent checks: maybe the hand is weak. They bet: you decide already knowing the size. Whoever acts first has to guess: bet and risk a raise, or check and give a free card. On every street you have one more opponent action to go on, and there are three postflop streets: flop, turn and river.",
        },
        { t: "h3", text: "You control the pot" },
        {
          t: "p",
          text: "Want to see the next card for free? Check behind. Want to take the pot? Bet when your opponent shows weakness. With a strong hand you can bet every street and build the pot; with a medium one you can keep it small. Out of position, your opponent makes that choice for you.",
        },
        { t: "h3", text: "Bluffs work more often" },
        {
          t: "p",
          text: "A bet after your opponent checks looks stronger and folds them more often. And if they start bluffing, you see their bet first and can respond without risking extra.",
        },
        {
          t: "callout",
          tone: "note",
          title: "Position is about your opponent, not your seat.",
          text: "The hijack is out of position against the button and in position against the big blind. What matters is who, of the players left in the hand, acts last after the flop.",
        },
      ],
    },
    {
      id: "example",
      title: "Example: one hand from different seats",
      toc: "Example: one hand",
      blocks: [
        {
          t: "p",
          text: "You are dealt {Kc}{9d} and everyone before you folds. In our charts this is a fold from first position and even from the cutoff: too many players are left behind you, and one of them often holds something better, an ace with a good kicker or a bigger king. From the button the same hand is a raise: only the blinds are left, and after the flop you act last.",
        },
        {
          t: "pokerTable",
          street: "Preflop",
          pot: "4bb",
          board: [],
          seats: [
            { pos: 1, name: "You · BTN", stack: "97.5bb", bet: "{{raise:100:BTN}}", marker: "D", state: "active", cards: ["Kc", "9d"] },
            { pos: 2, name: "SB", stack: "99.5bb", bet: "0.5bb", marker: "SB", cards: ["xx", "xx"] },
            { pos: 3, name: "BB", stack: "99bb", bet: "1bb", marker: "BB", cards: ["xx", "xx"] },
            { pos: 4, name: "UTG", stack: "100bb", state: "folded", cards: [] },
            { pos: 5, name: "HJ", stack: "100bb", state: "folded", cards: [] },
            { pos: 6, name: "CO", stack: "100bb", state: "folded", cards: [] },
          ],
          caption: "Folded to you: raise to {{raise:100:BTN}}. Only the blinds are left, and after the flop both act before you.",
        },
        {
          t: "p",
          text: "What changed? Same cards, but fewer opponents behind you, and you have position after the flop. If the blinds fold, you pick up a big blind and a half without a fight. If they call, you play the flop seeing their move first. Under the gun the same hand has none of these advantages: five opponents are still to act, and any of them can wake up with something better.",
        },
      ],
    },
    {
      id: "blinds",
      title: "The blinds",
      blocks: [
        {
          t: "p",
          text: "The small and big blind act last preflop but first after the flop, so they play the whole hand out of position. On the other hand, part of their bet is already in the pot, so against a late-position raise the big blind calls with a fairly wide range: it costs them less to continue than anyone else. The small blind has more to put in and then acts first against both opponents, so it defends much tighter.",
        },
        {
          t: "p",
          text: "Our charts against a button open show this (40bb stacks; we don't publish 100bb defence charts yet): queen-seven offsuit is a call from the big blind and a fold from the small blind.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Tip.",
          text: "Don't call from the small blind just to see a flop: it costs more than it does the big blind, and then you act first against two players for the whole hand. Defend from here noticeably tighter than from the big blind.",
        },
      ],
    },
    {
      id: "plan",
      title: "Using position: a plan for your first session",
      toc: "Plan for a session",
      blocks: [
        {
          t: "steps",
          items: [
            {
              title: "Find the button before you act",
              text: "First check where the dealer puck is and how many players are still to act after you. That tells you which row of the table to take your hands from.",
            },
            {
              title: "Open with a raise, not a limp",
              text: "If everyone folded to you and your hand is in your position's range, raise. If not, fold. Just calling the big blind (limping) is the worst of the three: the pot grows and the initiative stays with someone else. The exception is the small blind: in our charts it limps a lot, but that is a topic for another article.",
            },
            {
              title: "After the flop, remember who acts last",
              text: "In position you can take free cards more often and pick up the pot after your opponent checks. Out of position, play more straightforwardly: bet your strong hands and let weak ones go more often.",
            },
            {
              title: "Widen step by step",
              text: "Once the table feels familiar, open the charts: they show the hands whose decision changes from seat to seat. Start with the button and the cutoff, where mistakes are cheapest.",
            },
          ],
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
          title: "Playing the same from every seat",
          text: "The same hands from UTG and from the button is a beginner's most expensive mistake. Start with the table above and stick to it.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Calling raises out of position",
          text: "Calling a button raise from the small blind with a hand like {Qs}{7d} means a lot of hard decisions while acting first. In our 40bb charts this is a fold.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Not using the button",
          text: "When it folds to you on the button, open almost half your hands: {{open:100:BTN}}. A passive fold here is blinds left on the table.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What are the positions in poker called?",
      a: "At a 6-max table: UTG, hijack (HJ), cutoff (CO), button (BTN), small blind (SB) and big blind (BB). An eight-seat table adds UTG+1 and the lojack (LJ) between UTG and the hijack; a nine-seat table also adds UTG+2.",
    },
    {
      q: "What is the best position in poker?",
      a: "The button: after the flop it always acts last. Next comes the cutoff, which acts last if the button folds.",
    },
    {
      q: "What does UTG mean in poker?",
      a: "Under the gun: the seat directly to the left of the big blind. This player acts first preflop knowing nothing about anyone else's hand, so they open the fewest hands, {{open:100:UTG}} in our 8-max charts.",
    },
    {
      q: "What do in position and out of position mean?",
      a: "In position, you act after your opponent on every street. Out of position, you act before them. It is always about a specific opponent in the hand.",
    },
    {
      q: "Do these shares work in cash games?",
      a: "The pattern is the same: wider towards the button, tighter from early seats. The exact shares depend on the format, stacks and opponents: our charts are for tournaments, and cash ranges will be a little different.",
    },
  ],
  related: ["starting-hands", "odds-and-outs", "player-types"],
  terms: ["position", "early-position", "middle-position", "late-position", "utg", "lojack", "hijack", "cutoff", "button"],
  claims: CLAIMS,
  sources: [
    "Open shares and raise sizes: [our preflop charts](/learn/tools/ranges), a simplified amateur version of GTO Wizard charts.",
    "Blind defence against a button open: our 40bb [charts](/learn/tools/ranges) (based on SPR charts).",
    "Position names follow the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "Poker positions: names and how to play them",
    description: "Poker positions explained: what the seats are called at 6-max, 8-max and 9-max tables, why the button is best and how many hands to open from each seat.",
  },
};

export default page;
