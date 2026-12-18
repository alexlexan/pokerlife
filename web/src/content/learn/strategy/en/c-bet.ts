// Strategy article "C-bet strategy". Keep the structure identical to ru/c-bet.ts; claims live in claims/c-bet.ts
// (shared by both).
import { CLAIMS } from "../claims/c-bet";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "c-bet",
  group: "streets",
  title: "C-bet",
  h1: "C-bet strategy: when to bet the flop and when to check",
  level: "intermediate",
  minutes: 12,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "Why the preflop raiser's flop bet takes down so many pots, which boards to make it on, what size to use and when to keep betting on the turn.",
  lead: "C-bet strategy starts with one simple bet: the flop bet by the player who made the last preflop raise. It's one of the most common moves after the flop, and a common way to leak chips when it's made on autopilot. Here is why a [c-bet](/learn/glossary/c-bet) works, how [board texture](/learn/glossary/board-texture) tells you whether to bet or check, what size to use, when to keep going on the turn, and what to do when someone c-bets into you.",
  takeaways: [
    "A c-bet works because the opponent usually misses: two cards of different ranks fail to pair on the flop about 67.6% of the time.",
    "Texture decides: on dry flops with high cards the preflop raiser bets often and small; on low connected and monotone flops they check more.",
    "Out of position, c-bet less often; against several opponents or a calling station, hardly bluff at all.",
    "Fire a second barrel on turns that give you equity or scare your opponent, not out of momentum.",
  ],
  sections: [
    {
      id: "what",
      title: "What a c-bet is",
      blocks: [
        {
          t: "p",
          text: "A c-bet (continuation bet) is a [flop](/learn/glossary/flop) bet by the player who made the last raise [preflop](/learn/glossary/preflop). They showed strength with the raise and \"continue\" that story with a bet. A typical hand: you open from the button, the big blind calls, checks the flop, and you bet.",
        },
        {
          t: "p",
          text: "A bet with a strong hand is a [value bet](/learn/glossary/value-bet), without one a [bluff](/learn/glossary/bluff), with a draw a [semi-bluff](/learn/glossary/semi-bluff). A c-bet can be any of the three: what defines it isn't hand strength but who is betting. A turn bet after it is called the second [barrel](/learn/glossary/barrel), a river bet the third.",
        },
        {
          t: "p",
          text: "Plenty of new players, once they learn about c-bets, start betting the flop every time the opponent checks. It's the easiest way to start, and also the easiest way to lose: an experienced opponent notices the automatic bet and starts punishing it. This whole article is about telling a flop where the bet works from a flop where checking is better.",
        },
      ],
    },
    {
      id: "why",
      title: "Why a c-bet works",
      blocks: [
        { t: "h3", text: "The opponent usually misses" },
        {
          t: "p",
          text: "Take a hand with two cards of different ranks. For neither to pair on the flop, all three board cards must come from the 44 \"safe\" cards: out of 50 unseen cards, remove the three remaining cards of each of your two ranks. The chance of that is 44/50 × 43/49 × 42/48 = 79,464 / 117,600 ≈ 67.6%. Roughly two times out of three, your opponent has no pair with their own cards on the flop. Sometimes they have a draw, but often nothing at all, and they fold to a bet.",
        },
        { t: "h3", text: "The raiser has the stronger range" },
        {
          t: "p",
          text: "More importantly, the player who raised holds stronger hands overall. It helps to think not in single hands but in [ranges](/learn/glossary/range): all the hands a player could have played this way (more in the article on [hand ranges](/learn/strategy/hand-ranges)). The button opens strong hands like AA, KK, AKs and AQo, plus plenty of medium ones. The big blind calls very wide because it has little to add (see [the blinds in the positions article](/learn/strategy/positions#blinds)). And with its strongest hands it more often raises than calls.",
        },
        {
          t: "p",
          text: "You can see it in our 40bb charts against a button open: with AA, KK, QQ and AK the big blind makes a [3-bet](/learn/strategy/3-bet), and it calls with hands like K9o, JTo, 98s, 86s, 76o, 65s and T8o. So after a call the blind rarely has big pairs or AK, but has lots of medium and low connected cards. We don't publish blind defense charts for 100bb yet, but the logic is the same: the raiser's range has the stronger top end.",
        },
        {
          t: "callout",
          tone: "note",
          title: "The range advantage depends on the flop.",
          text: "On {Kc}{7h}{2s} it belongs to the button: only the button has the big pairs, and most of the blind's hands missed. On {9c}{8d}{6h} it's the other way round: 98s, 86s, 76o, 65s and T8o from the blind's range hit two pair or a pair with a straight draw. So look at the board first and your own cards second.",
        },
      ],
    },
    {
      id: "texture",
      title: "Board texture: where to bet and where to check",
      toc: "Board texture",
      blocks: [
        {
          t: "p",
          text: "Texture is how connected the flop cards are: is there a pair, cards of one suit, cards in sequence. The fewer connections a flop has, the less often it changes the picture by the river, and the better it is to bet for the player with the stronger range.",
        },
        { t: "h3", text: "A dry flop with a high card" },
        {
          t: "cards",
          cards: ["Kc", "7h", "2s"],
          caption: "{Kc}{7h}{2s}: three suits, no pair, no straight draws. One of the most comfortable flops to c-bet.",
        },
        {
          t: "p",
          text: "A [dry board](/learn/glossary/dry-board) offers almost no draws, and a [rainbow](/learn/glossary/rainbow) flop of three different suits rules out flush draws. The king hits the raiser's range better. According to solver breakdowns on the GTO Wizard blog, the in-position preflop raiser bets most often on rainbow flops and on king-high or queen-high flops (ace-high flops less often), and on disconnected boards the most common size is a third of the pot.",
        },
        { t: "h3", text: "A paired flop" },
        {
          t: "cards",
          cards: ["Qh", "Qc", "6d"],
          caption: "{Qh}{Qc}{6d}: hard for both players to hit, since trip queens are rare in any range.",
        },
        {
          t: "p",
          text: "Per the same breakdowns, paired flops get bet even more often than unpaired ones, usually with a small bet: in GTO Wizard's \"The Mechanics of C-Bet Sizing\", a bet of about a third of the pot dominates on {Qh}{Qc}{6d}. The opponent often misses, and a big bet is rarely needed.",
        },
        { t: "h3", text: "A wet, low, connected flop" },
        {
          t: "cards",
          cards: ["9c", "8d", "6h"],
          caption: "{9c}{8d}{6h}: straights, two pair and straight draws. These are the blind's defending hands.",
        },
        {
          t: "p",
          text: "A [wet board](/learn/glossary/wet-board) gives many draws and made hands, mostly to the player who called. With {Ac}{Kd} you have just two [overcards](/learn/glossary/overcard) here: against {9h}{8h} your [equity](/learn/glossary/equity) is 4.7%. Betting this hand means paying to get called by better hands. On low connected flops the in-position raiser bets less often.",
        },
        {
          t: "p",
          text: "But on a wet flop you can have a draw too. {Ah}{Kh} on {Jh}{8h}{3c} is a [nut flush draw](/learn/glossary/nut-flush-draw) plus two overcards: 9 hearts + 3 aces + 3 kings = 15 outs. Against top pair {Jc}{Tc} this hand has 51.7%, so you're even slightly ahead. The same AK without the flush draw, {Ah}{Kd}, has 25.3% against the same hand. The flush draw alone comes in on the turn 19.1% of the time, and 35.0% by the river if you see both cards. So on wet flops, strong hands and strong draws bet, and empty hands check more.",
        },
        { t: "h3", text: "A monotone flop" },
        {
          t: "cards",
          cards: ["Js", "8s", "4s"],
          caption: "{Js}{8s}{4s}: anyone with one spade has a draw, suited spade hands already have a flush.",
        },
        {
          t: "p",
          text: "On a [monotone](/learn/glossary/monotone) flop, per the GTO Wizard breakdowns, both betting frequency and bet size drop sharply. Either player can have a flush, and every further spade changes the picture again.",
        },
        {
          t: "table",
          head: ["Flop", "Example", "Who it helps", "Common approach"],
          rows: [
            ["Dry, high card", "{Kc}{7h}{2s}", "Raiser", "Bet often, small"],
            ["Paired", "{Qh}{Qc}{6d}", "Raiser", "Bet often, about a third of the pot"],
            ["High cards with draws", "{Kh}{Jh}{7d}", "Raiser, but both have draws", "Bigger"],
            ["Low and connected", "{9c}{8d}{6h}", "Defender", "Check more"],
            ["Monotone", "{Js}{8s}{4s}", "Both", "Less often and smaller"],
          ],
          caption: "Heads-up, in position, based on GTO Wizard blog articles. These are generalizations, not exact frequencies.",
        },
      ],
    },
    {
      id: "when",
      title: "When to c-bet and when to check",
      toc: "When to bet",
      blocks: [
        {
          t: "p",
          text: "Beyond texture, the decision depends on three things: your position, the number of opponents and who you're up against.",
        },
        { t: "h3", text: "Position" },
        {
          t: "p",
          text: "In [position](/learn/glossary/position) (acting after your opponent) a c-bet is easier: you bet after seeing their check, and if you check behind you see the turn for free (more in the article on [positions](/learn/strategy/positions#why-last)). Out of position a check guarantees nothing: the opponent can bet. In GTO Wizard's article on out-of-position c-betting in tournaments (an early-position raiser against an in-position caller), the solver at 40bb bets about half its range even against a button caller, and less than a third against early-position callers. Rule of thumb: out of position, c-bet less often and check some strong hands too, so your check doesn't mean \"I give up\".",
        },
        { t: "h3", text: "Multiway pots" },
        {
          t: "p",
          text: "The more opponents see the flop (a [multiway pot](/learn/glossary/multiway-pot)), the more likely at least one of them hit it. A rough estimate: if each of two opponents misses 67.6% of the time, both miss about 0.676 × 0.676 ≈ 46% of the time (ignoring that their cards depend on each other). Upswing Poker's article on multiway pots for PokerNews advises value betting with stronger hands and hardly ever betting thin value, cutting back on bluffs, and keeping a c-bet small, about a third of the pot, when you do make one.",
        },
        { t: "h3", text: "Opponent type" },
        {
          t: "list",
          items: [
            "**Against a [calling station](/learn/glossary/calling-station)** a bluff c-bet makes no sense: they don't fold. Bet hands that beat their likely pair and check your empty ones.",
            "**Against a [nit](/learn/glossary/nit)** it's the opposite: without a pair they often fold, so c-betting empty hands works better than usual. But if the nit keeps going, believe them.",
            "**Against an aggressive player** who often raises, bet less often with hands that can't stand a raise.",
          ],
        },
        {
          t: "p",
          text: "How to tell who is who at the table: see the article on [player types](/learn/strategy/player-types#types).",
        },
      ],
    },
    {
      id: "sizing",
      title: "C-bet sizing",
      blocks: [
        {
          t: "p",
          text: "There is no single \"correct\" size. GTO Wizard's article \"The Mechanics of C-Bet Sizing\" names [nut advantage](/learn/glossary/nut-advantage) (who more often holds the very strongest hands) and the value of [fold equity](/learn/glossary/fold-equity) as the main reasons to bet big. Overall [range advantage](/learn/glossary/range-advantage) affects frequency more than size: the bigger it is, the more often you bet.",
        },
        {
          t: "list",
          items: [
            "**Dry flops: a small bet**, about a third of the pot. The opponent holds almost nothing, and a big bet would only fold the hands that would fold to a small one anyway.",
            "**Flops with draws: bigger.** In GTO Wizard's breakdown of {Kh}{Jh}{7d}, the common sizes are three quarters of the pot and more than the pot: the opponent has many draws, and continuing with them should cost a lot.",
            "**Monotone flops: less often and smaller.** Either player can have a flush, and building the pot doesn't pay. On low connected flops the raiser bets less often, but not necessarily smaller.",
          ],
        },
        {
          t: "p",
          text: "These are generalizations from solver breakdowns, not a chart to apply mechanically. How to choose a size on any street, and how your bet changes the price of a call for the opponent: see the article on [bet sizing](/learn/strategy/bet-sizing).",
        },
        {
          t: "callout",
          tone: "tip",
          title: "How often it has to work.",
          text: "A bluff of S into a pot of P pays off if the opponent folds more often than S / (S + P), even if you never win after a call. A third-pot bet needs 1 / (1 + 3) = 25% folds, a pot-sized bet 1 / (1 + 1) = 50%. A small c-bet on a dry flop is cheap and pays off even when you get called a lot.",
        },
      ],
    },
    {
      id: "example",
      title: "Example hand: AQ on a dry flop",
      toc: "Example hand",
      blocks: [
        {
          t: "p",
          text: "A tournament, everyone has 40bb, no antes for simplicity. You're on the button with {As}{Qd} and open to {{raise:40:BTN}}: in our charts AQo is a raise from the button at this stack. The small blind folds, river_rat in the big blind calls. The pot is 2.1 + 2.1 + 0.5 = 4.7bb. The flop is {Kc}{7h}{2s}, river_rat checks, and you bet 1.5bb, about a third of the pot.",
        },
        {
          t: "pokerTable",
          street: "Flop",
          pot: "6.2bb",
          board: ["Kc", "7h", "2s"],
          seats: [
            { pos: 1, name: "You · BTN", stack: "36.4bb", bet: "1.5bb", marker: "D", state: "active", cards: ["As", "Qd"] },
            { pos: 2, name: "SB", stack: "39.5bb", marker: "SB", state: "folded", cards: [] },
            { pos: 3, name: "river_rat · BB", stack: "37.9bb", marker: "BB", cards: ["xx", "xx"] },
          ],
          caption: "A 4.7bb pot plus your 1.5bb c-bet. You only have ace high, but the flop suits your range well.",
        },
        {
          t: "p",
          text: "You don't even have a pair. Why bet? Look at what river_rat might hold. His defending range includes K9o and K7o, and against those your ace high is far behind: against {Kd}{9c} you have 13.4%. It includes 87s: against {8c}{7c} you have 21.9%. Those hands will call. But many more hands, like JTo, missed: against {Jh}{Td} you have 75.7%, and still the opponent has 24.3%, a decent chance to outdraw you by the river.",
        },
        {
          t: "p",
          text: "So AQ here isn't a value bet but a bluff with backup equity. The bet makes hands that could beat you fold, and takes the pot right away. For the bluff to pay off, river_rat has to fold more often than 1.5 / (1.5 + 4.7) = 1.5 / 6.2 ≈ 24%. To call, he needs 1.5 / (4.7 + 1.5 + 1.5) = 1.5 / 7.7 ≈ 19.5% equity. A small bet gives him a good price, so he'll often continue with a pair.",
        },
        {
          t: "p",
          text: "If river_rat called, his range got stronger: he folded his empty hands, and the kings and sevens stayed. The turn decision depends on which card comes.",
        },
      ],
    },
    {
      id: "turn",
      title: "The second barrel on the turn",
      toc: "Second barrel",
      blocks: [
        {
          t: "p",
          text: "The second barrel is a [turn](/learn/glossary/turn) bet after a flop c-bet. An opponent who called the flop has shown they hold something, so the second bet needs a reason, not momentum. There are two.",
        },
        { t: "h3", text: "The card gave you equity" },
        {
          t: "p",
          text: "In our example the turn is the {Jd}. You still have no pair, but now you have a [gutshot](/learn/glossary/gutshot) to a straight with a ten. Against a pair of sevens, {8c}{7c}, you have 10 [outs](/learn/glossary/outs): 3 aces, 3 queens and 4 tens, and the calculator shows 22.7%. In other hands the turn brings a flush draw, 9 outs and 19.6% on the river, or an open-ended straight draw, 8 outs and 17.4% (the outs chart is in the article on [odds and outs](/learn/strategy/odds-and-outs#chart)). Betting such a hand is a semi-bluff: the opponent may fold right away, and if they call you still have a chance to make your hand.",
        },
        { t: "h3", text: "The card scares your opponent" },
        {
          t: "p",
          text: "A [scare card](/learn/glossary/scare-card) is one that changes the picture: an ace or a king on the turn, a third card of a suit, a card that completes a straight. If it hits your range better than your opponent's, a bet on it looks convincing. The {Ad} on the turn isn't a bluff for you at all: now you have [top pair](/learn/glossary/top-pair), 88.6% against {8c}{7c}, and you're betting for value.",
        },
        {
          t: "p",
          text: "The worst cards for a second barrel are the ones that helped your opponent. On {Kc}{7h}{2s} that's, for example, an eight (two pair for 87s, a straight draw for 65s) or a six (two pair for 76o). On such a turn, with no hand and no draw, check more often.",
        },
        {
          t: "callout",
          tone: "note",
          title: "If you checked the flop.",
          text: "Checking the flop in position doesn't mean giving up the pot. If the opponent checks the turn again, you can bet; if they bet first after your check, that's a [probe bet](/learn/glossary/probe-bet): they're testing whether you've given up.",
        },
      ],
    },
    {
      id: "facing",
      title: "What to do against a c-bet",
      toc: "Facing a c-bet",
      blocks: [
        {
          t: "p",
          text: "When someone c-bets into you, you have the same tools, just in reverse. The key is to remember that the opponent often bets without a hand: folding everything but a pair to every c-bet means handing them the pot.",
        },
        {
          t: "list",
          items: [
            "**Call with a draw or a medium hand** if the [pot odds](/learn/glossary/pot-odds) are there: against a third-pot bet you need little equity, about 19.5% in our example.",
            "**[Float](/learn/glossary/float)**: call in position with a weak hand, planning to take the pot on the turn if the raiser checks. It works against players who c-bet a lot and then give up on the turn.",
            "**[Check-raise](/learn/glossary/check-raise)**: out of position, check and then raise the c-bet. With strong hands and strong draws, especially on flops that suit your range better.",
            "**[Donk bet](/learn/glossary/donk-bet)**: bet first on the flop without waiting for the c-bet. Do it on purpose, not because \"I hit a pair\": it's often simpler to check and see what the raiser does.",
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
          title: "C-betting every flop",
          text: "Betting {Ac}{Kd} on {9c}{8d}{6h} \"because I raised\" means 4.7% equity against a hand that will surely call. First ask who the flop helped more, and only then bet.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "One size on every board",
          text: "Half the pot on every flop is too expensive on a dry board, where a third is enough, and too cheap on a flop with draws, where opponents should be made to pay. Match the size to the texture.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Bluff c-betting a calling station or a multiway pot",
          text: "A bluff only works if the opponent folds. A calling station doesn't, and with three or four players someone often hit the flop. Here, bet for value and with strong draws, and check your empty hands.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What is a c-bet in poker?",
      a: "A flop bet by the player who made the last preflop raise: they keep representing strength. A c-bet often works because the opponent usually misses: two cards of different ranks fail to pair on the flop about 67.6% of the time.",
    },
    {
      q: "What size should a c-bet be?",
      a: "A common guideline from solver breakdowns (GTO Wizard blog): on dry flops, a small bet of about a third of the pot; on flops with high cards and draws, bigger, from three quarters of the pot; on monotone flops, less often and smaller; on low connected flops, less often. In multiway pots, also about a third of the pot.",
    },
    {
      q: "When should you not c-bet?",
      a: "When the flop suits your opponent's range better (low connected cards), when you face two or more opponents, when you're out of position with an empty hand, and when the opponent is a calling station who doesn't fold.",
    },
    {
      q: "How do you play against a c-bet?",
      a: "Don't fold everything without a pair: against a small bet you need little equity. Call with draws and medium hands, sometimes call in position planning to take the pot on the turn (a float), and check-raise with strong hands and strong draws.",
    },
    {
      q: "What is a second barrel?",
      a: "A turn bet after a flop c-bet. You make it when the turn gives you equity (for example, a flush draw: 9 outs and 19.6% on the river) or brings a card that scares your opponent, like an ace or a king.",
    },
  ],
  related: ["bet-sizing", "hand-ranges", "positions"],
  terms: ["c-bet", "board-texture", "dry-board", "wet-board", "rainbow", "monotone", "multiway-pot", "range-advantage", "nut-advantage", "barrel", "probe-bet", "donk-bet", "float"],
  claims: CLAIMS,
  sources: [
    "Button opening and big blind defense ranges: our [preflop charts](/learn/tools/ranges) at 40bb (opens: GTO Wizard charts simplified for amateurs; defense: SPR charts).",
    "Hand equities: our [equity calculator](/learn/tools/equity), exact enumeration of turns and rivers. Outs percentages and the share of flops without a pair: combinatorics, worked out in the text.",
    "Texture and c-bet sizing: GTO Wizard blog articles \"The Mechanics of C-Bet Sizing\" (2024), \"Flop Heuristics: IP C-Betting in Cash Games\" (2023, button vs big blind) and \"Flop Heuristics: OOP C-Betting in MTTs\" (2023). These are generalizations of solver breakdowns, not exact frequencies.",
    "Multiway pots: \"4 Tips to Stop Spewing Chips in Multi-way Pots\", Upswing Poker for PokerNews (2018).",
    "Term definitions: the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "C-bet strategy: when to bet and what size",
    description: "C-bet strategy: why continuation bets work, how flop texture decides whether to bet or check, what size to use and when to fire a second barrel.",
  },
};

export default page;
