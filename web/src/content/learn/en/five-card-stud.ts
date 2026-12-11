// Frame OohYMC0_Fb (desktop) / ixZJjse-Fx (mobile). Keep the structure identical to ru/five-card-stud.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "five-card-stud",
  title: "Five Card Stud",
  h1: "Five Card Stud: the oldest stud game",
  level: "beginner",
  minutes: 12,
  updated: "2026-12-11",
  prereq: "You need to know the hand rankings",
  lead: "Every player gets five cards of their own: one face down and four face up. There are no community cards, and betting follows each new card. It is the oldest form of stud, played in Wild West saloons and in classic poker movies. You will hardly find it in a casino today, but the rules are worth knowing: every other stud game grew out of them.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "1+4", title: "Cards in hand", text: "One face down and four face up. No draws." },
            { value: "4", title: "Betting rounds", text: "After the second, third, fourth and fifth card." },
            { value: "↑", title: "Best hand acts first", text: "From third [street](/learn/glossary/street) on, the best board acts first." },
            {
              value: "FL",
              title: "Fixed limit",
              text: "The usual format: small bets on the early streets, big bets on the late ones.",
            },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Five Card Stud?",
      blocks: [
        {
          t: "p",
          text: "Stud is a family of games in which every player is dealt personal cards, some of them face up. There is no button with blinds and no board of community cards. In Five Card Stud your hand is exactly your five cards, with nothing to choose from. The hands are the usual ones, from high card to [royal flush](/learn/glossary/royal-flush).",
        },
        {
          t: "p",
          text: "From two to ten people can play: each one needs only five cards. Four of your five cards are visible to everyone, so you almost always know how strong an opponent's hand is. Only one of their cards is unknown: the hole card.",
        },
        {
          t: "grid",
          items: [
            { title: "1", text: "face down", cards: ["xx"] },
            { title: "2", text: "face up · 2nd street", cards: ["Kd"] },
            { title: "3", text: "face up · 3rd", cards: ["7c"] },
            { title: "4", text: "face up · 4th", cards: ["2h"] },
            { title: "5", text: "face up · 5th", cards: ["9s"] },
          ],
        },
        {
          t: "p",
          text: "This is what each player's hand looks like at the end of the hand: opponents see four cards out of five.",
        },
      ],
    },
    {
      id: "ante",
      title: "Ante and bring-in",
      blocks: [
        {
          t: "p",
          text: "Before the deal everyone posts an [ante](/learn/glossary/ante), a small forced contribution so that there is something in the pot to play for. Then each player gets one card face down and one card face up.",
        },
        {
          t: "p",
          text: "The player with the **lowest upcard** makes a forced first bet, the [bring-in](/learn/glossary/bring-in). It is smaller than a normal bet; instead of posting it, they may complete to the full small bet. Here the ace counts as a high card, so the lowest card is the deuce. If several upcards tie for lowest, the player with the lowest suit pays the bring-in: clubs, then diamonds, hearts and spades.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Rules vary.",
          text: "In old home games there was no bring-in: the player with the highest [upcard](/learn/glossary/upcard-downcard) bet first. Modern casinos almost always use a bring-in, as in Seven Card Stud.",
        },
      ],
    },
    {
      id: "street-2",
      title: "Second street",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "Streets here are counted by the number of cards in hand: everyone has two cards, so this is second street. The bring-in opens the betting, and then it goes clockwise: you can fold, call the bring-in, [complete](/learn/glossary/complete) (raise to the full small bet) or raise.",
        },
        {
          t: "pokerTable",
          street: "Second street",
          pot: "30",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "1,995", state: "active", cards: ["Ks", "Kd"] },
            { pos: 3, name: "Anna", stack: "1,995", cards: ["xx", "Ac"] },
            { pos: 4, name: "Boris", stack: "1,985", bet: "10", cards: ["xx", "3d"] },
            { pos: 5, name: "Vika", stack: "1,995", cards: ["xx", "8s"] },
          ],
          caption:
            "Limit 40/80, ante 5. Boris has the lowest upcard, the 3♦, and posts the bring-in of 10. You have a king in the hole to go with your king up.",
        },
        {
          t: "p",
          text: "After Boris, Vika acts next: she sits to his left. Vika simply calls the bring-in of 10. You complete to 40: a pair of kings on two cards is a very strong start. Anna calls 40, Boris folds, and Vika adds another 30. The pot is 150: antes of 20, Boris's bring-in of 10 and 40 each from you, Anna and Vika.",
        },
      ],
    },
    {
      id: "street-3",
      title: "Third street",
      badge: "Round 2",
      blocks: [
        {
          t: "p",
          text: "Everyone gets one more face-up card. From this street to the end, **the player with the best upcards acts first**: a pair beats any high card, and ties are broken by the next cards. There is no bring-in anymore, so the first player may check.",
        },
        {
          t: "pokerTable",
          street: "Third street",
          pot: "150",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "1,955", state: "active", cards: ["Ks", "Kd", "7c"] },
            { pos: 3, name: "Anna", stack: "1,955", cards: ["xx", "Ac", "Qh"] },
            { pos: 4, name: "Boris", stack: "1,985", state: "folded", cards: [] },
            { pos: 5, name: "Vika · acts first", stack: "1,955", state: "active", cards: ["xx", "8s", "8h"] },
          ],
          caption:
            "Vika shows a pair of eights, which beats Anna's ace-queen and your king-seven. Vika speaks first.",
        },
      ],
    },
    {
      id: "street-4-5",
      title: "Fourth and fifth streets",
      toc: "Fourth and fifth",
      badge: "Rounds 3–4",
      blocks: [
        {
          t: "p",
          text: "One more face-up card each, with a betting round after every one. On these streets the bets are **big**, twice the small ones. The upcards again decide who acts first, so the first player can change from street to street. The fifth card also comes face up, unlike Seven Card Stud, where the last card is dealt face down.",
        },
      ],
    },
    {
      id: "showdown",
      title: "Showdown",
      blocks: [
        {
          t: "p",
          text: "If more than one player is left after the last round, they turn over their hole cards. The player who made the last bet or raise shows first. The best hand takes the pot, and a tie splits it equally. If the pot can't be divided evenly, the odd chip goes to the winner sitting closest to the dealer's left.",
        },
        {
          t: "versus",
          sep: "vs",
          board: [],
          sides: [
            {
              cards: [
                { c: "Ks", state: "dim" },
                { c: "Kd", state: "dim" },
                { c: "7c", state: "dim" },
                { c: "2h", state: "dim" },
                { c: "9s", state: "dim" },
              ],
              title: "You · pair of kings",
              note: "",
            },
            {
              cards: [
                { c: "Ad", state: "win" },
                { c: "Ac", state: "win" },
                "Qh",
                "8d",
                "5s",
              ],
              title: "Anna · pair of aces",
              note: "",
              win: true,
            },
          ],
          caption:
            "The first card in each row is the hole card. Anna's ace was hiding in the hole: a pair of aces beats a pair of kings.",
        },
        {
          t: "p",
          text: "How the hand got to [showdown](/learn/glossary/showdown). On third street Vika bets 40, and you and Anna call: the pot is 270. On fourth street you get the 2♥, Anna the 8♦, Vika the 4♣. The pair of eights is still the best board, so Vika is first again and makes a big bet of 80, and you and Anna call: the pot is 510. On fifth street you get the 9♠, Anna the 5♠, Vika the J♥. Vika checks, you bet 80 with your pair of kings, Anna calls, and Vika folds her eights against two opponents who aren't afraid of her pair. The pot is 670, and Anna takes it.",
        },
        {
          t: "p",
          text: "Note that Anna showed only an ace on the board, and her single hole card made the pair. In Five Card Stud the whole mystery is your opponent's one hidden card.",
        },
      ],
    },
    {
      id: "limits",
      title: "Betting limits",
      blocks: [
        {
          t: "p",
          text: "Five Card Stud is most often played with **fixed bets**: the size of every bet and raise is known in advance. Historically there were also no-limit games, the kind you see in Westerns.",
        },
        {
          t: "table",
          head: ["Street", "Cards per player", "Who acts first", "Bet at 40/80"],
          rows: [
            ["Ante", "—", "—", "5"],
            ["2nd", "1 down + 1 up", "Lowest upcard, bring-in", "10 or 40"],
            ["3rd", "+1 up", "Best upcards", "40"],
            ["4th", "+1 up", "Best upcards", "80"],
            ["5th", "+1 up", "Best upcards", "80"],
          ],
        },
        {
          t: "p",
          text: "Usually one bet and up to three raises are allowed per round. When only two players are left, raising is often unlimited (except in tournaments). Many rule sets have an exception: if on third street a player's second upcard pairs their first, they may immediately make the big bet instead of the small one. Once someone does, the rest of that betting round is played at the big bet.",
        },
      ],
    },
    {
      id: "odds",
      title: "Hands and odds",
      blocks: [
        {
          t: "p",
          text: "You can't pick the best five out of seven here: you have exactly five cards. That is why strong hands are rare, and a hand is often won by a single pair or even a high card.",
        },
        {
          t: "table",
          head: ["Hand", "Chance in a five-card hand"],
          rows: [
            ["Royal flush", "≈ 0.00015%, about 1 in 650,000"],
            ["[Straight flush](/learn/glossary/straight-flush)", "≈ 0.0014%"],
            ["[Four of a kind](/learn/glossary/quads)", "≈ 0.024%, 1 in 4,165"],
            ["[Full house](/learn/glossary/full-house)", "≈ 0.14%"],
            ["[Flush](/learn/glossary/flush)", "≈ 0.2%"],
            ["[Straight](/learn/glossary/straight)", "≈ 0.39%"],
            ["Three of a kind", "≈ 2.1%"],
            ["[Two pair](/learn/glossary/two-pair)", "≈ 4.8%"],
            ["One pair", "≈ 42%"],
            ["High card", "≈ 50%"],
          ],
        },
        {
          t: "p",
          text: "Half of all hands are just a high card. In five-card hands a pair is already good, and two pair is often the best hand at the table.",
        },
      ],
    },
    {
      id: "strategy",
      title: "Beginner strategy",
      blocks: [
        {
          t: "p",
          text: "**Play pairs and high cards.** A good start is a pair on two cards, or a hole card higher than every opponent's upcards. Fold two small cards at once instead of spending a bring-in and small bets.",
        },
        {
          t: "p",
          text: "**Compare with the board.** The old rule: if your whole hand, hole card included, can't beat your opponent's board, fold. Chasing is expensive in Five Card Stud, and there are few cards left to improve.",
        },
        {
          t: "p",
          text: "**Watch the upcards.** Your king will pair less often if the other two kings are already showing on your opponents' boards or in the muck. The visible cards are the main source of information in this game.",
        },
        {
          t: "p",
          text: "**Don't take a strong board at face value.** An opponent with an ace up may have a second ace in the hole, or a deuce. Watch how they bet: confident raises on every street more often mean a pair.",
        },
      ],
    },
    {
      id: "history",
      title: "History",
      blocks: [
        {
          t: "p",
          text: "Five Card Stud appeared in America in the middle of the 19th century, by a popular account during the Civil War. For almost a hundred years it was the country's main poker game, played in saloons, on riverboats and in the army. That is where the image of the cowboy at the poker table in Westerns comes from.",
        },
        {
          t: "p",
          text: "The most famous hand in movie history is the finale of **The Cincinnati Kid** (1965). The young hotshot (Steve McQueen) makes a full house, aces full of tens, and loses to a straight flush held by the old master Lancey Howard. The hand is wildly improbable, but it is Five Card Stud.",
        },
        {
          t: "p",
          text: "Later Five Card Stud gradually gave way to Seven Card Stud: in the second half of the 20th century Seven Card Stud was the main game of American casinos and home games. Hold'em, meanwhile, became the game of the WSOP Main Event (played as no-limit Hold'em since 1971) and filled casino tables only in the 2000s, after the poker boom.",
        },
        {
          t: "p",
          text: "Five Card Stud didn't last long at the WSOP. From 1971 to 1974 there was a tournament in this game on the schedule, and every time it was won by **Bill Boyd**, which accounts for all four of his bracelets. In 1973 he was the only entrant in the $10,000 event. Boyd is considered one of the best Five Card Stud players in history and was inducted into the Poker Hall of Fame in 1981. Since 1975 the game hasn't been on the WSOP schedule.",
        },
        { t: "h3", text: "Why almost nobody plays it today" },
        {
          t: "p",
          text: "There is too much information. Four cards out of five are visible, and strong players quickly see who has the better hand. Weak hands are folded at once, pots are small, and hands are short and predictable. Hold'em and Seven Card Stud give more decisions, more bluffing and more action, so they pushed Five Card Stud out of casinos and tournaments. Today it lives on in home games, in dealer's choice (a format where players take turns picking the game for a hand or an orbit) and in old movies.",
        },
      ],
    },
    {
      id: "variants",
      title: "Variants",
      blocks: [
        {
          t: "p",
          text: "**Mexican stud**: all cards are dealt face down and the player chooses which one to turn up, so the single hole card changes every time. **Five Card Stud hi-lo**: the pot is split between the high and the low hands. **Lowball stud**: the lowest hand wins. Home games sometimes add wild cards, for example making the hole card wild.",
        },
        {
          t: "p",
          text: "The closest living relative is **Seven Card Stud**: the same upcards and bring-in, but seven cards and five betting rounds.",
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
      q: "How many people can play?",
      a: "From two to ten, but a full table runs short of cards: ten players need 50 cards plus four burn cards, one before each street: 54 in all, more than the 52-card deck holds. If the deck runs out, the last card is dealt face up in the middle of the table as a single community card that every remaining player uses as their fifth card.",
    },
    {
      q: "How is it different from Seven Card Stud?",
      a: "There are five cards instead of seven, and only one is face down. There are four betting rounds instead of five. You don't need to build a hand from the best five cards: all five cards are your hand.",
    },
    {
      q: "Who acts first if the upcards are equal?",
      a: "Usually the player closest to the dealer's left. Suits are compared only for the bring-in.",
    },
    {
      q: "Can you draw new cards, as in draw poker?",
      a: "No. There is no draw in stud: you play to the end with the cards you were dealt.",
    },
    {
      q: "Is Caribbean poker the same as stud?",
      a: "No. Caribbean Stud is a casino game against the dealer, not against other players. Five Card Stud only gave it its name.",
    },
    {
      q: "Why is the final hand in The Cincinnati Kid so unlikely?",
      a: "It is a movie: those two hands, aces full of tens against a straight flush, come up roughly once in 332 billion heads-up hands. But the scene shows well how a single hole card decides everything in Five Card Stud.",
    },
    {
      q: "Where should a beginner start: Five Card Stud or Seven Card Stud?",
      a: "Five Card Stud is easier to understand: fewer cards and fewer streets. But at a real table you are more likely to play Seven Card Stud: it is part of HORSE (a mixed format that rotates Hold'em, Omaha Hi-Lo, Razz, Seven Card Stud and Stud Hi-Lo) and is on the WSOP schedule.",
    },
    {
      q: "Why do other sources call the first round \"third street\"?",
      a: "By analogy with Seven Card Stud, where a player has three cards in the first round. We count streets by the number of cards in hand: two cards is second street, five is fifth.",
    },
  ],
  related: ["seven-card-stud", "razz", "stud-hi-lo"],
  tile: {
    text: "Five cards of your own, four of them face up. The oldest form of stud.",
    tone: "red",
    cards: ["xx", "Kd"],
    abbr: "5",
  },
  seo: {
    title: "Five Card Stud rules: how to play",
    description:
      "Five Card Stud rules: the ante and bring-in, four betting rounds, who acts first, showdown, hand odds and a simple beginner strategy.",
  },
} satisfies LearnPage;

export default page;
