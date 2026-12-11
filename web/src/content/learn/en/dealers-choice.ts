// Frame skwmu0gIZY (desktop) / BpwDcwNAby (mobile). Keep the structure identical to ru/dealers-choice.ts.
import type { LearnPage } from "../types";

const HEAD = ["Game", "Betting", "Who takes the pot", ""];
const RULES = (slug: string) => `[Rules →](/learn/${slug})`;

const page = {
  slug: "dealers-choice",
  title: "Dealer's Choice",
  h1: "Dealer's Choice: the button picks the game",
  level: "advanced",
  minutes: 13,
  updated: "2026-12-11",
  prereq: "It helps to know HORSE and 8-Game",
  lead: "Dealer's Choice is the freest of the poker mixes. There is no preset order of games: the player on the [button](/learn/glossary/button) names what the table plays for the next orbit. Today it might be [pot-limit](/learn/glossary/nl-pl-fl) Omaha, on the next orbit razz, and one orbit after that Badeucy (a draw game where the pot is split between the best badugi hand and the best 2-7 low hand), which half the table knows only by hearsay.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "20+", title: "Games on the list", text: "20 variants at the [WSOP](/learn/glossary/wsop) since 2016, and 21 in 2026." },
            { value: "D", title: "The button picks", text: "The player with the dealer button, not the casino dealer." },
            { value: "1", title: "One orbit per game", text: "The chosen game is played for one orbit, then the next player picks." },
            { value: "2014", title: "WSOP bracelet", text: "$1,500 since 2014, the $10,000 Championship since 2015." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Dealer's Choice?",
      blocks: [
        {
          t: "p",
          text: "The name comes from home games: there the cards are dealt in turn, and whoever deals also decides what to play. In casinos and tournaments a professional dealer deals, so the right to choose passed to the player on the **button**, the marker for the nominal dealer, which moves one seat clockwise every hand.",
        },
        {
          t: "p",
          text: "The main difference from [HORSE](/learn/horse), [8-Game](/learn/8-game) or [Big Bet Mix](/learn/big-bet-mix): there the games come in a known order, while here the order depends on the people at the table. You can pick games in any sequence, and the same one several times in a row.",
        },
        {
          t: "p",
          text: "At home, anything goes in dealer's choice, even variants with wild cards that stand in for any other card. At tournaments the list is closed: you can only pick a game from the approved list. What follows is about that list, the WSOP one.",
        },
      ],
    },
    {
      id: "choice",
      title: "How the choice works",
      blocks: [
        {
          t: "grid",
          items: [
            {
              value: "1",
              title: "The button names the game",
              text: "Before the first hand of the orbit, the player on the button announces the game along with its structure: for example, \"pot-limit Omaha hi-lo\".",
            },
            {
              value: "2",
              title: "The table plays an orbit",
              text: "The chosen game is dealt for one orbit, until the button has gone around everyone. Everyone gets to sit in every position.",
            },
            { value: "3", title: "The choice moves on", text: "The button reaches the next player, and now it's their turn to name the game." },
          ],
        },
        {
          t: "p",
          text: "Here is how six orbits in a row might go at a six-handed table. Everyone picks what they like and doesn't have to follow anyone else's line.",
        },
        {
          t: "steps",
          items: [
            { title: "Anna · Pot-Limit Omaha", text: "PL" },
            { title: "Boris · Badugi", text: "limit" },
            { title: "Vera · Razz", text: "limit" },
            { title: "Gleb · 2-7 Single Draw", text: "NL" },
            { title: "Dina · Stud Hi-Lo", text: "limit" },
            { title: "Egor · Pot-Limit Omaha", text: "PL, again" },
          ],
        },
        { t: "p", text: "↻ Each card is one orbit. A game can be repeated; nobody sets the order" },
        {
          t: "callout",
          tone: "tip",
          title: "What if stud is picked?",
          text: "In [Seven Card Stud](/learn/seven-card-stud), [razz](/learn/razz) and stud hi-lo the button isn't needed: the [upcards](/learn/glossary/upcard-downcard) set the order of action, and instead of [blinds](/learn/glossary/blinds) you pay an [ante](/learn/glossary/ante) and a [bring-in](/learn/glossary/bring-in). That is why stud is usually played for a fixed number of hands, one per player at the table, after which the right to choose passes to the next player. The exact rule for stud games is in the tournament rules.",
        },
      ],
    },
    {
      id: "wsop-games",
      title: "WSOP games",
      blocks: [
        {
          t: "p",
          text: "Since 2016, Dealer's Choice events at the WSOP have run with the same list of 20 games. In 2026 there were already 21 to choose from: reports mentioned, for example, pot-limit five-card double draw for the high hand (five cards and two draws). The full list for each year is in the event description.",
        },
        { t: "h3", text: "Hold'em · 3 games" },
        {
          t: "table",
          head: HEAD,
          rows: [
            ["No-Limit Hold'em", "NL", "High hand", RULES("texas-holdem")],
            ["Pot-Limit Hold'em", "PL", "High hand", RULES("texas-holdem")],
            ["Limit Hold'em", "Limit", "High hand", RULES("texas-holdem")],
          ],
        },
        { t: "h3", text: "Omaha · 5 games" },
        {
          t: "table",
          head: HEAD,
          rows: [
            ["Pot-Limit Omaha", "PL", "High hand", RULES("omaha")],
            ["Pot-Limit Omaha Hi-Lo", "PL", "Split: high and low (eight or better)", RULES("omaha-hi-lo")],
            ["Limit Omaha", "Limit", "High hand", RULES("omaha")],
            ["Limit Omaha Hi-Lo", "Limit", "Split: high and low (eight or better)", RULES("omaha-hi-lo")],
            ["Big O", "PL", "Split; five cards in hand", RULES("big-o")],
          ],
        },
        { t: "h3", text: "Stud · 4 games" },
        {
          t: "table",
          head: HEAD,
          rows: [
            ["Seven Card Stud", "Limit", "High hand", RULES("seven-card-stud")],
            ["Razz", "Limit", "Low hand (A-5)", RULES("razz")],
            ["Stud Hi-Lo (eight or better)", "Limit", "Split; the low must be eight or better", RULES("stud-hi-lo")],
            ["Stud Hi-Lo no qualifier", "Limit", "Split: any low hand", RULES("stud-hi-lo")],
          ],
        },
        { t: "h3", text: "Single-draw games · 2 games" },
        {
          t: "table",
          head: HEAD,
          rows: [
            ["No-Limit Five Card Draw", "NL", "High hand", ""],
            ["No-Limit 2-7 Single Draw", "NL", "Low hand (2-7)", RULES("2-7-single-draw")],
          ],
        },
        { t: "h3", text: "Triple draw · 6 games" },
        {
          t: "table",
          head: HEAD,
          rows: [
            ["2-7 Triple Draw", "Limit", "Low hand (2-7)", RULES("2-7-triple-draw")],
            ["Pot-Limit 2-7 Triple Draw", "PL", "Low hand (2-7)", RULES("2-7-triple-draw")],
            ["A-5 Triple Draw", "Limit", "Low hand (A-5)", ""],
            ["Badugi", "Limit", "Best badugi hand", RULES("badugi")],
            ["Badeucy", "Limit", "Split: badugi and 2-7 low", ""],
            ["Badacey", "Limit", "Split: badugi and A-5 low", ""],
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Two \"low\" rankings.",
          text: "In A-5 (razz, A-5 triple draw, Badacey) the ace is the lowest card, and [straights](/learn/glossary/straight) and [flushes](/learn/glossary/flush) don't hurt: the best hand is 5-4-3-2-A. In 2-7 the ace is always high, and straights and flushes count against you: the best hand is 7-5-4-3-2 in mixed suits. A **qualifier** in hi-lo is the condition without which there is no low hand: \"eight or better\" means five different cards, eight or lower.",
        },
      ],
    },
    {
      id: "structure",
      title: "Betting structure",
      blocks: [
        {
          t: "p",
          text: "Nobody picks the structure separately: it is part of the game's name. Say \"pot-limit hold'em\" and the bet is no more than the pot; \"limit hold'em\" means fixed bets. That is why hold'em appears on the list three times and Omaha five times.",
        },
        {
          t: "table",
          head: ["Structure", "How you bet", "Games on the list"],
          rows: [
            [
              "Limit · 12 games",
              "Fixed bets: a small bet on the early [streets](/learn/glossary/street), twice as big on the later ones",
              "Limit hold'em, both limit Omahas, all four stud games, 2-7 and A-5 triple draw, Badugi, Badeucy, Badacey",
            ],
            ["Pot-limit · 5 games", "A bet of no more than the pot, counting your call", "Pot-limit hold'em, PLO, PLO hi-lo, Big O, pot-limit 2-7 triple draw"],
            ["No-limit · 3 games", "A bet of up to your whole stack", "No-limit hold'em, Five Card Draw, 2-7 single draw"],
          ],
        },
        {
          t: "p",
          text: "In a tournament, each group of games has its own numbers in the level structure: blinds for hold'em, Omaha and draw games, the ante and bring-in (the forced bet of the lowest upcard) for stud games, the sizes of the small and big bet for limit games. All of them rise with the level.",
        },
      ],
    },
    {
      id: "example",
      title: "A sample hand",
      blocks: [
        {
          t: "p",
          text: "Six players, blinds 100/200, everyone has 10,000. You are on the button, and it's your pick. You have noticed that the player in the big blind gets confused in low-hand games, and you name **no-limit 2-7 single draw**.",
        },
        {
          t: "p",
          text: "Everyone is dealt five hidden cards. The three players before you fold, you raise to 600, the small blind folds, the big blind calls: the pot is 600 + 600 + 100 = 1,300. At the draw your opponent draws one; you stand pat with a [made hand](/learn/glossary/made-hand). After the draw the opponent checks, you bet 1,000, they call. The pot is 3,300: [showdown](/learn/glossary/showdown).",
        },
        {
          t: "pokerTable",
          street: "Showdown",
          pot: "3,300",
          board: [],
          seats: [
            {
              pos: 1,
              name: "You",
              stack: "11,700",
              marker: "D",
              state: "winner",
              cards: [{ c: "7s", state: "win" }, { c: "6d", state: "win" }, { c: "4c", state: "win" }, { c: "3h", state: "win" }, { c: "2s", state: "win" }],
            },
            { pos: 2, name: "Player 2", stack: "9,900", marker: "SB", state: "folded", cards: [] },
            {
              pos: 3,
              name: "Opponent",
              stack: "8,400",
              marker: "BB",
              cards: [{ c: "8d", state: "dim" }, { c: "5c", state: "dim" }, { c: "4h", state: "dim" }, { c: "3s", state: "dim" }, { c: "2d", state: "dim" }],
            },
            { pos: 4, name: "Player 4", stack: "10,000", state: "folded", cards: [] },
            { pos: 5, name: "Player 5", stack: "10,000", state: "folded", cards: [] },
            { pos: 6, name: "Player 6", stack: "10,000", state: "folded", cards: [] },
          ],
          caption: "There are no community cards in draw games: each player has only their own five. You take the 3,300 pot: you put in 1,600, a net win of +1,700, and your stack is 11,700.",
        },
        {
          t: "callout",
          tone: "note",
          title: "Why you won.",
          text: "In 2-7, hands are compared from the highest card down, and the lower hand wins. You have 7-6-4-3-2, the opponent 8-5-4-3-2: a seven is lower than an eight, so there is no need to look further. Neither hand has a pair, straight or flush; otherwise it would lose to any clean hand.",
        },
        {
          t: "callout",
          tone: "note",
          title: "What the choice has to do with it.",
          text: "You named a no-limit game in which you are stronger than your opponent, and their mistake cost them a good part of their stack, not just one bet. That is the point of dealer's choice: every few minutes you get to choose the battlefield.",
        },
      ],
    },
    {
      id: "etiquette",
      title: "Etiquette",
      blocks: [
        {
          t: "p",
          text: "There is no separate code of conduct for Dealer's Choice, but clear habits have formed at the tables. They save time and spare you arguments.",
        },
        {
          t: "grid",
          items: [
            { value: "1", title: "Decide quickly", text: "Think over your choice while the previous orbit is on. A pause at every button slows the whole table." },
            {
              value: "2",
              title: "Name it in full",
              text: "The game plus the structure: \"limit Omaha hi-lo\", not just \"Omaha\". That way nobody mixes up the rules.",
            },
            { value: "3", title: "Only from the list", text: "At a tournament the game must be on the list. Keep your own variants for a home game." },
            { value: "4", title: "Don't change your mind", text: "Once the cards are out, the choice is final. If you made a mistake, wait for the next button." },
            {
              value: "5",
              title: "No commentary",
              text: "Don't argue with someone else's choice or tell your neighbor their game is \"boring\". It's their right.",
            },
            { value: "6", title: "In doubt, ask", text: "Check the rules with the dealer before the deal, not in the middle of a pot." },
          ],
        },
      ],
    },
    {
      id: "strategy",
      title: "Strategy",
      blocks: [
        { t: "p", text: "In mixes with a fixed order you play what comes up. In Dealer's Choice you have a lever: your own orbit. Use it." },
        {
          t: "grid",
          items: [
            {
              value: "1",
              title: "Know your games",
              text: "Be honest about where you are strong and where you are at sea. On your button, pick one of your strong games.",
            },
            {
              value: "2",
              title: "Look for opponents' weak games",
              text: "Some don't like stud, some get tangled in badugi. Pick the game in which the deepest-stacked opponent makes mistakes.",
            },
            {
              value: "3",
              title: "Stay away from sharks",
              text: "A \"shark\" is a strong player. In their favorite game, which they picked themselves, play fewer hands.",
            },
            {
              value: "4",
              title: "Watch your stack",
              text: "With a short stack no-limit suits you better: you can double up in one hand. With a big stack a limit game protects it from sharp swings.",
            },
            {
              value: "5",
              title: "Read other people's choices",
              text: "What a player names on their button is what they consider their strong game. Remember it.",
            },
            {
              value: "6",
              title: "Lie low in other players' orbits",
              text: "In an unfamiliar game picked by someone else, fold marginal hands. The orbit will be over soon.",
            },
          ],
        },
      ],
    },
    {
      id: "history",
      title: "History at the WSOP",
      blocks: [
        {
          t: "p",
          text: "At the World Series of Poker (WSOP), Dealer's Choice became a bracelet event (a bracelet is the series' top trophy) in 2014: a $1,500 Dealer's Choice at six-handed tables, 419 entrants, 16 games to choose from. The first champion was Robert Mizrachi. In 2015 the $10,000 Dealer's Choice Championship was added, and from 2016, according to PokerListings, the list grew to 20 games.",
        },
        { t: "h3", text: "$10,000 Dealer's Choice Championship" },
        {
          t: "table",
          head: ["Year", "Winner", "Entrants", "Prize"],
          rows: [
            ["2015", "Quinn Do, the first champion", "108", "$319,792"],
            ["2016", "Jean Gaspard", "118", "$306,621"],
            ["2017", "John Racener", "102", "$273,962"],
            ["2018, 2019, 2021", "Adam Friedman, three titles in a row (there was no live series in 2020)", "111 · 122 · 93", "$293,275 · $312,417 · $248,350"],
            ["2022", "Ben Diebold", "123", "$299,488"],
            ["2023", "Chad Eveslage", "130", "$311,428"],
            ["2024", "Robert Mizrachi, his second Dealer's Choice win", "141 (per PokerNews)", "$333,045"],
            ["2025", "Ryan Hoenig", "152", "$354,444"],
            ["2026", "Bryce Yockey, his third career bracelet", "163", "$371,664"],
          ],
        },
        { t: "h3", text: "$1,500 Dealer's Choice: key milestones" },
        {
          t: "table",
          head: ["Year", "What happened"],
          rows: [
            ["2014", "The first event: Robert Mizrachi beat 418 opponents and won $147,092."],
            ["2023", "Chad Eveslage won both the $1,500 and the $10,000 versions in one summer."],
            ["2025", "Benny Glaser of the United Kingdom won in a field of 597 entrants."],
            ["2026", "A record 656 entrants and 21 games to choose from. Jeff Madsen took his fifth bracelet and $161,057."],
          ],
        },
        {
          t: "p",
          text: "Data is from PokerNews and PokerListings reports. The 2024 entrant count is from the final PokerNews report; some sources give 124, but that was the number of Day 1 entries.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Does the dealer pick the game?",
      a: "No, despite the name. In casinos and tournaments the dealer only deals, and the game is named by the player on the button. The name is left over from home games, where the dealer picked the game.",
    },
    {
      q: "Can the same game be picked twice in a row?",
      a: "Yes. Nothing limits the order: if three players in a row name pot-limit Omaha, the table plays pot-limit Omaha for three orbits.",
    },
    {
      q: "How long does a chosen game last?",
      a: "Usually one orbit of the button. In stud games, where the button isn't needed, it is a fixed number of hands, usually one per player. The exact rule is in the tournament rules.",
    },
    {
      q: "How is the betting structure chosen?",
      a: "It is part of the game's name: no-limit hold'em, pot-limit hold'em and limit hold'em are three different games on the list. The blind, ante and limit figures come from the tournament's level table.",
    },
    {
      q: "What if I don't know half the games?",
      a: "Before a tournament, learn at least the rules and hand rankings of every game on the list. At the table, in unfamiliar games play only strong hands, and on your own button pick what you know best.",
    },
    {
      q: "How does Dealer's Choice differ from 8-Game?",
      a: "In 8-Game, eight games come in a known order. In Dealer's Choice the list is bigger (20 or more games), and the players decide the order, so some games may never come up at all.",
    },
    {
      q: "Where can I play Dealer's Choice?",
      a: "The WSOP has $1,500 and $10,000 events. Dealer's Choice cash tables are found in Las Vegas casinos and some online rooms; at home, in any group that has agreed on a list of games.",
    },
  ],
  related: ["8-game", "horse", "big-bet-mix", "badugi"],
  tile: {
    text: "There is no preset order of games: the player on the button names what the table plays for the next orbit.",
    tone: "brown",
    cards: ["7s", "6d", "4c"],
    abbr: "DC",
  },
  seo: {
    title: "Dealer's Choice poker: rules and game list",
    description:
      "Dealer's Choice rules: the button picks the game for each orbit. The WSOP game list by betting structure, a sample hand, etiquette and strategy.",
  },
} satisfies LearnPage;

export default page;
