// Strategy article "Poker bankroll management". Keep the structure identical to ru/bankroll.ts; claims live in
// claims/bankroll.ts (shared by both). Buy-in counts are rules of thumb that must agree with the glossary entry.
import { CLAIMS } from "../claims/bankroll";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "bankroll",
  group: "basics",
  title: "Bankroll management",
  h1: "Poker bankroll management: how much money you need to play",
  level: "beginner",
  minutes: 11,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "How many buy-ins to keep for cash games, tournaments and SNGs, when to move up or down, and how to survive a downswing.",
  lead: "Poker [bankroll management](/learn/glossary/bankroll) is a set of rules that stops a bad run from wiping out your money: how much to set aside for poker, which stakes to play, and when to move down. Even a strong player can lose for weeks, and the ones who survive are those with a cushion for it. Here is how many [buy-ins](/learn/glossary/buy-in) you need for cash games, tournaments and SNGs, and how to move between stakes.",
  takeaways: [
    "Your bankroll is money kept for poker only, and it's an amount you can afford to lose in full.",
    "Rules of thumb: 20–30+ buy-ins for cash, 30+ for single-table SNGs, 100+ for tournaments. Roughly double that is more comfortable.",
    "The bigger a format's variance, the bigger the cushion it needs: large-field tournaments need the most.",
    "Write down your move-up and move-down points in advance, both of them.",
  ],
  sections: [
    {
      id: "what",
      title: "What a bankroll is",
      blocks: [
        {
          t: "p",
          text: "A bankroll is money you have set aside for poker only. It isn't your salary, your savings or the money that has to last until payday: if your bankroll went to zero tomorrow, your life shouldn't change. Hence the first rule: only put in an amount you are ready to lose in full.",
        },
        {
          t: "p",
          text: "The second rule: keep the bankroll separate. Online it can be your poker room account or a separate card; live, a separate envelope or wallet. If after a loss you feel like \"topping it up from my own money\", the line between poker and life has blurred. That's a reason to stop, not to reload.",
        },
        {
          t: "p",
          text: "Bankroll management is how you handle that money: what share of it you put at risk in a single game. The yardstick is the buy-in. In a tournament it's the entry fee; in a [cash game](/learn/glossary/cash-game) it's the amount you sit down with, usually 100 big blinds. At NL10 (blinds $0.05/$0.10) the buy-in is $10, at NL25 ($0.10/$0.25) it's $25. It's handy to count your bankroll in buy-ins: \"I have 40 buy-ins for NL10\" says more about your cushion than \"I have $400\".",
        },
        {
          t: "callout",
          tone: "note",
          title: "Spare money only.",
          text: "Don't play with money you need for rent, food or debts, and never borrow to play poker. If the game has stopped being fun, take a break. Many poker rooms let you set a deposit limit or lock yourself out of your account for a while.",
        },
      ],
    },
    {
      id: "variance",
      title: "Why you need a cushion: variance and downswings",
      toc: "Variance and downswings",
      blocks: [
        {
          t: "p",
          text: "In poker you make the decisions, but luck deals the cards. [Variance](/learn/glossary/variance) is the spread of results due to luck: over a short stretch, your results barely depend on how well you play. You can play flawlessly and lose several buy-ins in an evening, or make mistakes on every street and finish ahead.",
        },
        {
          t: "p",
          text: "A long losing stretch is called a [downswing](/learn/glossary/downswing). Winning players have them too: an edge over your opponents only shows over thousands of hands, and any single month can easily end in the red. Without a cushion, that month ends not in a \"bad run\" but in an empty account, and you never get to the long run where your skill would have paid off.",
        },
        {
          t: "p",
          text: "That's why a buy-in should be a small part of your bankroll. If you play with your whole bankroll at once, one lost all-in knocks you out. If a buy-in is 1/30 of your bankroll, even ten lost buy-ins in a row leave you two thirds of it, and you can calmly keep playing.",
        },
        { t: "h3", text: "Why tournaments need more" },
        {
          t: "p",
          text: "In a cash game you can lose at most your stack at a time, but you also win bit by bit, pot after pot. In a tournament only a small part of the field gets paid, and most of the money goes to the final table. Most tournaments end without a cash even for a strong player, and all the profit comes from rare deep runs. The bigger the field, the rarer those runs and the longer the stretches without a cash. That's why tournament players need several times more buy-ins than cash players.",
        },
        {
          t: "p",
          text: "A single-table [Sit-and-Go](/learn/glossary/sit-and-go) (SNG) sits in between. The field is small, usually three places out of nine are paid, and results swing much less than in big tournaments.",
        },
      ],
    },
    {
      id: "buy-ins",
      title: "How many buy-ins you need: a table by format",
      toc: "Buy-ins table",
      blocks: [
        {
          t: "p",
          text: "There is no single rule: different guides give different numbers, and all of them are guidelines, not laws. Below are the ranges that come up most often in the big strategy guides by PokerNews and PokerListings. \"Minimum\" is the floor for an amateur who is confident in their game. \"Comfortable\" is a cushion that lets you sit through a downswing without stress.",
        },
        {
          t: "table",
          head: ["Format", "Minimum", "Comfortable", "Why"],
          rows: [
            ["NL cash online", "20–30 buy-ins", "40–50+", "The steadiest format: profit comes from many small pots"],
            ["Live cash", "20–30", "30–50", "Lower variance than online (per PokerListings)"],
            ["Single-table SNG", "30", "50–100", "Three of nine get paid, small field"],
            ["Tournaments (MTT)", "100", "200+", "Only a small part of the field gets paid; profit comes from rare deep runs"],
            ["Large-field tournaments", "200", "400+", "A final table is rare even for strong players"],
          ],
          caption: "Guidelines for no-limit hold'em. In cash games one buy-in is 100 big blinds; in tournaments it's your average entry fee.",
        },
        {
          t: "p",
          text: "Our glossary gives the same 20–30 buy-ins for cash and a hundred or more for tournaments. But 20–30 is a floor, not a target: for online 6-max, PokerNews recommends at least 30 buy-ins, with 50 as the comfortable option. If you are still learning and don't yet know whether you win at all, stick to the right-hand column.",
        },
        {
          t: "p",
          text: "For tournaments, count the average buy-in of the events you play. [Re-entries](/learn/glossary/re-entry) and [rebuys](/learn/glossary/rebuy) are new buy-ins: a $5 tournament with two re-entries cost you $15, and for your bankroll that's three buy-ins, not one. [Freezeouts](/learn/glossary/freezeout) are the easiest to track: one entry, one buy-in.",
        },
        {
          t: "p",
          text: "One more guideline from PokerNews: never have more than 5% of your bankroll in play at once. For a single cash table that's the same 20 buy-ins; if you play four tables at once, you need 80. That's why [grinders](/learn/glossary/grinder), who earn through volume across many tables, keep a bigger bankroll than an amateur at one table.",
        },
      ],
    },
    {
      id: "example",
      title: "Example: what to play with a $500 bankroll",
      toc: "Example: $500",
      blocks: [
        {
          t: "p",
          text: "Take a $500 bankroll and see which stakes it allows in each format, going by the table above.",
        },
        {
          t: "grid",
          items: [
            { title: "Cash", value: "NL10", text: "A $10 buy-in gives you 50 buy-ins, a comfortable cushion. At NL25 a $25 buy-in leaves just 20, exactly the minimum." },
            { title: "SNG", value: "$5–10", text: "At 50 buy-ins, $10 SNGs; at 100, $5 ones." },
            { title: "Tournaments", value: "$2.50–5", text: "At 100 buy-ins, $5 tournaments; at 200, $2.50 ones. For large fields at 400 buy-ins, $1.25." },
          ],
        },
        {
          t: "p",
          text: "You can see how much the format changes things: with the same $500, a cash player sits at NL10 while a tournament player picks events two to four times cheaper. If there are no tournaments at that price, that's no reason to play bigger ones. Play less often and cheaper, or build your bankroll in cash games and SNGs first.",
        },
      ],
    },
    {
      id: "moving",
      title: "When to move up and when to move down",
      toc: "Moving between stakes",
      blocks: [
        {
          t: "p",
          text: "Move up when your bankroll has grown to your target for the next stake, not the current one. Move down at a point you picked in advance, not \"when things get really bad\". Write both down before you play: decisions are hard when you're losing. Below is an example set of rules for cash games; feel free to pick your own numbers.",
        },
        {
          t: "steps",
          items: [
            {
              title: "Set your target",
              text: "For example, 30 buy-ins for cash games. For NL10 that's $300, for NL25 $750.",
            },
            {
              title: "Move up on the next stake's target",
              text: "From NL10 to NL25 once your bankroll reaches $750. PokerNews's rule is stricter: 50 buy-ins for the new stake, that is $1,250.",
            },
            {
              title: "Take shots with a set amount",
              text: "You can try a higher stake before you reach the target (this is called \"taking a shot\"), but with an amount fixed in advance: say, 3 buy-ins of the new stake, $75 at NL25. If you lose them, move back down: your bankroll has barely suffered.",
            },
            {
              title: "Move down at your floor",
              text: "If your bankroll drops below $625 (25 buy-ins) at NL25, go back to NL10. That's no defeat: at NL10 the same $625 is more than 60 buy-ins, and a downswing there is easy to ride out.",
            },
          ],
        },
        {
          t: "p",
          text: "There are finer rules too. PokerListings, for example, suggests moving up sooner the more you win at a stake, and moving down sooner the less you win. But until you know your long-run results, a simple buy-in threshold is enough.",
        },
        {
          t: "p",
          text: "Moving up in tournaments works the same way: your average buy-in grows with your bankroll. A [satellite](/learn/glossary/satellite) helps you get into an expensive event for less: the seat is played for a small share of the buy-in, and that share is all your bankroll risks per attempt.",
        },
      ],
    },
    {
      id: "rake-roi",
      title: "Rake, rakeback and ROI",
      blocks: [
        {
          t: "p",
          text: "The poker room makes money on every game. In cash games it takes [rake](/learn/glossary/rake), a commission from each pot; in tournaments the fee is already included in the buy-in. At low stakes rake is especially large compared with the bets, so a player who breaks even on the cards loses once rake is taken.",
        },
        {
          t: "p",
          text: "[Rakeback](/learn/glossary/rakeback) is the share of rake the room returns to you as cash or bonuses. For an amateur it's a nice extra; for a grinder it's a noticeable part of their income. Track it separately and don't count it in your bankroll in advance: it's income, not a cushion.",
        },
        {
          t: "p",
          text: "Tournament results are measured by [ROI](/learn/glossary/roi), average profit as a percentage of the buy-ins spent. An ROI of 10% in $5 tournaments means that over 100 tournaments you spend $500 and earn $50 on top on average. The key words are \"on average\": because of variance, a single hundred tournaments can end well in the red or well in the black, and your true ROI only shows over the long run.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Count after fees.",
          text: "Measure your cash results and your tournament ROI after rake and fees: what matters is the money you kept, not the pots you won.",
        },
      ],
    },
    {
      id: "tracking",
      title: "Tracking your results",
      blocks: [
        {
          t: "p",
          text: "Bankroll management doesn't work without records: memory keeps the wins and quickly erases the losses. A simple spreadsheet is enough, where after each session you fill in a few columns.",
        },
        {
          t: "list",
          items: [
            "Date, format and stake: NL10, a $5 tournament.",
            "How much you spent: every buy-in, including re-entries and top-ups.",
            "How much you took off the table or won in prizes.",
            "How long you played, in cash games and tournaments alike.",
            "Your bankroll after the session.",
          ],
        },
        {
          t: "p",
          text: "Once a month, add up the totals and check how many buy-ins of your current stake your bankroll holds. That's your signal to move up or down. And don't draw conclusions from a single week: in tournaments, even a few hundred played say little about your true ROI.",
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
          title: "Chasing losses at higher stakes",
          text: "You've lost five buy-ins and sit down at a bigger game to \"win it all back at once\": that's classic [tilt](/learn/glossary/tilt). It's how a downswing turns into an empty account. If you've lost more than you planned, end the session.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Refusing to move down out of pride",
          text: "Your bankroll has dropped below your floor, but you stay: \"it's just bad luck, I'll win it back\". Maybe it is bad luck, but that's exactly what the floors are for. Moving down keeps you in the game; stubbornness doesn't.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Topping up your bankroll with living money",
          text: "A lost bankroll gets \"temporarily\" topped up from a paycheck, then again. If you aren't ready to lose an amount, it isn't a bankroll. A break or lower stakes: yes. A new deposit from your living budget: no.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "How many buy-ins do you need for tournaments?",
      a: "The most common advice is at least 100 buy-ins for regular online tournaments and about double that to play comfortably. For large-field tournaments, at least 200. Re-entries count as separate buy-ins.",
    },
    {
      q: "How should you manage your poker bankroll?",
      a: "Keep it separate from your living money. Pick stakes where a buy-in is a small share of your bankroll: from 1/20 to 1/50 in cash games, 1/100 or less in tournaments. And write down your move-up and move-down points in advance.",
    },
    {
      q: "How much money do you need to start playing poker?",
      a: "Any amount you can afford to lose: what matters is not the amount but the stakes you pick for it. With $100 that could be NL2 cash ($2 buy-in, 50 buy-ins) or $1 tournaments (100 buy-ins).",
    },
    {
      q: "When should you move up in stakes?",
      a: "When your bankroll has reached your target for the next stake: for example, 30 buy-ins of NL25 ($750) to move up from NL10. You can try the stake earlier with a set amount, say three buy-ins, after which you move back down.",
    },
    {
      q: "What should you do if you lose your bankroll?",
      a: "Take a break and go through your records: which stake, which format, whether you played sessions on emotion. Build a new bankroll from spare money only and start at lower stakes than before.",
    },
  ],
  related: ["odds-and-outs", "player-types", "positions"],
  terms: ["bankroll", "buy-in", "variance", "downswing", "roi", "rake", "rakeback", "grinder"],
  claims: CLAIMS,
  sources: [
    "Buy-ins by format, the \"no more than 5% of your bankroll in play\" rule and \"50 buy-ins for the new stake\": PokerNews, \"Poker Bankroll Management: An Introduction\" (updated August 2026), pokernews.com/strategy/an-introduction-to-bankroll-management-19610.htm.",
    "Live cash guidelines and moving up or down depending on your win rate: PokerListings, \"Poker Bankroll Management Strategy\" (updated October 2026), pokerlistings.com/strategy/your-bankroll-part-one-how-big-is-big-enough.",
    "Term definitions follow the PokerLoop [glossary](/learn/glossary). The $500 examples and the move-up and move-down points are our own arithmetic based on these guidelines.",
  ],
  seo: {
    title: "Poker bankroll management: how many buy-ins",
    description: "Poker bankroll management: how many buy-ins you need for cash games, tournaments and SNGs, when to move up in stakes and how to survive a downswing.",
  },
};

export default page;
