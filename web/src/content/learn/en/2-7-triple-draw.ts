// Frame GCgS9oxwS_ (desktop) / iLGaAnCcX9 (mobile). Keep the structure identical to ru/2-7-triple-draw.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "2-7-triple-draw",
  title: "2-7 Triple Draw",
  h1: "2-7 Triple Draw: the poker game where the worst hand wins",
  level: "advanced",
  minutes: 15,
  updated: "2026-12-11",
  prereq: "You need to know the poker hand rankings",
  lead: "In 2-7 Triple Draw everything is the other way round: the pot goes to the weakest hand. Five cards face down, three draws, four betting rounds, and the goal is to make five small different cards with no [straight](/learn/glossary/straight) or [flush](/learn/glossary/flush). It is one of the games in the 8-Game mix and a separate event on the WSOP schedule.",
  sections: [
    {
      id: "quick",
      title: "The game in a minute",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "5", title: "Cards face down", text: "No community cards, and nobody sees your hand." },
            { value: "3", title: "Draws", text: "Three times you can discard as many cards as you like and take new ones." },
            { value: "7-5", title: "The best hand", text: "7-5-4-3-2 of different suits, known as \"the number one\"." },
            { value: "A", title: "The ace is always high", text: "Straights and flushes count against you." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is 2-7 Triple Draw?",
      blocks: [
        {
          t: "p",
          text: "This is [lowball](/learn/glossary/lowball), poker in reverse. The hands are the same as in hold'em, but the winner isn't the strongest hand but the weakest. A pair, a straight or a flush is bad here. The best thing to have is five different small cards that make nothing at all.",
        },
        {
          t: "p",
          text: "The name \"deuce-to-seven\" comes from the best hand: it contains a deuce and a seven. The ace counts only as a [high card](/learn/glossary/high-card), so A-2-3-4-5 is neither a straight nor a good hand, just \"ace high\". It is usually played six-handed, seven at most.",
        },
        {
          t: "p",
          text: "It's called **triple draw** because you draw three times. There is also **2-7 single draw**: one draw, two betting rounds and usually no limit, covered below.",
        },
      ],
    },
    {
      id: "blinds",
      title: "Blinds and the deal",
      blocks: [
        {
          t: "p",
          text: "The table mechanics are as in hold'em: a [button](/learn/glossary/button), and to its left the **small** and **big blind**. The dealer deals one card at a time around the table until everyone has five, all face down. The player to the left of the big [blind](/learn/glossary/blinds) acts first, and the blinds act last.",
        },
        {
          t: "pokerTable",
          street: "First round · limit 100/200",
          pot: "450",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "4,800", bet: "200", marker: "BB", state: "active", cards: ["Kh", "7s", "3d", "Kc", "2c"] },
            { pos: 2, name: "Anna", stack: "5,000", state: "folded", cards: [] },
            { pos: 3, name: "Vika", stack: "5,000", state: "folded", cards: [] },
            { pos: 4, name: "Boris", stack: "4,800", bet: "200", cards: ["xx", "xx", "xx", "xx", "xx"] },
            { pos: 5, name: "Gleb", stack: "5,000", marker: "D", state: "folded", cards: [] },
            { pos: 6, name: "Dasha", stack: "4,950", bet: "50", marker: "SB", state: "folded", cards: [] },
          ],
          caption:
            "Blinds 50/100. Anna and Vika folded, Boris raised to 200, Gleb on the button and Dasha in the small blind folded, and you called in the big blind. The pot is 450.",
        },
      ],
    },
    {
      id: "draws",
      title: "Draws and betting rounds",
      blocks: [
        {
          t: "p",
          text: "A hand is four betting rounds with three draws between them. At a draw each player in turn says how many cards they want to draw, from zero to five, discards that many face down and gets the same number of new ones. Keeping all five cards is called **standing pat**. Before each draw the dealer burns the top card of the deck, setting it aside face down without showing it, so that nobody knows in advance which card comes next.",
        },
      ],
    },
    {
      id: "round-1",
      title: "Before the first draw",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "Betting on the cards that were dealt. The bets are small. The player to the left of the big blind acts first.",
        },
      ],
    },
    {
      id: "draw-1",
      title: "The first draw",
      badge: "Draw 1 · Round 2",
      blocks: [
        {
          t: "p",
          text: "Everyone still in draws, starting with the first player to the left of the button, usually the small blind. The button draws last and sees how many cards the opponents took. Then comes a round of small bets, and from now on the player to the left of the button always acts first.",
        },
        {
          t: "cards",
          cards: [{ c: "Kh", state: "dim" }, "7s", "3d", { c: "Kc", state: "dim" }, "2c"],
          caption: "A pair of kings: you discard both. You keep 7-3-2.",
        },
        {
          t: "cards",
          cards: [{ c: "8d", state: "win" }, "7s", { c: "5h", state: "win" }, "3d", "2c"],
          caption:
            "You get the 8♦ and the 5♥. The made hand is 8-7-5-3-2, an eight. You took two cards. New cards are highlighted, dimmed ones are discarded.",
        },
      ],
    },
    {
      id: "draw-2",
      title: "The second draw",
      badge: "Draw 2 · Round 3",
      blocks: [
        {
          t: "p",
          text: "Another draw in the same order, then a betting round. From this round the bets are **big**, twice the small ones.",
        },
      ],
    },
    {
      id: "draw-3",
      title: "The third draw",
      badge: "Draw 3 · Round 4",
      blocks: [
        {
          t: "p",
          text: "The last chance to improve your hand. After it comes a final round of big bets and the [showdown](/learn/glossary/showdown). If everyone but one player folded earlier, that player takes the pot without showing.",
        },
      ],
    },
    {
      id: "limits",
      title: "Betting limits",
      blocks: [
        {
          t: "p",
          text: "Triple draw is almost always played with **fixed bets**. The structure is written as two numbers: the small bet and the big bet. The small blind is usually half the small bet and the big blind is the whole small bet.",
        },
        {
          t: "table",
          head: ["Round", "When", "Bet and raise", "At 100/200"],
          rows: [
            ["1", "After the deal, before the draws", "Small", "100"],
            ["2", "After the first draw", "Small", "100"],
            ["3", "After the second draw", "Big", "200"],
            ["4", "After the third draw", "Big", "200"],
          ],
        },
        {
          t: "p",
          text: "Usually one bet and three raises are allowed per round; when only two players are left, many rule sets allow unlimited raising.",
        },
      ],
    },
    {
      id: "better",
      title: "Which hand is better",
      blocks: [
        {
          t: "p",
          text: "First look at the **category** of the hand, and here everything is upside down. Any hand without a pair beats any pair, a pair beats [two pair](/learn/glossary/two-pair), and so on. A straight and a flush sit at the very bottom of the table with the other \"strong\" hands.",
        },
        {
          t: "table",
          head: ["Rank", "Category", "Example"],
          rows: [
            ["1, the best", "No pair, no straight, no flush", "7-5-4-3-2 of different suits"],
            ["2", "One pair", "2-2-5-6-8"],
            ["3", "Two pair", "3-3-2-2-7"],
            ["4", "Three of a kind", "2-2-2-4-5"],
            ["5", "Straight", "2-3-4-5-6, even the smallest one"],
            ["6", "Flush", "Five cards of the same suit"],
            ["7–9", "[Full house](/learn/glossary/full-house), [four of a kind](/learn/glossary/quads), [straight flush](/learn/glossary/straight-flush)", "The worst hands in the game"],
          ],
        },
        {
          t: "p",
          text: "Almost every hand is decided in the first row of the table. The best hands without a pair in order are **7-5-4-3-2**, then 7-6-4-3-2, 7-6-5-3-2 and 7-6-5-4-2. The hand 7-6-5-4-3 is already a straight. Next come the eights, the best of which is 8-5-4-3-2.",
        },
        {
          t: "p",
          text: "**No deuce, no seven.** A hand with a seven on top can be made only from five different cards from the deuce to the seven. If you have no deuce, what is left is 3-4-5-6-7, and that is a straight. That is why the deuce is the most valuable card in the game.",
        },
      ],
    },
    {
      id: "compare",
      title: "How to compare hands",
      blocks: [
        {
          t: "p",
          text: "If neither hand has a pair, compare the **highest cards**: the lower one wins. If the highest cards are equal, look at the second, then the third, and so on to the last. A hand is named by its two highest cards: \"seven-five\", \"eight-six\".",
        },
        { t: "p", text: "**Example 1. The second card decides**" },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: [
                { c: "8s", state: "win" },
                { c: "6d", state: "win" },
                { c: "4c", state: "win" },
                { c: "3h", state: "win" },
                { c: "2s", state: "win" },
              ],
              title: "You",
              note: "eight-six · Win",
              win: true,
            },
            { cards: ["8d", "7c", "4s", "3d", "2c"], title: "Boris", note: "eight-seven · Loss" },
          ],
          caption: "The highest cards are equal: eights. Then a six against a seven: the six is lower, so your hand is better.",
        },
        { t: "p", text: "**Example 2. A flush is a trap**" },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            { cards: ["7h", "5h", "4h", "3h", "2h"], title: "Anna", note: "flush · Loss" },
            {
              cards: [
                { c: "Ks", state: "win" },
                { c: "Qd", state: "win" },
                { c: "Jc", state: "win" },
                { c: "9h", state: "win" },
                { c: "8s", state: "win" },
              ],
              title: "Gleb",
              note: "king high · Win",
              win: true,
            },
          ],
          caption:
            "Anna has the perfect ranks, but all five cards are hearts. A flush loses to any hand without a pair, straight or flush, so even K-Q-J-9-8 beats it.",
        },
        { t: "p", text: "**Example 3. The ace is a high card**" },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            { cards: ["As", "5d", "4c", "3h", "2s"], title: "Vika", note: "ace high · Loss" },
            {
              cards: [
                { c: "9d", state: "win" },
                { c: "8c", state: "win" },
                { c: "6s", state: "win" },
                { c: "4h", state: "win" },
                { c: "3d", state: "win" },
              ],
              title: "Dasha",
              note: "nine-eight · Win",
              win: true,
            },
          ],
          caption:
            "In this game A-5-4-3-2 isn't a straight but a hand with an ace on top. The ace is higher than a nine, so Dasha wins.",
        },
        { t: "p", text: "**Example 4. Pair against pair**" },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: [
                { c: "3s", state: "win" },
                { c: "3h", state: "win" },
                { c: "Kc", state: "win" },
                { c: "8d", state: "win" },
                { c: "4s", state: "win" },
              ],
              title: "You",
              note: "pair of threes · Win",
              win: true,
            },
            { cards: ["5c", "5d", "7h", "4c", "2d"], title: "Boris", note: "pair of fives · Loss" },
          ],
          caption: "When both players have pairs, the lower pair is better. The other cards matter only if the pairs are equal.",
        },
      ],
    },
    {
      id: "showdown",
      title: "Showdown",
      blocks: [
        {
          t: "p",
          text: "After the last betting round the remaining players show their cards. The player who made the last bet or raise shows first; if everyone checked, the first player to the left of the button. The lowest hand takes the pot.",
        },
        {
          t: "p",
          text: "Suits are never compared. If the hands match in all five ranks, for example both players have 8-6-4-3-2, the pot is split equally.",
        },
      ],
    },
    {
      id: "starting",
      title: "Starting hands",
      blocks: [
        {
          t: "p",
          text: "Judge a hand by **how many cards you need to draw**, not by what it makes right now. Four good cards means one card to draw and three tries to catch it. The key is the deuce and cards no higher than an eight.",
        },
        {
          t: "grid",
          items: [
            { title: "Strong", cards: ["7s", "4d", "3c", "2h"], text: "Four cards to a seven with a deuce: you draw one." },
            {
              title: "Playable",
              cards: ["7c", "3h", "2s"],
              text: "Three cards to a seven or an eight with a deuce: you draw two, better in [position](/learn/glossary/position) (when you act and draw after your opponents).",
            },
            {
              title: "Careful",
              cards: ["6d", "5c", "4s", "3h"],
              text: "Connected cards without a deuce: many chances to make a straight instead of a low hand.",
            },
          ],
        },
      ],
    },
    {
      id: "strategy",
      title: "Beginner strategy",
      blocks: [
        {
          t: "p",
          text: "**Draw fewer cards than your opponent.** The player drawing one card is almost always ahead of the one drawing two or three. The number of cards your opponent took is the main information in the hand.",
        },
        {
          t: "p",
          text: "**Value position.** On the button you draw last and know how many cards everyone else took. Out of position, play tighter.",
        },
        {
          t: "p",
          text: "**Don't cling to a bad made hand.** With 10-7-5-3-2 it is often better to throw away the ten and draw one card to a seven or an eight than to stand pat.",
        },
        {
          t: "p",
          text: "**Be careful with straight draws.** The hand 6-5-4-3 only looks great. A deuce turns it into the straight 6-5-4-3-2, a seven into the straight 7-6-5-4-3, and any card from three to six makes a pair. Only an eight gives a good hand (8-6-5-4-3), and with a nine or higher the hand is weak. So this draw is worse than 7-4-3-2 or 8-5-3-2.",
        },
        {
          t: "p",
          text: "**Break a made hand on the last draw only for a reason.** To \"break\" a hand is to throw a card out of it and draw to a better one. Do it only if your hand has most likely already lost: for example you have a rough nine (the second card close to the top card, as in 9-8-6-4-2; a \"smooth\" hand has a small second card, as in 9-5-4-3-2), and your opponent stands pat before the last draw and bets confidently. If the opponent is still drawing too, it is usually better to keep the made hand.",
        },
        {
          t: "p",
          text: "**Keep track of your own cards.** If you threw away two sixes, there are fewer sixes in the deck for you. Drawing to a hand whose needed cards have already been discarded isn't profitable.",
        },
        {
          t: "p",
          text: "**Pat bluffs (snowing).** Sometimes a player draws no cards with a bad hand, pretending to hold a made seven. This is called a **snow**. This is an experienced player's trick; for a beginner it is more important to know it exists and not to fold every time an opponent stands pat.",
        },
      ],
    },
    {
      id: "top-10",
      title: "The top 10 hands",
      blocks: [
        {
          t: "p",
          text: "Hands without a pair are compared from the highest card down, then by the next one. So any seven beats any eight, and among eights you look at the second card first.",
        },
        {
          t: "table",
          head: ["Rank", "Hand", "What it is called"],
          rows: [
            ["1", "7-5-4-3-2", "\"The number one\", the best hand in the game"],
            ["2", "7-6-4-3-2", "The best of the 7-6 hands"],
            ["3", "7-6-5-3-2", "—"],
            ["4", "7-6-5-4-2", "The roughest seven"],
            ["5", "8-5-4-3-2", "The best and smoothest eight"],
            ["6", "8-6-4-3-2", "A smooth eight"],
            ["7", "8-6-5-3-2", "—"],
            ["8", "8-6-5-4-2", "—"],
            ["9", "8-6-5-4-3", "The only one in the top ten without a deuce, but not a straight"],
            ["10", "8-7-4-3-2", "The best of the rough eights"],
          ],
        },
        {
          t: "p",
          text: "**Smooth and rough.** If the second card is small (8-5, 8-6), the hand is \"smooth\"; if the second card is close to the top card (8-7, 7-6-5-4), it is \"rough\". A rough eight loses to any smooth one, so standing pat with 8-7 is more dangerous than with 8-5.",
        },
      ],
    },
    {
      id: "position",
      title: "Playing by position",
      blocks: [
        {
          t: "p",
          text: "**Early positions** are the first seats to the left of the big blind. Many opponents still act after you, and you will draw before them. Open only made hands (an eight or better) and **one-card draws** (four good cards to a seven or an eight, such as 7-4-3-2 or 8-5-3-2).",
        },
        {
          t: "p",
          text: "**Late positions** are the cutoff (the seat to the right of the button) and the button. Here you can play wider: add **two-card draws**: three cards eight or lower, always including a deuce, such as 7-3-2 or 8-4-2.",
        },
        {
          t: "p",
          text: "**Raise, don't call.** If you play from position, raise. A raise often leaves you heads-up with a blind, and you run the hand. A call invites more players into the pot, and against two or three opponents a two-card draw quickly loses value.",
        },
        {
          t: "p",
          text: "**Your cards are blockers.** Every small card you hold is a card your opponents don't have. Deuces, threes and sevens in your hand, even an extra pair of deuces that you will discard, make their sevens and smooth eights less likely: with 2-2 in your hand only two deuces are left for everyone else.",
        },
        { t: "p", text: "**Example. What to open and from where**" },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: ["8s", "5d", "3c", "2h", { c: "Kd", state: "dim" }],
              title: "Hand 1",
              note: "one-card draw · Raise from anywhere",
            },
            {
              cards: ["7c", "4h", "2d", { c: "Qs", state: "dim" }, { c: "Tc", state: "dim" }],
              title: "Hand 2",
              note: "two-card draw · Raise from the button",
            },
          ],
          caption:
            "8-5-3-2 is four cards to a smooth eight, and you draw one, discarding the K♦: raise from any seat. 7-4-2 is a two-card draw to a seven with a deuce: fold from early position, but from the button, when everyone before you has folded, raise. Just calling is the worst option: it lets the blinds in cheaply.",
        },
      ],
    },
    {
      id: "history",
      title: "History",
      blocks: [
        {
          t: "p",
          text: "Professionals have long known 2-7 lowball from **single draw**: the no-limit version with one draw is also called **Kansas City lowball**. An event in it has been held at the WSOP almost every year since 1973. \"Kansas City lowball\" refers only to single draw, not to triple draw.",
        },
        {
          t: "p",
          text: "The WSOP first awarded a limit **2-7 Triple Draw** bracelet in 2004: the $1,000 event was won by Farzad Bonyadi. Today the series schedule has a $1,500 event and a $10,000 championship, held since 2014, won by Phil Ivey (2024), Alex Wilkinson (2025) and Koji Fujimoto (2026).",
        },
      ],
    },
    {
      id: "where",
      title: "Where it is played",
      blocks: [
        {
          t: "p",
          text: "**WSOP.** The World Series schedule includes 2-7 Triple Draw events, among them a $10,000 world championship, and a championship in **2-7 single draw**, the no-limit version with one draw.",
        },
        {
          t: "p",
          text: "**Mixed games.** Triple draw is one of the eight games of the **8-Game** mix, along with limit hold'em, Omaha hi-lo, Razz, stud, stud hi-lo, no-limit hold'em and pot-limit Omaha. It is also a frequent pick in dealer's choice.",
        },
        {
          t: "p",
          text: "**Online.** 2-7 Triple Draw tables can be found in the mixed games section of the big poker rooms.",
        },
        {
          t: "p",
          text: "**2-7 single draw** works differently: five cards, a betting round, one draw and a final round. The bets are almost always no-limit, so one lucky draw can decide a whole stack. The hand rankings are the same.",
        },
      ],
    },
    {
      id: "quiz",
      title: "Test yourself",
      blocks: [
        { t: "quizBanner" },
      ],
    },
  ],
  faq: [
    {
      q: "Why is the ace a high card here?",
      a: "That is how 2-7 lowball works: the ace is always the highest card, as at the top of a straight in hold'em. So A-2-3-4-5 is neither a straight nor a good hand. In A-5 lowball and Razz the rule is the opposite: there the ace is low.",
    },
    {
      q: "Do straights and flushes really count?",
      a: "Yes. 2-3-4-5-6 is a straight and five cards of the same suit are a flush, and both hands lose to any hand without a pair, straight or flush. Check the suits before the showdown.",
    },
    {
      q: "Do you have to draw?",
      a: "No. You can stand pat and keep all five cards. You decide again at every draw.",
    },
    {
      q: "What if the deck runs out of cards?",
      a: "For six players, 52 cards may not be enough for three draws. Then the dealer shuffles the cards discarded earlier and deals from them. The cards thrown away by the player who is drawing right now don't go into that pile, so they won't get their own cards back. The dealer [burns a card](/learn/glossary/burn-card) before each draw, and in most rooms the burn cards stay out of the reshuffle too.",
    },
    { q: "How many players can sit at the table?", a: "Usually up to six, seven at most." },
    {
      q: "How is triple draw different from single draw?",
      a: "Triple draw has three draws, four betting rounds and fixed bets. Single draw has one draw, two rounds and usually no limit. The hand rankings are the same.",
    },
    {
      q: "What does \"the number one\" mean?",
      a: "It is the name of the best hand in the game, 7-5-4-3-2 of different suits. Nothing in 2-7 is better. Some players call it a [wheel](/learn/glossary/wheel) too, but a wheel usually means A-2-3-4-5 in games where the ace is low.",
    },
  ],
  related: ["2-7-single-draw", "badugi", "razz"],
  tile: {
    name: "2-7 Triple Draw",
    text: "Lowball: the weakest hand wins. Five cards face down, three draws, and the goal is 7-5-4-3-2.",
    tone: "violet",
    cards: ["7s", "4d", "3c", "2h"],
    abbr: "2-7",
  },
  seo: {
    title: "2-7 Triple Draw rules: how to play",
    description:
      "2-7 Triple Draw rules: five cards, three draws and four betting rounds. Which hand is best in deuce-to-seven lowball, how to compare hands, what to play.",
  },
} satisfies LearnPage;

export default page;
