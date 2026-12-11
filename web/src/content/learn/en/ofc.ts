// Frame t3N-9h0QFj (desktop) / nLJWjcZax5 (mobile). Keep the structure identical to ru/ofc.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "ofc",
  title: "OFC",
  h1: "OFC: Open-Face Chinese poker",
  level: "intermediate",
  minutes: 15,
  updated: "2026-12-11",
  lead: "Pineapple is the most popular version of Open-Face Chinese poker (OFC). There are no betting rounds and no [bluffing](/learn/glossary/bluff). Each player arranges 13 cards in three rows, then the rows are compared against every opponent and points are counted. The one thing to avoid is breaking the row order, because that fouls your hand (it becomes a dead hand).",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "13", title: "Cards in your setup", text: "Three rows: 3 cards on top, 5 in the middle and 5 on the bottom." },
            { value: "2–3", title: "Players", text: "Points are counted between every pair of opponents." },
            { value: "↓", title: "Bottom is strongest", text: "The bottom row must be at least as strong as the middle, and the middle at least as strong as the top." },
            { value: "QQ", title: "Fantasyland", text: "A pair of queens or better on top, and your next hand is dealt in a special way." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Pineapple?",
      blocks: [
        {
          t: "p",
          text: "In ordinary Chinese poker a player gets all 13 cards at once and sets them face down. In the **open-face** version the cards come in batches and are placed face up, so everyone sees what you are building. You have to decide without knowing the next cards, and that is what makes the game interesting.",
        },
        {
          t: "p",
          text: "Pineapple OFC adds one more twist: after the first deal you get three cards at a time but keep only two. The third goes to the discard. You have more choice, so hands come out stronger than in classic OFC.",
        },
        {
          t: "p",
          text: "There is no betting during the hand. The players agree beforehand what one point is worth and settle up at the end.",
        },
      ],
    },
    {
      id: "rows",
      title: "The three rows",
      blocks: [
        { t: "p", text: "Each player builds three poker hands in front of them:" },
        {
          t: "table",
          head: ["Row", "Cards", "What counts"],
          rows: [
            ["Top", "3", "Only [high card](/learn/glossary/high-card), pair and three of a kind. A straight or flush can't be made with three cards."],
            ["Middle", "5", "Any poker hand. It must be at least as strong as the top row."],
            ["Bottom", "5", "Any poker hand. It must be at least as strong as the middle row."],
          ],
        },
        {
          t: "p",
          text: "The hands are the usual ones, as in Hold'em: from high card up to a [royal flush](/learn/glossary/royal-flush). The ace plays high, or low in the A-2-3-4-5 [straight](/learn/glossary/straight).",
        },
      ],
    },
    {
      id: "flow",
      title: "How a hand plays",
      blocks: [
        {
          t: "p",
          text: "A dealer [button](/learn/glossary/button) is placed in front of one player and moves around the table. The player to the left of the button always acts first and the button acts last, so the button sees the most cards before acting.",
        },
      ],
    },
    {
      id: "round-1",
      badge: "Round 1",
      title: "The first five cards",
      blocks: [
        {
          t: "p",
          text: "Everyone gets five cards and places them face up, one at a time, in any rows. A card that has been placed can't be moved again: it stays where it is until the end of the hand.",
        },
      ],
    },
    {
      id: "round-2",
      badge: "Rounds 2–5",
      title: "Three cards at a time",
      blocks: [
        {
          t: "p",
          text: "Four more times each player gets three cards: two go into the rows and one is discarded **face down**. Your opponents don't know what you threw away. In total: 5 + 4 × 2 = **13 cards** in your setup and four in the discard.",
        },
        {
          t: "cards",
          cards: ["Kh", "Kc", "Ah", "Jh", "8h"],
          size: "sm",
          caption: "**Round 1 · five cards dealt.** Anna puts the pair of kings in the middle row and the other three hearts (the ace, jack and eight) on the bottom, where a [flush](/learn/glossary/flush) can come together.",
        },
        {
          t: "cards",
          cards: ["Qs", "3h", { c: "5s", state: "dim" }],
          size: "sm",
          caption:
            "**Round 2 · three cards dealt.** The queen goes on top, hoping for a pair. The three of hearts joins the hearts on the bottom. The five of spades is discarded. This is how Anna's hand in the scoring example below begins.",
        },
      ],
    },
    {
      id: "final",
      badge: "Showdown",
      title: "Showdown and scoring",
      blocks: [
        {
          t: "p",
          text: "When everyone has 13 cards, the rows are compared: top against top, middle against middle, bottom against bottom. Then points are awarded for the rows and bonuses for strong hands.",
        },
      ],
    },
    {
      id: "foul",
      title: "A fouled hand",
      blocks: [
        {
          t: "p",
          text: "If the rows aren't in order of strength (say, the middle is weaker than the top), the hand is **fouled**, also called a [dead hand](/learn/glossary/dead-hand). A fouled hand loses all three rows to every opponent with a live hand, pays them the [scoop](/learn/glossary/scoop) bonus (3 points), 6 points in all, and gets none of its own royalties. If both hands foul, no points change hands between those two players.",
        },
        { t: "h3", text: "Vika · fouled hand" },
        { t: "p", text: "She chased kings on top." },
        { t: "cards", cards: ["Ks", "Kd", "5c"], size: "sm", caption: "**Top** · pair of kings" },
        { t: "cards", cards: ["Qh", "Qc", "9c", "7c", "3s"], size: "sm", caption: "**Middle** · pair of queens, weaker than the top" },
        { t: "cards", cards: ["As", "Ad", "Tc", "Th", "2c"], size: "sm", caption: "**Bottom** · [two pair](/learn/glossary/two-pair)" },
        { t: "h3", text: "What happened" },
        { t: "p", text: "The bottom row is fine; the middle row is broken." },
        {
          t: "p",
          text: "The pair of kings on top would have been worth an 8-point bonus and a ticket to Fantasyland. But nothing better than a pair of queens ever came for the middle row, and a pair of queens is weaker than a pair of kings.",
        },
        {
          t: "p",
          text: "The result: the hand is fouled. Vika loses all three rows and pays the scoop bonus: 3 points for the rows + 3 bonus = 6 points to every opponent with a live hand, plus that opponent's royalties. Her own 8 points for the kings are gone.",
        },
        {
          t: "p",
          text: "Against Boris from the example below, who has a [full house](/learn/glossary/full-house) on the bottom (+6), Vika would have paid 6 + 6 = **12 points**.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "The main rule for beginners.",
          text: "A live hand first, bonuses second. One foul costs more than several careful hands without royalties.",
        },
      ],
    },
    {
      id: "scoring",
      title: "Scoring",
      blocks: [
        {
          t: "p",
          text: "Points are counted separately between every pair of players. With three at the table, each of you compares your hand with two opponents.",
        },
        {
          t: "table",
          head: ["For", "Points", "How it works"],
          rows: [
            ["A row won", "+1", "The stronger hand takes the point. If a row is tied, nobody scores it."],
            ["Scoop", "+3", "Win all three rows and you get an extra 3 points, 6 in all."],
            [
              "Royalties",
              "per the table",
              "A bonus for a strong hand in a row. It is paid even if the row is lost, as long as the hand is live.",
            ],
            ["Fouled hand", "−6 and the opponent's royalties", "Counts as losing all three rows."],
          ],
        },
        {
          t: "p",
          text: "This is the most common scoring system, 1-6. There are others, for example the 2-4 system, where the player who wins two rows out of three also gets an extra point and a scoop is worth 4 points. You agree on the system before the first hand.",
        },
      ],
    },
    {
      id: "royalties",
      title: "Royalties",
      blocks: [
        {
          t: "p",
          text: "Royalties reward you for taking risks for strong hands. The higher the row, the more the same hand is worth: a flush in the middle row is harder to make than one on the bottom, because the bottom must then be even stronger.",
        },
        {
          t: "table",
          head: ["Hand", "Bottom row", "Middle row"],
          rows: [
            ["Three of a kind", "—", "2"],
            ["Straight", "2", "4"],
            ["Flush", "4", "8"],
            ["Full house", "6", "12"],
            ["[Four of a kind](/learn/glossary/quads)", "10", "20"],
            ["[Straight flush](/learn/glossary/straight-flush)", "15", "30"],
            ["Royal flush", "25", "50"],
          ],
        },
        { t: "p", text: "In the top row a bonus is paid for pairs of sixes and better, and for any three of a kind:" },
        { t: "h3", text: "Pair on top" },
        {
          t: "grid",
          cols: 9,
          items: [
            { value: "+1", title: "6-6", text: "" },
            { value: "+2", title: "7-7", text: "" },
            { value: "+3", title: "8-8", text: "" },
            { value: "+4", title: "9-9", text: "" },
            { value: "+5", title: "10-10", text: "" },
            { value: "+6", title: "J-J", text: "" },
            { value: "+7", title: "Q-Q", text: "" },
            { value: "+8", title: "K-K", text: "" },
            { value: "+9", title: "A-A", text: "" },
          ],
        },
        { t: "h3", text: "Three of a kind on top" },
        {
          t: "grid",
          cols: 7,
          items: [
            { value: "+10", title: "2", text: "" },
            { value: "+11", title: "3", text: "" },
            { value: "+12", title: "4", text: "" },
            { value: "+13", title: "5", text: "" },
            { value: "+14", title: "6", text: "" },
            { value: "+15", title: "7", text: "" },
            { value: "+16", title: "8", text: "" },
            { value: "+17", title: "9", text: "" },
            { value: "+18", title: "10", text: "" },
            { value: "+19", title: "J", text: "" },
            { value: "+20", title: "Q", text: "" },
            { value: "+21", title: "K", text: "" },
            { value: "+22", title: "A", text: "" },
          ],
        },
        {
          t: "p",
          text: "The result between two players is the points for the rows plus the difference in their royalties. The example below shows the count step by step.",
        },
      ],
    },
    {
      id: "example",
      title: "A scoring example",
      blocks: [
        { t: "p", text: "Anna and Boris have finished a hand. Both hands are live: the rows are in order of strength." },
        { t: "h3", text: "Anna · royalties: 7 + 4 = 11" },
        {
          t: "cards",
          cards: [{ c: "Qs", state: "win" }, { c: "Qd", state: "win" }, "4c"],
          size: "sm",
          caption: "**Top** · pair of queens +7",
        },
        {
          t: "cards",
          cards: [
            { c: "Kh", state: "win" },
            { c: "Kc", state: "win" },
            { c: "7s", state: "win" },
            { c: "7d", state: "win" },
            "2h",
          ],
          size: "sm",
          caption: "**Middle** · two pair, kings and sevens",
        },
        { t: "cards", cards: ["Ah", "Jh", "8h", "6h", "3h"], size: "sm", caption: "**Bottom** · flush +4" },
        { t: "h3", text: "Boris · royalties: 6" },
        { t: "cards", cards: ["Ac", "Ts", "5d"], size: "sm", caption: "**Top** · ace high" },
        { t: "cards", cards: ["Js", "Jc", "8c", "4s", "3d"], size: "sm", caption: "**Middle** · pair of jacks" },
        {
          t: "cards",
          cards: [
            { c: "6s", state: "win" },
            { c: "6c", state: "win" },
            { c: "6d", state: "win" },
            { c: "9s", state: "win" },
            { c: "9d", state: "win" },
          ],
          size: "sm",
          caption: "**Bottom** · full house +6",
        },
        {
          t: "table",
          head: ["Step", "Anna", "Boris", "Result"],
          rows: [
            ["Top row", "Pair of queens", "Ace high", "Anna +1"],
            ["Middle row", "Two pair", "Pair of jacks", "Anna +1"],
            ["Bottom row", "Flush", "Full house", "Boris +1"],
            ["Rows", "2", "1", "Anna +1, no scoop"],
            ["Royalties", "11", "6", "Anna +5"],
            ["Total", "+6", "−6", "Boris pays Anna 6 points"],
          ],
        },
        {
          t: "p",
          text: "Boris won the bottom row, so Anna has no scoop. Had she taken all three rows, she would have got 3 + 3 = 6 points for them, with the royalty difference on top. And one more thing: the pair of queens on top sends Anna to Fantasyland.",
        },
      ],
    },
    {
      id: "fantasy",
      title: "Fantasyland",
      blocks: [
        {
          t: "p",
          text: "**Fantasyland** is the reward for a strong top row. Make **a pair of queens or better** on top without fouling, and in the next hand you get **14 cards** at once (13 in classic OFC, with no discard). You set 13 of them however you like, discard the extra one and reveal your setup when the others have finished their hands. Your opponents play normally and don't see your cards until the end.",
        },
        {
          t: "p",
          text: "Fantasyland is an optional rule: whether to play with it or without it is decided before the game starts. When you sit down at someone else's table, check it in advance.",
        },
        { t: "h3", text: "Anna in Fantasyland · 14 cards at once · royalties 8 + 8 + 10 = 26" },
        { t: "cards", cards: ["Ks", "Kd", "7c"], size: "sm", caption: "**Top** · pair of kings +8" },
        { t: "cards", cards: ["Jh", "9h", "6h", "4h", "2h"], size: "sm", caption: "**Middle** · flush +8" },
        {
          t: "cards",
          cards: [
            { c: "8s", state: "win" },
            { c: "8d", state: "win" },
            { c: "8c", state: "win" },
            { c: "8h", state: "win" },
            "3d",
          ],
          size: "sm",
          caption: "**Bottom** · four eights +10",
        },
        { t: "cards", cards: [{ c: "5c", state: "dim" }], size: "sm", caption: "**Discard** · the 14th card" },
        { t: "h3", text: "How to stay in Fantasyland" },
        { t: "p", text: "To stay in Fantasyland for the next hand, your live hand needs at least one of the following:" },
        {
          t: "list",
          items: [
            "**three of a kind** in the top row,",
            "**a full house or better** in the middle (in pineapple not every rule set has this condition),",
            "**four of a kind or better** on the bottom.",
          ],
        },
        {
          t: "p",
          text: "Anna has four eights on the bottom, so she stays in Fantasyland for another hand. A pair of kings on top alone isn't enough: it gets you into Fantasyland, but doesn't keep you there.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Progressive Fantasyland.",
          text: "In a popular version the number of cards depends on the strength of the top row: Q-Q gets 14 cards, K-K 15, A-A 16 and any three of a kind 17. The extra cards are still discarded: your setup is always 13.",
        },
      ],
    },
    {
      id: "table-rules",
      title: "House rules at the table",
      blocks: [
        {
          t: "p",
          text: "**A started hand is played to the end.** You can leave the table or skip a hand only before it begins. Once the cards are out, the hand is played through to the scoring.",
        },
        {
          t: "p",
          text: "**You can't skip Fantasyland.** A Fantasyland hand counts as a continuation of the previous one. Everyone who played that hand must play this one too: you can't leave or sit it out. The button usually stays where it is during Fantasyland.",
        },
        {
          t: "p",
          text: "**Fantasyland hands are set face down.** The player in Fantasyland sets their cards face down on their turn and doesn't touch them again. If they meet the condition again and stay in Fantasyland, it is customary to announce it aloud. The details depend on the house rules, so ask before you play.",
        },
      ],
    },
    {
      id: "strategy",
      title: "Beginner strategy",
      blocks: [
        {
          t: "p",
          text: "**Build from the bottom.** Put strong cards and flush or straight draws on the bottom. It has to be the strongest, and the bonuses there are easier to make.",
        },
        {
          t: "p",
          text: "**Don't rush to the top.** A high card on top in the first round is a commitment: the middle row then has to beat it. First make sure the middle row can keep up.",
        },
        {
          t: "p",
          text: "**Count your outs**, the cards that complete the hand you need. All placed cards are open. Say you are playing heads-up, rounds 1–2 are behind you and three rounds of 3 cards remain; you have four hearts on the bottom and your opponent has five hearts already laid out. That leaves four live hearts. In the last three rounds you will see nine cards, and the chance of hitting a heart is about 70%, not the 94% you'd have if all nine missing hearts were still live. Remember your own discards too: those cards won't come again either. And in Pineapple the discards are hidden: a card you're counting on may already be in your opponent's discard, and the card you throw away may be one they needed.",
        },
        {
          t: "p",
          text: "**Fantasyland is worth some risk, but not at any cost.** A queen on top early in the hand is a fair move if the middle row is already solid. Chasing it with an empty middle is a fast track to fouling.",
        },
        {
          t: "p",
          text: "**Watch your opponent.** If their hand is likely to foul, take fewer risks: a live hand will bring you 6 points by itself.",
        },
      ],
    },
    {
      id: "variants",
      title: "Variants and where it's played",
      blocks: [
        {
          t: "p",
          text: "**Classic OFC**: after the first five cards the players get one card at a time and place it at once, with no discard. Up to four can play. **Pineapple** is the version with three cards and one discard; because of the discard no more than three can play: 17 cards each is 51 of the 52. **Criss-cross**, borrowed from regular Chinese poker, is a heads-up version where each player sets two hands and each hand plays against both of the opponent's.",
        },
        {
          t: "p",
          text: "**2-7 OFC** is pineapple in which the middle row is played by 2-7 lowball rules: the weakest hand wins. [Read: 2-7 OFC →](/learn/2-7-ofc)",
        },
        {
          t: "p",
          text: "Open-Face Chinese poker is generally believed to have appeared in Finland in the mid-2000s, and in 2012–2013 it became fashionable among pros, who played it between tournaments, on breaks and on the road. Today pineapple is mostly a game of mobile apps and private games. Now and then OFC tournaments show up on the schedules of poker festivals.",
        },
      ],
    },
    {
      id: "quiz",
      title: "Test yourself",
      blocks: [{ t: "quizBanner" }],
    },
  ],
  faq: [
    {
      q: "How many people play pineapple?",
      a: "Two or three. Each player uses 17 cards (13 in the setup and 4 in the discard), so there aren't enough cards for a fourth player.",
    },
    {
      q: "Can I move a card once it's placed?",
      a: "No. A card stays in the row where you put it until the end of the hand.",
    },
    {
      q: "Do straights and flushes count in the top row?",
      a: "No. The top row has three cards, so only high card, pair and three of a kind are possible there.",
    },
    {
      q: "What if two players' rows are equal?",
      a: "That row is tied and nobody scores it. The other rows are counted as usual.",
    },
    {
      q: "Are royalties paid for a lost row?",
      a: "Yes. A flush on the bottom is worth 4 points even if your opponent has a full house there. What matters is that your hand is live.",
    },
    {
      q: "Can my opponents see my discard?",
      a: "No, the discard lies face down. But you remember your own discards, and you know those cards won't come again.",
    },
    {
      q: "Why is it called Pineapple?",
      a: "The name comes from Pineapple Hold'em, where a player also gets an extra card and discards one.",
    },
    {
      q: "Do I need to know Hold'em to play?",
      a: "Knowing the hand rankings is enough. There are no bets, blinds or bluffs here, only setting the cards and counting.",
    },
  ],
  related: ["2-7-ofc", "taiwanese", "hand-rankings"],
  tile: {
    name: "OFC (Pineapple)",
    text: "Thirteen cards in three rows, with no betting and no bluffing. The trick is not to foul.",
    tone: "green",
    cards: ["Qs", "Qd", "4c"],
    abbr: "OFC",
  },
  seo: {
    title: "Pineapple OFC rules: open-face Chinese poker",
    description:
      "Pineapple open-face Chinese poker rules: the three rows, fouls, scoring, royalties and Fantasyland, with a scoring example and beginner tips.",
  },
} satisfies LearnPage;

export default page;
