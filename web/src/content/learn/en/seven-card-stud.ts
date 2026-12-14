// Frame nOPFWiHSub (desktop) / vYYadgJiOF (mobile). Keep the structure identical to ru/seven-card-stud.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "seven-card-stud",
  title: "Seven Card Stud",
  h1: "Seven Card Stud: poker with no community cards",
  subtitle: "Seven Card Stud",
  level: "advanced",
  minutes: 16,
  updated: "2026-12-11",
  lead: "Before the poker boom of the 2000s, when Hold'em took over everything, stud was one of the most popular games in American casinos and home games. There are no community cards here: everyone gets seven of their own, and four of them are dealt face up for the whole table to see. Today stud is an essential part of the mixed games HORSE and 8-Game and a legendary event on the WSOP schedule.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "7", title: "Your own cards", text: "Three face down and four face up. No community cards." },
            { value: "5", title: "Betting rounds", text: "From third to seventh [street](/learn/glossary/street), one round after each deal of cards." },
            {
              value: "↑",
              title: "Order is set by the upcards",
              text: "On [third street](/learn/glossary/third-street) the lowest card starts (the [bring-in](/learn/glossary/bring-in)); after that, the strongest showing hand.",
            },
            { value: "FL", title: "Limit", text: "Almost always fixed-limit: a small bet and a big bet." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Seven Card Stud?",
      blocks: [
        {
          t: "p",
          text: "Stud has no button, no blinds and no board of community cards. Everyone makes a hand only from their own seven cards, the best five of them. The hand rankings are the usual ones, from the [royal flush](/learn/glossary/royal-flush) down to high card. Two to eight players can sit at the table: eight players take 56 cards while the deck has 52, so there is a special rule for that rare case, covered in the FAQ below.",
        },
        {
          t: "p",
          text: "The key feature is the [upcards](/learn/glossary/upcard-downcard). You see four cards of each opponent, and they see four of yours. That makes stud a game of memory and reading: it matters what is showing in other hands and which cards have already been folded.",
        },
        {
          t: "grid",
          cols: 7,
          items: [
            { title: "1", text: "face down", cards: ["xx"] },
            { title: "2", text: "face down", cards: ["xx"] },
            { title: "3", text: "face up · third street", cards: ["Kh"] },
            { title: "4", text: "face up · fourth", cards: ["6c"] },
            { title: "5", text: "face up · fifth", cards: ["Kc"] },
            { title: "6", text: "face up · sixth", cards: ["4d"] },
            { title: "7", text: "face down · seventh", cards: ["xx"] },
          ],
        },
        {
          t: "p",
          text: "This is what each player's hand looks like at the end of the hand: opponents see only the four middle cards.",
        },
      ],
    },
    {
      id: "ante",
      title: "Antes and the bring-in",
      blocks: [
        {
          t: "p",
          text: "Before the deal every player posts an [ante](/learn/glossary/ante), a small forced contribution. After everyone has three cards, the player with **the lowest upcard** (the first upcard is called the [door card](/learn/glossary/door-card)) must make the first bet, the **bring-in**. It is smaller than a regular bet; instead of posting it, the player may bet the full small bet, which is called a [completion](/learn/glossary/complete).",
        },
        {
          t: "p",
          text: "Both contributions are counted from the small bet: the ante is usually 10–20% of it and the bring-in roughly a third to a half. In the examples below the limit is 100/200, the ante 20 and the bring-in 30.",
        },
        {
          t: "p",
          text: "The ante and the bring-in are **dead money**: they are already in the pot, and you can get them back only by winning the hand. That is why it can make sense to fight for them on third street: complete with a high upcard when only players with small cards are left to act behind you. If they all fold, the pot is yours without a fight.",
        },
        {
          t: "p",
          text: "If several upcards are equally low, the player with the lowest suit pays the bring-in. Suits have no rank in stud, except in this case:",
        },
        { t: "p", text: "{2c} clubs < {2d} diamonds < {2h} hearts < {2s} spades" },
      ],
    },
    {
      id: "third",
      title: "Third street",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "Everyone gets two cards face down and one face up, hence the name third street: each player already holds three cards. The bring-in opens the betting, and then action moves clockwise: you can fold, call the bring-in, complete or raise.",
        },
        {
          t: "p",
          text: "**Burning cards.** Before dealing third, fourth, fifth and sixth street, the dealer burns the top card of the deck, setting it aside face down without showing it, so nobody can glimpse the next card. Before seventh street a card is burned only if the deck has enough cards for everyone.",
        },
        {
          t: "pokerTable",
          street: "Third street",
          pot: "110",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "4,980", state: "active", cards: ["Ks", "9d", "Kh"] },
            { pos: 3, name: "Anna", stack: "4,980", cards: ["xx", "xx", "Ac"] },
            { pos: 4, name: "Boris", stack: "4,950", bet: "30", cards: ["xx", "xx", "3d"] },
            { pos: 5, name: "Vika", stack: "4,980", cards: ["xx", "xx", "8s"] },
          ],
          caption:
            "Limit 100/200, ante 20. Boris has the lowest upcard, the 3♦, and posts the bring-in of 30. You have a pair of kings: your first two cards are down and the third is up: only you see the K♠, everyone sees the K♥.",
        },
      ],
    },
    {
      id: "fourth",
      title: "Fourth street",
      badge: "Round 2",
      blocks: [
        {
          t: "p",
          text: "Each remaining player gets one more face-up card. From this round to the end of the hand, **the player with the strongest upcards acts first**: a pair beats a high card, [two pair](/learn/glossary/two-pair) beats a pair. There is no bring-in anymore, and the first player can check.",
        },
        {
          t: "pokerTable",
          street: "Fourth street",
          pot: "410",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "4,880", state: "active", cards: ["Ks", "9d", "Kh", "6c"] },
            { pos: 3, name: "Anna", stack: "4,880", cards: ["xx", "xx", "Ac", "Qc"] },
            { pos: 4, name: "Boris", stack: "4,950", state: "folded", cards: [] },
            { pos: 5, name: "Vika · acts first", stack: "4,880", state: "active", cards: ["xx", "xx", "8s", "8h"] },
          ],
          caption: "Vika shows a pair of eights, which beats Anna's ace-queen, so Vika acts first. Boris folded on third street.",
        },
      ],
    },
    {
      id: "fifth-sixth",
      title: "Fifth and sixth streets",
      toc: "Fifth and sixth",
      badge: "Rounds 3–4",
      blocks: [
        {
          t: "p",
          text: "One more face-up card on each street and a betting round after each. From fifth street on, the bets double: the **big bet** replaces the small one. The strongest upcards still act first, and the order can change from street to street.",
        },
      ],
    },
    {
      id: "seventh",
      title: "Seventh street",
      badge: "Round 5",
      blocks: [
        {
          t: "p",
          text: "The last card comes **face down**. The order of action is the same as on sixth street. After the last betting round comes the [showdown](/learn/glossary/showdown).",
        },
      ],
    },
    {
      id: "showdown",
      title: "Showdown",
      blocks: [
        {
          t: "p",
          text: "The remaining players turn over all seven cards and pick the best five of them. The last player to bet or raise shows first. The best hand takes the pot, and a tie splits it.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            {
              cards: [
                { c: "Ks", state: "win" },
                { c: "9d", state: "win" },
                { c: "Kh", state: "win" },
                { c: "6c", state: "dim" },
                { c: "Kc", state: "win" },
                { c: "4d", state: "dim" },
                { c: "9h", state: "win" },
              ],
              title: "You · full house",
              note: "",
              win: true,
            },
            {
              cards: [
                { c: "Jc", state: "win" },
                { c: "Ad", state: "win" },
                { c: "8s", state: "win" },
                { c: "8h", state: "win" },
                { c: "Js", state: "win" },
                { c: "6h", state: "dim" },
                { c: "2c", state: "dim" },
              ],
              title: "Vika · two pair",
              note: "",
            },
          ],
          board: [],
          caption: "A [full house](/learn/glossary/full-house) (kings full of nines) beats two pair (jacks and eights). The five cards of each hand are highlighted.",
        },
      ],
    },
    {
      id: "limits",
      title: "Betting limits",
      blocks: [
        {
          t: "p",
          text: "Stud is almost always played with **fixed bets**. The structure is written as two numbers, the small bet and the big bet, for example 100/200.",
        },
        {
          t: "table",
          head: ["Street", "Bet and raise size", "Example at 100/200"],
          rows: [
            ["Ante", "A small contribution from everyone before the deal", "20"],
            ["3rd", "The bring-in or the small bet", "30 or 100"],
            ["4th", "The small bet", "100"],
            ["5th, 6th, 7th", "The big bet", "200"],
          ],
        },
        {
          t: "p",
          text: "A round allows no more than one bet and three raises; once only two players are left, raising is unlimited (except in tournaments). Many rule sets make one exception: if someone shows a pair on fourth street, the big bet may be used right away.",
        },
        {
          t: "p",
          text: "**Pot odds on the late streets.** A bet in limit is fixed, while by fifth or sixth street the pot is made up of the antes, the bring-in and all the earlier rounds. So one big bet is usually only a small share of the pot, and a player with a **draw** (a hand one or two cards short of a [straight](/learn/glossary/straight) or a [flush](/learn/glossary/flush)) with [live cards](/learn/glossary/live-card) can often profitably call down to the river. A simple calculation: if the call is a tenth of the pot, you only need to win more often than about one time in eleven.",
        },
      ],
    },
    {
      id: "dead-cards",
      title: "Dead cards",
      blocks: [
        {
          t: "p",
          text: "Attentive players remember folded upcards. If you are drawing to a heart flush and five hearts are already showing on your opponents' boards or have been folded, your chances drop sharply. Such cards are called **dead**. Remembering them is the key skill in stud.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Example.",
          text: "You hold three hearts and four more are showing at the table. Of the 13 hearts six are left, so a flush is about 2.5 times less likely than your hand makes it look.",
        },
      ],
    },
    {
      id: "variants",
      title: "Stud variants",
      blocks: [
        {
          t: "p",
          text: "**Stud hi-lo (Stud 8 or Better)** splits the pot between the high hand and the low hand (five different cards of eight or lower). **Razz** is won by the low hand alone: the best is A-2-3-4-5, and straights and flushes don't count. **Five Card Stud** is the old variant with one hole card and four upcards. Stud, Stud Hi-Lo and Razz are three of the five games in the HORSE mix.",
        },
      ],
    },
    {
      id: "starting-hands",
      title: "Starting hands",
      blocks: [
        {
          t: "p",
          text: "The main decision in stud comes on third street: continue or fold. After that the bets only grow, and a weak start rarely turns into a strong hand. A simple rule for a beginner: play few hands, but play the good ones aggressively.",
        },
        {
          t: "table",
          head: ["Hand", "Example", "What to do"],
          rows: [
            ["Rolled-up trips: three of a kind in your first three cards", "{7s} {7d} {7c}", "Always play. You'll get it about once in 425 hands"],
            [
              "A pair of tens or higher",
              "{Qs} {Qd} {Ac}",
              "Complete or raise. Best when the pair is higher than all your opponents' upcards and you have a high [kicker](/learn/glossary/kicker), the third card that isn't part of the pair but decides the hand when pairs are equal",
            ],
            [
              "A pair of twos to nines",
              "{5h} {5c} {As}",
              "Play it with a high side card (ace or king) and live cards; otherwise it's usually a fold",
            ],
            ["Three to a flush", "{4d} {9d} {Jd}", "Play only if your opponents show no more than one or two cards of that suit"],
            ["Three to a straight", "{8c} {9h} {Ts}", "Play if the cards you need (sixes, sevens, jacks, queens) are mostly still live (few of them are showing)"],
            ["Everything else", "—", "Fold. If the bring-in is yours, post it and give up when someone completes"],
          ],
        },
        {
          t: "p",
          text: "**Live cards.** Before putting chips in, scan your opponents' upcards and count how many of the cards you need are already showing. Each such card is one less chance to improve your hand. A pair with two live cards for **trips** (the three of a kind a pair makes with a third matching card) is better than the same pair when one of those cards sits in your neighbor's hand.",
        },
        {
          t: "p",
          text: "**Complete, call or fold.** With a strong made hand, such as a big pair or trips, complete or raise: you cut down the number of opponents, and for those drawing to a flush or a straight the next card gets more expensive. With three to a flush or a straight you can simply call a cheap bet, since these hands play well in multiway pots. If someone completes with an upcard higher than your pair and you have no kicker, fold.",
        },
        {
          t: "versus",
          sep: "·",
          sides: [
            {
              cards: ["9h", "6h", "Jh"],
              title: "You · three hearts",
              note: "down · down · up",
            },
            {
              cards: ["Qh", "2h", "Kh", "4h", { c: "7c", state: "dim" }],
              title: "Opponents' upcards",
              note: "Anna · Boris · Vika · Gleb · Dima",
            },
          ],
          board: [],
          caption: "Boris holds the 2♥ and posts the bring-in. You have three hearts, but four more are showing on opponents' boards, so six of the 13 are left. You'll make the flush by seventh street only about 8% of the time, versus about 22% if your suit were live. The right play is to fold.",
        },
      ],
    },
    {
      id: "quiz",
      title: "Test yourself",
      blocks: [
        {
          t: "quizBanner",
          title: "Who acts first?",
          text: "10 stud deals: find who pays the bring-in and whose open hand acts first.",
          href: "/learn/quiz/stud",
        },
      ],
    },
  ],
  faq: [
    {
      q: "How many players can play stud?",
      a: "From two to eight. Seven or eight at the table is most common.",
    },
    {
      q: "What if the deck runs out of cards on seventh street?",
      a: "It happens when all eight players make it to the end. Then the last card is dealt as a single community card, face up in the middle of the table, shared by all players.",
    },
    {
      q: "Who acts first if the showing hands are equal?",
      a: "The player seated first to the left of the dealer's seat (stud has no button). Suits aren't compared for this: they matter only for the bring-in.",
    },
    {
      q: "Do I have to post the bring-in?",
      a: "Yes, if you have the lowest upcard. You can't fold before this bet.",
    },
    {
      q: "Can my hand include my face-down cards?",
      a: "Of course. All seven cards are yours, and the best five can come from any of them, face up or face down.",
    },
    {
      q: "How is stud different from Hold'em for a spectator?",
      a: "Everyone's cards are their own and partly exposed, so on a broadcast you can see the hands change with every street. Pots are usually smaller: the betting is fixed-limit.",
    },
  ],
  related: ["five-card-stud", "razz", "stud-hi-lo", "horse"],
  tile: {
    text: "No community cards: your opponents see some of your cards. A mixed-game classic.",
    tone: "red",
    cards: ["xx", "xx", "8c"],
    abbr: "7",
  },
  seo: {
    title: "Seven Card Stud rules: how to play",
    description:
      "Seven Card Stud rules: antes and the bring-in, five streets, who acts first by upcards, fixed-limit betting, dead cards and starting hands.",
  },
} satisfies LearnPage;

export default page;
