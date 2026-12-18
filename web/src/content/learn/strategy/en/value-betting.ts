// Strategy article "Value betting in poker". Keep the structure identical to ru/value-betting.ts; claims live in
// claims/value-betting.ts (shared by both).
import { CLAIMS } from "../claims/value-betting";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "value-betting",
  group: "streets",
  title: "Value betting",
  h1: "Value betting in poker: how to get paid with a strong hand",
  level: "intermediate",
  minutes: 13,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "Which worse hands call and which better ones raise: how many streets to bet, what size, when to slowplay, and where value gets too thin.",
  lead: "Value betting in poker means betting because you want a call: you make money when your opponent pays with a weaker hand. We'll go through the question to ask before every such bet (which worse hands call, which better hands raise), count on a real hand how many streets of value top pair can take and how many a set can, and look at when to bet right away and when to slowplay and set a trap.",
  takeaways: [
    "A value bet pays off when worse hands call it more often than better ones. Before you bet, name actual hands: \"what calls that's worse than me?\" and \"what raises or calls that's better?\"",
    "On the river the rule is simple: if more than half the hands that call are weaker than yours, betting beats checking. If almost everything that calls has you beat, it's no longer value.",
    "The hand decides how many streets to bet: top pair on a dry board can often take two or three bets, a set all three, and the all-in if the opponent raises, a middle pair one or none.",
    "By default, play strong hands fast, with bets. Save slowplaying for dry boards, aggressive opponents and heads-up pots.",
    "Use the size you picked for the spot; against a calling station, go bigger. More in the bet sizing article.",
  ],
  sections: [
    {
      id: "what",
      title: "What is a value bet",
      toc: "What it is",
      blocks: [
        {
          t: "p",
          text: "A [value bet](/learn/glossary/value-bet) is a bet with a strong hand in the hope that your opponent calls with a weaker one. It's the opposite of a [bluff](/learn/glossary/bluff): a bluff needs a fold, a value bet needs a call. If every worse hand folds to your bet and only better hands pay, the bet makes nothing, however strong your hand looks.",
        },
        {
          t: "p",
          text: "So a value bet is a question about your opponent's hands, not yours. Before betting, ask two questions and answer them with actual hands, not \"he probably has worse\":",
        },
        {
          t: "list",
          ordered: true,
          items: [
            "**Which worse hands will call?** If you can't name at least a few, the bet isn't value.",
            "**Which better hands will call or raise?** The more of them among the hands that continue, the thinner the bet.",
          ],
        },
        {
          t: "p",
          text: "The answers come from your opponent's [range](/learn/glossary/range): every hand he could have played this way so far. How to build one is covered in [\"Poker hand ranges\"](/learn/strategy/hand-ranges). Below, we'll work through one hand.",
        },
      ],
    },
    {
      id: "test",
      title: "What calls and what raises: the flop",
      toc: "What calls",
      blocks: [
        {
          t: "p",
          text: "A tournament, everyone has 40bb, no antes for simplicity. You're on the button with {Ks}{Qd} and open to {{raise:40:BTN}}: in our [charts](/learn/tools/ranges) KQo is a raise from the button at this stack. The small blind folds, and pokerfox, a thoughtful regular in the big blind, calls. The pot is 2.1 + 2.1 + 0.5 = 4.7bb. The flop is {Kh}{8d}{4c}: you have [top pair](/learn/glossary/top-pair) with the second-best [kicker](/learn/glossary/kicker), and the board is [dry](/learn/glossary/dry-board): three suits, no connected cards.",
        },
        {
          t: "p",
          text: "First, what could pokerfox have called with preflop? Our big blind defence chart vs the button at 40bb calls every king from KJ down: KJo, KTo, K9o, K8o, K4s, K3o and so on (K2o is mixed: sometimes a call, sometimes a 3-bet). But AK, KK, QQ and 99 would 3-bet, and 88, 44 and 22 would go all-in. So after his call he almost never has AK or a [set](/learn/glossary/set): your KQ is near the top of his range here.",
        },
        {
          t: "table",
          head: ["His hand", "What it has on the flop", "Your equity", "What it does vs a bet"],
          rows: [
            ["{Kc}{Jc} and other kings with a worse kicker", "Top pair, worse kicker", "81.6%", "Calls: this is the value"],
            ["{Kd}{9h}", "Top pair, worse kicker", "86.1%", "Calls; a nine on the river gives him two pair"],
            ["K8, K4", "[Two pair](/learn/glossary/two-pair)", "15.1% vs K8", "Calls or raises: you're behind"],
            ["A pair of eights or fours (A8o, 87s, A4s), weak draws", "Middle or bottom pair, a [gutshot](/learn/glossary/gutshot)", "—", "Some call one bet"],
            ["Air", "Nothing", "—", "Folds: you win nothing from it"],
          ],
          caption: "Equity from our calculator, exact enumeration of turns and rivers. Many worse hands call (all the weaker kings) and few better ones do (two pair), so the flop bet is pure value.",
        },
        {
          t: "p",
          text: "pokerfox checks and you bet 1.5bb, about a third of the pot, the usual size on a dry board (more in [\"C-bet strategy\"](/learn/strategy/c-bet#sizing)). pokerfox calls. The turn is the {2s}: the board has barely changed (except that K2 now has two pair), and the same check gives the same answer, the worse kings will continue. pokerfox checks again, you bet 4bb, about half of the 7.7bb pot, and he calls again.",
        },
      ],
    },
    {
      id: "streets",
      title: "How many streets of value a hand can take",
      toc: "How many streets",
      blocks: [
        {
          t: "p",
          text: "The river is the {9s}. No straight or flush is possible on this board, but the nine has changed things: K9, which was behind on the flop, now has two pair. The pot is 4.7 + 1.5 + 1.5 + 4 + 4 = 15.7bb, and each of you has 40 − 2.1 − 1.5 − 4 = 32.4bb behind. pokerfox checks.",
        },
        {
          t: "pokerTable",
          street: "River",
          pot: "23.7bb",
          board: ["Kh", "8d", "4c", "2s", "9s"],
          seats: [
            { pos: 1, name: "You · BTN", stack: "24.4bb", bet: "8bb", marker: "D", state: "active", cards: ["Ks", "Qd"] },
            { pos: 2, name: "SB", stack: "39.5bb", marker: "SB", state: "folded", cards: [] },
            { pos: 3, name: "pokerfox · BB", stack: "32.4bb", marker: "BB", cards: ["xx", "xx"] },
          ],
          caption: "A 15.7bb pot plus your 8bb bet, about half the pot. Should you bet a third street?",
        },
        {
          t: "p",
          text: "To keep it simple, assume only kings got this far: with top pair he called the flop and the turn. Which of them are worse than you: KJ, KT, K7, K6, K5, K3, each 2 remaining kings × 4 cards = 8 combos, 6 × 8 = 48 in all. Better than you are the two pairs: K9, K8, K4 and K2. One card of each of those ranks is already on the board, so each has 2 × 3 = 6 combos. But the chart calls K2o only half the time (the rest it 3-bets), so K2 is 2 suited combos plus about half of the 4 offsuit ones, about 4. That makes about 6 + 6 + 6 + 4 = 22 better hands. KQo splits the pot: 5 combos.",
        },
        {
          t: "p",
          text: "If all of them call, you win on average (48 − 22) × 8 / 75 ≈ 2.8bb per call compared with checking. Against {Kc}{Jc} you now have 100%, against {Kd}{9h} 0%: on the river hands no longer change, the only question is who calls. The bet pays as long as more than half of the callers are worse than you. Here, leaving out the ties, it's 48 of 70, about 70%, provided the worse kings really do call. If pokerfox folds K3 and K5 to a half-pot bet, the margin shrinks and the decision gets close.",
        },
        { t: "h3", text: "How many streets to bet with different hands" },
        {
          t: "table",
          head: ["Your hand on {Kh}{8d}{4c}", "Streets of value", "Why"],
          rows: [
            ["A set of eights {8s}{8c}", "Three, and you're happy to get all-in", "Beats pokerfox's whole calling range. The goal is a bigger pot, and the whole stack by the river if he raises or the turn and river bets get bigger"],
            ["Top pair {Ks}{Qd}", "Two; the river depends on the card and the opponent", "Many worse kings, but each bet filters out weak hands while the better ones stay"],
            ["Second pair, e.g. A8", "One or none", "Worse hands rarely call, every king is better. This is [showdown value](/learn/glossary/showdown-value): get to showdown cheaply"],
          ],
          caption: "A rule of thumb, not a table for every case: the number of streets depends on the board, the turn and river cards, and who's sitting across from you.",
        },
        {
          t: "p",
          text: "With a set, the whole stack is the natural goal. But the [SPR](/learn/glossary/spr) on this flop is 37.9 / 4.7 ≈ 8, and three bets of a third to half the pot won't get the stack in by the river. So with a set you welcome a raise, which takes the pot to all-in, and if he only calls, you can bet bigger on the turn and river. How to plan your stack with SPR is in [\"Poker bet sizing\"](/learn/strategy/bet-sizing#spr). Top pair has no such goal: it does well against worse kings, not against everything willing to put in 40bb.",
        },
      ],
    },
    {
      id: "thin",
      title: "Thin value and too thin",
      toc: "Thin value",
      blocks: [
        {
          t: "p",
          text: "**[Thin value](/learn/glossary/thin-value)** is a bet with a hand only slightly stronger than the hands willing to call it: some of the calls come from better hands, and the profit per bet is small. Our river bet with KQ is exactly that: about 2.8bb won per call on an 8bb bet.",
        },
        {
          t: "p",
          text: "The line is simple. Take a river bet of X against an opponent who can only call or fold: every call from a worse hand wins you X, every call from a better one loses X. So betting beats checking if more than half the hands that call are worse than yours. If the opponent can also raise, the bar is higher: facing a raise you'll often have to fold and lose what you've already bet. A PokerNews guide to value betting makes the same point: thin value only works if you're willing to fold when you get played back at.",
        },
        {
          t: "p",
          text: "**Going for value too thin** means betting when most of the hands that call have you beat. The classic case is second pair on the river: with A8 on our {Kh}{8d}{4c}{2s}{9s} board, only eights with a worse kicker, and now and then fours or deuces, are worse and call, while every king and every nine is better. That bet loses to a check. The other trap is a [multiway pot](/learn/glossary/multiway-pot): the more opponents, the likelier someone has a better hand, so thin value is rarely bet there (see [\"C-bet strategy\"](/learn/strategy/c-bet#when)).",
        },
      ],
    },
    {
      id: "sizing",
      title: "Value bet sizing",
      toc: "Sizing",
      blocks: [
        {
          t: "p",
          text: "The bigger the bet, the more you win from each call, but the fewer hands call it. How to work that out, and which sizes are common on dry and wet boards, is in [\"Poker bet sizing\"](/learn/strategy/bet-sizing#goals). Two of its rules matter for value.",
        },
        {
          t: "list",
          items: [
            "**One spot, one size.** You pick the size for the whole spot, not for the hand: on a {Kh}{8d}{4c} flop you bet a third with a set, with top pair and with whatever bluffs you've decided to bet. Otherwise an observant opponent reads your hand from the number of chips.",
            "**Against players who call a lot, go bigger.** A [calling station](/learn/glossary/calling-station) calls with almost the same hands whether you bet half pot or pot, so against him a big bet simply earns more, and you hardly need bluffs. More in [\"Poker player types\"](/learn/strategy/player-types#example).",
          ],
        },
        {
          t: "p",
          text: "In our hand, if a calling station sat in pokerfox's seat, you could bet the river bigger: he'll call not only with kings but with eights, and sometimes fours. Against an observant [regular](/learn/glossary/reg), a big bet cuts off the weak kings and leaves mostly two pair: thin value turns into a bet that better hands call.",
        },
      ],
    },
    {
      id: "slowplay",
      title: "Fast-play or slowplay",
      toc: "Slowplay",
      blocks: [
        {
          t: "p",
          text: "There are two ways to play a strong hand. To [fast-play](/learn/glossary/fast-play) is to bet and raise right away: the pot grows and opponents with draws get no free cards. To [slowplay](/learn/glossary/slowplay) is to check and call so as not to scare your opponent off and to let him put in more. The aim of a slowplay is a [trap](/learn/glossary/trap): show weakness so that your opponent bets or starts bluffing himself, and win more than a bet right away would have.",
        },
        {
          t: "p",
          text: "By default, strong hands are played fast: every street without a bet is a pot that didn't grow. A slowplay makes sense when a free card costs almost nothing and a bet would scare the opponent off. Compare two boards.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            { cards: ["8s", "8c"], title: "You: 88", note: "Set of eights: 94.7%", win: true },
            { cards: ["Kc", "Jc"], title: "pokerfox: KJ", note: "Top pair: 5.3%" },
          ],
          board: ["Kh", "8d", "4c"],
          caption: "A dry board: KJ has almost no chance, and on a {2s} turn none at all. Checking the flop gives away almost nothing, while KJ may bet himself or call a bet on the turn.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            { cards: ["8s", "8c"], title: "You: 88", note: "Set of eights: 57.9%", win: true },
            { cards: ["Jh", "Th"], title: "pokerfox: JT", note: "Combo draw: 42.1%" },
          ],
          board: ["9h", "8h", "4c"],
          caption: "A [wet](/learn/glossary/wet-board) board: JT of hearts has a [combo draw](/learn/glossary/combo-draw), a straight draw and a flush draw at once, and the set is only slightly ahead. A free card is expensive here: bet.",
        },
        {
          t: "p",
          text: "The PokerNews piece \"10 Hold'em Tips: Slow Playing Do's and Dont's\" boils this down to three conditions. Slowplaying works against opponents who play lots of hands and like to bet themselves; on dry boards without obvious flush or straight draws; and heads-up rather than multiway. And the other way round: against tight players who fold a lot, on wet boards and against several opponents, bet your strong hand. It's a guideline, not a law: what decides is whether a free card gives away something important and whether your opponent will bet himself.",
        },
        {
          t: "p",
          text: "Against pokerfox on {Kh}{8d}{4c}, the default with a set is to bet: the worse kings will call. Checking on a dry board costs little but gains nothing either: pokerfox isn't the aggressor and is unlikely to bet himself. And if a calling station were in his seat, slowplaying would be a mistake: he doesn't bet, he calls, so the betting is up to you.",
        },
      ],
    },
    {
      id: "check-raise",
      title: "Check-raising for value",
      toc: "Check-raise",
      blocks: [
        {
          t: "p",
          text: "Out of position, value often comes from a [check-raise](/learn/glossary/check-raise): check, and when your opponent bets, raise. Look at our hand from the big blind's side. If pokerfox has {Kd}{8c}, he has 84.9% against your KQ on the flop. Had he bet first, you might have just called. Checking hands the bet to you instead: you'll bet your top pair yourself, and his raise builds a bigger pot.",
        },
        {
          t: "p",
          text: "A value check-raise works against players who bet often when given the chance, such as someone who c-bets almost every flop. Against a passive opponent who checks behind, you risk losing a street. How to mix value and bluffs in a check-raise, and on which boards it works, is covered in [\"Check-raise strategy\"](/learn/strategy/check-raise).",
        },
        {
          t: "callout",
          tone: "note",
          title: "The flip side.",
          text: "When a passive opponent raises you, it's almost always a strong hand. A PokerNews guide to value betting notes that at low stakes a river raise is almost always the nuts. For value betting, that means counting on worse hands to call, not to raise.",
        },
      ],
    },
    {
      id: "river",
      title: "River value: will a worse hand call?",
      toc: "River",
      blocks: [
        {
          t: "p",
          text: "The river is different from the flop and turn: no more cards are coming, and your opponent has no draws left. A missed draw won't call your value bet: it folds. So before a river bet, ask \"will a worse hand call?\" again, even if you've bet every street so far.",
        },
        {
          t: "list",
          items: [
            "**Count the worse hands your opponent still has.** Air and draws are gone; what's left are made hands. Which of them are weaker than yours?",
            "**Check what the river changed.** The nine in our hand turned K9 into two pair. A card that completes a draw or pairs the board cuts the number of worse hands.",
            "**If the answer is \"almost none\", check.** A medium hand on the river that beats bluffs but won't get called by worse is showdown value, not a reason to bet.",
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
          title: "Betting \"because the hand is strong\"",
          text: "Hand strength alone doesn't make a bet value. Second pair on the river against a regular only gets called by better hands. Name the worse hands that will call: no such hands, no value.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Slowplaying on a wet board",
          text: "A set on {9h}{8h}{4c} against a combo draw is only 57.9% to 42.1% ahead. A check hands a cheap card to a hand already close to yours. On a board with draws, bet your strong hand.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Not value betting a calling station",
          text: "Against a player who calls almost everything, the costliest mistake is checking a good hand \"so as not to scare him\". He won't be scared. Bet every street where worse hands will call, and bigger than usual.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What is a value bet in poker?",
      a: "A bet with a strong hand in the hope of a call from a weaker one. Unlike a bluff, it needs a call, not a fold: if worse hands don't call, the bet makes nothing.",
    },
    {
      q: "How do I know whether to value bet the river?",
      a: "Name the hands your opponent will call with. If more than half of them are weaker than yours, betting beats checking. If he can raise, you need a bigger margin: facing a raise you'll often have to fold.",
    },
    {
      q: "What is thin value?",
      a: "A bet with a hand only slightly stronger than the hands willing to call it. Some calls come from better hands, and the profit is small. Going too thin means better hands make up more than half the calls: that bet loses to a check.",
    },
    {
      q: "When should you slowplay?",
      a: "The PokerNews guideline: against aggressive players who bet a lot themselves, on dry boards without obvious draws, and heads-up. On wet boards, against tight opponents and in multiway pots, play the strong hand with bets.",
    },
    {
      q: "What size should a value bet be?",
      a: "The size you picked for the spot, the same one you bluff with. Against a calling station, bigger: he calls with nearly the same hands. Details in \"Poker bet sizing\".",
    },
  ],
  related: ["bet-sizing", "bluffing", "player-types"],
  terms: ["value-bet", "thin-value", "fast-play", "slowplay", "trap"],
  claims: CLAIMS,
  sources: [
    "Button open and big blind defence vs the button: our [preflop charts](/learn/tools/ranges) at 40bb (opens: GTO Wizard charts simplified for amateurs; defence: SPR charts).",
    "Hand equity: our [equity calculator](/learn/tools/equity), exact enumeration. Combos, pot, stacks and the river value bet's profit: arithmetic in the text.",
    "Betting when you're ahead more than half the time when called, being willing to fold to a raise with thin value, and river raises at low stakes: PokerNews, \"Are You Leaving Money on the Table? 888poker's Guide to Value Betting\" (2025).",
    "When to slowplay (aggressive opponents, dry boards, heads-up): PokerNews, \"10 Hold'em Tips: Slow Playing Do's and Dont's\".",
    "Bet sizing guidelines on dry and wet boards (GTO Wizard, Upswing Poker): with references in [\"C-bet strategy\"](/learn/strategy/c-bet) and [\"Poker bet sizing\"](/learn/strategy/bet-sizing).",
    "Term definitions: the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "Value betting in poker: who calls and how much",
    description: "Value betting in poker: which worse hands call, how many streets to bet, thin value, sizing, slowplaying and check-raising, with a worked hand.",
  },
};

export default page;
