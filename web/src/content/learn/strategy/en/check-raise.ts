// Strategy article "Check-raise strategy". Keep the structure identical to ru/check-raise.ts; claims live in
// claims/check-raise.ts (shared by both).
import { CLAIMS } from "../claims/check-raise";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "check-raise",
  group: "streets",
  title: "Check-raise",
  h1: "Check-raise strategy: when and with which hands",
  level: "intermediate",
  minutes: 12,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "How to answer a c-bet with a raise from out of position: which hands and flops to do it on, what size to use, and what to do when someone check-raises you.",
  lead: "Check-raise strategy is about one move: you check, then raise your opponent's bet on the same street. It's the main weapon of the out-of-position player against a [c-bet](/learn/glossary/c-bet): it lets the big blind take pots from a button who bets every flop, and build the pot with a strong hand. Here is why the [check-raise](/learn/glossary/check-raise) exists, which flops and hands to use it with, what size to choose, when it beats a check-call, and how to respond when someone check-raises you.",
  takeaways: [
    "A check-raise is legal: you may check and then raise an opponent's bet on any street. Most often the big blind does it against the button's c-bet.",
    "Check-raise two kinds of hands: strong made hands (two pair, straights, for value) and strong draws (as a semi-bluff). Medium hands usually call.",
    "The best flops are low and connected, the ones that hit the blind's defending range. On high flops like K-J-T, check-raise rarely.",
    "A common size guideline is a raise to about the size of the pot: against a third-pot c-bet that's 3–4 times the bet. With a short stack, it's all-in or fold, not a small raise.",
    "Facing a check-raise, count your pot odds, but remember the opponent's range: it holds both value hands and semi-bluffs.",
  ],
  sections: [
    {
      id: "what",
      title: "What a check-raise is",
      blocks: [
        {
          t: "p",
          text: "To [check](/learn/glossary/check) is to pass the action without betting. A check-raise is to check first and then, once the opponent bets, raise on the same street. The typical hand: the button opens, the big blind calls, on the flop the blind acts first and checks, the button c-bets, and the blind raises.",
        },
        {
          t: "p",
          text: "It's allowed: in no-limit hold'em, after checking you may call or raise on the same street (see the [rules FAQ](/learn/texas-holdem#faq)). Where it's banned, it's by house rule, in some home games and small casinos. In older books and among stud and draw players, the check-raise is called \"sandbagging\". Today it's a standard move, and out-of-position play is much weaker without it.",
        },
        {
          t: "p",
          text: "Why is the move possible at all? After the flop the first player to the left of the button acts first, and the button acts last (the order of action is in the [hold'em rules](/learn/texas-holdem#flop)). The blinds play out of [position](/learn/glossary/position) and don't know what the opponent will do. The check-raise turns that into an edge: you let the opponent bet and only then show strength. If you bet first on the flop instead of waiting for the c-bet, that's a [donk bet](/learn/glossary/donk-bet), a different move.",
        },
      ],
    },
    {
      id: "why",
      title: "Why check-raise",
      blocks: [
        { t: "h3", text: "For value: a strong hand on a wet flop" },
        {
          t: "p",
          text: "With [two pair](/learn/glossary/two-pair) or a straight you want as many chips in the pot as possible. A check-call gives the opponent a cheap card, and betting first often gets a fold. A check-raise wins their c-bet and grows the pot right away. On a [wet board](/learn/glossary/wet-board) it also makes draws pay more, the same logic as betting against draws in the [bet sizing](/learn/strategy/bet-sizing#goals) article.",
        },
        { t: "h3", text: "Semi-bluff: a strong draw" },
        {
          t: "p",
          text: "With a strong draw a check-raise is a [semi-bluff](/learn/glossary/semi-bluff), and it wins two ways. The opponent may fold right away: that's [fold equity](/learn/glossary/fold-equity). And if they call, you still have the [equity](/learn/glossary/equity) to make your hand. An empty hand with no draw has only the first way, so it's used for check-raising much less often.",
        },
        { t: "h3", text: "Balance: not only monsters raise" },
        {
          t: "p",
          text: "If you check-raise only with monsters, an observant opponent just folds everything but the nuts, and keeps betting into your check-calls without fear. An Upswing Poker article for PokerNews says exactly this: a check-raising range should hold both strong hands and bluffs, usually semi-bluffs of some kind. Semi-bluffs with draws are there so that your raise can't simply be trusted.",
        },
      ],
    },
    {
      id: "boards",
      title: "Which flops to check-raise",
      toc: "Flops to check-raise",
      blocks: [
        {
          t: "p",
          text: "A check-raise works where the flop hit the defender's [range](/learn/glossary/range) better than the raiser's. The same Upswing Poker article for PokerNews names 9-7-5, 6-4-3 and T-6-4 as good flops for a big blind check-raise, and K-J-T, Q-J-T and A-A-K as bad ones: the high cards are more often with the player who opened.",
        },
        {
          t: "cards",
          cards: ["9c", "8d", "6h"],
          caption: "{9c}{8d}{6h}: suited two pairs and straights are in both ranges, offsuit ones only in the blind's; draws for both players.",
        },
        {
          t: "p",
          text: "Take {9c}{8d}{6h}, the flop from the [c-bet](/learn/strategy/c-bet#texture) article where the raiser in position checks more often. Look at our 40bb charts, button against big blind. The blind calls the open with 98s, 98o, 96o and 86o, which make two pair here, and with T7o and 75o, which make a straight. The offsuit 98o, 96o, 86o, T7o and 75o aren't in the button's opening range at all. The suited 98s, 96s, 86s, T7s and 75s are, and the blind calls 98s, 86s, T7s and 75s (96s sometimes). So the suited two pairs and straights are in both ranges, the offsuit ones only in the blind's: it has more of these hands on this flop.",
        },
        {
          t: "p",
          text: "The button has its own strongest hands, though: it opens 99, 88 and 66, which are [sets](/learn/glossary/set) on this flop. In our chart the blind [3-bets](/learn/strategy/3-bet) 99 and moves all-in with 88 and 66, so after a call it never has a set. So \"the blind's flop\" doesn't mean \"only the blind has the nuts\": the blind simply has more strong hands among all the hands it arrives with.",
        },
        {
          t: "p",
          text: "The c-bet size matters too. A GTO Wizard blog article on defending the blinds in tournaments (40bb, button vs big blind) puts it simply: the bigger the button bets, the less the blind raises. In the article's summary tables, the big blind raises about 20% of the time against a bet of 20% of the pot, and about 6% against a bet of 125% of the pot. The Upswing Poker article for PokerNews explains why: a small c-bet usually comes from a wide range with many medium hands, and against it the big blind can check-raise more often.",
        },
      ],
    },
    {
      id: "hands",
      title: "Which hands to check-raise",
      toc: "Hands to check-raise",
      blocks: [
        { t: "h3", text: "Value: two pair and straights" },
        {
          t: "p",
          text: "On {9c}{8d}{6h} with {9h}{8h} you have top two pair. Against the [overpair](/learn/glossary/overpair) {Jc}{Js} you have 71.7%. Against the [open-ended straight draw](/learn/glossary/open-ended-straight-draw) {Jd}{Td} you have 66.7%, and the draw still has 33.3%. The hand is strong but vulnerable: almost any ten, seven or five on the turn can change things. That makes it the best candidate for a check-raise: get paid now and give no free cards.",
        },
        {
          t: "p",
          text: "The very strongest hands are sometimes played as a check-call instead. That's a [slowplay](/learn/glossary/slowplay): the less the next card threatens a hand, the less reason to hurry. It also keeps strong hands in your check-calling range, so the opponent can't bet into it freely on the turn.",
        },
        { t: "h3", text: "Semi-bluff: strong draws" },
        {
          t: "p",
          text: "{Jd}{Td} on this flop is an open-ended straight draw: a queen or a seven makes a straight, which is 8 [outs](/learn/glossary/outs). They arrive on the turn 17.0% of the time, and by the river 31.5% if you see both cards. Against the overpair {Ac}{As} the calculator gives this hand 36.9%, a bit more than the outs alone thanks to rare turn-and-river combinations.",
        },
        {
          t: "p",
          text: "A [combo draw](/learn/glossary/combo-draw), a pair plus a draw, is even stronger. {7c}{6c} here is a pair of sixes and an open-ended straight draw. Against {Jh}{Js} it has 46.5%, close to a coin flip. Even when this semi-bluff gets called, you're barely behind.",
        },
        { t: "h3", text: "What to call with more often" },
        {
          t: "p",
          text: "One pair without a draw, say a nine with a weak kicker, is usually played as a check-call: it wants to reach showdown, not put in half its stack. An Upswing Poker article on check-raising in tournaments advises, at 20–30bb, to check-raise top pair only with the best kickers and to call with the rest. And the deeper the stacks, the fewer top pairs go into the raise at all.",
        },
      ],
    },
    {
      id: "sizing",
      title: "Check-raise sizing",
      blocks: [
        {
          t: "p",
          text: "There's no exact number, but there is a common guideline. Upswing Poker's article on check-raising in tournaments says a check-raise should be roughly the size of the pot (in the article's examples, from the pot before the bet to the pot including the bet). Against a third-pot c-bet that's 3–4 times the opponent's bet; it often gets shortened to the rule of thumb \"raise three times the bet\".",
        },
        {
          t: "p",
          text: "The GTO Wizard blog warns against anchoring: don't size your raise as a multiple of the opponent's bet. Look at the pot and the stacks. The more chips are already in the pot relative to the stack, the faster a check-raise commits you. With a short stack (about 15bb or less), Upswing's advice against a c-bet is to fold or go all-in (a [shove](/learn/glossary/shove)). Our own estimate: if a check-raise would leave you less than a pot behind (SPR below 1), just go all-in.",
        },
        {
          t: "p",
          text: "How the stack compares with the pot is measured by [SPR](/learn/glossary/spr); more in the [bet sizing](/learn/strategy/bet-sizing#spr) article. The example below shows how after a check-raise and a call the SPR drops to 2.4, and the whole stack goes in easily over two streets.",
        },
      ],
    },
    {
      id: "example",
      title: "Example hand: two pair on 9-8-6",
      toc: "Example hand",
      blocks: [
        {
          t: "p",
          text: "A tournament, everyone has 40bb, no antes for simplicity. pokerfox on the button opens to {{raise:40:BTN}}, the small blind folds. You're in the big blind with {9h}{8h} and call: in our 40bb chart 98s against a button open is a call. The pot is 2.1 + 2.1 + 0.5 = 4.7bb.",
        },
        {
          t: "p",
          text: "The flop is {9c}{8d}{6h}: you have top two pair. You act first and check. pokerfox bets 1.5bb, about a third of the pot. You raise to 4.5bb: nearly the size of the pot before his bet, and three times the bet.",
        },
        {
          t: "pokerTable",
          street: "Flop",
          pot: "10.7bb",
          board: ["9c", "8d", "6h"],
          seats: [
            { pos: 1, name: "pokerfox · BTN", stack: "36.4bb", bet: "1.5bb", marker: "D", cards: ["xx", "xx"] },
            { pos: 2, name: "SB", stack: "39.5bb", marker: "SB", state: "folded", cards: [] },
            { pos: 3, name: "You · BB", stack: "33.4bb", bet: "4.5bb", marker: "BB", state: "active", cards: ["9h", "8h"] },
          ],
          caption: "A 4.7bb pot + the 1.5bb c-bet + your check-raise to 4.5bb. Stacks: 40 − 2.1 − 1.5 = 36.4 and 40 − 2.1 − 4.5 = 33.4.",
        },
        {
          t: "p",
          text: "Now do pokerfox's math. He has to put in 4.5 − 1.5 = 3bb more to play for a pot of 10.7 + 3 = 13.7bb. He needs 3 / 13.7 ≈ 21.9% equity (how to count [pot odds](/learn/glossary/pot-odds) is in the [odds and outs](/learn/strategy/odds-and-outs#pot-odds) article). The overpair JJ has 28.3% against your hand, the straight draw JT has 33.3%. Both can continue, but both pay more than they would against a check-call.",
        },
        {
          t: "p",
          text: "If pokerfox calls, the pot is 13.7bb and each of you has 33.4bb left: SPR = 33.4 / 13.7 ≈ 2.4. One pot-sized bet on the turn (13.7) leaves 33.4 − 13.7 = 19.7bb for the river, less than the pot. With two pair you're happy to get it all in. If pokerfox folds, you've taken the 6.2bb pot without a showdown, and he never saw a free card that could have completed his draw.",
        },
        {
          t: "callout",
          tone: "note",
          title: "What your hand fears.",
          text: "Against the set {6s}{6d} two pair has only 22.8%. Only the button has sets (suited two pairs and straights are in both ranges), so a check-raise with two pair isn't a guaranteed win: it's a bet that his range holds far more overpairs and draws than sets.",
        },
      ],
    },
    {
      id: "vs-call",
      title: "Check-raise or check-call",
      toc: "Raise or call",
      blocks: [
        {
          t: "p",
          text: "Against a c-bet the blind has three answers: fold, check-call and check-raise. How to play against c-bets in general is in the [c-bet](/learn/strategy/c-bet#facing) article. Here's how to choose between calling and raising.",
        },
        {
          t: "table",
          head: ["", "Check-raise", "Check-call"],
          rows: [
            ["Hands", "Two pair, straights, strong draws and combo draws", "One pair, weak draws, some of the strongest hands"],
            ["Pot", "Grows at once, SPR drops", "Stays small"],
            ["Fold equity", "Yes: the opponent may fold", "None"],
            ["Risk", "A re-raise, extra chips with a draw", "A free card for draws, tough turn decisions"],
            ["Best when", "Wet flop, small c-bet, opponent bets too often", "Dry flop, large polarized c-bet"],
          ],
          caption: "A summary of Upswing Poker and GTO Wizard blog articles, not exact rules.",
        },
        {
          t: "p",
          text: "Rule of thumb: check-raise with hands that gain from settling the hand now, vulnerable value and draws with fold equity. Check-call with hands that gain from reaching showdown cheaply.",
        },
      ],
    },
    {
      id: "facing",
      title: "Facing a check-raise",
      toc: "Facing a check-raise",
      blocks: [
        {
          t: "p",
          text: "Now you're the raiser: you c-bet and got check-raised. First, count the price. In the example above you need 21.9% equity. Second, think about the opponent's range, not their worst-case hand: it holds two pairs and straights, and semi-bluffs too.",
        },
        {
          t: "list",
          items: [
            "**Fold** hands that almost never win. {Ac}{Kd} on {9c}{8d}{6h} has 4.7% against the two pair {9h}{8h}: two [overcards](/learn/glossary/overcard) are worth little here.",
            "**Call** with overpairs and strong draws when the price is right. An overpair has about 28% against two pair, but against the straight {Td}{7d} {Jc}{Js} has only 4.8%. So a call isn't a promise to go all the way: on the turn, look again at the card and at what the opponent does.",
            "**[Re-raise](/learn/glossary/re-raise)**: at 40bb it's effectively all-in. Do it with the strongest hands (for the button, sets, plus the suited two pairs and straights: 98s, T7s, 75s) and sometimes with strong draws that don't want to face a turn bet.",
          ],
        },
        {
          t: "p",
          text: "Consider the opponent too. If a [nit](/learn/glossary/nit) check-raises once every few hours, believe them and fold medium hands (who's who is in the [player types](/learn/strategy/player-types) article). If the blind check-raises often, continue with overpairs and strong draws more often.",
        },
      ],
    },
    {
      id: "later",
      title: "Check-raising the turn and river",
      toc: "Turn and river",
      blocks: [
        {
          t: "p",
          text: "On the turn a check-raise is a bigger move: the pot is larger, and the raise often puts the whole stack at risk. A GTO Wizard blog article on turn check-raises puts it this way: at shallower stacks (30bb in the article) a turn check-raise is mostly all-in, with vulnerable value, two pair and lower straights, and bluffs mainly from weaker combo draws and pair-plus-draw hands. At 100bb it's the reverse: the very top of the range goes into the raise, and the bluffs are stronger draws. And if the turn changed nothing and the opponent's betting range is polarized, the turn check-raise can be dropped almost entirely.",
        },
        {
          t: "p",
          text: "On the river there are no draws left: a [polarized](/learn/glossary/polarized) check-raise is either a very strong hand or a pure bluff with no showdown value. That's one of the most expensive kinds of bluff. Rule of thumb for amateurs: check-raise the river mainly for value, and bluff rarely enough that every bluff is thought through (more in the [bluffing](/learn/strategy/bluffing) article).",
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
          title: "Check-raising only monsters",
          text: "If your raise always means two pair or better, the opponent folds everything but the nuts and you win nothing. Add semi-bluffs with strong draws, like an open-ended straight draw with 31.5% by the river.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Check-raising the raiser's flop",
          text: "On {Kc}{Jh}{Ts} high pairs and straights are more often with the player who opened, so your raise runs into a strong range. Check-raise on low connected flops that hit your defending range.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "A check-raise you can't follow through",
          text: "With a short stack a small check-raise leaves a little behind, and you can no longer fold to the opponent's shove. If your stack is small, decide at once: all-in, call or fold, but not a small raise.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What is a check-raise in poker?",
      a: "Checking and then raising the opponent's bet on the same street. Most often it's how the big blind answers the button's c-bet. With a strong hand it's for value, with a strong draw it's a semi-bluff.",
    },
    {
      q: "Is check-raising allowed?",
      a: "Yes, in no-limit hold'em it's a normal, legal move. Where it's banned, it's by house rule, in some home games and small casinos. Older poker literature called it \"sandbagging\".",
    },
    {
      q: "How much should you check-raise?",
      a: "A common guideline (Upswing Poker) is a raise to about the size of the pot: against a third-pot c-bet that's 3–4 times the bet. With a short stack, it's all-in or fold, not a small raise.",
    },
    {
      q: "What do you do when you get check-raised?",
      a: "Work out the price of a call (about 22% equity in a typical example) and compare it with your hand's equity against the opponent's range. Fold empty hands, call more often with overpairs and strong draws, and re-raise with sets and the strongest hands.",
    },
  ],
  related: ["c-bet", "value-betting", "bluffing"],
  terms: ["check-raise", "check"],
  claims: CLAIMS,
  sources: [
    "Button opening and big blind defense ranges: our [preflop charts](/learn/tools/ranges) at 40bb (opens: GTO Wizard charts simplified for amateurs; defense: SPR charts).",
    "Hand equities: our [equity calculator](/learn/tools/equity), exact enumeration of turns and rivers. Outs percentages, the price of a call and SPR: arithmetic in the text.",
    "Flops for check-raising and balancing value with semi-bluffs: \"What You Must Know Before Check-Raising\", Upswing Poker for PokerNews (2019).",
    "Check-raise size (about the pot; at 15bb or less, fold or shove) and top pairs in the check-raise: Upswing Poker, \"How to Check-Raise with Short Stacks Like an MTT Boss\".",
    "Check-raise frequency by c-bet size and the advice not to size a raise as a multiple of the bet: GTO Wizard blog, \"Flop Heuristics for Defending the Blinds in MTTs\" (2023, 40bb). Turn check-raises: GTO Wizard blog, \"Turn Check-Raise Heuristics\" (2024).",
    "Legality and the old name \"sandbagging\": the \"Check-raise\" article on English Wikipedia.",
    "Term definitions: the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "Check-raise strategy: when and how much",
    description: "Check-raise strategy: when to raise a c-bet out of position, which flops and hands to use, what size to choose and how to play against a check-raise.",
  },
};

export default page;
