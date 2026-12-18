// Strategy article "Poker bet sizing". Keep the structure identical to ru/bet-sizing.ts; claims live in
// claims/bet-sizing.ts (shared by both).
import { CLAIMS } from "../claims/bet-sizing";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "bet-sizing",
  group: "streets",
  title: "Bet sizing",
  h1: "Poker bet sizing: how much to bet and why",
  level: "intermediate",
  minutes: 13,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "A third, half or the whole pot: what each size asks of your opponent, how a bet protects your hand, and when your stack is already committed.",
  lead: "Poker bet sizing matters as much as the decision to bet: the size decides which of your opponent's hands call, which fold, and what price a draw pays to see the next card. We'll look at [bet sizing](/learn/glossary/bet-sizing) as a fraction of the pot, work out how much equity each size asks of your opponent and how often a bluff has to work, check the open sizes in our charts, and then go through the postflop: value bets, protection against draws, bluffs, SPR and overbets.",
  takeaways: [
    "Think of a bet as a fraction of the pot, not a number of chips: ⅓, ½, ⅔, pot, overbet. That way the same size works the same at any blinds.",
    "A bet of X into a pot of P asks your opponent for X / (P + 2X) equity: a third of the pot needs 20%, half 25%, pot 33.3%. A bluff pays off if they fold more than X / (P + X) of the time.",
    "Pick the size for the job, but for the whole spot rather than for each hand: you bet that size with both value hands and bluffs. Against a draw, big enough that calling costs more than its chances; against players who call a lot, bigger and with almost no bluffs.",
    "Watch the SPR: with a stack of 4 pots, three bets of about half the pot get everything in by the river. Once nearly half your stack is in the pot and calling a shove costs about a quarter, it's too late to fold.",
  ],
  sections: [
    {
      id: "fractions",
      title: "Bet sizing as a fraction of the pot",
      toc: "Pot fractions",
      blocks: [
        {
          t: "p",
          text: "It's easier to measure a bet in fractions of the pot than in chips. \"I bet 300\" means nothing until you know what was in the middle: into 900 it's a third, into 300 it's the whole pot. A fraction of the pot works the same at any blinds, so from here on every size is a fraction.",
        },
        {
          t: "table",
          head: ["Size", "Pot 300 → bet", "Where you usually see it"],
          rows: [
            ["⅓ pot", "100", "Frequent small bets on dry boards, blocking bets, cheap bluffs"],
            ["½ pot", "150", "The all-purpose size: value and semi-bluffs on the flop and turn"],
            ["⅔ pot", "200", "Value and protection on wet boards, the second barrel on the turn"],
            ["Pot", "300", "Strong hands and bluffs on the turn and river when the range is polarized"],
            ["Overbet (1.5–2 pots)", "450–600", "The nuts or a bluff, pressure on the opponent's medium hands"],
          ],
          caption: "Five reference sizes. The last column describes common use, it isn't a rule: the choice depends on the board, the stacks and the opponent.",
        },
        {
          t: "p",
          text: "How betting works and what the minimum is are in the [Texas Hold'em rules](/learn/texas-holdem#limits). Here we are talking about no-limit, where you can bet anything from the big blind to your whole stack. That is exactly why the size becomes a decision of its own.",
        },
      ],
    },
    {
      id: "math",
      title: "What a bet size asks of your opponent",
      toc: "The math of sizing",
      blocks: [
        {
          t: "p",
          text: "Every bet sets a price for your opponent. These are the same [pot odds](/learn/glossary/pot-odds) as in [\"Odds and outs\"](/learn/strategy/odds-and-outs#pot-odds), seen from the other side of the table. If the pot is P and you bet X, your opponent pays X to win a final pot of P + X + X. The call pays off if their [equity](/learn/glossary/equity) is at least X / (P + 2X).",
        },
        {
          t: "p",
          text: "Your [bluff](/learn/glossary/bluff) risks X to win P. It shows an immediate profit if your opponent folds at least X / (P + X) of the time: the share you risk is the share you need to win. Both formulas in one table, with a pot of 300:",
        },
        {
          t: "table",
          head: ["Bet", "Into 300", "Equity needed to call", "Bluff pays if they fold more than"],
          rows: [
            ["⅓ pot", "100", "100 / 500 = 20%", "100 / 400 = 25%"],
            ["½ pot", "150", "150 / 600 = 25%", "150 / 450 = 33.3%"],
            ["⅔ pot", "200", "200 / 700 = 28.6%", "200 / 500 = 40%"],
            ["¾ pot", "225", "225 / 750 = 30%", "225 / 525 = 42.9%"],
            ["Pot", "300", "300 / 900 = 33.3%", "300 / 600 = 50%"],
            ["2× overbet", "600", "600 / 1,500 = 40%", "600 / 900 = 66.7%"],
          ],
          caption: "Equity needed = bet / (pot + 2 × bet). Bluff break-even = bet / (pot + bet). The percentages depend only on the fraction, not on the size of the pot.",
        },
        {
          t: "p",
          text: "The key thing in the table: the price grows more slowly than the bet. Betting the pot instead of a third is three times the chips, yet the equity your opponent needs only goes from 20% to 33.3%. For a bluff, though, a big size is expensive: at a third of the pot it needs folds a quarter of the time, at pot it needs half.",
        },
      ],
    },
    {
      id: "preflop",
      title: "Preflop bet sizing",
      toc: "Preflop",
      blocks: [
        {
          t: "p",
          text: "We don't make up preflop sizes: they come from the same [charts](/learn/tools/ranges) as the ranges (8-max tournament, 100bb). The [open raise](/learn/glossary/open-raise) from UTG is to {{raise:100:UTG}}, from the CO to {{raise:100:CO}}, from the button to {{raise:100:BTN}}. The small blind [limps](/learn/glossary/limp) a lot in these charts, and when it raises it goes to {{raise:100:SB}}, noticeably bigger than the other seats. The usual explanation is that the small blind then plays out of position against the big blind, the same logic as the bigger out-of-position 3-bet below.",
        },
        {
          t: "p",
          text: "With a shorter stack the opens are smaller: in the 40bb charts it's {{raise:40:UTG}} from UTG and {{raise:40:BTN}} from the button. When you compare sizes, always check which stack the chart is built for.",
        },
        {
          t: "p",
          text: "We have no charts for [3-bets](/learn/glossary/3-bet), so the size is in words only. A common guideline is about three times the open in position and about four times out of position: out of position your opponent realizes their equity more easily, so you charge them more. It's a rule of thumb from training material, not a calculation; more in [\"3-bet strategy\"](/learn/strategy/3-bet).",
        },
        {
          t: "tool",
          tool: "ranges",
          text: "Open-raise charts at 100bb: pick a position and see the open size and the range of hands.",
          href: "/learn/tools/ranges?stack=100&sit=open&hero=BTN",
        },
      ],
    },
    {
      id: "goals",
      title: "Postflop bet sizing: by goal",
      toc: "Postflop",
      blocks: [
        {
          t: "p",
          text: "Postflop, the size follows from the question \"why am I betting?\". There are three goals: get called by worse hands, make a draw pay the wrong price, and make better hands fold. The goal suggests the size for the whole spot, and you bet that size with both your value hands and your bluffs.",
        },
        {
          t: "p",
          text: "A guideline from Upswing Poker: on dry boards with almost no draws, small bets of about 25–35% of the pot; on wet boards with lots of draws, big ones of about 55–80%. The big size applies when you do bet a wet board: on low, connected boards the caller's range is often stronger, so check more often (more in [\"C-bet strategy\"](/learn/strategy/c-bet#texture)). That isn't our calculation but a general recommendation (source below); against a specific opponent and stack the right size can differ.",
        },
        { t: "h3", text: "Value: bigger against players who call" },
        {
          t: "p",
          text: "A [value bet](/learn/glossary/value-bet) makes money when worse hands call. The bigger the bet, the more you win per call, but the fewer hands will pay it. Against a regular that's a balance. Against a [calling station](/learn/glossary/calling-station), who calls with much the same hands whatever you bet, the balance shifts: bet bigger and bluff very little. How to play against this type is in [\"Poker player types\"](/learn/strategy/player-types#types).",
        },
        { t: "h3", text: "Protection: a bet that takes the odds away from a draw" },
        {
          t: "pokerTable",
          street: "Turn",
          pot: "175",
          board: ["Kh", "7h", "2c", "4s"],
          seats: [
            { pos: 1, name: "You", stack: "875", bet: "75", cards: ["As", "Kd"] },
            { pos: 4, name: "Opponent", stack: "950", state: "active", cards: ["xx", "xx"] },
          ],
          caption: "The pot was 100, your opponent checked, you bet 75 (¾ pot) with top pair. If they have a [flush draw](/learn/glossary/flush-draw), they have 9 outs to the river.",
        },
        {
          t: "p",
          text: "A flush draw on the turn has 9 outs, a 19.6% chance to make the flush on the river. A bet of 75 into 100 asks it for 75 / (100 + 75 + 75) = 75 / 250 = 30%. That's more than 19.6%: if they call, they pay the wrong price, and if they fold, you take the pot. Both outcomes are good for you.",
        },
        {
          t: "p",
          text: "Now you bet 25, a quarter of the pot. Equity needed: 25 / (100 + 25 + 25) = 25 / 150 ≈ 16.7%. That's less than 19.6%, so calling with the draw is now profitable: the small bet sold them a cheap card. Against {Jh}{Th} specifically, the calculator gives {As}{Kd} 79.5% to 20.5%, a touch above the chart figure because the calculator sees both hands.",
        },
        {
          t: "p",
          text: "On the flop protection is harder. With two cards to come, the same {Jh}{Th} on {Kh}{7h}{2c} has 39.5% against {As}{Kd}, while even a pot-sized bet only asks for 33.3%. So on the flop no bet makes calling with the flush draw a mistake: it has enough equity even against an all-in. What works instead is betting each street, so that every next card is expensive. Keep [implied odds](/learn/glossary/implied-odds) in mind too: if your opponent expects to get paid after hitting the flush, a slightly worse price is still enough for them.",
        },
        { t: "h3", text: "Bluffs: the same size as value" },
        {
          t: "p",
          text: "A bluff needs a fold, and the smaller the bet, the less often your opponent has to fold (see the table above). But you don't pick a separate size for a bluff: it uses the size already chosen for the spot, or it gives your hand away (see below). What the size changes is how many bluffs you can add: at a third of the pot you need folds a quarter of the time, at pot you need half. A [semi-bluff](/learn/glossary/semi-bluff) has two ways to win: [fold equity](/learn/glossary/fold-equity) takes some pots right away, and when you're called the draw can still come in. Against a calling station, don't bluff at any size: they don't fold.",
        },
        {
          t: "p",
          text: "The main rule of sizing on any one street: in the same spot, bet the same size with your strong hands and your bluffs. If your bluffs are small and your value bets big, an observant opponent will read your hand from a single number.",
        },
      ],
    },
    {
      id: "spr",
      title: "SPR, effective stack and pot commitment",
      toc: "SPR and stacks",
      blocks: [
        {
          t: "p",
          text: "Flop, turn and river sizes are linked: every bet grows the pot and shrinks the stacks. That's why it helps to plan with [SPR](/learn/glossary/spr), the ratio of the [effective stack](/learn/glossary/effective-stack) to the pot on the flop. The effective stack is the smaller of the two: nobody can lose more than that to the other.",
        },
        {
          t: "p",
          text: "Example. The flop pot is 1,000, you have 10,000 and your opponent 4,000. The effective stack is 4,000, SPR = 4,000 / 1,000 = 4. Your extra 6,000 plays no part in this hand.",
        },
        { t: "h3", text: "When it's too late to fold" },
        {
          t: "p",
          text: "You bet half the pot on the flop, 500, and get called: the pot is 2,000 and each of you has 3,500 left. On the turn you bet ⅔ of the pot, about 1,350, and your opponent moves all-in. You have to call 3,500 − 1,350 = 2,150, and the final pot is 2,000 + 3,500 + 3,500 = 9,000. Equity needed: 2,150 / 9,000 ≈ 23.9%. Only a hand with less than 24% equity is a fold, and after your two bets you rarely hold one: you are [pot committed](/learn/glossary/pot-committed).",
        },
        {
          t: "p",
          text: "The takeaway: the decision \"am I ready to put it all in?\" is made earlier, when you choose your flop and turn sizes. If you don't want to be stuck calling a shove, smaller bets keep the fold available; if your hand is strong, pick a size that gets the whole stack in by the river.",
        },
        { t: "h3", text: "Geometric sizing: the whole stack over three streets" },
        {
          t: "p",
          text: "If you want to get the whole stack in with three bets of the same fraction f, the pot grows by a factor of (1 + 2f) after each called bet and has to end up at P + 2 × stack. At SPR 4: (1 + 2f)³ = 1 + 2 × 4 = 9, so 1 + 2f ≈ 2.08 and f ≈ 0.54, a little over half the pot.",
        },
        {
          t: "table",
          head: ["Street", "Pot", "Bet", "Share of pot", "Stack after the call"],
          rows: [
            ["Flop", "1,000", "540", "54%", "3,460"],
            ["Turn", "2,080", "1,120", "≈ 54%", "2,340"],
            ["River", "4,320", "2,340 (all-in)", "≈ 54%", "0"],
          ],
          caption: "SPR 4, effective stack 4,000. Check: 1,000 + 2 × 4,000 = 9,000 = 4,320 + 2 × 2,340.",
        },
        {
          t: "p",
          text: "Compare it with a common mistake: bet the pot on the flop and turn, and a small \"stub\" is left for the river that your opponent will call with any pair. Geometric sizing is a way to plan around that: the same size on every street, and the stack runs out exactly on the river.",
        },
      ],
    },
    {
      id: "special",
      title: "Min-raise, blocking bet and overbet",
      toc: "Special sizes",
      blocks: [
        { t: "h3", text: "Min-raise" },
        {
          t: "p",
          text: "A [min-raise](/learn/glossary/min-raise) is the smallest legal raise: an increase equal to the previous bet. With blinds of 50/100, a preflop min-raise is to 200. Postflop it gives your opponent a great price: they bet 100 into 300 and you raise to 200, so they call 100 more for a final pot of 300 + 100 + 200 + 100 = 700, which needs only 100 / 700 ≈ 14.3% equity. A raise like that knocks almost nobody out of the pot, so when you min-raise, know why you are inviting your opponent to continue.",
        },
        { t: "h3", text: "Blocking bet" },
        {
          t: "p",
          text: "A [blocking bet](/learn/glossary/blocking-bet) is a small bet out of position that lets you set the price of the showdown yourself. You have a medium hand on the river, the pot is 300, and you bet 75 (¼ pot). If your opponent calls, showdown cost you 75; had you checked, they could have bet 200 and put you to a tough decision. The downside: an observant opponent answers it with a raise, and with a medium hand you have to fold after putting chips in.",
        },
        { t: "h3", text: "Overbet" },
        {
          t: "p",
          text: "An [overbet](/learn/glossary/overbet) is a bet larger than the pot. One and a half pots, 450 into 300: your opponent calls if their equity is at least 450 / (300 + 450 + 450) = 450 / 1,200 = 37.5%, and a bluff pays off if they fold more than 450 / 750 = 60% of the time. Medium hands don't want to pay that price, so an overbet comes from a [polarized](/learn/glossary/polarized) range: the nuts or a bluff. Upswing recommends overbetting on boards where you have the [nut advantage](/learn/glossary/nut-advantage): the strongest hands are more often yours than your opponent's.",
        },
      ],
    },
    {
      id: "tells",
      title: "Bet sizing as a tell",
      toc: "Sizing tells",
      blocks: [
        {
          t: "p",
          text: "In live poker, players often give away the strength of their hand by the size of their bet alone, and this [tell](/learn/glossary/tell) doesn't need spotting: the number is right there on the table. Remember which hands an opponent bet a given size with when they got to showdown: if their size changes with their hand strength, you'll see it after a few hands.",
        },
        {
          t: "p",
          text: "The flip side is your own sizes. If you bet a third of the pot when you're unsure and the pot when you're strong, you are playing face up. Choose the size from the board and the situation, and bet it with every hand you bet in that spot.",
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
          title: "Betting small with a vulnerable hand on a wet board",
          text: "A quarter of the pot on the turn with top pair against a possible flush draw asks the draw for 16.7% when it has 19.6%: you're selling it a profitable card. Against draws, bet so that the equity needed is above their chances: ¾ pot already asks for 30%.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Giving your hand away with your size",
          text: "Small bets with weak hands and big ones with strong hands are easy to read after a couple of showdowns. In one spot, use one size for value and for bluffs.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Not thinking about the stack until the river",
          text: "Big flop and turn bets at a low SPR either leave a stub your opponent will call with anything, or commit a hand you'd rather fold. Work out the SPR on the flop and decide how many streets you want to bet.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What bet size should I use in poker?",
      a: "Start from the goal and pick one size for the whole spot: you bet it with both value hands and bluffs. Against a draw, a size where the equity needed is above its chances; against a calling station, bigger and with almost no bluffs. Upswing Poker's guideline: about 25–35% of the pot on dry boards and roughly 55–80% on wet ones.",
    },
    {
      q: "How do I work out the equity I need to call?",
      a: "Divide the bet by the final pot: bet / (pot + 2 × bet). A half-pot bet needs 25%, ⅔ pot 28.6%, pot 33.3%, and a 2× overbet 40%.",
    },
    {
      q: "What is an overbet?",
      a: "A bet larger than the pot. It's made with a polarized range: a very strong hand or a bluff. A bet of one and a half pots asks your opponent for 37.5% equity, and a bluff of that size pays off if they fold more than 60% of the time.",
    },
    {
      q: "What is SPR in poker?",
      a: "The ratio of the effective stack to the pot on the flop. A pot of 1,000 and an effective stack of 4,000 is an SPR of 4. At that SPR, three bets of about 54% of the pot get the whole stack in by the river.",
    },
    {
      q: "How big should a 3-bet be?",
      a: "A common guideline is about three times the open in position and about four times out of position. It's a rule of thumb, not a calculation; more in \"3-bet strategy\".",
    },
  ],
  related: ["c-bet", "odds-and-outs", "hand-ranges"],
  terms: ["bet-sizing", "overbet", "min-raise", "blocking-bet", "spr", "pot-committed", "effective-stack"],
  claims: CLAIMS,
  sources: [
    "Open-raise sizes: our [range charts](/learn/tools/ranges) (8-max tournament, 100bb and 40bb).",
    "Equity needed, bluff break-even, SPR and geometric sizing: arithmetic in the text; flush-draw odds: combinatorics from 46 unknown cards; hand equity: our [equity calculator](/learn/tools/equity).",
    "Postflop sizing guidelines (25–35% of the pot on dry boards, 55–80% on wet ones), 3-bets of about 3× in position and 4× out of position, overbets with a polarized range and a nut advantage: Upswing Poker, \"Bet Sizing Strategy: 8 Rules to Help You Choose the Perfect Bet Size\" (upswingpoker.com/bet-size-strategy-tips-rules); 3× and 4× 3-bets also PokerNews, \"These Common Bet Sizing Mistakes Might Be Killing Your Profits\".",
    "Bet size as a live tell: PokerNews, \"10 Hold'em Tips: Bet Sizing\".",
    "Term definitions: the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "Poker bet sizing: how much to bet and why",
    description: "Poker bet sizing: pot fractions, the equity each bet asks for, open sizes from charts, protection against draws, bluffs, SPR, blocking bets and overbets.",
  },
};

export default page;
