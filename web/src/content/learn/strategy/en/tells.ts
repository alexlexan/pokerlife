// Strategy article "Poker tells". Keep the structure identical to ru/tells.ts. A mind article: no chart facts, so
// claims/tells.ts holds one chart claim (KTo BTN open at 100bb, the example). Every tell is attributed to a checked source (see `sources`). Own-sizing advice must match
// bet-sizing.ts «tells».
import { CLAIMS } from "../claims/tells";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "tells",
  group: "mind",
  title: "Poker tells",
  h1: "Poker tells: how to read opponents live and online",
  level: "beginner",
  minutes: 11,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "A glance at the chips, a pause before the bet, \"I've got nothing\": the tells the classic books describe, what gives players away online, and why a tell is only a hint.",
  lead: "Poker tells are habits and reactions that give away the strength or weakness of a hand: a glance at the chips after the flop, a pause before a raise, sudden chattiness — and online, the time taken to act and the size of the bet. Here are the classic tells from the books and articles, the online signs, how far to trust them, and how to stop giving your own hand away.",
  takeaways: [
    "A tell is a hint, not proof: your opponent's range and the pot odds come first, behaviour comes last.",
    "Compare against the player's normal behaviour: what matters is not the gesture itself but the change from their habit.",
    "Online, the main tells are timing, instant checks and habitual bet sizes.",
    "To avoid giving off tells, do everything the same way: the same rhythm, the same bet size in a given spot, no acting.",
  ],
  sections: [
    {
      id: "what",
      title: "What a tell is",
      blocks: [
        {
          t: "p",
          text: "A [tell](/learn/glossary/tell) is a signal that gives away the strength or weakness of a hand. Usually it's involuntary: a player doesn't notice they look at their chips after a good flop. But it can also be an act, when an opponent deliberately plays weak so you'll bet into them.",
        },
        {
          t: "p",
          text: "Tells are one part of a [read](/learn/glossary/read), your conclusion about an opponent's hand. A read has three layers: what [range](/learn/glossary/range) the opponent has given the action so far, how they usually bet, and only then how they behave. The last layer is the least reliable, which is why it comes last.",
        },
        {
          t: "p",
          text: "The classic on the subject is Mike Caro's \"Caro's Book of Poker Tells\" (2003 edition). Caro's core idea is that an opponent is either acting or not. If they are acting, the rule barely changes: **strong means weak, weak means strong**. Your job is to work out whether they're acting, what they want you to do, and disappoint them.",
        },
        {
          t: "p",
          text: "Zachary Elwood later took the subject further with \"Reading Poker Tells\" (2012), \"Verbal Poker Tells\" and \"Exploiting Poker Tells\", plus a series of articles and videos on PokerNews. Most of the tells below come from his articles and from write-ups that cite him.",
        },
      ],
    },
    {
      id: "live",
      title: "Live tells: what to watch at the table",
      toc: "Live tells",
      blocks: [
        {
          t: "p",
          text: "Nearly all live tells rest on one idea: a player with a strong hand is relaxed and doesn't want attention, while a player with a weak hand tries to look stronger than they are. That gives us the best-known signs.",
        },
        {
          t: "table",
          head: ["What you see", "What it often means", "Source"],
          rows: [
            ["The player acts weak — sighs, shrugs — then bets or raises", "A strong hand", "Caro: \"weak means strong\"; PokerListings"],
            ["Bets while saying their hand is weak: \"I'm on a draw\", \"I've got nothing\"", "Usually a strong hand", "Elwood, via PokerNews"],
            ["Goads you: \"I know you're going to fold\"", "Usually a strong hand", "Elwood, via PokerNews"],
            ["Glances at their chips right after the flop", "They liked the flop", "Daniel Negreanu, via PokerNews and PokerListings"],
            ["Pauses before a big bet or raise: shuffles chips, hesitates over the amount", "More often a strong hand: bluffs and weak hands tend to go in with one smooth motion", "Elwood, PokerNews"],
            ["Reaches for chips as soon as you start to bet", "More likely a defensive move — probably no strong hand", "Elwood, via PokerNews"],
            ["Re-checks their hole cards after the flop", "More likely missed", "Elwood, via PokerNews"],
            ["Is loud in a small pot early in the hand: laughs, chats, splashes chips", "The strongest hands are less likely", "Elwood, PokerNews"],
          ],
          caption: "Classic live tells. These are the authors' observations, not laws: with experienced players any of them can be an act.",
        },
        { t: "h3", text: "Table talk" },
        {
          t: "p",
          text: "Speech is one of the richest sources of tells — Elwood wrote a whole book on it. A simple rule from his articles: early in a hand, players with strong hands tend to be restrained and quiet, while loud behaviour in a small pot comes more often with weak hands. In a big pot the picture can flip — a player with a monster relaxes and starts talking. Deliberate talk meant to confuse an opponent is called [coffeehousing](/learn/glossary/coffeehousing); many card rooms consider it bad form.",
        },
        { t: "h3", text: "Stillness" },
        {
          t: "p",
          text: "You'll often read that a player who freezes after betting is frequently bluffing: they're afraid to move in case they give something away. But Elwood, in a different context, reminds us that \"the lack of a poker tell is not a tell\"; extra movement is what tends to mean something. What also matters is when a usually calm player suddenly starts fidgeting, or a talkative one goes quiet.",
        },
        {
          t: "callout",
          tone: "note",
          title: "Shaking hands.",
          text: "Trembling fingers when betting are hard to fake. Caro reads sudden shaking as a sign of a strong hand: bluffers, he says, usually don't tremble. But some players shake all the time, so compare with how this player normally behaves.",
        },
      ],
    },
    {
      id: "online",
      title: "Online tells: timing, auto-actions and bet size",
      toc: "Online tells",
      blocks: [
        {
          t: "p",
          text: "Online you can't see faces, but tells remain. There are fewer of them, and nearly all are about **how** and **how much** a player bets.",
        },
        { t: "h3", text: "Timing" },
        {
          t: "list",
          items: [
            "**A long pause, then a bet or raise.** Most of the time this is strength. Some players know it and deliberately take their time with a bluff.",
            "**An instant check.** Usually weakness: it looks like a pre-clicked \"check/fold\".",
            "**A check, then an instant call of a bet.** Looks like a draw: the decision was made in advance.",
            "**A long think — a [tank](/learn/glossary/tank) — and then a check.** Often a medium-strength hand that can't decide whether to bet.",
          ],
        },
        {
          t: "p",
          text: "The flip side is a [snap call](/learn/glossary/snap-call), an instant call of a big river bet. It's usually made with a very strong hand. But remember that online delays also come from a bad connection or from playing several tables at once: before drawing a conclusion, look at how this player normally takes their time.",
        },
        { t: "h3", text: "Auto-actions" },
        {
          t: "p",
          text: "Poker clients have pre-action buttons such as \"check/fold\" and \"call any\". An instant check from the big blind often means the player pre-clicked \"check/fold\" — a weak hand, ready to fold to any bet.",
        },
        { t: "h3", text: "Bet size" },
        {
          t: "p",
          text: "The most reliable online tell is a [betting pattern](/learn/glossary/betting-pattern): which amounts a player picks with strong hands and which with bluffs. Weak players often bet in a way that shows exactly how strong they are: small when unsure, big when they've made a monster. More on spotting these sizes in the [sizing tells](/learn/strategy/bet-sizing#tells) section of the bet sizing article.",
        },
        {
          t: "p",
          text: "One more detail from a PokerListings article: precise sizes like 6.6bb, typed in by hand instead of the standard buttons, are more often value bets. A bluffer, the author notes, rarely bothers to pick a precise figure.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Notes, not memory.",
          text: "Online, every opponent has a notes field. Write down what they showed at showdown after a quick call or a long pause. Two or three such notes are evidence; one isn't yet.",
        },
      ],
    },
    {
      id: "weight",
      title: "How much to trust tells",
      toc: "How much to trust",
      blocks: [
        {
          t: "p",
          text: "Tells are weak evidence. Almost everyone who writes about them says so: PokerNews calls live reads \"not an exact science\", and Max Silver says they should never be the main factor in a decision. There are several reasons.",
        },
        {
          t: "list",
          items: [
            "**People differ.** One player gets nervous with a monster, another with a bluff. Until you've seen a player at showdown, you don't know what their gesture means.",
            "**Experienced players act.** Caro's advice is to decide first whether the opponent is acting. A strong player can deliberately show a \"classic tell\" to make you go wrong — a reverse tell.",
            "**One observation is noise.** As Nacho Cuesta, creator of the Master Poker Tells course, put it in a PokerNews interview: one tell is noise, several aligned are information.",
            "**Tells mostly work against amateurs.** PokerListings stresses that most of the signs it describes apply to inexperienced players, while experienced ones are more often balanced.",
          ],
        },
        {
          t: "p",
          text: "So the key word in reading tells is **baseline**: a particular player's normal behaviour. Not \"he thought for a long time, so he's strong\", but \"he always bets straight away, and this time he thought — that's unusual\". Watch how the opponent behaves in hands they fold and what they turn over at [showdown](/learn/glossary/showdown). Only against that baseline does a change mean anything.",
        },
        {
          t: "steps",
          items: [
            {
              title: "Range",
              text: "Which hands can the opponent hold after everything they've done? See the [hand ranges](/learn/strategy/hand-ranges) article.",
            },
            {
              title: "Pot odds",
              text: "How much [equity](/learn/glossary/equity) do you need to call? Work out the [pot odds](/learn/glossary/pot-odds) — the method is in the [odds and outs](/learn/strategy/odds-and-outs) article.",
            },
            {
              title: "Player type",
              text: "Calling station, nit or reg? See the [player types](/learn/strategy/player-types) article. The type often says more than a gesture.",
            },
            {
              title: "Tell",
              text: "Only now, behaviour. If the decision is clear anyway, a tell doesn't change it. If it's close, a tell you've confirmed on this player can tip the balance.",
            },
          ],
        },
      ],
    },
    {
      id: "example",
      title: "Example: a tell in a close decision",
      toc: "Example hand",
      blocks: [
        {
          t: "p",
          text: "A live game, 100bb stacks. You're on the button with {Kh}{Td}, pokerfox is in the big blind. You open to {{raise:100:BTN}} — in our charts KTo on the button at 100bb is a raise — the small blind folds and pokerfox calls. On a {Kc}{9d}{5s} flop you have [top pair](/learn/glossary/top-pair) with a ten [kicker](/learn/glossary/kicker). You bet 2.5bb, he calls. Turn {2h}: you bet 5bb, he calls again. River {7c}. pokerfox leads for 10bb and, pushing his chips in, says: \"I've got nothing, just testing you.\"",
        },
        {
          t: "pokerTable",
          street: "River",
          pot: "30.5bb",
          board: ["Kc", "9d", "5s", "2h", "7c"],
          seats: [
            { pos: 1, name: "You · BTN", stack: "90bb", marker: "D", state: "active", cards: ["Kh", "Td"] },
            { pos: 2, name: "SB", stack: "99.5bb", marker: "SB", state: "folded", cards: [] },
            { pos: 3, name: "pokerfox · BB", stack: "80bb", bet: "10bb", marker: "BB", cards: ["xx", "xx"] },
            { pos: 4, name: "UTG", stack: "100bb", state: "folded", cards: [] },
            { pos: 5, name: "HJ", stack: "100bb", state: "folded", cards: [] },
            { pos: 6, name: "CO", stack: "100bb", state: "folded", cards: [] },
          ],
          caption: "The pot is 30.5bb including pokerfox's bet. To call you need 10 / 40.5 ≈ 25% equity.",
        },
        {
          t: "p",
          text: "Maths first. Before the river the pot was 20.5bb (5.5 preflop, plus 2.5 each on the flop and 5 each on the turn). The 10bb bet is less than half the pot. Calling 10bb into a final pot of 20.5 + 10 + 10 = 40.5bb needs 10 / 40.5 ≈ 25% equity. Top pair against a bet this size is usually a call: the bar is low.",
        },
        {
          t: "p",
          text: "Now the tell. According to Elwood, talking down your own hand while betting usually means strength. But if this is your first evening against pokerfox, that's one observation — noise. Call: the pot odds matter more.",
        },
        {
          t: "p",
          text: "It's different if pokerfox has already bet twice tonight with lines like that and both times turned over two pair and a set. Now it's this player's pattern, and you don't hold a monster — just top pair without the best kicker. Folding here is reasonable. But notice that what decides it isn't the gesture itself — it's the gesture plus his past showdowns plus a close decision.",
        },
      ],
    },
    {
      id: "yourself",
      title: "How to avoid giving off tells",
      toc: "Hiding your tells",
      blocks: [
        {
          t: "p",
          text: "You're being read too. The good news: you don't need to be an actor to plug most leaks. You need one thing — do everything the same way, whatever hand you've been dealt.",
        },
        {
          t: "list",
          items: [
            "**The same routine every hand.** Look at your cards when the action reaches you, not before: Chance Kornuth notes that beginners who look early give away a massive amount of information. On the flop, look at the board, not your chips.",
            "**One rhythm.** If you bet instantly with strong hands and think for ages with weak ones, it shows. PokerNews advises that if you act faster with strong hands, wait a few seconds — the simplest fix is the same short pause before every decision.",
            "**One bet size per spot.** Pick a size for the board and situation and bet it with both value hands and bluffs — just as in the [bet sizing](/learn/strategy/bet-sizing) article. Small bets \"when unsure\" and big ones \"when strong\" get read after a couple of showdowns.",
            "**One way of betting.** Put your chips in with the same motion every time. As PokerNews puts it, bad players often bet in a particular way when they're strong.",
            "**Don't act.** Overacting — sighs, pointed remarks — is spotted at once by a good opponent: in Caro's terms, acted weakness reads as strength and acted strength as weakness. Calm, neutral behaviour is safer.",
            "**Online, no mood-based pre-actions.** If you pre-click \"check/fold\" only with weak hands, your instant check becomes a tell.",
          ],
        },
        {
          t: "p",
          text: "Emotions are a leak of their own. After losing a big pot everything changes: rhythm, bet sizes, how much you talk. That's [tilt](/learn/glossary/tilt), and it shows more clearly than any gesture. How to notice it and what to do — in the article on [tilt](/learn/strategy/tilt).",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Know your own tells.",
          text: "Ask a friend to watch you during a home game, or film yourself. Most players don't notice their own habits until someone shows them.",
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
          title: "Going against the maths on one tell",
          text: "Folding a strong hand with good pot odds because of one sigh from your opponent is an expensive mistake. A tell can tip a close decision; it doesn't overturn a clear one.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Reading a gesture without a baseline",
          text: "A long pause from a player who always thinks for a long time means nothing. First see how the opponent normally behaves, then look for changes.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Acting out what isn't there",
          text: "Fake sighs with a monster and a confident pose with a bluff are classic tells straight out of Caro's book, and experienced players know them. The best disguise is the same behaviour every hand.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What is a tell in poker?",
      a: "A habit or reaction that gives away the strength or weakness of a hand: a glance at the chips after the flop, a pause before a bet, talk during a hand. Online, tells include timing, instant checks and bet sizes.",
    },
    {
      q: "What are online poker tells?",
      a: "The main ones are timing (a long pause before a raise more often means strength, an instant check weakness), auto-actions such as a pre-clicked \"check/fold\" button, and habitual bet sizes with strong and weak hands.",
    },
    {
      q: "Are poker tells reliable?",
      a: "Only as a hint. One observation is noise; a tell means something once you've compared it with the player's normal behaviour and seen what they turned over at showdown. Range and pot odds first, behaviour after.",
    },
    {
      q: "How do you hide your poker tells?",
      a: "Do everything the same way: look at your cards on your turn, keep the same pause, bet one size in a given spot with any hand, and don't act strong or weak.",
    },
    {
      q: "What are the best books on poker tells?",
      a: "The classic is Mike Caro's \"Caro's Book of Poker Tells\" (2003 edition). More recent are Zachary Elwood's books: \"Reading Poker Tells\" (2012), \"Verbal Poker Tells\" and \"Exploiting Poker Tells\".",
    },
  ],
  related: ["player-types", "bet-sizing", "hand-ranges"],
  terms: ["tell", "betting-pattern", "coffeehousing", "tank", "snap-call"],
  claims: CLAIMS,
  sources: [
    "Definitions follow the PokerLoop [glossary](/learn/glossary).",
    "The \"strong means weak, weak means strong\" rule, the advice to decide first whether the opponent is acting, and trembling when betting — Mike Caro, \"Mike Caro poker word is Tells\" (poker1.com; first published in 2007).",
    "Elwood's tells (weak-hand statements, goading, defensive reaches, re-checking cards), Negreanu's chip glance, Kornuth on looking at cards early, Max Silver's remark and the mentions of Caro's (2003) and Elwood's (2012) books — \"Breaking Down The Most Important Tells & Live Reads in Poker\" (PokerNews, 2025).",
    "Hesitations before bets and raises — Zachary Elwood, \"Reading Poker Tells Video: Hesitations When Betting or Raising\" (PokerNews, 2016). Loud behaviour early in a hand and \"the lack of a poker tell is not a tell\" — Elwood, \"Poker Tells: A General Theory About Attention-Grabbing Behaviors, Part 2\" (PokerNews, 2015).",
    "Online tells (timing, pre-clicked check/fold, precise amounts), freezing after a bet and the amateurs caveat — \"Live & Online Poker Tells You Can Often Bank On\" (PokerListings). Pausing before you act, betting the same way and looking for patterns — \"Common Poker Tells — How to Read People in Poker\" (PokerNews). \"One tell is noise\" — Nacho Cuesta's interview with PokerNews (2026).",
    "The pot-odds arithmetic in the example works the same way as in the [odds and outs](/learn/strategy/odds-and-outs) article.",
  ],
  seo: {
    title: "Poker tells: how to read live and online players",
    description: "Poker tells explained: classic live tells from Caro and Elwood, online timing and bet-size tells, how far to trust them and how to hide your own.",
  },
};

export default page;
