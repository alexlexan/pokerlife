// Strategy article "Poker tournament strategy: MTT stages". Keep the structure identical to ru/mtt-stages.ts; claims
// live in claims/mtt-stages.ts (shared by both).
import { CLAIMS } from "../claims/mtt-stages";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "mtt-stages",
  group: "tournaments",
  title: "Tournament stages",
  h1: "Poker tournament strategy: how to play every stage",
  level: "intermediate",
  minutes: 12,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "How the game changes from deep stacks early in a tournament to a short stack and the final table, using our 100, 40, 25 and 15bb charts.",
  lead: "Poker tournament strategy is built around one number: your stack in big blinds. Early on the stacks are deep and you can play hands out after the flop; then the blinds go up, [antes](/learn/glossary/ante) kick in, and the game narrows to stealing the blinds, defending them and going all-in. Let's take the stages in order: what changes in each, which hands lose value and which gain it, using our 100, 40, 25 and 15bb charts.",
  takeaways: [
    "Count your stack in big blinds: a tournament's stage is mainly about stack depth, not the level number.",
    "With antes there's more in the pot before the deal, so stealing the blinds pays more often and defending the big blind is cheaper.",
    "The shorter the stacks, the worse the smallest pairs and suited connectors get, and, down to 25bb, the better high offsuit cards become.",
    "From 15bb many opens become all-ins (covered in the push/fold article); near the money, the ICM model changes decisions.",
  ],
  sections: [
    {
      id: "stack",
      title: "Stack in big blinds, M-ratio and effective stack",
      toc: "Stack and M-ratio",
      blocks: [
        {
          t: "p",
          text: "In a tournament chips aren't money, and the blinds go up on a schedule. So your [stack](/learn/glossary/stack) is counted in big blinds (bb), not chips: 30,000 chips at 100/200 blinds is 150bb, and the same 30,000 at 500/1,000 is just 30bb. Your chip count hasn't changed, but you're playing a completely different game.",
        },
        {
          t: "p",
          text: "The second yardstick is the [M-ratio](/learn/glossary/m-ratio): how many orbits you'd last if you only paid the blinds and antes. Divide your stack by the cost of an orbit: small blind + big blind + all antes. Example: a 30,000 stack, 500/1,000 blinds and a 1,000 [big blind ante](/learn/glossary/big-blind-ante). An orbit costs 500 + 1,000 + 1,000 = 2,500, so M = 30,000 / 2,500 = 12. When the big blind ante equals the big blind, an orbit costs 2.5bb, so M is your stack in bb divided by 2.5: 25bb is an M of 10, 15bb an M of 6.",
        },
        {
          t: "p",
          text: "The M zones come from Dan Harrington's \"Harrington on Hold'em\", Volume 2. Roughly: at an M of 20 or more you can play any style; from 10 to 20 you have to take more risks, and small pairs and small suited connectors lose value; from 6 to 10 the key is to be the first one in the pot; below 6 it's almost only all-in or fold. These are guidelines, not exact borders: different retellings shift them a little.",
        },
        {
          t: "p",
          text: "And third: in any given hand what matters isn't your stack but the [effective stack](/learn/glossary/effective-stack), the smaller of yours and your opponent's. If you have 80bb and the big blind has 12bb, you're playing a 12bb hand against him and should think like a short stack, even though you're the chip leader at the table.",
        },
      ],
    },
    {
      id: "early",
      title: "Early stage: deep stacks, 100bb and more",
      toc: "Early stage",
      blocks: [
        {
          t: "p",
          text: "The first levels are the deep-stack phase: PokerNews notes that in Levels 1–3 stacks can be 100, 200, even 250bb deep, and in [deepstack](/learn/glossary/deepstack) events deeper still. There are no antes yet, or they're small, so there's little in the pot before the deal and not much to steal. But there are plenty of chips left after the flop, and hands get decided on the turn and river.",
        },
        {
          t: "p",
          text: "Preflop this looks like ordinary 100bb poker: [open-raise](/learn/glossary/open-raise) by position, {{open:100:UTG}} of hands under the gun and {{open:100:BTN}} on the button, as in the [positions](/learn/strategy/positions) article. Which hands make up those ranges, and why, is covered in [starting hands](/learn/strategy/starting-hands).",
        },
        {
          t: "p",
          text: "Deep stacks add value to hands that rarely make a strong holding but win a big pot when they do: small [pocket pairs](/learn/glossary/pocket-pair) and [suited connectors](/learn/glossary/suited-connectors). PokerNews calls this the good [implied odds](/learn/glossary/implied-odds) of the early levels. In our 100bb charts both threes and six-five suited are opened from UTG+1 already, while at 40bb they aren't opened from that seat (see the table below).",
        },
        {
          t: "p",
          text: "PokerNews's main early-levels advice: you needn't be in a hurry to play for your tournament life after a preflop raising war, because you can't win the tournament in the first few levels, but you can lose it. That doesn't mean playing passively: weak players at the table are the best source of chips while stacks are deep. But getting your whole stack in with one pair for no special reason early on is an expensive habit.",
        },
        { t: "h3", text: "Late registration and re-entry" },
        {
          t: "p",
          text: "Many tournaments let you sit down after the start, while late registration is open, and in [re-entry](/learn/glossary/re-entry) events you can buy in again after busting. The starting stack is the same, but the blinds are already higher, so it's shorter in big blinds: with a 20,000 starting stack at 200/400 you have 50bb, while starting at 100/200 blinds you'd have had 100bb. Entering late saves time but costs you the deepest, calmest part of the tournament. Every re-entry is a new buy-in, so count it that way in your [bankroll](/learn/strategy/bankroll), just like [rebuys](/learn/glossary/rebuy). In a [freezeout](/learn/glossary/freezeout) there's no second chance.",
        },
      ],
    },
    {
      id: "antes",
      title: "Antes: why stealing pays more",
      toc: "Antes and stealing",
      blocks: [
        {
          t: "p",
          text: "PokerNews defines the middle stage as starting once the antes have kicked in and late registration has ended. Most tournaments now use a big blind ante: the player in the big blind pays the ante for the whole table, often equal to the big blind. Before the deal the pot then holds 0.5 + 1 + 1 = 2.5bb instead of 1.5bb, two-thirds more.",
        },
        {
          t: "p",
          text: "For anyone who [steals the blinds](/learn/glossary/steal) that changes the math. Roughly, assume you take the pot only when everyone folds and lose your raise whenever you're called (in reality you'll still win some of those pots after the flop). An open to 2bb risks 2bb to win 2.5bb, so it only has to work 2 / (2 + 2.5) ≈ 44% of the time. Without antes the same raise risks 2bb to win 1.5bb and needs 2 / (2 + 1.5) ≈ 57%. That's why PokerNews calls the middle stage the point where the blinds and antes are big enough to be worth stealing.",
        },
        {
          t: "pokerTable",
          street: "Preflop",
          pot: "4.5bb",
          board: [],
          seats: [
            { pos: 1, name: "You · BTN", stack: "23bb", bet: "{{raise:25:BTN}}", marker: "D", state: "active", cards: ["Kc", "9d"] },
            { pos: 2, name: "SB", stack: "24.5bb", bet: "0.5bb", marker: "SB", cards: ["xx", "xx"] },
            { pos: 3, name: "BB · river_rat", stack: "23bb", bet: "1bb + 1bb ante", marker: "BB", cards: ["xx", "xx"] },
            { pos: 4, name: "LJ", stack: "25bb", state: "folded", cards: [] },
            { pos: 5, name: "HJ", stack: "25bb", state: "folded", cards: [] },
            { pos: 6, name: "CO", stack: "25bb", state: "folded", cards: [] },
          ],
          caption: "8-max table, everyone started with 25bb, UTG and UTG+1 folded too. King-nine offsuit on the button is a raise to {{raise:25:BTN}} in our chart. The pot is 0.5 + 1 + 1 ante + 2 = 4.5bb.",
        },
        {
          t: "p",
          text: "Antes cut the other way too: defending the big blind gets cheaper. In the example above the big blind must put in 1bb more for a pot of 5.5bb after the call, which is 1 / 5.5 ≈ 18% [pot odds](/learn/glossary/pot-odds). Without the ante it would be 1 / 4.5 ≈ 22%. In our 25bb chart the big blind calls a button open even with queen-seven offsuit and folds only really weak hands such as seven-deuce offsuit.",
        },
      ],
    },
    {
      id: "middle",
      title: "Middle stage: 40–25bb, stealing and blind defense",
      toc: "Middle stage",
      blocks: [
        {
          t: "p",
          text: "By the middle of a tournament stacks often drop to 20–50bb. This is where our 40bb and 25bb charts apply: 8-max table, opens to 2bb. Here's how the share of opens from the same seats changes as the stack gets shorter.",
        },
        {
          t: "table",
          head: ["Seat", "100bb", "40bb", "25bb", "15bb"],
          rows: [
            ["UTG", "{{open:100:UTG}}", "{{open:40:UTG}}", "{{open:25:UTG}}", "{{open:15:UTG}}"],
            ["HJ · hijack", "{{open:100:HJ}}", "{{open:40:HJ}}", "{{open:25:HJ}}", "{{open:15:HJ}}"],
            ["CO · cutoff", "{{open:100:CO}}", "{{open:40:CO}}", "{{open:25:CO}}", "{{open:15:CO}}"],
            ["BTN · button", "{{open:100:BTN}}", "{{open:40:BTN}}", "{{open:25:BTN}}", "{{open:15:BTN}}"],
            ["Button open size", "{{raise:100:BTN}}", "{{raise:40:BTN}}", "{{raise:25:BTN}}", "{{raise:15:BTN}}"],
          ],
          caption: "Share of all hands opened when everyone before you has folded, in our 8-max charts. At 15bb the share includes all-in opens. The 15bb UTG–button charts were computed for 12bb.",
        },
        {
          t: "p",
          text: "Two things stand out. First, from early seats the share of opens barely moves from 100 to 25bb, and from the button it narrows a little. Wide stealing in the middle stage doesn't mean \"raise anything\"; it means playing your normal late-position range without skipping spots. Second, the open gets cheaper: from the button it's {{raise:100:BTN}} at 100bb and {{raise:25:BTN}} at 25bb. The smaller the raise, the less often it has to work to pay off.",
        },
        {
          t: "p",
          text: "Why does the button open a bit tighter at 25bb? Shorter blinds answer with an all-in more often than a call. In our charts against a button open, the big blind at 40bb calls with ace-nine and ace-ten offsuit and king-queen offsuit, while at 25bb the same hands go all-in. When you open, know in advance which hands you're ready to let go against that answer; more on 3-bets and responding to them in the [3-bet](/learn/strategy/3-bet) article.",
        },
        { t: "h3", text: "Which hands lose value and which gain it" },
        {
          t: "p",
          text: "The share of opens is similar, but what's inside the range changes. Take one seat, UTG+1, and look at five hands across four charts.",
        },
        {
          t: "table",
          head: ["Hand from UTG+1", "100bb", "40bb", "25bb", "15bb"],
          rows: [
            ["{6h}{5h}", "raise", "fold", "fold", "fold"],
            ["{3s}{3d}", "raise", "fold", "fold", "fold"],
            ["{Qc}{Jd}", "fold", "raise", "raise", "fold"],
            ["{Ad}{Tc}", "raise", "raise", "raise", "raise"],
            ["{Ah}{Js}", "raise", "raise", "raise", "all-in"],
          ],
          caption: "Our open charts, 8-max, everyone before you folded. Small pairs and connectors drop out of the range; high offsuit cards stay or come in.",
        },
        {
          t: "p",
          text: "The logic matches Harrington's: a small pair or six-five suited needs deep stacks to pay for its rare hits, because the shorter the stack, the less you win when the hand connects. Threes drop out of the chart already at 40bb; six-five suited we fold at 40bb for simplicity, and the solver gives it up by 25bb. High offsuit cards, on the other hand, win more often without help from the board and play well all-in. That's why queen-jack offsuit is a fold from UTG+1 at 100bb but an open at 40 and 25bb.",
        },
        { t: "h3", text: "Blind defense" },
        {
          t: "p",
          text: "Since everyone steals more, you have to [defend your blinds](/learn/glossary/blind-defense) more too. The ante and the price of a call help the big blind more than the small blind: the small blind has to put in 1.5bb instead of 1 and acts first after the flop. In our 40bb charts against a button open, queen-seven offsuit is a call from the big blind and a fold from the small blind; king-nine offsuit is a fold from the small blind too. Really weak hands such as {7c}{2d} are folded from the big blind at both 40 and 25bb.",
        },
        {
          t: "p",
          text: "The shorter the stack, the more of the defense is an all-in rather than a call: at 25bb the big blind shoves against the button with deuces (already at 40bb), ace-nine and king-queen offsuit, while king-nine offsuit is still a call, as at 40bb. That answer to a steal is exactly how a short stack applies pressure: if the button folds, the 4.5bb pot is yours without a showdown.",
        },
        {
          t: "tool",
          tool: "ranges",
          text: "Pick one seat and switch the stack between 100, 40, 25 and 15bb. You'll see which hands drop out of the range, which come in, and where the open becomes an all-in.",
          href: "/learn/tools/ranges?stack=25&sit=open&hero=BTN",
        },
      ],
    },
    {
      id: "bubble",
      title: "Late stage and the bubble",
      toc: "Bubble",
      blocks: [
        {
          t: "p",
          text: "The late stage starts near the money. The [bubble](/learn/glossary/bubble) is when one more elimination puts everyone in the prizes, and busting there is the most painful result. The gap between chips and money becomes most visible: doubling your stack adds less to your expected prize than busting takes away. So medium stacks tighten up and big stacks lean on them with steals.",
        },
        {
          t: "p",
          text: "This is measured with the [ICM model](/learn/glossary/icm), which turns stacks into shares of the prize pool. How it works, who should apply pressure on the bubble and who should wait, and how to run your spot through the calculator are in a separate article, [ICM and the bubble](/learn/strategy/icm-bubble). The key point here: decisions that are right early in a tournament often become mistakes on the bubble, especially medium stacks calling all-ins.",
        },
      ],
    },
    {
      id: "short",
      title: "Short stack: 15bb and less",
      toc: "Short stack",
      blocks: [
        {
          t: "p",
          text: "With about 15bb or less you're a [short stack](/learn/glossary/short-stack). There's almost no room left to play after the flop: an open to 2bb plus a call on the flop already eats a big part of your stack. So many opens turn into an [all-in](/learn/glossary/all-in): your opponent gets no chance to outplay you after the flop, and you get [fold equity](/learn/glossary/fold-equity).",
        },
        {
          t: "p",
          text: "Our 15bb charts aren't pure [push/fold](/learn/glossary/push-fold): from UTG to the button they hold both regular raises and all-ins, with more all-ins the later the seat. Under the gun you open {{open:15:UTG}} of hands, on the button {{open:15:BTN}}, and on the button most of those opens are all-ins. Fives under the gun are a raise at 100 and 25bb and a fold at 15bb, while from the hijack and the button at 15bb they're an all-in. Ace-jack offsuit at 15bb is an all-in from both UTG and the button; ace-five offsuit is an all-in from the button and a fold from UTG. King-nine offsuit on the button, though, is still opened with a regular raise.",
        },
        {
          t: "p",
          text: "We have no charts below 15bb and no charts for calling an all-in, and we say so plainly. How to play 10bb and less, when to shove first in and how to answer someone else's shove is covered in [push-fold](/learn/strategy/push-fold); the 15bb charts are in the [ranges tool](/learn/tools/ranges?stack=15&sit=open&hero=BTN).",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Don't wait for an ace.",
          text: "A short stack melts with every orbit of blinds and antes. Sitting on 12bb waiting for a premium hand means that two orbits with a big blind ante (2.5bb each) later you have 7bb and less fold equity. Act while your all-in still scares people.",
        },
      ],
    },
    {
      id: "itm",
      title: "In the money and at the final table",
      toc: "Money and final table",
      blocks: [
        {
          t: "p",
          text: "After the bubble everyone left is [in the money](/learn/glossary/itm). The pressure of the first prize is gone, and short stacks are usually more willing to gamble for a double-up: the first pay jumps after the bubble tend to be small. The closer you get to the [final table](/learn/glossary/final-table), the bigger the gaps between places and the more ICM matters again, especially for medium stacks when someone at the table is very short.",
        },
        {
          t: "p",
          text: "The final table holds the tournament's biggest prizes. The [chip leader](/learn/glossary/chip-leader) can pressure almost everyone here, while medium stacks have to pick their hands more carefully than early on. How to weigh pay jumps and split prizes in a deal is in [ICM and the bubble](/learn/strategy/icm-bubble). Getting here is the [deep run](/learn/glossary/deep-run) tournaments are played for, and because deep runs are rare, tournaments need a large buy-in cushion.",
        },
      ],
    },
    {
      id: "plan",
      title: "A plan for every hand",
      toc: "Plan for a hand",
      blocks: [
        {
          t: "steps",
          items: [
            {
              title: "Count your stack in bb",
              text: "Your own and the effective one with the players still to act. That decides which chart to open: 100, 40, 25 or 15bb.",
            },
            {
              title: "Check where the money is",
              text: "Far from the money, play by the charts. Near the bubble or at the final table, factor in ICM.",
            },
            {
              title: "Enter first with a raise",
              text: "If everyone folded and your hand is in your seat's range at your stack, raise (or shove at 15bb if the chart says so). Don't limp: in our charts only the small blind limps.",
            },
            {
              title: "Defend the big blind",
              text: "Against steals from late seats the big blind calls wide, since the ante makes calling cheap. From the small blind, defend much tighter.",
            },
            {
              title: "Don't let your stack melt",
              text: "When your M falls toward 10 and your stack toward 25bb, start playing more actively, not more quietly.",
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
          title: "Playing the whole tournament the same way",
          text: "Threes and six-five suited are opens from UTG+1 at 100bb, but folds from the same seat at 40 and 25bb. Look at your stack, not at your usual range.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Giving up the blinds without a fight",
          text: "With an ante the big blind gets a good price against a button open: at 25bb our chart calls even with {Qd}{7s}. A habit of folding everything but strong hands slowly eats your stack.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Waiting until the last blinds",
          text: "At 6–7bb an all-in scares opponents less and they call you wider. A short stack uses its fold equity earlier; more in the push/fold article.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "How should a beginner play poker tournaments?",
      a: "Count your stack in big blinds and play the chart for your stack: tight and positional early, more steals and big blind defense in the middle, and from 15bb make part of your opens all-ins, as the chart shows. Near the money, factor in ICM.",
    },
    {
      q: "What is the M-ratio in poker?",
      a: "How many orbits you'd last only paying the blinds and antes: your stack divided by the small blind, big blind and all antes. With a big blind ante equal to the big blind, M is your stack in bb divided by 2.5.",
    },
    {
      q: "How many big blinds is a short stack?",
      a: "Usually under 15–20bb. From 15bb many opens in our charts become all-ins, and below 10bb the game is almost entirely push/fold.",
    },
    {
      q: "Why do players steal more in the middle stage?",
      a: "Because of the antes: there's 2.5bb in the pot before the deal instead of 1.5bb, and an open costs 2bb. To pay off, the raise only needs to work about 44% of the time instead of 57% without antes.",
    },
    {
      q: "Should you re-enter a tournament?",
      a: "Only if the buy-in fits your bankroll: every re-entry is a new buy-in. Late entry saves time, but you sit down with fewer big blinds.",
    },
  ],
  related: ["push-fold", "icm-bubble", "3-bet"],
  terms: ["ante", "big-blind-ante", "steal", "blind-defense", "deepstack", "re-entry", "rebuy", "freezeout", "deep-run"],
  claims: CLAIMS,
  sources: [
    "Open shares and sizes at 100, 40, 25 and 15bb and blind defense at 40 and 25bb: [our preflop charts](/learn/tools/ranges) (8-max tournament).",
    "Tournament stages, stack depth in the first levels, implied odds and the start of the middle stage: PokerNews, \"10 Multi-Table Tournament Tips: How to Play the Early Levels\" and \"10 Multi-Table Tournament Tips: Middle Stage Strategy\".",
    "M-ratio zones: Dan Harrington, \"Harrington on Hold'em\", Volume 2, as summarized by PokerListings (\"Know Your M in Poker Tournaments: Dan Harrington's Zone System\").",
    "Stealing and pot-odds math is worked out in the article; terms follow the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "Poker tournament strategy: every MTT stage",
    description: "Poker tournament strategy by stage: deep stacks, antes and blind stealing, blind defense, the short stack and the bubble, from our 100–15bb charts.",
  },
};

export default page;
