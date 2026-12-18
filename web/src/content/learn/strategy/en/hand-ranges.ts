// Strategy article "Poker hand ranges". Keep the structure identical to ru/hand-ranges.ts; claims live in
// claims/hand-ranges.ts (shared by both).
import { CLAIMS } from "../claims/hand-ranges";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "hand-ranges",
  group: "streets",
  title: "Poker hand ranges",
  h1: "Poker hand ranges: how to write, count and read them",
  level: "advanced",
  minutes: 14,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "Notation like 44+ and ATs+, counting combos and blockers, reading an opponent's range from preflop to the river.",
  lead: "Poker hand ranges are a way of thinking not about one hand your opponent might hold, but about every hand they could hold in this spot. Here is how ranges are written (44+, ATs+, KQo), how to count combos and account for blockers, how to narrow an opponent's range street by street in a worked hand, and how a polarized range differs from a linear one.",
  takeaways: [
    "A range is every hand an opponent can hold after their actions. You narrow it street by street instead of guessing a single hand.",
    "A pair has 6 combos, a suited hand 4, an offsuit hand 12. Cards on the board and in your hand cut those numbers.",
    "Our 100bb UTG open is {{open:100:UTG}} of hands: 44+, A3s+, KTs+, QTs+, JTs, T9s, AJo+, KQo, 186 combos in all.",
    "Facing a bet, compare the share of combos you beat with your pot odds, not with a hunch that they \"must have it\".",
    "A polarized range is strong hands and bluffs with no middle; a linear range is the best hands in order.",
  ],
  sections: [
    {
      id: "what",
      title: "What a hand range is",
      toc: "What a range is",
      blocks: [
        {
          t: "p",
          text: "A [range](/learn/glossary/range) is every hand a player can hold in a given spot. A beginner thinks, \"he probably has aces.\" A strong player thinks, \"after an under-the-gun open and a flop bet, he has strong pairs, ace-king, sometimes a set, and a few hands that just keep up the pressure.\"",
        },
        {
          t: "p",
          text: "Why bother? Because you almost never know your opponent's exact hand, but you can estimate their range quite well. Every action (an open, a call, a bet, a check) removes some hands and keeps others. By the river, a couple of hundred combos have shrunk to a few groups, and call-or-fold becomes a count instead of a guess.",
        },
        {
          t: "p",
          text: "It works the other way too: your opponents read your range. If you bet big only with monsters, an attentive player will notice. So we'll also look at how to build your own ranges.",
        },
      ],
    },
    {
      id: "notation",
      title: "How ranges are written: 22+, ATs+, KQo",
      toc: "Range notation",
      blocks: [
        {
          t: "p",
          text: "Single hands are written as in [\"Poker starting hands\"](/learn/strategy/starting-hands#notation): high card, low card, s for suited and o for offsuit. To avoid listing dozens of hands, ranges use two shortcuts: the plus sign and the dash.",
        },
        {
          t: "table",
          head: ["Notation", "Meaning", "Hands"],
          rows: [
            ["77+", "Pocket sevens and every higher pair", "77, 88, 99, TT, JJ, QQ, KK, AA"],
            ["ATs+", "The top card stays, the bottom card climbs to one below it", "ATs, AJs, AQs, AKs"],
            ["KTs+", "Same for the king: the bottom card climbs to the queen", "KTs, KJs, KQs"],
            ["AJo+", "Offsuit aces from the jack up", "AJo, AQo, AKo"],
            ["A5s–A2s", "Dash: everything between two hands", "A5s, A4s, A3s, A2s"],
            ["KQo", "A single hand, no plus", "KQo only: 12 combos"],
          ],
          caption: "On a pair, the plus raises both cards; on an unpaired hand, only the lower one. AK with no letter means both AKs and AKo.",
        },
        {
          t: "p",
          text: "On the 13 × 13 grid of our charts this is easy to picture: pairs run down the diagonal, suited hands sit above it, offsuit hands below. \"77+\" is a stretch of the diagonal from sevens to aces; \"ATs+\" is a piece of the aces row to the right of the diagonal.",
        },
        {
          t: "p",
          text: "An example: the under-the-gun open-raise at 100bb in our charts (8-handed table). From the first seat you open {{open:100:UTG}} of hands, and the whole range fits on one line: **44+, A3s+, KTs+, QTs+, JTs, T9s, AJo+, KQo**. Everything past its edges is a fold: 33, A2s, K9s, Q9s, J9s, 98s, ATo, KJo and QJo aren't opened under the gun.",
        },
        {
          t: "p",
          text: "Let's check the share by counting. Pairs 44–AA: 11 × 6 = 66 combos. Suited: 11 aces from A3s to AKs, 3 kings (KTs+), 2 queens (QTs+), JTs and T9s, 18 hands × 4 = 72. Offsuit AJo, AQo, AKo and KQo: 4 × 12 = 48. Total 66 + 72 + 48 = **186 of 1,326**, which is the {{open:100:UTG}}.",
        },
        {
          t: "tool",
          tool: "ranges",
          text: "Open the 100bb UTG chart and match the grid against 44+, A3s+, KTs+, QTs+, JTs, T9s, AJo+, KQo.",
          href: "/learn/tools/ranges?stack=100&sit=open&hero=UTG",
        },
      ],
    },
    {
      id: "combos",
      title: "Combos and blockers: how many hands there really are",
      toc: "Combos and blockers",
      blocks: [
        {
          t: "p",
          text: "One cell of the grid isn't one hand but several combos with specific suits. Without counting them, a range misleads you: AK looks like \"one hand\", yet it's 16 combos, more than two pocket pairs put together.",
        },
        {
          t: "grid",
          items: [
            { title: "Pair · AA", value: "6", cards: ["As", "Ah"], text: "4 × 3 / 2 = 6: the ways to pick two cards of one rank from four suits." },
            { title: "Suited · AKs", value: "4", cards: ["Ad", "Kd"], text: "One combo per suit." },
            { title: "Offsuit · AKo", value: "12", cards: ["Ac", "Kh"], text: "4 × 4 = 16 card pairs minus the 4 suited ones." },
          ],
        },
        {
          t: "p",
          text: "Every card you can see, on the board or in your hand, removes some of your opponent's combos. This is called card removal; a card in your hand that does it is a [blocker](/learn/glossary/blocker). The count is simple: multiply how many cards of each rank are still unseen.",
        },
        {
          t: "table",
          head: ["Opponent's hand", "What you see", "Combos", "Count"],
          rows: [
            ["AK", "Nothing", "16", "4 aces × 4 kings"],
            ["AK", "An ace on the board", "12", "3 aces × 4 kings"],
            ["AK", "An ace on the board and one in your hand", "8", "2 aces × 4 kings"],
            ["AA", "Nothing", "6", "4 × 3 / 2"],
            ["AA", "An ace on the board", "3", "3 × 2 / 2"],
            ["AA", "An ace on the board and one in your hand", "1", "2 × 1 / 2"],
          ],
          caption: "Pairs lose combos faster than unpaired hands: one visible card takes away half of a pair's combos.",
        },
        {
          t: "p",
          text: "The practical takeaway: when the flop has an ace and you hold an ace with a kicker (not a king), your opponent has far fewer strong aces than it feels like: 8 combos of AK out of 16, and a single combo of a set of aces. The same count helps you pick bluffs: a card that blocks your opponent's strong hands makes a call from them less likely.",
        },
      ],
    },
    {
      id: "reading",
      title: "How to read an opponent's range street by street",
      toc: "Reading street by street",
      blocks: [
        {
          t: "p",
          text: "Let's walk through a whole hand. Stacks are 100bb. Your opponent (call him pokerfox) opens under the gun. Everyone folds to you, and you call in the big blind with {Kh}{Qh}. (We don't have 100bb defence charts; in our 40bb charts, king-queen suited in the big blind against a UTG open is a call.)",
        },
        { t: "h3", text: "Preflop: 186 combos" },
        {
          t: "p",
          text: "If pokerfox plays close to our chart, his range is 44+, A3s+, KTs+, QTs+, JTs, T9s, AJo+, KQo, 186 combos. That's the starting point. Against another opponent it will shift: recreational players often open wider, cautious ones tighter. How player types change ranges is covered in [\"Poker player types\"](/learn/strategy/player-types).",
        },
        { t: "h3", text: "Flop K♠ 7♦ 2♣: what's left" },
        {
          t: "p",
          text: "The flop is {Ks}{7d}{2c}, a [dry board](/learn/glossary/dry-board) with no flush or straight draws. First remove the combos blocked by the board and your {Kh}{Qh}. KK is down to one combo (the king of spades is on the board, the king of hearts is yours), 77 to three, AK to 4 aces × 2 kings = 8, QQ to three. Of the 186 combos, 146 are still live, and they split like this:",
        },
        {
          t: "table",
          head: ["Group", "Hands", "Combos", "Against KQ"],
          rows: [
            ["Set or a better top pair", "AA, AK, KK, 77", "6 + 8 + 1 + 3 = 18", "Ahead"],
            ["The same king-queen", "KQs, KQo", "2 + 4 = 6", "Chop"],
            ["King with a lower kicker", "KJs, KTs", "2 + 2 = 4", "Behind"],
            ["Pocket pairs below the king", "QQ–88, 66–44", "3 + 6 × 7 = 45", "Behind"],
            ["No pair or a weaker pair", "Suited aces, AQo, AJo, QJs, QTs, JTs, T9s", "73", "Behind"],
          ],
          caption: "18 + 6 + 4 + 45 + 73 = 146. On this flop KQ is ahead of 122 of the 146 combos, about 84% of the range.",
        },
        {
          t: "p",
          text: "You check, pokerfox bets a third of the pot, you call. A small [c-bet](/learn/glossary/c-bet) on a board like this says almost nothing: the raiser can make it with a set or with AQ and no pair. The range barely narrows on the flop, and that's normal. How to choose a c-bet is covered in [\"C-bet strategy\"](/learn/strategy/c-bet).",
        },
        { t: "h3", text: "Turn 3♥: a second bet" },
        {
          t: "p",
          text: "The turn is the {3h}. You check again, and pokerfox bets bigger. A second bet narrows the range more. Suppose pokerfox is a thoughtful player and the picture looks like this: he bets for [value](/learn/glossary/value-bet) with AA, AK, KK and 77, and with A5s and A4s, which picked up a [gutshot](/learn/glossary/gutshot) to the ace-to-five straight on the turn, as a [semi-bluff](/learn/glossary/semi-bluff). Pocket pairs below the king check more often: they have [showdown value](/learn/glossary/showdown-value) and little reason to bet. This is an assumption for the example, not a statistic: every opponent has their own picture.",
        },
        { t: "h3", text: "River 2♦: a big bet" },
        {
          t: "pokerTable",
          street: "River",
          pot: "175",
          board: ["Ks", "7d", "2c", "3h", "2d"],
          seats: [
            { pos: 1, name: "You", state: "active", cards: ["Kh", "Qh"] },
            { pos: 4, name: "pokerfox", bet: "75", cards: ["xx", "xx"] },
          ],
          caption: "Simplified numbers: there were 100 chips in the pot before the bet, and pokerfox bets 75, three quarters of the pot. What matters for the decision is the bet relative to the pot, not the chips themselves.",
        },
        {
          t: "p",
          text: "The {2d} on the river changes nothing: the A5s and A4s gutshots missed. pokerfox bets 75 into 100. A big river bet is often [polarized](/learn/glossary/polarized): either a hand that beats yours or a bluff. Under our assumption it is: value hands are AA 6, AK 8, KK 1, 77 3, 18 combos in all; bluffs are A5s 4 and A4s 4, 8 in all.",
        },
        {
          t: "p",
          text: "Your KQ is a [bluff catcher](/learn/glossary/bluff-catcher) here: it beats only bluffs. Let's count. [Pot odds](/learn/strategy/odds-and-outs#pot-odds) tell you how often you need to win: the final pot is 100 + 75 + 75 = 250, so you need 75 / 250 = 30% equity. You win against 8 combos out of 18 + 8 = 26, which is 8 / 26 ≈ 30.8%. Just over 30%: a call that is barely profitable.",
        },
        {
          t: "p",
          text: "Now you can see how the details move the decision. Your king is a blocker: without it pokerfox would have 4 × 3 = 12 combos of AK and 3 combos of KK, value would grow to 6 + 12 + 3 + 3 = 24 combos, and the bluff share would drop to 8 / 32 = 25%, a fold. And if pokerfox gives up half his gutshots on the turn and bluffs only with A5s, that's 4 bluffs out of 22, about 18%, also a fold. But if he also gets to the river with AQ or AJ and no pair, there are more bluffs and the call becomes clear. A conclusion like that about a player's habits is a [read](/learn/glossary/read), and it's exactly what moves the line.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "A reading routine for every street.",
          text: "1) Name your opponent's range coming into the street. 2) Remove the combos blocked by the board and your cards. 3) Split the rest into groups: ahead of you, chop, behind. 4) Ask which groups would take exactly this action. 5) Compare the share of hands you beat with your pot odds.",
        },
      ],
    },
    {
      id: "equity",
      title: "Equity against a range",
      toc: "Equity vs a range",
      blocks: [
        {
          t: "p",
          text: "A hand's [equity](/learn/glossary/equity) against a range is its average equity against each combo, weighted by how many combos there are. Against some hands in the range you are nearly dead, against others you almost never lose, and the balance of the groups decides.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            { cards: ["Kh", "Qh"], title: "KQ", note: "Pair of kings, queen kicker" },
            { cards: ["Ad", "Kd"], title: "AK", note: "Pair of kings, ace kicker", win: true },
          ],
          board: ["Ks", "7d", "2c"],
          caption: "Against AK, KQ has about 12% on the flop: it mostly needs a queen on the turn or river.",
        },
        {
          t: "table",
          head: ["Opponent's hand", "Group", "KQ's equity on the flop"],
          rows: [
            ["{7s}{7h}", "Set", "about 2%"],
            ["{Ad}{Kd}", "King with a better kicker", "about 12%"],
            ["{Ac}{Qc}", "No pair", "about 82%"],
            ["{Jc}{Jd}", "Pair below the king", "about 91%"],
          ],
          caption: "Flop {Ks}{7d}{2c}, you hold {Kh}{Qh}. Exact enumeration of every turn and river in our equity calculator.",
        },
        {
          t: "p",
          text: "Why it matters: on the flop KQ is ahead of most of pokerfox's range, and by the river, after two big bets, it's ahead only of the bluffs. Your hand didn't get weaker; your opponent's range got narrower. That's why the same top pair is an easy call on the flop and a tough decision on the river.",
        },
        {
          t: "p",
          text: "Our calculator runs hand against hand. Against a range, do what we did above: check one hand from each group and weight the result by the number of combos in the group. That's enough for decisions at the table; exact range-versus-range numbers come from [solvers](/learn/glossary/solver).",
        },
        {
          t: "tool",
          tool: "equity",
          text: "Compare KQ against AK, 77, AQ and JJ on a K-7-2 flop, and watch how the equity changes after the turn.",
        },
      ],
    },
    {
      id: "shapes",
      title: "Linear and polarized ranges",
      toc: "Range shapes",
      blocks: [
        {
          t: "p",
          text: "Ranges differ not just in width but in shape. A **[linear](/learn/glossary/linear-range)** range is the best hands in order, top down, with no gaps. A **polarized** range is strong hands and bluffs, with the medium hands taken out: those take a different action, usually a call or a check.",
        },
        {
          t: "p",
          text: "An open-raise is close to linear: under the gun you open the top {{open:100:UTG}} of hands and fold the rest. Responses to a raise in our charts look different. At 40bb, the big blind facing a UTG open always raises AA, KK, QQ, JJ and AK, raises A5s and A4s half the time, and only calls with TT, AQ and AJs. The strongest hands and some suited aces go into the raise, the middle goes into the call: that's closer to a polarized shape. What a re-raising range is built from is covered in [\"3-bet strategy\"](/learn/strategy/3-bet).",
        },
        {
          t: "p",
          text: "Shape matters most on the river. A big bet is often polarized: a medium hand has no reason to bet big, since better hands fold and worse ones pay little. A small bet more often points to a wide linear range (also called merged): medium hands betting for value against even weaker ones.",
        },
        {
          t: "p",
          text: "A [balanced](/learn/glossary/balanced) range is one where the same action contains both strong hands and bluffs in the right proportion. Then your opponent can't tell your hand from your bet. If you bet big on the river only with monsters, you're unbalanced, and an attentive opponent will start folding everything but the nuts.",
        },
      ],
    },
    {
      id: "gto",
      title: "GTO vs exploitative play: which range to put an opponent on",
      toc: "GTO vs exploitative",
      blocks: [
        {
          t: "p",
          text: "[GTO](/learn/glossary/gto) (game theory optimal) is a set of balanced ranges that can't be exploited even by someone who knows it in advance. Solvers compute it, and our open charts are built on GTO Wizard solutions (simplified for recreational players). GTO is a good baseline when you know nothing about your opponent.",
        },
        {
          t: "p",
          text: "[Exploitative play](/learn/glossary/exploitative-play) is a deliberate deviation from balance against a specific player's mistakes. If an opponent almost never bluffs the river, his big-bet range is all strong hands, and folding a bluff catcher is the better play. If he calls too much, value bet wider and bluff less. In a PokerNews article, Jonathan Little advises raising with a linear range against players who call a lot and rarely 4-bet, and with a polarized one against strong players and those who fold too much.",
        },
        {
          t: "p",
          text: "A rule of thumb: start from the chart's range and deviate only when you have a specific observation about your opponent. Deviating on a hunch without a read isn't exploitation; it's a mistake.",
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
          title: "Putting an opponent on one hand",
          text: "\"He has AK\" is a guess, not a read. Even after three bets in our example, the opponent has 26 combos in two groups. You decide against the whole group, not against the scariest hand in it.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Counting hands, not combos",
          text: "AK and 77 are each \"one hand\", but on a K-7-2 flop with your king, your opponent has 8 combos of AK and only 3 of 77. Without counting combos, the share of strong hands in a range always looks bigger or smaller than it is.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Not narrowing the range by actions",
          text: "The range on the river after two big bets isn't the one from preflop. Whoever keeps all 186 combos in mind to the end of the hand calls too often: in our example, medium pairs and no-pair hands had dropped out by then.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What is a range in poker?",
      a: "Every hand a player can hold in a given spot, given their position and actions. Instead of guessing one hand, you estimate the whole set and narrow it on each street.",
    },
    {
      q: "How do you read range notation like 22+ and ATs+?",
      a: "On a pair, the plus means \"this pair and every higher one\": 22+ is all 13 pairs. On an unpaired hand, the plus raises the lower card: ATs+ is ATs, AJs, AQs, AKs. A dash marks a stretch: A5s–A2s is the four suited aces from A5s down to A2s.",
    },
    {
      q: "How many combos does a hand have in hold'em?",
      a: "A pocket pair has 6, a suited hand 4, an offsuit hand 12; AK with no suits specified has 16. There are 1,326 two-card combos in all. Every card you see on the board or in your hand cuts these numbers.",
    },
    {
      q: "What is a polarized range?",
      a: "A range of very strong hands and bluffs with no medium hands. Big river bets often look like this. The opposite is a linear range: the best hands in order, with no gaps.",
    },
    {
      q: "How do you learn to read an opponent's range?",
      a: "Start preflop: take the chart range for their seat. Then on each street remove the hands that wouldn't take that action, and count the combos in the groups that are left. Check your conclusions at showdowns; that's how you build reads on specific players.",
    },
  ],
  related: ["3-bet", "starting-hands", "odds-and-outs"],
  terms: ["range", "blocker", "polarized", "balanced", "linear-range", "read", "gto", "solver", "exploitative-play"],
  claims: CLAIMS,
  sources: [
    "The 100bb UTG open range comes from [our preflop charts](/learn/tools/ranges), a version of GTO Wizard's charts simplified for recreational players; the 40bb big-blind response comes from our defence charts.",
    "Flop equities are exact enumeration in our [equity calculator](/learn/tools/equity); combo counts are the combinatorics of a 52-card deck.",
    "When to raise linear and when polarized: Jonathan Little, \"Polarized or Linear? The Three-Betting Decision Most Players Never Make\", PokerNews.",
    "Terms follow the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "Poker hand ranges: notation, combos, reading",
    description: "Poker hand ranges: how to write 44+ and ATs+, count combos and blockers, read an opponent's range street by street and build your own.",
  },
};

export default page;
