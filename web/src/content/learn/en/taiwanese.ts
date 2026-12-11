// Frame ZJEf21pSQo (desktop) / Y-_fFkydKh (mobile). Keep the structure identical to ru/taiwanese.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "taiwanese",
  title: "Taiwanese Poker",
  h1: "Taiwanese Poker: seven cards, three hands",
  level: "intermediate",
  minutes: 10,
  updated: "2026-12-11",
  prereq: "You need to know Hold'em and Omaha",
  lead: "Taiwanese poker grew out of [open-face Chinese poker (OFC)](/learn/ofc): there are no betting rounds here either, and players arrange their cards in rows and then count points. The difference is that you get only seven cards, and a shared [board](/learn/glossary/board) sits on the table, as in Hold'em. Each row is a separate game: the top row of one card and the middle row of two play like Hold'em, and the bottom row of four plays by Omaha rules.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "7", title: "Cards each", text: "Everyone splits them into three hands: 1, 2 and 4 cards." },
            { value: "5", title: "Board cards", text: "The [flop](/learn/glossary/flop), turn and river are dealt after you set your hands, and they play for all three." },
            { value: "↓", title: "Bottom is strongest", text: "The bottom hand must beat the middle, and the middle must beat the top. Otherwise it's a foul." },
            { value: "1·2·3", title: "Points per hand", text: "Top is worth 1 point, middle 2, bottom 3. Win all three for another +3." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Taiwanese poker?",
      blocks: [
        {
          t: "p",
          text: "The game rests on the same ideas as [OFC](/learn/ofc): arrange your cards in rows so that the bottom row is the strongest, then compare the rows with your opponents. But here you arrange only once, and you do it blind, before the board is revealed.",
        },
        {
          t: "p",
          text: "Up to six can play, most often four or five. No chips are bet during the hand: before the game you agree what one point is worth, and at the end of the hand you settle up in points. You need an ordinary 52-card deck, and it is enough for six players: 6 × 7 + 5 = 47 cards.",
        },
      ],
    },
    {
      id: "hands",
      title: "Three hands from seven cards",
      blocks: [
        {
          t: "p",
          text: "After receiving seven cards, each player splits them face down into three hands. Every card goes into exactly one hand: you can't use it twice.",
        },
        {
          t: "grid",
          items: [
            {
              title: "Top · 1 card",
              text: "**One-card Hold'em.** The weakest hand. The best five cards from your one card and the five board cards.",
              cards: ["Ac"],
            },
            {
              title: "Middle · 2 cards",
              text: "**Regular Hold'em.** The best five from your two cards and the five board cards, as in [Hold'em](/learn/texas-holdem). It must be stronger than the top.",
              cards: ["9s", "9d"],
            },
            {
              title: "Bottom · 4 cards",
              text: "**Omaha.** Exactly two cards from your hand and exactly three from the board, as in [Omaha](/learn/omaha). The strongest hand.",
              cards: ["Kd", "Kc", "6s", "5c"],
            },
          ],
        },
        {
          t: "p",
          text: "The board (five community cards on the table) is shared by everyone and works for all three hands of every player at once. So the same community card can strengthen both your top and your bottom.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "The Omaha rule at the bottom.",
          text: "In the bottom hand you can't play just one of your cards, or three: only two from your hand plus three from the board. Four hearts in your hand aren't a [flush](/learn/glossary/flush) unless the board has at least three hearts.",
        },
      ],
    },
    {
      id: "flow",
      title: "How a hand plays",
      blocks: [
        { t: "h3", text: "Step 1. Seven cards" },
        { t: "p", text: "Everyone is dealt seven cards face down. There are no community cards yet." },
        { t: "h3", text: "Step 2. Setting" },
        {
          t: "p",
          text: "Players split their cards into a top, a middle and a bottom hand. Once you've set your hands, you can't change them, so you have to decide without knowing the board.",
        },
        { t: "h3", text: "Step 3. Flop, turn and river" },
        {
          t: "p",
          text: "The dealer turns over five community cards: first three (the **flop**), then a fourth (the **turn**) and a fifth (the **river**). There is no betting in between.",
        },
        { t: "h3", text: "Step 4. Showdown and scoring" },
        {
          t: "p",
          text: "Everyone shows their hands. Top is compared with top, middle with middle, bottom with bottom, separately against each opponent. Then points and bonuses are awarded.",
        },
      ],
    },
    {
      id: "order",
      title: "Hand order and fouls",
      blocks: [
        {
          t: "p",
          text: "The main rule of setting: **the bottom hand must be stronger than the middle, and the middle stronger than the top**. Strength is compared on finished hands, that is, with the board. If the order is broken, it is a [foul](/learn/glossary/dead-hand): the player scores zero for the hand and still pays opponents for every hand they win against them.",
        },
        {
          t: "p",
          text: "The catch is that the board is revealed after you set. A single high card on top can end up outranking the middle when the board pairs it or improves it more than it improves your two middle cards.",
        },
        {
          t: "cards",
          cards: ["Qc", "8s", "5d", "3h", "2s"],
          caption: "**The board.** No pairs, straights or flushes on the table.",
        },
        { t: "h3", text: "Vika · foul" },
        { t: "p", text: "The ace on top is stronger than the middle." },
        { t: "cards", cards: ["Ad"], caption: "Top · ace high" },
        { t: "cards", cards: ["Tc", "9c"], caption: "Middle · queen high, weaker than the top" },
        { t: "cards", cards: ["Kh", "Kd", "7c", "4s"], caption: "Bottom · pair of kings" },
        { t: "h3", text: "How it should have been" },
        { t: "p", text: "Swap the ace and the nine." },
        { t: "cards", cards: ["9c"], caption: "Top · queen high" },
        { t: "cards", cards: ["Ad", "Tc"], caption: "Middle · ace high, stronger than the top" },
        {
          t: "p",
          text: "Top: Q-9-8-5-3. Middle: A-Q-10-8-5. Bottom: a pair of kings. The order holds: the hand is live, even if weak. A weak live hand beats a fouled one: at least it can win the top against an opponent.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "A check while you set.",
          text: "Before the board is revealed, run three scenarios in your head: the board pairs, three cards of one suit arrive, a [straight](/learn/glossary/straight) comes together. If in any of them the top could outrank the middle or the middle the bottom, rearrange your hands.",
        },
      ],
    },
    {
      id: "scoring",
      title: "Scoring",
      blocks: [
        { t: "p", text: "Points are counted separately between each pair of players. The more cards in a hand, the more a win in it is worth:" },
        {
          t: "table",
          head: ["For", "Points", "How it works"],
          rows: [
            ["Top hand", "1", "You win the top against an opponent: they pay you 1 point."],
            ["Middle hand", "2", "You win the middle: 2 points."],
            ["Bottom hand", "3", "You win the bottom: 3 points."],
            ["[Scoop](/learn/glossary/scoop)", "+3", "You win all three hands against one opponent: they pay another 3. In total 1 + 2 + 3 + 3 = 9 points."],
            ["Bonus", "per the table", "Added to the points for a hand you won with a strong hand."],
            ["Foul", "0 for you", "You collect nothing, but you pay opponents for the hands they win."],
          ],
        },
        {
          t: "p",
          text: "A scoop is winning all three hands against one opponent. Against several players, the bonus is counted against each one separately.",
        },
      ],
    },
    {
      id: "bonus",
      title: "Bonuses",
      blocks: [
        {
          t: "p",
          text: "A strong made hand earns bonus points, as long as it wins its row. The loser pays the winner the points for the row plus the bonus. The higher the row, the more the same hand is worth: making a flush with one card on top is much harder than with four at the bottom.",
        },
        {
          t: "table",
          head: ["Hand", "Top", "Middle", "Bottom"],
          rows: [
            ["[Two pair](/learn/glossary/two-pair)", "+1", "—", "—"],
            ["Three of a kind", "+2", "+1", "—"],
            ["Straight", "+3", "+2", "—"],
            ["Flush", "+3", "+2", "—"],
            ["[Full house](/learn/glossary/full-house)", "+4", "+3", "+2"],
            ["[Four of a kind](/learn/glossary/quads)", "+6", "+5", "+4"],
            ["[Straight flush](/learn/glossary/straight-flush)", "+12", "+10", "+8"],
          ],
        },
        {
          t: "p",
          text: "Example: the middle hand won with a flush: that's 2 points for the hand and 2 bonus points, so each loser pays 4. Bonus tables differ a little from game to game, so agree on one with your group before the first hand.",
        },
      ],
    },
    {
      id: "example",
      title: "A scoring example",
      blocks: [
        {
          t: "p",
          text: "Anna and Boris each set seven cards, then the dealer revealed the board. Both hands are live: for each, the bottom is stronger than the middle, and the middle is stronger than the top.",
        },
        {
          t: "cards",
          cards: ["Ks", "9h", "6h", "2c", "Jd"],
          caption: "**The board.** Flop K♠ 9♥ 6♥, turn 2♣, river J♦.",
        },
        { t: "h3", text: "Anna" },
        { t: "p", text: "A♣ · 9♠ 9♦ · K♦ K♣ 6♠ 5♣" },
        { t: "cards", cards: ["Ac"], caption: "Top · ace high" },
        { t: "cards", cards: [{ c: "9s", state: "win" }, { c: "9d", state: "win" }], caption: "Middle · three nines **+1**" },
        {
          t: "cards",
          cards: ["Kd", "Kc", { c: "6s", state: "dim" }, { c: "5c", state: "dim" }],
          caption: "Bottom · three kings (K♦ K♣ + K♠ J♦ 9♥)",
        },
        { t: "h3", text: "Boris" },
        { t: "p", text: "J♠ · A♠ K♥ · Q♠ 10♣ 8♦ 7♣" },
        { t: "cards", cards: [{ c: "Js", state: "win" }], caption: "Top · pair of jacks" },
        { t: "cards", cards: ["As", "Kh"], caption: "Middle · pair of kings, ace [kicker](/learn/glossary/kicker)" },
        {
          t: "cards",
          cards: [{ c: "Qs", state: "win" }, { c: "Tc", state: "win" }, { c: "8d", state: "dim" }, { c: "7c", state: "dim" }],
          caption: "Bottom · king-high straight (Q♠ 10♣ + K♠ J♦ 9♥)",
        },
        {
          t: "table",
          head: ["Hand", "Anna", "Boris", "Result"],
          rows: [
            ["Top", "Ace high", "Pair of jacks", "Boris +1"],
            ["Middle", "Three nines", "Pair of kings", "Anna +2, bonus for three of a kind +1"],
            ["Bottom", "Three kings", "King-high straight", "Boris +3, no bonus for a straight at the bottom"],
            ["Points", "3", "4", "No scoop: each player won some rows"],
            ["Total", "−1", "+1", "Anna pays Boris 1 point"],
          ],
        },
        {
          t: "p",
          text: "Anna won only the middle, Boris won the top and the bottom. The bonus for three of a kind almost evened the score: 3 points against 4. Notice that the bottom hand is worth as much as the top and middle together: losing it hurts the most. Had Anna won all three hands without bonuses, Boris would have paid her 1 + 2 + 3, plus 3 for the scoop: **9 points**.",
        },
      ],
    },
    {
      id: "ties",
      title: "Ties",
      blocks: [
        {
          t: "p",
          text: "If two players have rows of equal strength, the points for that row are **split evenly**; if they don't divide evenly, the extra point goes to the player with the highest card (suits break a complete tie). The other rows are counted as usual. Equal rows happen, for example, when both players play the board: the best five cards lie entirely on the table, and your own cards aren't part of the hand.",
        },
        {
          t: "p",
          text: "With the same hand, you look at the kicker first: the highest card that isn't part of the made hand itself. A pair of kings with an ace beats a pair of kings with a queen. A tie happens only if all five cards match.",
        },
      ],
    },
    {
      id: "tips",
      title: "Tips",
      blocks: [
        {
          t: "p",
          text: "**Keep the balance.** Don't stack everything strong into one hand. A monster at the bottom with a weak top and middle often earns less than three medium hands that each pick up a win.",
        },
        {
          t: "p",
          text: "**Think about the board in advance.** The five community cards play for all three hands at once. Pairs and suited cards in the middle and at the bottom benefit from the same board, so arrange them so the order holds whatever comes.",
        },
        {
          t: "p",
          text: "**Remember the Omaha rule.** At the bottom exactly two cards from your hand work. Two pairs or two suited cards in the bottom hand give you more options than four unconnected high cards.",
        },
        {
          t: "p",
          text: "**Chase bonuses selectively.** A full house in the middle is worth +3, but the chances of making one with two cards are small. Gambling for a bonus pays better when there are many opponents: each of them pays it.",
        },
        {
          t: "p",
          text: "**Avoid fouls.** A foul means zero for you and payments to everyone. Before you finish setting, check once more: bottom stronger than middle, middle stronger than top.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "How many people play?",
      a: "Up to six, though usually four or five: that way there are plenty of points in each hand, and the deck is more than enough.",
    },
    {
      q: "How does the one-card top hand play?",
      a: "Like one-card Hold'em: the best five are taken from your card and the five board cards. Your card can pair with the board: an ace on top and an ace on the table is already a pair of aces.",
    },
    {
      q: "Do I have to use exactly two cards from my hand at the bottom?",
      a: "Yes, exactly two from your hand and three from the board, as in Omaha. You can't play one of your own cards or the whole board in the bottom hand.",
    },
    {
      q: "What is a scoop?",
      a: "Winning all three hands against one opponent. They pay 1 + 2 + 3 points for the hands and another 3 bonus points, 9 in total, plus bonuses for strong hands.",
    },
    {
      q: "What happens if I set my hands out of order?",
      a: "That is a foul: you get zero for the hand, but you pay opponents for the hands they win against you.",
    },
    {
      q: "How does Taiwanese poker differ from OFC?",
      a: "OFC uses 13 cards in rows of 3, 5 and 5 and has no shared board. Taiwanese uses seven cards in rows of 1, 2 and 4, and a five-card board plays for all three hands.",
    },
    {
      q: "Where can I play online?",
      a: "It is a rare game: it is mostly played live, in private groups. A few club apps for home games support it.",
    },
  ],
  related: ["ofc", "omaha", "texas-holdem"],
  tile: {
    text: "Seven cards split into three hands: one card on top, two in the middle, four at the bottom. Bottom beats middle, middle beats top.",
    tone: "green",
    cards: ["Kd", "Kc", "6s", "5c"],
    abbr: "TW",
  },
  seo: {
    title: "Taiwanese poker rules: how to play",
    description:
      "Taiwanese poker rules: seven cards split into three hands, a shared board, fouls, scoring, scoops and the bonus table, with a worked example.",
  },
} satisfies LearnPage;

export default page;
