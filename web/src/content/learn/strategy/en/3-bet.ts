// Strategy article "3-bet strategy". Keep the structure identical to ru/3-bet.ts; claims live in claims/3-bet.ts
// (shared by both).
import { CLAIMS } from "../claims/3-bet";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "3-bet",
  group: "streets",
  title: "3-bet strategy",
  h1: "3-bet strategy: when to re-raise preflop",
  level: "intermediate",
  minutes: 12,
  prereq: "Know positions and starting hands first",
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "What a 3-bet is, why you re-raise an open, which hands to 3-bet for value and as a bluff, and how to respond to a 3-bet.",
  lead: "3-bet strategy starts with one move: re-raising someone else's raise. A player opens, and you raise again. It is the main way to play preflop aggressively instead of just calling. Here is where the name comes from, why you 3-bet, which hands to raise for value and which as a light 3-bet with a blocker, what our charts say by position, and how to respond when someone 3-bets you.",
  takeaways: [
    "A 3-bet is the second raise preflop: the big blind counts as the first bet and the open as the second.",
    "You 3-bet for value (strong hands) and as a light 3-bet with blocker hands like {As}{4s} that are too weak to call.",
    "Our 3-bet charts cover 40bb and 25bb stacks only; the shorter the stack, the more often the 3-bet is an all-in.",
    "Rule of thumb for sizing: about three times the open in position, about four times out of position.",
    "Facing a 3-bet in position you can call wider; out of position it is more often 4-bet or fold.",
  ],
  sections: [
    {
      id: "what",
      title: "What a 3-bet is",
      blocks: [
        {
          t: "p",
          text: "A [3-bet](/learn/glossary/3-bet) is the second raise in a betting round, a [re-raise](/learn/glossary/re-raise) after the first raise. The name comes from counting bets. Preflop the big blind counts as the first bet, the [open raise](/learn/glossary/open-raise) as the second, and the first re-raise is the third bet, hence \"3-bet\". A raise over a 3-bet is a [4-bet](/learn/glossary/4-bet), and the next one a [5-bet](/learn/glossary/5-bet).",
        },
        {
          t: "list",
          ordered: true,
          items: [
            "**Bet 1**: the big blind (1bb).",
            "**Bet 2**: the open raise, say from the cutoff to 2bb.",
            "**Bet 3**: the 3-bet, the button raises to 6bb.",
            "**Bet 4**: the 4-bet, the cutoff raises again or moves [all-in](/learn/glossary/all-in).",
          ],
        },
        {
          t: "p",
          text: "After the flop the count starts over: the first bet is a bet, a raise over it is a raise, and a raise over that raise is also a 3-bet. But when players just say \"3-bet\", they almost always mean preflop. The order of action and raising rules are in the [hold'em rules](/learn/texas-holdem#preflop).",
        },
        {
          t: "callout",
          tone: "note",
          title: "A raise over a limp is not a 3-bet.",
          text: "A [limp](/learn/glossary/limp) only calls the big blind and doesn't raise the bet, so a raise after it is still the second bet. That raise against a weak limper is called [isolation](/learn/glossary/isolation): you push the others out and play them heads-up.",
        },
      ],
    },
    {
      id: "why",
      title: "Why 3-bet",
      blocks: [
        {
          t: "p",
          text: "Facing an open you have three options: fold, call or raise. A call keeps the pot small and leaves the initiative with the raiser. A 3-bet gives you several edges at once:",
        },
        {
          t: "list",
          items: [
            "**Value.** With a strong hand you want the pot to grow now, while your opponent is willing to pay with weaker hands. More on this in the next section.",
            "**[Fold equity](/learn/glossary/fold-equity).** An open, especially from a late position, is a wide [range](/learn/glossary/range), and most of it can't stand a raise. Every time the raiser folds, you take the pot without a fight.",
            "**Initiative.** The last player to raise looks stronger, and after the flop it is easier for them to take the pot with a bet, for example a [c-bet](/learn/glossary/c-bet).",
            "**Fewer players.** After a 3-bet the blinds and everyone else fold more often than after a call, so you play heads-up more often instead of three-way.",
            "**Short stacks.** The fewer chips behind, the sooner the pot gets big relative to the stacks. At 40bb a 3-bet often settles the hand right away: little room is left to maneuver after it.",
          ],
        },
        {
          t: "p",
          text: "A 3-bet has a price too. The pot grows, and mistakes after the flop cost more. Playing a bloated pot out of [position](/learn/strategy/positions) against an opponent who acts after you is especially hard, which is why both the size and the range of your 3-bet depend on where you sit.",
        },
      ],
    },
    {
      id: "value-light",
      title: "Value 3-bets and light 3-bets",
      toc: "Value and light 3-bets",
      blocks: [
        { t: "h3", text: "Value: hands that want a call" },
        {
          t: "p",
          text: "Value 3-bets are hands that are ahead of most of the range your opponent continues with. In our 40bb charts, the cutoff facing an under-the-gun open 3-bets AA, KK, QQ, JJ and ace-king: {Ah}{Kd} and suited AKs are always a 3-bet. From the big blind against a button open, TT, 99, AQs, AJs and KQs join them.",
        },
        {
          t: "p",
          text: "Note that not every strong hand goes into the 3-bet. At 40bb the cutoff calls with AQs and KQs against an under-the-gun open, according to the chart. Against the narrow range of first position these hands often run into AK and big pairs, and calling keeps them in the hand without inflating the pot.",
        },
        { t: "h3", text: "Light 3-bets: blocker hands" },
        {
          t: "p",
          text: "Light 3-bets are hands too weak to call that still play fine if they do get called. Suited aces are good candidates; in our charts the cutoff against under the gun 3-bets A4s and A5s most often. The ace is a [blocker](/learn/glossary/blocker): it cuts the number of strong hands your opponent can hold. Without an ace in your hand they can have 6 combos of AA and 16 of AK; with one, only 3 and 12. And when called, the hand can still make a straight or a flush.",
        },
        {
          t: "p",
          text: "The charts show this clearly. At 40bb the cutoff against an under-the-gun open always 3-bets {As}{4s}, mostly 3-bets A5s, and 3-bets A8s–A6s about half the time, folding the rest. The button against a cutoff open 3-bets suited K7s and K6s but only calls with K9s. The small blind against a button open 3-bets A2s and 65s and calls with A5s.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Why AQs calls and A4s raises.",
          text: "A strong hand doesn't need a fold: it wins often enough already, and calling keeps the opponent's weaker hands in the pot. A weak hand needs the fold: calling with it is expensive, while a 3-bet often takes the pot right away. That is why the 3-bet ranges in our charts are often closer to [polarized](/learn/glossary/polarized): the top of the range for value plus a few blocker bluffs, with the middle going into calls. Against a strong opener, and in spots where calling is unattractive (the small blind, for example), coaches suggest a more linear 3-bet: simply the strongest hands in a row, with no separate bluffs. More in the article on [hand ranges](/learn/strategy/hand-ranges).",
        },
      ],
    },
    {
      id: "by-position",
      title: "3-bet, call or fold: what our charts say",
      toc: "3-bets by position",
      blocks: [
        {
          t: "p",
          text: "Our charts for facing an open are built for 40bb and 25bb tournament stacks (based on the SPR charts) against an open to 2bb. We have no 100bb charts for facing an open; we don't publish them yet. Below are four common spots at 40bb with sample hands the chart plays with a single action. Many hands in between are mixed: a 3-bet some of the time, a call or fold the rest.",
        },
        {
          t: "table",
          head: ["Spot, 40bb", "3-bet", "3-bet all-in", "Call", "Fold"],
          rows: [
            ["CO vs a UTG open", "AA–JJ, AKs, AKo, A4s", "—", "AQs, KQs, 99–66, AQo", "KJo, A9o, 44"],
            ["BTN vs a CO open", "AA–TT, AKs, AQs, AKo, K7s, K6s", "KTs, JTs, 88", "KQs, ATs, K9s, T9s, 66–22", "K9o, Q9o, A8o"],
            ["SB vs a BTN open", "AA–88, AKs, AJs, AKo, AJo, A9o, A2s, K7s, 65s", "—", "KQs, A5s, ATo, T9s, 77–22", "K9o, Q7o"],
            ["BB vs a BTN open", "AA–99, AKs, AQs, AJs, KQs, AKo", "AQo, AJo, A5o, 88–22", "KQo, KJs, ATo, K9o, 76s, 72s", "72o, 83o"],
          ],
          caption: "Pure actions only, from our 40bb charts. The charts don't set a 3-bet size; see below.",
        },
        {
          t: "p",
          text: "What the table shows. Against an under-the-gun open, the cutoff 3-bets narrowly: at 40bb first position opens just {{open:40:UTG}} of hands, and that range is strong. Against a cutoff that opens {{open:40:CO}}, the button raises much wider and adds light 3-bets like K7s. The wider the open, the more hands in it that can't stand a raise.",
        },
        {
          t: "p",
          text: "Calling an open when you haven't put any chips in yet is a [cold call](/learn/glossary/cold-call). Calling with a strong hand instead of raising, so as not to show strength, is a [smooth call](/learn/glossary/smooth-call): at 40bb the cutoff calls an under-the-gun open with AQs. The other calls in our 40bb spots are mostly pairs, suited broadways like KQs and connectors: they play well after the flop but aren't strong enough to inflate the pot.",
        },
        {
          t: "p",
          text: "The \"3-bet all-in\" column is a short-stack feature. At 40bb the button against the cutoff shoves JTs and 88 straight away, and the big blind against the button shoves pairs from 88 down to 22: a normal 3-bet is awkward with them, because folding to a 4-bet would mean giving up after investing a lot of chips. At 25bb there are even more all-ins: 99 from the big blind against the button and 88 from the small blind are already all-in, while at 40bb they are a normal 3-bet. And KQo from the big blind is a call at 40bb and an all-in at 25bb.",
        },
        {
          t: "tool",
          tool: "ranges",
          text: "Open the big-blind-vs-button-open spot at 40bb and compare it with 25bb: you'll see which 3-bets and calls turn into all-ins.",
          href: "/learn/tools/ranges?stack=40&sit=vsOpen&hero=BB&vs=BTN",
        },
      ],
    },
    {
      id: "sizing",
      title: "How big to 3-bet",
      toc: "3-bet sizing",
      blocks: [
        {
          t: "p",
          text: "Our charts don't set a 3-bet size, so this is a common rule of thumb, not chart data:",
        },
        {
          t: "list",
          items: [
            "**In position**: about three times the open. An open to 2bb means a 3-bet to about 6bb.",
            "**Out of position** (from the blinds): about four times the open, so an open to 2bb means a 3-bet to about 8bb. The bigger size makes the opponent pay more for acting last after the flop.",
            "**Against an open and one call**: bigger still; about four times the open in position, and one more open size out of position.",
          ],
        },
        {
          t: "p",
          text: "That last case is a [squeeze](/learn/glossary/squeeze): a 3-bet after one player opens and one or more others call. The raiser is caught between two opponents, and the caller has shown by calling that they usually don't hold a 3-betting hand. So a squeeze often takes a pot that already holds chips from two players.",
        },
        {
          t: "p",
          text: "With a short stack, the size also decides how many chips are left. At 40bb a 3-bet to 6bb is already 15% of the stack (6 of 40), and a 4-bet in response will almost always be all-in. So at 40bb, 3-bet the hands you know what to do with when the opponent shoves.",
        },
        {
          t: "p",
          text: "For choosing bet sizes on every street, see the article on [bet sizing](/learn/strategy/bet-sizing).",
        },
      ],
    },
    {
      id: "example",
      title: "Example hand: a 3-bet from the button",
      toc: "Example hand",
      blocks: [
        {
          t: "p",
          text: "A tournament, everyone has 40bb, no antes to keep the math simple. The player pokerfox opens from the cutoff to {{raise:40:CO}}. You have {Ah}{Qh} on the button. In our 40bb chart AQs against a cutoff open is always a 3-bet. You're in position, so you raise about three times: to 6bb.",
        },
        {
          t: "pokerTable",
          street: "Preflop",
          pot: "9.5bb",
          board: [],
          seats: [
            { pos: 1, name: "You · BTN", stack: "34bb", bet: "6bb", marker: "D", state: "active", cards: ["Ah", "Qh"] },
            { pos: 2, name: "SB", stack: "39.5bb", bet: "0.5bb", marker: "SB", cards: ["xx", "xx"] },
            { pos: 3, name: "BB", stack: "39bb", bet: "1bb", marker: "BB", cards: ["xx", "xx"] },
            { pos: 4, name: "UTG", stack: "40bb", state: "folded", cards: [] },
            { pos: 5, name: "HJ", stack: "40bb", state: "folded", cards: [] },
            { pos: 6, name: "pokerfox · CO", stack: "38bb", bet: "{{raise:40:CO}}", cards: ["xx", "xx"] },
          ],
          caption: "The cutoff opens to 2bb, the button 3-bets to 6bb. The pot is 0.5 + 1 + 2 + 6 = 9.5bb.",
        },
        {
          t: "p",
          text: "The blinds fold. Now it's pokerfox's decision. If they fold, you take 0.5 + 1 + 2 = 3.5bb without a fight. If they call, they put in 4bb more and the pot becomes 0.5 + 1 + 6 + 6 = 13.5bb. Their [pot odds](/learn/glossary/pot-odds): 4 out of 13.5, so the call pays if they win at least about 30% of the time.",
        },
        {
          t: "p",
          text: "After the call each of you has 34bb behind and the pot is 13.5bb: an [SPR](/learn/glossary/spr) of about 2.5 (34 ÷ 13.5). At that SPR, top pair with a good kicker is already a hand you're happy to get all the chips in with. Make top pair, an ace or a queen on a flop with no higher card, and you can plan to play for stacks. Miss, and you still have the initiative and position: a c-bet will often take the pot, and there is more on that in the [c-bet](/learn/strategy/c-bet) article.",
        },
      ],
    },
    {
      id: "facing",
      title: "Facing a 3-bet: call, 4-bet or fold",
      toc: "Facing a 3-bet",
      blocks: [
        {
          t: "p",
          text: "We don't have charts for facing a 3-bet yet, so here are the general principles coaches agree on. The decision depends on three things:",
        },
        {
          t: "list",
          items: [
            "**Who is 3-betting.** If the opponent rarely 3-bets, their range is mostly strong hands, and only the top of yours should continue. If they 3-bet a lot, continue wider, including with 4-bets.",
            "**The 3-bet size.** It sets your pot odds: in the example above the cutoff needs about 30% [equity](/learn/glossary/equity) to call. The bigger the 3-bet, the higher that bar.",
            "**How the hand plays after the flop.** Suited and connected hands realize their equity better than gapped offsuit hands or small pairs, which almost always need to hit a set.",
          ],
        },
        {
          t: "p",
          text: "With deep stacks (around 100bb), **in position** you can call a 3-bet wider: medium pairs, suited broadways and connectors. **Out of position** there are fewer calls, and the decision more often comes down to 4-bet or fold. A value 4-bet is the very top: big pairs and ace-king. Bluff 4-bets use hands with an ace blocker, the same A5s–A2s: the ace makes it less likely the opponent holds aces or ace-king.",
        },
        {
          t: "p",
          text: "With a short stack it gets simpler and harsher. At 40bb, after an open to 2bb and a 3-bet to 6bb, any normal 4-bet takes a third of the stack or more, so the 4-bet here is usually just an all-in. Calling is possible too, but it leaves an SPR of about 2.5 (as in the example above), so call only with a hand you are ready to get the rest in with after the flop. More often the choice comes down to two options: all-in or fold.",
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
          title: "Light 3-betting any two cards",
          text: "A 3-bet bluff works with hands that have a blocker or a chance to make a strong hand. {Qd}{4c} on the button against a cutoff open is a fold in our 40bb chart, not a 3-bet: with no ace and little flush or straight potential, you have nothing to play with when you get called.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Using 40bb charts with deep stacks",
          text: "Our 3-bet charts are built for 40bb and 25bb. At 100bb or in cash games the pot after a 3-bet is nowhere near all-in, and play after the flop matters more: the shoves from the \"3-bet all-in\" column don't work there.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Calling 3-bets out of position with small pairs",
          text: "A pair like 33 rarely pays off calling a 3-bet out of position: it doesn't flop a set often, and after the flop you act first for the whole hand. Unless the 3-bet is small or the opponent is weak, small pairs usually fold to it even in position, and out of position all the more.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What is a 3-bet in poker, in simple terms?",
      a: "A raise over someone else's raise. A player opens with a raise and you raise again. Preflop it is the third bet: the big blind counts as the first and the open as the second.",
    },
    {
      q: "What is the difference between a 3-bet and a 4-bet?",
      a: "A 3-bet is a re-raise over the open; a 4-bet is a raise over the 3-bet. Both are re-raises; the number just counts which bet it is.",
    },
    {
      q: "How much should I 3-bet?",
      a: "Rule of thumb: about three times the open in position, about four times out of position, and more against an open and a call (a squeeze). With short stacks the 3-bet is often just all-in.",
    },
    {
      q: "What hands should I 3-bet?",
      a: "For value: big pairs and ace-king, plus suited AQ and AJ and medium pairs against wide opens. For light 3-bets: blocker hands such as suited A5s and A4s. Exact ranges for 40bb and 25bb stacks are in our [charts](/learn/tools/ranges).",
    },
    {
      q: "What is a squeeze in poker?",
      a: "A 3-bet after one player opens and one or more others call. The raiser is caught between two opponents and the caller is usually weaker, so a squeeze often takes the pot right away.",
    },
  ],
  related: ["hand-ranges", "positions", "starting-hands"],
  terms: ["3-bet", "4-bet", "5-bet", "re-raise", "squeeze", "cold-call", "smooth-call", "isolation"],
  claims: CLAIMS,
  sources: [
    "3-bet, call and fold by position: our [preflop charts](/learn/tools/ranges) for facing an open at 40bb and 25bb (based on the SPR charts, against an open to 2bb; seats before the blinds use charts computed for 30bb, shared by 40bb and 25bb). We quote the main layer, without the adjustments against amateurs and regs.",
    "Open shares and sizes: our 40bb opening [charts](/learn/tools/ranges), a simplified-for-amateurs version of the GTO Wizard charts.",
    "3-bet sizing (about three opens in position and four out of position): Upswing Poker, \"Bet Sizing Strategy: 8 Rules\" and \"3-Bet Preflop Strategy\" (which also covers squeeze sizing).",
    "Playing against a 3-bet: Upswing Poker, \"How to React to Preflop 3-Bets In & Out of Position\".",
    "Terms follow the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "3-bet strategy: when and what to 3-bet",
    description: "3-bet strategy: what a 3-bet is, why you re-raise an open, value and light 3-bets with blockers, sizing, charts by position and playing vs 3-bets.",
  },
};

export default page;
