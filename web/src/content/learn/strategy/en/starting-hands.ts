// Strategy article "Poker starting hands". Keep the structure identical to ru/starting-hands.ts; claims live in
// claims/starting-hands.ts (shared by both).
import { CLAIMS } from "../claims/starting-hands";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "starting-hands",
  group: "basics",
  title: "Poker starting hands",
  h1: "Poker starting hands: which to play and which to fold",
  level: "beginner",
  minutes: 11,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "How to read AKs and AKo, which hands to open from each seat, and why the kicker matters more than the suits.",
  lead: "Poker starting hands are the two [hole cards](/learn/glossary/hole-cards) you begin a hold'em hand with. There are only 169 distinct ones, and most of them belong in the muck. Here is how to read shorthand like AKs and AKo, which hands our charts open, why the kicker matters more than the suits, and the mistakes that cost beginners the most.",
  takeaways: [
    "Hold'em has 169 distinct starting hands and 1,326 two-card combos, and most of them get folded.",
    "Premium hands (AA, KK, QQ and AK) are opened from any seat; offsuit junk like 7-2 isn't opened even on the button.",
    "The kicker decides: AQ wins only about 26% against AK, which is why weak offsuit aces and kings are opened closer to the button.",
    "Being suited adds a few percent of equity; it doesn't make any two suited cards playable.",
    "The later your seat, the wider your choice: under the gun you open {{open:100:UTG}} of hands, on the button {{open:100:BTN}}.",
  ],
  sections: [
    {
      id: "what",
      title: "What starting hands are",
      blocks: [
        {
          t: "p",
          text: "A starting hand is the two cards each player is dealt before the [flop](/learn/glossary/flop). The [preflop](/learn/glossary/preflop) decision, play them or fold, is the most frequent one in poker: you make it every hand, even when you go no further. How preflop betting works is covered in the [hold'em rules](/learn/texas-holdem#preflop); this page is about which hands are worth playing.",
        },
        {
          t: "p",
          text: "The core idea is simple: of all the hands you're dealt, only a small share makes money. A strong player doesn't get better cards than a weak one; they just enter fewer pots with bad hands. Every extra hand played \"just to see\" is chips that later drift to opponents holding something better.",
        },
        {
          t: "p",
          text: "And a hand's strength isn't fixed. The same cards are a fold under the gun and a raise on the button, because fewer opponents are left behind you and you act last after the flop. That's the subject of [Poker positions](/learn/strategy/positions), which is worth reading alongside this one.",
        },
      ],
    },
    {
      id: "notation",
      title: "How to read hand notation: AKs, AKo and pairs",
      toc: "Hand notation",
      blocks: [
        {
          t: "p",
          text: "Charts and articles write hands in shorthand: the higher card first, then the lower one. A ten is T, so ace-ten is AT. A letter at the end tells you about suits: **s** means [suited](/learn/glossary/suited), **o** means [offsuit](/learn/glossary/offsuit). A [pocket pair](/learn/glossary/pocket-pair) gets no letter, since two cards of the same rank always have different suits.",
        },
        {
          t: "grid",
          items: [
            { title: "Pair · 99", value: "6", cards: ["9s", "9h"], text: "Six combos: the ways to pick two nines out of four suits." },
            { title: "Suited · AKs", value: "4", cards: ["Ah", "Kh"], text: "Four combos, one per suit." },
            { title: "Offsuit · AKo", value: "12", cards: ["Ac", "Kd"], text: "Twelve combos: an ace of any suit with a king of any other." },
          ],
        },
        {
          t: "p",
          text: "That gives you two numbers worth remembering. There are 169 distinct starting hands: 13 pairs, 78 suited and 78 offsuit. Counting the actual cards, there are 1,326 two-card combos in the deck. So ace-king is 16 combos (4 suited and 12 offsuit), while pocket aces are only 6.",
        },
        {
          t: "table",
          head: ["Hand", "Combos", "Dealt about"],
          rows: [
            ["AA, pocket aces", "6", "once in 221 hands"],
            ["Any pocket pair", "78", "once in 17 hands"],
            ["AKs, ace-king suited", "4", "once in 332 hands"],
            ["AKo, ace-king offsuit", "12", "once in 111 hands"],
          ],
          caption: "Frequency = 1,326 / number of combos. The suited version of any hand comes three times less often than the offsuit one.",
        },
        {
          t: "p",
          text: "The 13 × 13 range grid works the same way: pairs run along the diagonal, suited hands sit above it and offsuit hands below. Each cell is one of the 169 hands, but the cells don't weigh the same: an offsuit hand holds three times as many combos as a suited one and twice as many as a pair.",
        },
      ],
    },
    {
      id: "table",
      title: "Poker starting hands chart",
      toc: "Hands chart",
      blocks: [
        {
          t: "p",
          text: "Below are the main starting hands split into five groups, with the seats they're [open-raised](/learn/glossary/open-raise) from when everyone has folded to you. The data comes from our 100bb charts for an 8-handed table: seats run from UTG through UTG+1, lojack (LJ), hijack (HJ) and cutoff (CO) to the button (BTN). \"From any seat\" means already from UTG, and so from every seat after it.",
        },
        {
          t: "table",
          head: ["Group", "Hands", "Opened from (100bb)"],
          rows: [
            ["**Premium**", "AA, KK, QQ, AK", "Any seat"],
            ["**Strong**", "JJ, TT, AQ, AJ, KQ, ATs, KJs, KTs, QJs, QTs, JTs", "Any seat"],
            [
              "**Speculative**",
              "Pairs 99–22, suited aces A9s–A2s, suited connectors and one-gappers",
              "99–44, A9s–A3s, T9s: any seat; 33, A2s, 98s, 65s, J9s: UTG+1; 87s, 76s, 54s, 97s, T8s: LJ; 22, 86s: HJ; 75s, 64s: CO; 53s, 43s: BTN only",
            ],
            [
              "**Marginal**",
              "Offsuit broadways, aces and high cards with a nine; suited kings with a small card",
              "ATo, KJo: UTG+1; QJo: LJ; A9o, KTo: HJ; QTo, JTo, A8o, A7o, A5o, K5s–K2s: CO; A6o, A4o–A2o, K9o, Q9o, J9o, T9o: BTN only",
            ],
            ["**Junk**", "Unconnected offsuit cards: 72o, 83o, 94o, K7o, Q8o, J8o, and even close-ranked ones like 98o, 76o, T8o", "Not opened from any seat, not even the button"],
          ],
          caption: "From our 100bb open charts (an amateur version, 8-handed table). At a 6-max table the first seat plays like the lojack.",
        },
        {
          t: "p",
          text: "How to use it. The first two rows are your backbone: these hands are opened from every seat, and a beginner needn't think about position with them. Speculative hands come in as fewer opponents are left behind you. [Marginal hands](/learn/glossary/marginal-hand) are the treacherous ones: they look decent but from early seats often run into domination, so they're opened closer to the button. Junk is never opened when it's folded to you.",
        },
        {
          t: "p",
          text: "This chart answers \"which hands\"; for \"how many hands from each seat\", see the opening table by position in [Poker positions](/learn/strategy/positions#how-many). The small blind is left out here: in our charts it limps a lot, and that's a topic for its own article.",
        },
        {
          t: "tool",
          tool: "ranges",
          text: "Open the button chart and find your hands on the grid: pairs on the diagonal, suited above it, offsuit below.",
          href: "/learn/tools/ranges?stack=100&sit=open&hero=BTN",
        },
      ],
    },
    {
      id: "premium",
      title: "Premium hands: AA, KK, QQ and AK",
      toc: "Premium hands",
      blocks: [
        {
          t: "p",
          text: "[Premium hands](/learn/glossary/premium-hands) are the top of any range. With them you nearly always raise rather than call: the pot grows while you hold the best hand. Pocket aces, the [Pocket Rockets](/learn/glossary/pocket-rockets), are the strongest starting hand: before the flop they're the favorite against any other.",
        },
        {
          t: "p",
          text: "Ace-king, [Big Slick](/learn/glossary/big-slick), is a different animal. It isn't a made hand but two high cards: if the flop misses, you have ace-high. Against queens, {Ac}{Kd} wins about 43% preflop: behind, but not by much. A near-even race like that is called a [coin flip](/learn/glossary/coin-flip).",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Tip.",
          text: "Don't hide a premium hand behind a limp or a call. Raise when it's folded to you, and raise again if someone has already raised: in our 40bb charts AA, KK, QQ and AK always re-raise a UTG open. The bigger the pot while you're ahead, the better.",
        },
      ],
    },
    {
      id: "kicker",
      title: "Kickers and domination: why AQ is weaker than it looks",
      toc: "Kickers and domination",
      blocks: [
        {
          t: "p",
          text: "The [kicker](/learn/glossary/kicker) is the side card that settles the pot when both players hold the same pair. If you and your opponent both have an ace, the higher kicker wins. A hand that shares a card with a stronger one and has the lower kicker is [dominated](/learn/glossary/dominated-hand): it wins almost only when its lower card pairs.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            { cards: ["As", "Kc"], title: "AK", note: "Pair of aces, king kicker", win: true },
            { cards: ["Ah", "Qd"], title: "AQ", note: "Pair of aces, queen kicker" },
          ],
          board: ["Ac", "7s", "2h"],
          caption: "Both hit the ace, but AK has the better kicker. On this flop AQ has about 13%: it needs a queen on the turn or river.",
        },
        {
          t: "p",
          text: "Preflop the picture is the same. {Ah}{Kc} against {Ad}{Qs} is roughly 74% to 26%. {Kh}{Jd} against {As}{Jc} is in the same spot: the jack is shared and the opponent's ace beats the king. That's why AQ and KJ offsuit are fine when you open first but worse when you're facing a raise: the raiser's range holds plenty of hands that dominate them. In our 40bb charts, king-jack offsuit against a raise from an early seat is already a fold (except from the big blind), while ace-queen offsuit is never folded from any seat: it calls or raises.",
        },
        {
          t: "p",
          text: "It also explains the chart. Offsuit aces with a small kicker, A9o and below, aren't opened from early seats: too many players are left behind you, and one of them often holds a better ace. On the button the same hands are a raise: only the blinds are left, and domination is rarer.",
        },
        {
          t: "callout",
          tone: "note",
          title: "Pairs can't be outkicked.",
          text: "A pocket pair has no kicker: even 22 against AK wins about 53% preflop, close to a coin flip. So small pairs don't suffer from domination the way weak aces and kings do.",
        },
      ],
    },
    {
      id: "suited",
      title: "Suited vs offsuit: what the suit is worth",
      toc: "Suited hands",
      blocks: [
        {
          t: "p",
          text: "A suited hand can make a flush, so it's a little stronger than the same hand offsuit. How much is easy to see. {Jh}{Th} against {Ac}{Kd} wins about 41% preflop, while the offsuit {Jd}{Tc} against {As}{Kh} wins about 37%. A few percent: noticeable, but not enough to turn a weak hand into a strong one.",
        },
        {
          t: "p",
          text: "In the charts the difference shows up row by row. K9s is opened from UTG+1, K9o only from the button. A2s from UTG+1, A2o again only from the button. Suited 9-8 is opened from UTG+1, while offsuit 9-8 isn't opened from any seat.",
        },
        {
          t: "p",
          text: "Connected hands are a family of their own. [Connectors](/learn/glossary/connectors) are two consecutive cards, like 8-7. [Suited connectors](/learn/glossary/suited-connectors) are prized for the straights and flushes an opponent holding a pair doesn't see coming. [One-gappers](/learn/glossary/one-gapper) skip a rank, like 9-7: they make straights less often, so they're usually opened no earlier, and often later, than connectors. And [broadway](/learn/glossary/broadway) cards, ten through ace, are strong because they make high pairs and the ace-high straight.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "How to play speculative hands.",
          text: "Suited connectors and small pairs win rarely but big, when they make a straight, a flush or a set. They need deep stacks and position, which is why the smallest of them are opened closer to the button.",
        },
      ],
    },
    {
      id: "position",
      title: "Position and a raise change what a hand is worth",
      toc: "Position and raises",
      blocks: [
        {
          t: "p",
          text: "The chart above is for when everyone has folded to you. Then what matters most is how many opponents still act after you: under the gun you open {{open:100:UTG}} of hands, on the button {{open:100:BTN}}. Why is covered in detail in the article on [positions](/learn/strategy/positions#why-last).",
        },
        {
          t: "p",
          text: "Once someone has raised, the bar goes up sharply: the opponent has shown strength, and you're playing against their range, not random cards. An example from our 40bb charts (we don't publish 100bb defence charts yet): king-jack offsuit against a UTG open is a fold from both the cutoff and the button. UTG's range holds AK, AJ and KQ, hands that dominate KJ. Only the big blind calls here: part of its bet is already in the pot, so it has the least to add.",
        },
        {
          t: "p",
          text: "Compare: when it's folded to you, king-jack offsuit (at 100bb) is opened from UTG+1 already. The same hand is a raise when you're first in and a fold when someone else was. That's normal: a starting hand isn't \"good\" or \"bad\", it's a decision in a particular spot.",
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
          title: "Playing any ace",
          text: "An ace alone isn't a hand. In our charts A5 offsuit is a fold from every seat before the cutoff: with that kicker you'll mostly lose to a bigger ace. Weak offsuit aces belong to the cutoff and the button.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Treating any suited cards as playable",
          text: "The suit is worth only a few percent. 6-3 and 3-2 suited aren't opened even on the button. Being suited helps a hand that is already connected or high; it doesn't turn junk into a hand.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Waiting for premium hands only",
          text: "Pocket aces come once in 221 hands. Whoever plays only AA, KK and AK hardly wins any pots: opponents notice quickly and fold to their raises. From late seats open wider, following the chart above.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What starting hands should you play in poker?",
      a: "As a beginner, the ones the chart opens from any seat: pairs from fours up, AK, AQ, AJ, KQ, suited broadways and suited aces from A3s. Closer to the button add 33 and 22, suited connectors and weak offsuit aces. Fold unconnected offsuit cards.",
    },
    {
      q: "How many starting hands are there in hold'em?",
      a: "169 distinct hands: 13 pairs, 78 suited and 78 offsuit. Counting the exact suits of the cards, there are 1,326 two-card combos in the deck.",
    },
    {
      q: "What is the best starting hand in poker?",
      a: "Pocket aces. Before the flop they're the favorite against any other hand, even the next best, pocket kings.",
    },
    {
      q: "What is the worst starting hand in poker?",
      a: "Usually 7-2 offsuit gets the title: the cards share neither a suit nor a straight, being too far apart to fit in one. In our charts it isn't opened from any seat.",
    },
    {
      q: "How often do you get pocket aces?",
      a: "Pocket aces come once in 221 hands; any pocket pair about once in 17 hands.",
    },
  ],
  related: ["positions", "odds-and-outs", "player-types"],
  terms: ["premium-hands", "pocket-pair", "suited", "offsuit", "suited-connectors", "connectors", "one-gapper", "broadway", "kicker", "dominated-hand", "big-slick", "pocket-rockets", "marginal-hand"],
  claims: CLAIMS,
  sources: [
    "Hand groups and opening seats: [our preflop charts](/learn/tools/ranges) at 100bb, a simplified amateur version of the GTO Wizard charts.",
    "Play against a UTG open at 40bb: responses from our defence charts, the UTG opening range from the GTO Wizard charts; all of it is in our [charts](/learn/tools/ranges).",
    "Equities are computed by exact enumeration in our [equity calculator](/learn/tools/equity); combo counts are the combinatorics of a 52-card deck.",
    "Terms follow the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "Poker starting hands: chart and tips",
    description: "Poker starting hands: a chart of hand groups by position, how to read AKs and AKo, why the kicker matters and what being suited is worth.",
  },
};

export default page;
