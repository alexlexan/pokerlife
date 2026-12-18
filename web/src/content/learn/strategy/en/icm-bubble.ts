// Strategy article "ICM poker". Keep the structure identical to ru/icm-bubble.ts; claims live in claims/icm-bubble.ts
// (shared by both).
import { CLAIMS } from "../claims/icm-bubble";
import type { StrategyPage } from "../types";

const TOOL = "/learn/tools/icm?s=4000,3000,2000,1000&p=500,300,200";

const page: StrategyPage = {
  slug: "icm-bubble",
  group: "tournaments",
  title: "ICM poker",
  h1: "ICM poker: the bubble, risk premium and the final table",
  level: "advanced",
  minutes: 14,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "Why tournament chips aren't money: a worked ICM example, the bubble factor, short, medium and big stack play, final tables and satellites.",
  lead: "ICM in poker is the model that turns tournament chips into money. In a cash game a chip is worth exactly its face value; in a tournament it isn't: busting on the bubble costs you more than doubling up gains you. Here is how ICM is calculated on a four-stack example, how much equity you need to call an all-in on the bubble, and how short, medium and big stacks should play, at the final table and in satellites.",
  takeaways: [
    "ICM converts stacks into money based on the payouts: a big stack is worth less than its share of the chips, a short stack more.",
    "Chips you win are worth less than chips you lose. In our bubble example the medium stack, calling the big stack's shove, risks $294.9 to gain only $109.6.",
    "So on the bubble a call needs well over 50% equity: 72.9% for the medium stack in the example.",
    "Medium stacks feel the most pressure; the big stack can lean on them, but clashing with another big stack is costly for it too.",
    "ICM only counts chips and payouts: it ignores skill, position and rising blinds.",
  ],
  sections: [
    {
      id: "what",
      title: "What ICM is and why chips aren't money",
      toc: "What is ICM",
      blocks: [
        {
          t: "p",
          text: "[ICM](/learn/glossary/icm), the Independent Chip Model, estimates how much money a tournament stack is worth. In a [cash game](/learn/glossary/cash-game) the question makes no sense: a $1 chip is $1, and you can cash it in at any time. Tournament chips can't be cashed in. Money is paid by finishing place, according to the [payouts](/learn/glossary/payouts), and to finish higher you need others to bust before you.",
        },
        {
          t: "p",
          text: "Hence the key property of a tournament: a player with half the chips does not get half the prize pool. There is one first place, and usually several places get paid. Even if you win every chip, you take only the first prize; the other prizes go to other players. So each extra chip in your stack is worth a little less than the one before, and losing your whole stack (busting) costs more than winning the same number of chips gains you.",
        },
        {
          t: "p",
          text: "The model wasn't invented for poker. David Harville published it in 1973 for horse racing, and in 1987 Mason Malmuth independently applied the same idea to poker, which is why it's also called the Malmuth–Harville model. The rule is simple: a player's chance of finishing first equals their share of the chips. The chance of second is worked out the same way, by chip shares among the players left, and so on down to the last paid place. A player's money is the sum of the prizes times the probabilities of finishing in each place.",
        },
        {
          t: "callout",
          tone: "note",
          title: "Where ICM matters.",
          text: "Near the [bubble](/learn/glossary/bubble), when only a few eliminations remain before the money, and at the [final table](/learn/glossary/final-table), where each place adds money. Early in a big tournament, far from the money, chips map to money almost linearly, and play there is close to ordinary cash-game logic. How play changes through a tournament is covered in [\"Poker tournament strategy\"](/learn/strategy/mtt-stages).",
        },
      ],
    },
    {
      id: "example",
      title: "An ICM example: four stacks on the bubble",
      toc: "Worked example",
      blocks: [
        {
          t: "p",
          text: "Take a simple spot: four players left, three get paid. The prize pool is $1,000: $500 for first, $300 for second, $200 for third, nothing for fourth. This is the bubble: the next player out leaves with nothing. For simplicity the examples ignore blinds and antes.",
        },
        {
          t: "table",
          head: ["Player", "Chips", "Chip share", "Chips as cash", "ICM value"],
          rows: [
            ["pokerfox", "4,000", "40%", "$400", "$336.0"],
            ["river_rat", "3,000", "30%", "$300", "$294.9"],
            ["You", "2,000", "20%", "$200", "$235.9"],
            ["shorty", "1,000", "10%", "$100", "$133.2"],
          ],
          caption: "Payouts $500 / $300 / $200, nothing for fourth. Figures from our ICM calculator.",
        },
        {
          t: "p",
          text: "Let's start the calculation by hand for pokerfox. His chance of winning the tournament is his chip share: 4,000 / 10,000 = 40%, worth 0.4 × $500 = $200. Then the model goes through who might finish first instead of him and works out his chances of second and third among the chips that are left. By hand that takes a while, so the total comes from the calculator: $336.0 instead of a cash-game $400.",
        },
        {
          t: "p",
          text: "You can see how ICM squeezes the stacks together. The [chip leader](/learn/glossary/chip-leader) has 40% of the chips but only 33.6% of the money. The short stack has 10% of the chips but 13.3% of the money: third and even second place are well within reach if someone else busts. With just 1,000 chips, shorty is worth more than a third of what pokerfox is worth: $133.2 against $336.0.",
        },
        {
          t: "tool",
          tool: "icm",
          text: "Open this example in the ICM calculator and change the stacks or prizes: every player's value updates at once.",
          href: TOOL,
        },
      ],
    },
    {
      id: "risk-premium",
      title: "Bubble factor and risk premium: the equity you need to call",
      toc: "Risk premium",
      blocks: [
        {
          t: "p",
          text: "Now the key bubble question. pokerfox (4,000) moves [all-in](/learn/glossary/all-in), and river_rat (3,000) is thinking about calling. In a cash game, with no dead money in the pot, calling an all-in for an equal amount pays off with 50% [equity](/learn/glossary/equity). Let's see what ICM says.",
        },
        {
          t: "list",
          items: [
            "**Fold:** the stacks don't change, and river_rat keeps $294.9.",
            "**Call and win:** river_rat has 6,000 chips, pokerfox 1,000. Under ICM river_rat is worth $404.5, a gain of $404.5 − $294.9 = $109.6.",
            "**Call and lose:** river_rat busts in fourth and gets $0, a loss of $294.9.",
          ],
        },
        {
          t: "p",
          text: "The call pays if equity × $404.5 is more than $294.9, that is, if equity is above 294.9 / 404.5 = 72.9%. Instead of 50% you need almost 73%. The difference is called the **risk premium**: 72.9% − 50% = 22.9 percentage points. Another measure of the same pressure is the **bubble factor**: how many times the loss outweighs the gain. Here it is 294.9 / 109.6 ≈ 2.69. The required equity follows from it as BF / (BF + 1) = 2.69 / 3.69 ≈ 72.9%, the same number.",
        },
        {
          t: "p",
          text: "How big is that? If river_rat knew the opponent's hand, {Qs}{Qh} against {As}{Kd} would have 56.8%: an easy call in a cash game, a fold here. {As}{Ah} against {Ks}{Kh} has 82.6%, which is a call. In practice you don't know the hand, and a big stack on the bubble shoves wide, but the 72.9% threshold shows how expensive busting is.",
        },
        {
          t: "table",
          head: ["Who decides", "Facing whose all-in", "Fold", "Win / lose", "Equity needed"],
          rows: [
            ["river_rat, 3,000", "pokerfox, 4,000", "$294.9", "$404.5 / $0", "294.9 / 404.5 = 72.9%"],
            ["You, 2,000", "pokerfox, 4,000", "$235.9", "$336.0 / $0", "235.9 / 336.0 = 70.2%"],
            ["shorty, 1,000", "pokerfox, 4,000", "$133.2", "$217.9 / $0", "133.2 / 217.9 = 61.1%"],
            ["river_rat, 3,000", "shorty, 1,000", "$294.9", "$356.7 / $223.3", "71.6 / 133.4 = 53.7%"],
            ["pokerfox, 4,000", "You, 2,000", "$336.0", "$412.4 / $235.9", "100.1 / 176.5 = 56.7%"],
            ["pokerfox, 4,000", "river_rat, 3,000", "$336.0", "$435.3 / $166.6", "169.4 / 268.7 ≈ 63%"],
          ],
          caption: "Same bubble: $500 / $300 / $200, everyone else folds, blinds ignored. Without ICM each of these calls pays off at 50%. Equity needed = (fold − lose) / (win − lose).",
        },
        {
          t: "p",
          text: "The table shows three things. First, the medium stack facing the big stack risks the most: 72.9%. GTO Wizard's article on the bubble factor also says medium stacks have the highest bubble factors: busting ahead of several short stacks costs them the most. Second, the short stack needs less against the same shove, 61.1%: it has less money at risk, $133.2, and a double-up adds relatively more for it. Third, the smaller the opponent's stack compared with yours, the smaller the premium. Losing to a short stack doesn't knock you out: river_rat needs 53.7% against shorty's shove, pokerfox needs 56.7% against 2,000, but about 63% against 3,000.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Rule of thumb.",
          text: "Calling an all-in on the bubble takes well over 50% equity when the opponent covers you and can knock you out. Against a stack much smaller than yours the risk premium is small; against one only a little smaller it's already noticeable. Work out exact numbers for your spot in the calculator.",
        },
      ],
    },
    {
      id: "bubble",
      title: "Bubble play: short, medium and big stacks",
      toc: "Bubble play",
      blocks: [
        {
          t: "p",
          text: "When one elimination is left before [the money](/learn/glossary/itm), many tournaments go [hand-for-hand](/learn/glossary/hand-for-hand): every table deals one hand at a time so nobody can stall. ICM pressure then works on everyone, but differently depending on stack size.",
        },
        {
          t: "h3",
          text: "Short stack",
        },
        {
          t: "p",
          text: "A PokerNews breakdown of a video by 888poker's Ian Simpson puts the short stack's goal near the bubble simply: survive. Every opponent who busts moves you closer to the money, and you can cash even with a single chip. But a [short stack](/learn/glossary/short-stack) has no time to wait: blinds and antes keep rising, and the shorter the stack, the more all-ins: our 15bb charts already mix regular raises and shoves, and from about 10 big blinds down the game comes down almost entirely to [push/fold](/learn/glossary/push-fold). Which hands to shove is covered in [\"Push-fold strategy\"](/learn/strategy/push-fold); our 15bb charts are in the [ranges tool](/learn/tools/ranges?stack=15&sit=open&hero=BTN). Keep in mind: our charts have no ICM adjustments, and on the bubble calling an all-in takes more equity than without ICM, as the table above shows.",
        },
        {
          t: "h3",
          text: "Medium stack",
        },
        {
          t: "p",
          text: "The most awkward stack on the bubble, as the table above also shows. Lose a big pot to the big stack and you're out; lose one to a short stack and you become the short stack. Simpson notes that a medium stack's marginal hands become unplayable when bigger stacks sit to its left. A medium stack plays tighter: it opens less and calls less, especially against players who can bust it, and is happier to tangle with short stacks: river_rat needs only 53.7% against shorty's shove.",
        },
        {
          t: "h3",
          text: "Big stack",
        },
        {
          t: "p",
          text: "The big stack has the easiest time: no single opponent can bust it in one hand. It can open and [shove](/learn/glossary/shove) more often, because the others can't afford to fight back without a strong hand, so its bets carry a lot of [fold equity](/learn/glossary/fold-equity). A PokerNews article on ICM (written with GTO Wizard) advises playing tighter with a medium stack and looser with a big stack near the bubble, and Barry Carter on the GTO Wizard blog names medium stacks as the best players to bully. But the big stack has limits too: a clash with another big stack is costly for it as well, and calling river_rat's shove takes about 63% for pokerfox.",
        },
        {
          t: "p",
          text: "The tournament section of [\"When to fold in poker\"](/learn/strategy/folding#tournaments) says the same in short: near the bubble players fold more, and that is exactly why a big stack can apply pressure.",
        },
      ],
    },
    {
      id: "final-table",
      title: "The final table and pay jumps",
      toc: "Final table",
      blocks: [
        {
          t: "p",
          text: "Once the bubble bursts, the pressure eases: everyone is in the money. At the final table it comes back, because now each place adds money and the gaps between places are big. Take five players and a made-up $1,000 payout ladder: $400 / $250 / $170 / $110 / $70.",
        },
        {
          t: "table",
          head: ["Stack", "Before the hand", "After: second stack busts", "Change"],
          rows: [
            ["10,000 → 18,000", "$281.3", "$353.7", "+$72.4"],
            ["8,000 → busts", "$260.0", "$70 (5th place)", "−$190.0"],
            ["4,000", "$198.7", "$235.2", "+$36.5"],
            ["2,000", "$148.5", "$189.3", "+$40.8"],
            ["1,000", "$111.6", "$151.8", "+$40.3"],
          ],
          caption: "The example's made-up payouts, blinds ignored. Figures from our ICM calculator.",
        },
        {
          t: "p",
          text: "The two biggest stacks got all-in and the second busted in fifth. The leader almost doubled his chips but gained only $72.4 in money, far less than his opponent lost: $260.0 − $70 = $190.0. The other $117.6 went to the three players who weren't even in the hand: each gained between $36.5 and $40.8. A clash between the two big stacks is a gift to the short ones. That's why final-table leaders try not to play big pots against each other without a strong hand.",
        },
        {
          t: "p",
          text: "When there is a very short stack at the table, medium stacks get especially careful: if the short stack busts first, everyone moves up a pay jump. PokerNews's ICM article advises tightening up significantly when a short stack is on the verge of busting and a pay jump is coming. ICM also underlies many final-table deals: in a [chop](/learn/glossary/chop) the money is often split by ICM rather than evenly or by chip share. Our calculator shows each player's ICM value compared with a chip chop.",
        },
      ],
    },
    {
      id: "satellites",
      title: "Satellites: the harshest bubble",
      toc: "Satellites",
      blocks: [
        {
          t: "p",
          text: "In a [satellite](/learn/glossary/satellite) all paid places are the same: seats in a more expensive tournament. Extra chips are worth nothing there: the player with one chip and the chip leader leave with the same seat. Example: four players, three seats worth $500 each, stacks 5,000 / 3,000 / 1,500 / 500. Under ICM the leader is already worth $487.2, 97.4% of a seat; the second stack, $465.0.",
        },
        {
          t: "p",
          text: "Say the 500 stack shoves and the leader is thinking about calling. If he wins, the satellite is over and all three get a seat: $500, so +$12.8. If he loses, the stacks are 4,500 / 3,000 / 1,500 / 1,000 and the leader is worth $473.0: −$14.3. He needs about 14.3 / 27.1 ≈ 53% equity, while risking only a tenth of his stack. The 3,000 stack facing a 1,500 shove needs even more: losing drops it to $396.0, winning gets it $500, so the threshold is (465.0 − 396.0) / (500 − 396.0) ≈ 66%.",
        },
        {
          t: "p",
          text: "Hence the paradoxes of satellites. Barry Carter writes on the GTO Wizard blog that the pressure there is so extreme that folding even AA preflop can be correct in some spots: when the seat is almost in your pocket, there's no reason to risk it.",
        },
      ],
    },
    {
      id: "limits",
      title: "What ICM leaves out",
      toc: "Limits of ICM",
      blocks: [
        {
          t: "p",
          text: "ICM is a model, not the truth. It looks only at stacks and prizes, and it has known limits:",
        },
        {
          t: "list",
          items: [
            "**Skill.** The model treats all players as equally skilled, as both Wikipedia and PokerNews describe it. A strong player with a short stack is really worth more than ICM says, a weak one less.",
            "**Position and blinds.** PokerNews notes that ICM doesn't account for table position or rising blinds. A short stack UTG and the same stack on the button are worth the same under ICM, even though the first must post the big blind on the very next hand.",
            "**Future play.** Barry Carter explains in GTO Wizard's \"When ICM Breaks Down\" that the model was built for final-table deals and treats the tournament as if it ended right after the current hand: ICM does not look into the future. Extended calculations (Future Game Simulation) look several hands ahead, and in his example this widens the UTG shoving range.",
          ],
        },
        {
          t: "p",
          text: "Real tournaments show this too. In a 2025 paper by Juho Kim (IEEE Conference on Games), ICM predicted players' results more accurately than a simple baseline, but underestimated big stacks and overestimated short ones. Use ICM as a guide: it gets the direction right (be more careful on the bubble), while the exact thresholds are an approximation.",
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
          title: "Playing the bubble like a cash game",
          text: "QQ against offsuit AK has 56.8% equity: a call in a cash game, but in the example above the medium stack facing the big stack's shove needs 72.9%. On the bubble the calling threshold is worked out in money, not chips. Before you call, ask yourself whether the opponent can knock you out.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Folding into the money at any cost",
          text: "The opposite extreme is folding everything while the blinds eat your stack. ICM ignores rising blinds: a short stack that waits too long loses its fold equity and makes the money with a couple of big blinds. Shoving in time is part of bubble play too.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "A big stack picking fights with another big stack",
          text: "Pressure the medium stacks, not the opponent who can take most of your chips. As the final-table example shows, when two big stacks collide, the players who stayed out of the hand gain the most.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What is ICM in poker, in simple terms?",
      a: "A model that turns tournament chips into money based on the payouts. It sets the chance of winning the tournament by chip share, and the chances of the other places the same way among the remaining players. The main takeaway: a big stack is worth less than its share of the chips, a short stack more.",
    },
    {
      q: "How do you calculate ICM?",
      a: "By hand, only for two or three players: go through every finishing order and multiply the prizes by their probabilities. It's easier to enter stacks and payouts in the [ICM calculator](/learn/tools/icm), which handles up to nine players.",
    },
    {
      q: "What are the bubble factor and risk premium?",
      a: "The bubble factor is how many times losing an all-in costs more than winning it gains, in ICM money. The risk premium is how many percentage points of equity you add to the usual calling threshold. Equity needed = BF / (BF + 1): with a bubble factor of 2.69, about 72.9% instead of 50%.",
    },
    {
      q: "Does ICM apply to cash games?",
      a: "No. In a cash game chips are money and you can take them off the table at any time, so decisions are made in chips. ICM is only needed in tournaments, where money is paid by finishing place.",
    },
    {
      q: "Does ICM matter heads-up?",
      a: "Not for decisions. With two players left, second place is guaranteed and the chance of first equals the chip share, so every chip is worth the same: money = second prize + chip share × (first prize − second prize). Value grows linearly, and decisions are made in chips, as in a cash game.",
    },
  ],
  related: ["push-fold", "mtt-stages", "folding"],
  terms: ["icm", "bubble", "hand-for-hand", "chop"],
  claims: CLAIMS,
  sources: [
    "All dollar figures: our [ICM calculator](/learn/tools/icm) (the Malmuth–Harville model); equity needed, bubble factor and risk premium: arithmetic in the text. QQ vs AK and AA vs KK equities: our [equity calculator](/learn/tools/equity).",
    "History and assumptions of the model (Harville, 1973; Malmuth, 1987; equal skill): Wikipedia, \"Independent Chip Model\".",
    "Bubble factor, risk premium, the BF / (BF + 1) formula, medium stacks as the target for pressure, folding AA in a satellite: Barry Carter, \"What is the Bubble Factor in poker tournaments?\", GTO Wizard blog (2023).",
    "Short, medium and big stack goals near the bubble: Matthew Pitt, \"Master The Basics of ICM With 888poker's Ian Simpson\", PokerNews (2025), a breakdown of Simpson's video; \"How ICM Boosts Your Tournament Equity and Minimizes Risk\", PokerNews and GTO Wizard (2024), which also lists ICM's limits: equal skill, no position, no rising blinds.",
    "ICM ignores future hands and how the blinds move: Barry Carter, \"When ICM Breaks Down\", GTO Wizard blog (2023).",
    "ICM tested on real tournaments: Juho Kim, \"Empirical Validation of the Independent Chip Model\", arXiv and IEEE Conference on Games (2025).",
    "Terms follow the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "ICM poker: bubble factor and risk premium",
    description: "ICM poker explained: how chips turn into money, a worked example, bubble factor and risk premium, bubble play, final tables and satellites.",
  },
};

export default page;
