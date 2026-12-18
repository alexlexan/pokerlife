// Strategy article "Poker player types". Keep the structure identical to ru/player-types.ts; claims live in
// claims/player-types.ts (shared by both).
import { CLAIMS } from "../claims/player-types";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "player-types",
  group: "basics",
  title: "Poker player types",
  h1: "Poker player types: how to spot them and how to play each one",
  level: "beginner",
  minutes: 11,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "Nits, TAGs, LAGs, calling stations and maniacs: how to tell who is at your table within a couple of orbits, and what to do against each.",
  lead: "Poker player types are a handful of recognisable playing styles that let you read an opponent quickly. Some play few hands and bet only with strong cards; others get into almost every pot and call down to the river. Here is how to tell them apart, how to adjust to each one, and what kind of player to be yourself.",
  takeaways: [
    "A player type is two axes: how many hands they play (tight or loose) and how they play them (aggressive or passive).",
    "Against a calling station, value bet and don't bluff; against a nit, steal the blinds more; against a maniac, wait for a hand and let them bet.",
    "A label from one hand is a guess: keep checking it until you have a sample.",
    "Tight-aggressive is the best style for a beginner, and it is exactly how our charts are built.",
  ],
  sections: [
    {
      id: "axes",
      title: "Two axes: how many hands and how to play them",
      toc: "Two axes",
      blocks: [
        {
          t: "p",
          text: "Every opponent can be described by two questions. The first is how many hands they play. A player who plays few and folds anything doubtful is [tight](/learn/glossary/tight). One who gets into lots of pots is [loose](/learn/glossary/loose). The second is how they play their hands: an [aggressive](/learn/glossary/aggressive-passive) player bets and raises more, a passive one checks and calls.",
        },
        {
          t: "p",
          text: "Two axes give four boxes, the four basic types. The other names, like maniac or rock, are the extreme ends of the same boxes.",
        },
        {
          t: "table",
          head: ["", "Passive", "Aggressive"],
          rows: [
            ["**Tight**: few hands", "Nit, rock: waits for cards, bets only with a strong hand", "TAG: few hands, but plays them actively"],
            ["**Loose**: many hands", "Calling station: gets in often, calls all the way", "LAG, and at the extreme a maniac: many hands and constant pressure"],
          ],
          caption: "The four basic types. Weak recreational players most often land in the bottom-left box.",
        },
        {
          t: "p",
          text: "Aggression pays better than passivity for a simple reason: a bet can win the pot without the best hand, a call never can. That is why strong players almost always sit in the right-hand column, and your best opponents are in the bottom-left box.",
        },
        {
          t: "callout",
          tone: "note",
          title: "A type is not a verdict.",
          text: "The same person can play like a nit early in a tournament and like a maniac after losing a big pot. A type describes how an opponent is playing now, not who they are.",
        },
      ],
    },
    {
      id: "stats",
      title: "How to spot a type: VPIP, PFR and live signs",
      toc: "VPIP, PFR and signs",
      blocks: [
        {
          t: "p",
          text: "Online, two numbers show the type. [VPIP](/learn/glossary/vpip) is the percentage of hands in which a player voluntarily puts money in the pot before the flop, by calling or raising (blinds don't count). That is the tight–loose axis. PFR is the percentage of hands in which they raise before the flop. The closer PFR is to VPIP, the more aggressive the player: almost every time they get in, they raise. A big gap means they often just call, and that is passivity.",
        },
        {
          t: "p",
          text: "These numbers come from a [HUD](/learn/glossary/hud), software that shows opponents' stats on top of the table. Some poker sites ban HUDs, and live there is none at all, so next to the numbers below are the signs you can see with your own eyes.",
        },
        {
          t: "table",
          head: ["Type", "VPIP / PFR", "How to spot it live"],
          rows: [
            ["Nit, rock", "about 13 / 9", "Folds orbit after orbit; a big bet almost always means a strong hand"],
            ["TAG", "about 21 / 17", "Gets in rarely, but nearly always with a raise; keeps betting after the flop"],
            ["LAG", "about 29 / 24", "Opens and 3-bets often, pressures every street, shows down both strong hands and bluffs"],
            ["Calling station", "high, PFR several times lower", "Calls raises, limps, rarely raises and hardly ever folds after the flop"],
            ["Maniac", "both very high and nearly equal", "Raises almost every hand, bets big in any spot"],
          ],
          caption: "Guides for 6-max no-limit, from the book Small Stakes No-Limit Hold'em (Miller, Mehta, Flynn). Different authors draw the lines a little differently; the ratio matters more.",
        },
        {
          t: "p",
          text: "What matters in the table is not the exact numbers but the gap between them. A player at 40 VPIP and 5 PFR gets into two pots out of five but hardly ever raises: a classic passive recreational player. A player at 25 / 21 sits between the TAG and LAG rows and almost always comes in with a raise.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Mind the sample.",
          text: "Numbers from a few dozen hands are noise: someone may just be getting cards. VPIP and PFR settle faster than rare stats like 3-bet frequency, but they still need time. On the other hand, one showdown tells you what a player is capable of: if they did it once, they can do it again.",
        },
      ],
    },
    {
      id: "types",
      title: "Player types and how to play against each",
      toc: "How to play each type",
      blocks: [
        { t: "h3", text: "Nit and rock" },
        {
          t: "p",
          text: "A [nit](/learn/glossary/nit) is an ultra-cautious player who gets involved only with the best hands. A [rock](/learn/glossary/rock) is the same thing taken to the extreme: almost nothing but premium hands. They are easy to spot: they fold hand after hand, and when they do bet big, they almost certainly have a monster. By the numbers a nit is mostly just tight: they rarely get in, but usually with a raise (13 / 9 in the table above). Their passivity shows after the flop: without a strong hand they check and fold, and they only pile on the pressure with a monster.",
        },
        {
          t: "list",
          items: [
            "**Steal their blinds.** A nit in the blinds folds too often, so a [steal](/learn/glossary/steal) from late position works better than usual against them.",
            "**Believe big bets.** A nit's raise on the turn or river is almost always a strong hand. There is no shame in folding top pair here.",
            "**Make the [c-bet](/learn/glossary/c-bet).** If a nit called your raise and checked the flop, they often fold without a pair. But if they keep going, believe them and don't push to the river.",
          ],
        },
        { t: "h3", text: "TAG" },
        {
          t: "p",
          text: "A [TAG](/learn/glossary/tag-lag) (tight-aggressive) plays few hands but plays them actively: opens with a raise, keeps betting after the flop and isn't afraid to fold. It is the most common style among solid players, and the one to take as your own base.",
        },
        {
          t: "list",
          items: [
            "**Respect early opens.** A TAG's raise from first position is a strong range; fold weak hands against it.",
            "**Don't try to outplay them with marginal hands.** Bluffing someone who plays only strong hands works poorly.",
            "**Don't overpay their big bets.** When a TAG bets all three streets, their range is strong, and a weak pair is usually a fold.",
          ],
        },
        { t: "h3", text: "LAG" },
        {
          t: "p",
          text: "A LAG (loose-aggressive) plays many hands and keeps up constant pressure with bets. A good LAG is one of the toughest opponents: they bet and [3-bet](/learn/glossary/3-bet) a lot, and it is hard to tell their hands from their bluffs. As a beginner, avoid fighting them in marginal pots.",
        },
        {
          t: "list",
          items: [
            "**Play them in position.** That way you see their bet before you decide and end up in fewer tough, close pots.",
            "**Answer aggression with strong hands.** Against a wide range, raising a good hand earns more than calling.",
            "**Don't call their 3-bets \"to see\".** Out of position and without a strong hand, it is an expensive way to play a tough pot.",
          ],
        },
        { t: "h3", text: "Calling station" },
        {
          t: "p",
          text: "A [calling station](/learn/glossary/calling-station) calls almost every time and rarely folds: a pair, a draw or just ace-high, they want to see the next card. It is the loose-passive type, and the simplest, most profitable one to play against.",
        },
        {
          t: "list",
          items: [
            "**Value bet, and bigger than usual.** A [value bet](/learn/glossary/value-bet) is a bet you want called by a weaker hand. A calling station will pay with second and third pair.",
            "**Don't bluff.** A [bluff](/learn/glossary/bluff) works only if the opponent knows how to fold. This one doesn't.",
            "**Believe their raise.** When a passive player suddenly raises, they almost always have a strong hand.",
          ],
        },
        { t: "h3", text: "Maniac" },
        {
          t: "p",
          text: "A [maniac](/learn/glossary/maniac) bets and raises with almost any cards: the far end of the loose-aggressive box. Pots with them grow fast, which is scary, but they make mistakes even faster.",
        },
        {
          t: "list",
          items: [
            "**Wait for a strong hand.** Against someone who always bets, you don't need to get creative: a better-than-average hand is enough.",
            "**Let them do the betting.** With a strong hand it often pays to check or call, that is, to set a [trap](/learn/glossary/trap), rather than raise and scare off their bluffs.",
            "**Sit to their left if you can.** Then you act after the maniac and see their bet before you decide.",
          ],
        },
        { t: "h3", text: "Fish and whale" },
        {
          t: "p",
          text: "A [fish](/learn/glossary/fish) is a weak recreational player: plays for fun, makes lots of mistakes and usually loses. Most often they are loose-passive: they get in with hands like {Kd}{7c} or {Qh}{7s}, which our charts don't open even from the button (the small blind is a separate case), limp, and call to the river. A [whale](/learn/glossary/whale) is the same kind of player with a lot of money: plays wide, gambles and loses big. There is also the rude word [donkey](/learn/glossary/donkey) for a weak player; we don't use it, and we suggest you don't either.",
        },
        {
          t: "list",
          items: [
            "**Play more pots with them in position.** When a recreational player limps, an [isolation](/learn/glossary/isolation) raise pushes the others out and leaves you heads-up with them.",
            "**Value bet and don't bluff**: the same rules as against a calling station.",
            "**Be polite.** Recreational players come to the table to have fun. Mock them and they leave, and your winnings leave with them.",
          ],
        },
        { t: "h3", text: "Reg and shark" },
        {
          t: "p",
          text: "A [reg](/learn/glossary/reg) (regular) plays a lot and usually wins. Most regs are TAGs or LAGs, often with a HUD. A [shark](/learn/glossary/shark) is a strong, experienced player who earns from the mistakes of weaker ones. Tables full of regs are considered tough.",
        },
        {
          t: "list",
          items: [
            "**Don't go looking for adventures.** Against a good player your edge is small and your mistakes are expensive.",
            "**Stick to the charts.** Balanced play is the best defence against someone looking for your weak spots.",
            "**Choose your table.** If the table is all regs and no recreational players, it is wiser to move than to try to outplay everyone.",
          ],
        },
      ],
    },
    {
      id: "example",
      title: "Example: value betting a calling station",
      toc: "Example hand",
      blocks: [
        {
          t: "p",
          text: "You open {Ah}{Qd} on the button, and river_rat calls from the big blind. In an hour he hasn't folded a single pair after the flop or raised once. The flop is {Qs}{8c}{4h}: you have [top pair](/learn/glossary/top-pair) with the best kicker. You bet, he calls. Turn {2d}: you bet again, he calls again. River {7s}.",
        },
        {
          t: "pokerTable",
          street: "River",
          pot: "47.5bb",
          board: ["Qs", "8c", "4h", "2d", "7s"],
          seats: [
            { pos: 1, name: "You · BTN", stack: "66.5bb", bet: "20bb", marker: "D", state: "active", cards: ["Ah", "Qd"] },
            { pos: 2, name: "SB", stack: "99.5bb", marker: "SB", state: "folded", cards: [] },
            { pos: 3, name: "river_rat · BB", stack: "86.5bb", marker: "BB", cards: ["xx", "xx"] },
            { pos: 4, name: "UTG", stack: "100bb", state: "folded", cards: [] },
            { pos: 5, name: "HJ", stack: "100bb", state: "folded", cards: [] },
            { pos: 6, name: "CO", stack: "100bb", state: "folded", cards: [] },
          ],
          caption: "Against a calling station, play top pair with bets on every street and bet big on the river: he will pay with a worse hand.",
        },
        {
          t: "p",
          text: "Against an attentive reg, checking the river would be reasonable: he folds everything worse than your hand and pays only with better. But river_rat calls with an eight, a four, even a weak queen, so a bigger-than-usual bet earns more here. If, on the other hand, he suddenly raised the river, that would be a reason to think: passive players raise almost only with strong hands.",
        },
        {
          t: "p",
          text: "Now change the cards: you have a missed draw and nothing but high card. Against a nit, a river bluff might work; against river_rat it won't, because he calls with any pair. The best play here is to check behind, and fold if he leads.",
        },
      ],
    },
    {
      id: "blinds",
      title: "Preflop: what changes against a recreational player and a reg",
      toc: "Preflop against types",
      blocks: [
        {
          t: "p",
          text: "Our [preflop charts](/learn/tools/ranges) take the opponent's type into account where it matters most: defending the blinds against a raise. The 40bb and 25bb charts have an \"Opponent\" switch. If a recreational player opened, the big and small blinds defend wider: their range is weaker, and they make more mistakes after the flop. If a strong reg opened, some borderline hands are better folded.",
        },
        {
          t: "p",
          text: "The open charts, for when everyone before you has folded, are the same against everyone: that is your base. Adjusting starts once you have recognised your opponents. If a nit sits in the blinds, you can gradually add borderline hands to your steals from the cutoff and button. If it is a recreational player who calls everything, stick to the chart and look for your profit after the flop, in value bets.",
        },
        {
          t: "tool",
          tool: "ranges",
          text: "Big blind against a button open at 40bb: it opens on the Recreational layer. Switch to Typical and compare: more hands defend against a recreational player.",
          href: "/learn/tools/ranges?stack=40&sit=vsOpen&hero=BB&vs=BTN&opp=fish",
        },
      ],
    },
    {
      id: "classify",
      title: "How to read a table fast",
      toc: "Reading a table",
      blocks: [
        {
          t: "steps",
          items: [
            {
              title: "Count who gets in",
              text: "For the first few orbits, watch more than your own cards. Who gets into almost every hand, and who once an orbit? Who comes in with a raise, and who limps and calls? That is VPIP and PFR, counted by eye.",
            },
            {
              title: "Watch the showdowns",
              text: "Every [showdown](/learn/glossary/showdown) is a free lesson. A player called three streets with a weak pair: looks like a calling station. Showed a river bluff: they know how to bluff.",
            },
            {
              title: "Take notes",
              text: "Online, every opponent can get notes and colour tags: \"nit\", \"calling station\", \"bluffs rivers\". Live, keep a short list in your head or on your phone: the seat, a description, one word about the style.",
            },
            {
              title: "Revise your labels",
              text: "A first impression is a guess. If your \"nit\" has raised five pots in an hour, the label is wrong or the player has changed gears, for example gone on [tilt](/learn/glossary/tilt) after a loss.",
            },
          ],
        },
        {
          t: "p",
          text: "Don't forget that you are being read too. Your [image](/learn/glossary/image) is how opponents see you: after a long run of folds your bets are believed more; after a few bluffs shown you get called more. You can use that as well.",
        },
      ],
    },
    {
      id: "you",
      title: "What kind of player to be as a beginner",
      toc: "Your own style",
      blocks: [
        {
          t: "p",
          text: "Tight-aggressive. It is the most reliable style to start with: you play fewer hands, so you end up in fewer tough close spots, and when you do play, you bet and raise and win pots without needing the best hand.",
        },
        {
          t: "p",
          text: "Our open charts from UTG to the button are tight-aggressive play: every hand is either opened with a raise or folded, with no limps. From UTG at an 8-handed table you open {{open:100:UTG}} of hands: {Ac}{Jd} is already a raise, {As}{Td} still a fold. Towards the button the range widens to {{open:100:BTN}}, and {Ah}{2c} is a raise there. Why it works this way is in the article on [positions](/learn/strategy/positions).",
        },
        {
          t: "p",
          text: "A LAG style earns more in experienced hands, but it demands the skill to play tough pots after the flop. Start with the charts, and try widening against specific opponents, which is what [exploitative play](/learn/glossary/exploitative-play) means, once you can reliably recognise the types at your table. Balanced [GTO](/learn/glossary/gto) play is the guide against strong players; playing on mistakes is for weak ones.",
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
          title: "A label from one hand",
          text: "An opponent who showed {7c}{2d} is not a maniac yet. It may be their only bluff of the night. One showdown tells you what a player is capable of, not how often they do it.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Bluffing a calling station",
          text: "The most expensive mistake against a recreational player is trying to push them off a hand. They won't fold. Against them, value bets make money, bluffs don't.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Fighting a maniac with their own weapon",
          text: "Re-raising with medium hands turns every pot into a lottery. Against a maniac, patience pays better: wait for a strong hand and let them bet.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What are the types of poker players?",
      a: "There are four basic ones, along two axes, tight–loose and passive–aggressive: the nit (tight-passive), the TAG (tight-aggressive), the calling station (loose-passive) and the LAG (loose-aggressive). The extremes are the rock and the maniac. People also talk about fish, weak recreational players, and regs, regulars who usually win.",
    },
    {
      q: "What is a fish in poker?",
      a: "A weak recreational player who makes lots of mistakes and usually loses. Most often they play too many hands and call too often. Against a fish, value bet and don't bluff.",
    },
    {
      q: "What are TAG and LAG?",
      a: "A TAG is a tight-aggressive player: plays few hands, but actively, with bets and raises. A LAG is loose-aggressive: plays many hands and keeps up the pressure. Beginners are better off starting as a TAG.",
    },
    {
      q: "What are VPIP and PFR?",
      a: "VPIP is the percentage of hands in which a player voluntarily puts money in the pot before the flop. PFR is the percentage of hands in which they raise before the flop. A high VPIP means a loose player, a low one a tight player; the closer PFR is to VPIP, the more aggressive the player.",
    },
    {
      q: "What is a nit in poker?",
      a: "An ultra-cautious player who plays only the best hands. Against a nit, steal the blinds more and believe their big bets: they almost certainly have a strong hand.",
    },
  ],
  related: ["starting-hands", "bankroll", "positions"],
  terms: ["tight", "loose", "aggressive-passive", "tag-lag", "nit", "rock", "fish", "calling-station", "maniac", "shark", "whale", "reg", "donkey", "vpip", "hud"],
  claims: CLAIMS,
  sources: [
    "Type definitions follow the PokerLoop [glossary](/learn/glossary).",
    "Open shares and example hands come from [our preflop charts](/learn/tools/ranges): a simplified version of GTO Wizard charts for amateurs. Blind defence against a recreational player and a strong reg is the \"Opponent\" layer in the 40bb and 25bb charts (based on SPR charts).",
    "VPIP / PFR guides (13/9, 21/17, 29/24) are from Small Stakes No-Limit Hold'em by Ed Miller, Sunny Mehta and Matt Flynn, as cited in Jeff Hwang's Card Player article \"Profiling Opponents in the Absence of Statistical Convergence Pt. IV\" (2012), which also makes the point that VPIP and PFR converge faster than 3-bet frequency.",
    "The advice against each type was checked against \"How To Identify And Exploit Different Poker Player Types\" (PokerListings, 2026) and \"Player Profiling: Four New Poker Archetypes\" (PokerNews, 2017).",
  ],
  seo: {
    title: "Poker player types: how to play against them",
    description: "Poker player types: nits, TAGs, LAGs, calling stations, maniacs and fish. How to spot them by VPIP and PFR or live, and how to play against each.",
  },
};

export default page;
