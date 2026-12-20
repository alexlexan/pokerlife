// Strategy article "How to bluff in poker". Keep the structure identical to ru/bluffing.ts. Break-even fold rates
// repeat the bet-sizing table (bet / (pot + bet)); the semi-bluff EV, the blocker count and the river example are
// arithmetic in the text; the draw's chances, the example's equities and the BTN open are claims in claims/bluffing.ts.
import { CLAIMS } from "../claims/bluffing";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "bluffing",
  group: "streets",
  title: "Bluffs and semi-bluffs",
  h1: "How to bluff in poker: when to bluff and with what",
  level: "intermediate",
  minutes: 12,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "Why you need bluffs, why a semi-bluff beats a pure bluff, how often a bet has to work, and which hands and opponents suit a bluff.",
  lead: "How to bluff in poker comes down to one idea: a bluff is a bet that wins when your opponent folds a better hand. We'll cover why you should bluff at all, how a [semi-bluff](/learn/glossary/semi-bluff) with a draw differs from a pure bluff, how often a bluff has to work at each bet size, which hands to bluff with and against whom, how to plan a bluff over several streets, and how to catch other people's bluffs.",
  takeaways: [
    "Without bluffs your bets are easy to read: if you only bet strong hands, your opponent folds everything weaker and pays you off only when he has you beat.",
    "A bluff of X into a pot of P shows an instant profit if your opponent folds more than X / (P + X): 33.3% at half pot, 40% at ⅔ pot, 50% at pot.",
    "A semi-bluff beats a pure bluff: when it gets called, the draw can still come in. With 9 outs on the turn, a ¾-pot bet already profits at 21% folds (a pure bluff needs 43%), and beats a free check in position from about 36%.",
    "Bluff with hands that have no showdown value, with draws and with blockers to your opponent's strong hands: heads-up, on scare cards and when your line tells a believable story.",
    "Don't bluff a calling station: he doesn't fold. Against a nit your first bets work more often, but his call or raise is your cue to stop.",
  ],
  sections: [
    {
      id: "what",
      title: "What a bluff is and why you need one",
      toc: "What a bluff is",
      blocks: [
        {
          t: "p",
          text: "A [bluff](/learn/glossary/bluff) is a bet or raise with a weak hand to make your opponent fold a better one. At showdown that hand loses, so everything it wins comes from folds. The opposite of a bluff is a [value bet](/learn/glossary/value-bet): a bet you want a worse hand to call. That one gets its own article, [\"Value betting in poker\"](/learn/strategy/value-betting).",
        },
        {
          t: "p",
          text: "Why bluff if you can just wait for strong hands? Because otherwise your bets are easy to read. If you only bet big with strong hands, an attentive opponent folds everything weaker and pays you only when he has you beat, and your value bets stop making money. Bluffs make a bet ambiguous. When a bet holds both strong hands and bluffs in the right proportion, the range is called [balanced](/learn/glossary/balanced), and your opponent can no longer just fold.",
        },
        {
          t: "p",
          text: "Big river bets are usually [polarized](/learn/glossary/polarized): strong hands and bluffs, while medium hands check or call. How such ranges are built is covered in [\"Poker hand ranges\"](/learn/strategy/hand-ranges#shapes).",
        },
      ],
    },
    {
      id: "types",
      title: "Pure bluffs and semi-bluffs",
      toc: "Bluff vs semi-bluff",
      blocks: [
        {
          t: "p",
          text: "A **pure bluff** is a bet with a hand that can hardly win if it gets to showdown: no pair, no draw. On the river every bluff is a pure bluff, since no more cards are coming. All it wins is [fold equity](/learn/glossary/fold-equity): the part of its expected profit that comes from your opponent's folds.",
        },
        {
          t: "p",
          text: "A **semi-bluff** is a bet with a [draw](/learn/glossary/draw) on the flop or turn. The hand is weak for now but wins two ways: your opponent folds right away, or he calls and the draw still comes in. So a semi-bluff needs fewer folds than a pure bluff. Let's do the math.",
        },
        {
          t: "p",
          text: "It's the turn, you're in position and your opponent has checked. The pot is 100, and you have a [flush draw](/learn/glossary/flush-draw) and nothing else. You bet 75 (¾ pot). A flush draw has 9 [outs](/learn/glossary/outs), a 19.6% chance to hit on the river. If your opponent calls, you win his 75 plus the pot of 100 19.6% of the time and lose your 75 the other 80.4%: 0.196 × 175 − 0.804 × 75 ≈ 34.3 − 60.3 = −26. If he folds, you take the 100.",
        },
        {
          t: "p",
          text: "The bet breaks even when the fold share F gives F × 100 = (1 − F) × 26, so F = 26 / 126 ≈ 21%. That's the \"better than giving up\" threshold. But you're in position and can check behind, seeing the river for free, so checking is worth about 0.196 × 100 ≈ 19.6. The bet has to beat the check: 100F − 26 × (1 − F) = 126F − 26 ≥ 19.6, so F ≥ 45.6 / 126 ≈ 36%. A pure bluff of the same size needs 75 / (100 + 75) ≈ 42.9% folds, twice what the semi-bluff needs. The math is simplified: it ignores the river, where a made flush can win another bet ([implied odds](/learn/glossary/implied-odds)) and a missed one can give up. But it gets the size of the gap right.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "The more outs, the fewer folds you need.",
          text: "A strong draw, such as a flush draw with [overcards](/learn/glossary/overcard) or a straight draw plus a flush draw, can bet and raise even against an opponent who rarely folds. Outs and odds for every draw are in the chart in [\"Poker odds and outs\"](/learn/strategy/odds-and-outs#chart).",
        },
      ],
    },
    {
      id: "math",
      title: "How often a bluff has to work",
      toc: "Bluffing math",
      blocks: [
        {
          t: "p",
          text: "A bluff risks a bet of X to win a pot of P. It shows an instant profit if your opponent folds at least X / (P + X) of the time. These are the same numbers as in [\"Poker bet sizing\"](/learn/strategy/bet-sizing#math):",
        },
        {
          t: "table",
          head: ["Bet", "Into 300", "Bluff pays if they fold more than", "Bluffs to value on the river (theory)"],
          rows: [
            ["⅓ pot", "100", "100 / 400 = 25%", "1 to 4 (20%)"],
            ["½ pot", "150", "150 / 450 = 33.3%", "1 to 3 (25%)"],
            ["⅔ pot", "200", "200 / 500 = 40%", "2 to 5 (28.6%)"],
            ["Pot", "300", "300 / 600 = 50%", "1 to 2 (33.3%)"],
            ["Overbet 2×", "600", "600 / 900 = 66.7%", "2 to 3 (40%)"],
          ],
          caption: "Fold threshold = bet / (pot + bet). The last column is the bluff share at which your opponent's river call neither wins nor loses: it equals the equity he needs, bet / (pot + 2 × bet).",
        },
        {
          t: "p",
          text: "The two columns answer different questions. The third is how often your opponent must fold for one particular bluff to pay. The fourth is how many bluffs to keep in your river betting range when your bets there are \"the nuts or a bluff\". For example, against a pot-size bet your opponent calls if he wins at least 300 / 900 = 33.3%. If your range has one bluff for every two value hands, bluffs are exactly a third, and calling neither helps nor hurts him. More bluffs and calling pays for him; fewer and folding does. This is a simplified model, not a chart: in a real hand you also have medium hands.",
        },
        {
          t: "p",
          text: "You don't pick a separate size for a bluff. In one spot, bet one size with both value and bluffs, or your opponent reads your hand from the number. The size changes something else: how many bluffs you can add. A bigger bet allows more bluffs in theory, but each of them needs more folds.",
        },
      ],
    },
    {
      id: "hands",
      title: "Which hands to bluff with",
      toc: "Hands to bluff",
      blocks: [
        { t: "h3", text: "Hands with no showdown value" },
        {
          t: "p",
          text: "The best bluffing candidate is a hand that wins almost nothing at showdown: a missed draw, [air](/learn/glossary/air). Checking it gives up the pot; betting gives you a chance to take it. A medium pair, on the other hand, doesn't need to bluff: it has [showdown value](/learn/glossary/showdown-value) and sometimes wins at showdown anyway. Betting it \"to get a fold\" only folds out hands it already beats, while the better ones call.",
        },
        { t: "h3", text: "Draws" },
        {
          t: "p",
          text: "On the flop and turn the best bluffs are semi-bluffs: flush draws, open-ended straight draws, a [gutshot](/learn/glossary/gutshot) with overcards. They need fewer folds than a pure bluff (see the math above). The more outs, the more readily you can bet and raise.",
        },
        { t: "h3", text: "Blockers" },
        {
          t: "p",
          text: "A [blocker](/learn/glossary/blocker) is a card in your hand that removes some of your opponent's strong combos. The classic example: three hearts on the board, and you hold the ace of hearts without a second heart. You have no flush, but your opponent can't have the nut flush either.",
        },
        {
          t: "p",
          text: "Let's count. With three hearts on the board, the other 10 hearts are unseen. If you hold no heart, your opponent can have 10 × 9 / 2 = 45 two-heart combos. With the ace of hearts in your hand, 9 hearts are unseen and there are 9 × 8 / 2 = 36 combos. The 9 that disappeared are exactly the ones with the ace of hearts: every nut flush. Your opponent's real range has fewer flushes than all 45 combos, but the conclusion holds: he can't have the strongest hand, the one that never folds. How to count combos and blockers is covered in detail in [\"Poker hand ranges\"](/learn/strategy/hand-ranges#combos).",
        },
        {
          t: "p",
          text: "Blockers are a tiebreaker, not a reason to bluff. Look at the line and the opponent first; then, between two hands that both fit a bluff, pick the one that blocks his strong hands and doesn't block the weak ones that would fold anyway.",
        },
      ],
    },
    {
      id: "when",
      title: "When to bluff",
      toc: "When to bluff",
      blocks: [
        { t: "h3", text: "A believable story" },
        {
          t: "p",
          text: "A bluff works when your bets tell a coherent story: this is how a strong hand would play. You [represent](/learn/glossary/represent) a specific hand, and your opponent has to believe it. Bets on every street when a third card of a suit completes a possible flush look like a flush or a strong pair. Your [image](/learn/glossary/image) matters too: after a long run of folds, your bets get more respect.",
        },
        { t: "h3", text: "Scare cards" },
        {
          t: "p",
          text: "A [scare card](/learn/glossary/scare-card), such as an ace or king on the turn, a third card of a suit, or a card that completes a straight, changes the picture. If it fits your range better than your opponent's, it's a good card to bluff on. If the card is more likely to have helped him (say, a low card that gives him two pair), check without a hand. More in the section on the [second barrel](/learn/strategy/c-bet#turn).",
        },
        { t: "h3", text: "Fewer opponents" },
        {
          t: "p",
          text: "A bluff wins only if everyone folds. A rough estimate: if each of two opponents folds half the time, both fold about 0.5 × 0.5 = 25% of the time (treating their decisions as independent). That's why you bluff much less in a [multiway pot](/learn/glossary/multiway-pot): an Upswing Poker article for PokerNews advises cutting bluffs along with thin value bets. The best bluffs are heads-up.",
        },
        { t: "h3", text: "Opponent type" },
        {
          t: "list",
          items: [
            "**[Calling station](/learn/glossary/calling-station)**: don't bluff. He almost never folds, even with third pair. Bet for value and bigger than usual instead. Upswing Poker also advises very little bluffing against these players.",
            "**[Nit](/learn/glossary/nit)**: folds everything but strong hands, so blind steals and [c-bets](/learn/glossary/c-bet) work more often against him. But if a nit calls or raises, he usually has a hand: believe him and don't keep firing to the river.",
            "**A thoughtful regular** folds when he should and calls when he should. Against him, stay balanced: bluff with the same line and the same size as your value hands.",
            "**A maniac** does the bluffing himself. Against him, it pays more to let him bet and catch his bluffs than to bluff.",
          ],
        },
        {
          t: "p",
          text: "How to spot these types and what else changes against each one is in [\"Poker player types\"](/learn/strategy/player-types#types).",
        },
      ],
    },
    {
      id: "barrels",
      title: "Bluffing over several streets",
      toc: "Multi-street bluffs",
      blocks: [
        {
          t: "p",
          text: "Most bluffs start with a [c-bet](/learn/strategy/c-bet) on the flop. If your opponent calls, the next bet on the turn, the second [barrel](/learn/glossary/barrel), needs a reason: the turn added equity to your hand or scares your opponent. A third-barrel bluff on the river is a pure bluff: the draw has either come in or it hasn't.",
        },
        {
          t: "p",
          text: "Plan ahead: which turns and rivers you'll keep betting and which you'll give up on. Every call narrows your opponent's range: after two calls he more often has a pair or a draw than nothing. So your river bet has to fold out exactly those hands, for example a pair that fears the completed flush.",
        },
      ],
    },
    {
      id: "example",
      title: "Example: a river bluff with a blocker",
      toc: "Example hand",
      blocks: [
        {
          t: "p",
          text: "Stacks are 100bb. You open the button to {{raise:100:BTN}} with {Ah}{Qd}; in our 100bb charts this hand is always a raise from the button. The small blind folds, and pokerfox calls in the big blind. The pot is 5.5bb.",
        },
        {
          t: "p",
          text: "Flop {Jh}{Th}{4c}. The big blind checks, you bet 3bb: you have a gutshot to the ace-high straight (you need a king), two overcards and a backdoor nut flush draw. Against a pair of jacks such as {Jc}{9c}, the calculator gives you 37.5%: this is a semi-bluff. He calls; the pot is 11.5bb.",
        },
        {
          t: "p",
          text: "Turn {2s}. Another check, you bet 7bb. Against {Jc}{9c} you have 10 outs: 4 kings, 3 aces and 3 queens; the calculator says 22.7%. He calls again; the pot is 25.5bb and each of you has 87.5bb left.",
        },
        {
          t: "pokerTable",
          street: "River",
          pot: "42.5bb",
          board: ["Jh", "Th", "4c", "2s", "6h"],
          seats: [
            { pos: 1, name: "You · BTN", stack: "70.5bb", bet: "17bb", marker: "D", state: "active", cards: ["Ah", "Qd"] },
            { pos: 2, name: "SB", stack: "99.5bb", marker: "SB", state: "folded", cards: [] },
            { pos: 3, name: "pokerfox · BB", stack: "87.5bb", marker: "BB", cards: ["xx", "xx"] },
          ],
          caption: "The {6h} river is the third heart. pokerfox checks, you bet 17bb (⅔ pot). Pot of 25.5 + the 17 bet = 42.5bb.",
        },
        {
          t: "p",
          text: "River {6h}: the draw missed and you have ace high. At showdown it beats a missed straight draw at best and loses to any pair: checking hands the pot to every pair your opponent has. A 17bb bet into 25.5bb pays off if pokerfox folds more than 17 / (25.5 + 17) = 17 / 42.5 = 40% of the time. To call, he needs 17 / (25.5 + 17 + 17) = 17 / 59.5 ≈ 28.6% equity, the same numbers as the ⅔-pot row in the table.",
        },
        {
          t: "p",
          text: "Why bluffing makes sense here. The story holds together: you bet the flop and turn, and the third heart completed a flush you could have. The ace of hearts is a blocker: pokerfox can't have the nut flush. His pairs of jacks and tens lose to any flush, and some of them will fold. Against a calling station this bluff fails: he calls with any pair. If pokerfox raises, fold: a raise on the third heart most often means a flush.",
        },
      ],
    },
    {
      id: "catching",
      title: "Catching bluffs: the other side",
      toc: "Bluff catching",
      blocks: [
        {
          t: "p",
          text: "Now you're the one calling. A hand that beats only your opponent's bluffs and loses to all his value bets is a [bluff catcher](/learn/glossary/bluff-catcher). Whether to call with it comes down to one comparison: the bluff share of his betting range against the equity you need.",
        },
        {
          t: "p",
          text: "The example from [\"Poker hand ranges\"](/learn/strategy/hand-ranges#reading): your opponent bets 75 into 100, so you need 75 / (100 + 75 + 75) = 30%. Under our assumption he has 18 value combos and 8 bluffs: 8 / 26 ≈ 30.8%. Just over 30%: a call that is barely profitable. If he bluffs a little less, the call turns into a fold.",
        },
        {
          t: "list",
          items: [
            "**Work out which bluffs he can have at all.** Which missed draws, and how many combos? If the board had no draws, he may have almost no bluffs.",
            "**Count your blockers.** Your cards can remove his value hands (a point for calling) or his bluffs (a point against).",
            "**Look at the player type.** A passive player who suddenly bets big on the river rarely bluffs, so a bluff catcher folds more often against him. An aggressive one who has already shown bluffs is a reason to call more.",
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
          title: "Bluffing a calling station",
          text: "A bluff wins only through folds. A player who calls to the river with any pair doesn't fold, so every such bet burns. Bet for value against him and check your empty hands.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Bluffing a hand with showdown value",
          text: "Betting a medium pair \"to get a fold\" only folds out hands worse than yours, while better hands call. A medium pair on the river usually checks; bluff with hands that don't win at showdown.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "A separate size for bluffs",
          text: "Small bets with bluffs and big ones with strong hands are easy to read after a couple of showdowns. In one spot, bet the same size with value and with bluffs.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What is a bluff in poker?",
      a: "A bet or raise with a weak hand to make your opponent fold a better one. At showdown that hand loses, so a bluff wins only through folds. Without bluffs your bets are easy to read: your opponent folds everything weaker and pays you only when he has you beat.",
    },
    {
      q: "What is the difference between a bluff and a semi-bluff?",
      a: "A semi-bluff is a bet with a draw on the flop or turn. It wins two ways: your opponent folds right away, or the draw comes in later. So it needs fewer folds: with a flush draw on the turn, a ¾-pot bet profits at 21% folds, while a pure bluff needs 42.9%. But if you're in position and can check to the river for free, the bet only beats checking from about 36% folds.",
    },
    {
      q: "How often does a bluff need to work?",
      a: "A bet of X into a pot of P pays off if your opponent folds more than X / (P + X): 25% at a third of the pot, 33.3% at half, 40% at ⅔ and 50% at pot.",
    },
    {
      q: "Who should you not bluff?",
      a: "A calling station: he almost never folds. Bluffing is also worse against several opponents at once, since all of them have to fold. The best bluffs are heads-up against a player who can fold.",
    },
    {
      q: "What is a bluff catcher?",
      a: "A hand that beats only your opponent's bluffs. Calling with it is right if the bluff share of his betting range is at least the equity you need: 30% against a bet of 75 into 100.",
    },
  ],
  related: ["value-betting", "c-bet", "hand-ranges"],
  terms: ["bluff", "semi-bluff", "fold-equity", "bluff-catcher"],
  claims: CLAIMS,
  sources: [
    "The AQo button open and its size: our [preflop charts](/learn/tools/ranges) at 100bb (a simplified version of GTO Wizard charts for recreational players).",
    "Fold thresholds, bluff shares, the semi-bluff math and the heart combos: arithmetic in the text; the flush draw's chances: combinatorics over 46 unseen cards; the example's hand equities: our [equity calculator](/learn/tools/equity).",
    "Blockers when bluffing (the ace of a suit on a board with three cards of that suit): \"WPT Global: What are Blockers in Poker and How Do They Work?\", PokerNews; a logical story and the cards that hurt a bluff: \"5 Tips to Improve Your Bluffing Strategy with 888poker Ambassador Ian Simpson\", PokerNews (2022).",
    "Fewer bluffs in multiway pots: \"4 Tips to Stop Spewing Chips in Multi-way Pots\", Upswing Poker for PokerNews (2018); very little bluffing against calling stations: Upswing Poker, \"3 Stupid-Simple Tricks That Crush Calling Stations\".",
    "Term definitions: the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "How to bluff in poker: when and with what",
    description: "How to bluff in poker: why to bluff, pure bluffs vs semi-bluffs, how often a bet must work, blockers, scare cards, opponent types and bluff catching.",
  },
};

export default page;
