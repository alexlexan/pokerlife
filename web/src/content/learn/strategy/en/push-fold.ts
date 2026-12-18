// Strategy article "Push-fold strategy". Keep the structure identical to ru/push-fold.ts; claims live in
// claims/push-fold.ts (shared by both).
import { CLAIMS } from "../claims/push-fold";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "push-fold",
  group: "tournaments",
  title: "Push-fold strategy",
  h1: "Push-fold strategy: when to shove a short stack",
  level: "intermediate",
  minutes: 13,
  prereq: "Know positions, pot odds and equity first",
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "Why a short stack shoves instead of raising, what Nash tables are, what our 15bb charts say by position, and when to call a shove.",
  lead: "Push-fold strategy is how a short stack plays: preflop you have just two options, all-in or fold. Here is why a shove beats a normal raise for most hands with 10–15 big blinds, where Nash tables come from, what our 15bb charts say by position (they are not all shoves, by the way), and how to work out whether to call someone else's shove.",
  takeaways: [
    "Push-fold is a short-stack strategy: preflop you either go all-in or fold. People usually mean stacks of about 10–15bb or less.",
    "A shove wins the blinds and antes uncontested when everyone folds, and spares you awkward decisions after a raise and on the flop.",
    "Our charts start at 15bb and are not pure push-fold: from UTG to the button they mix all-ins and open-raises, and AA–TT and AKs are raises.",
    "The later the seat, the wider the shove: at 15bb the first seat shoves pairs 77–99, the cutoff every pair from 99 down to 22.",
    "To call a shove, compare your pot odds with your equity against the shover's whole range, not against one hand.",
  ],
  sections: [
    {
      id: "what",
      title: "What push-fold is",
      blocks: [
        {
          t: "p",
          text: "[Push/fold](/learn/glossary/push-fold) is a strategy where preflop you either put in all your chips or fold. A preflop all-in is called a [shove or push](/learn/glossary/shove): \"shoved from the button\" means bet the whole stack. No limps, no small raises, no calls: every pot you enter first is an [all-in](/learn/glossary/all-in) right away.",
        },
        {
          t: "p",
          text: "This is how a [short stack](/learn/glossary/short-stack) plays, usually in tournaments, where the blinds keep rising and sooner or later many players are down to 10–20 big blinds. There is no hard line. Our glossary puts pure push-fold at about 10bb or less, with shoves usually mixed with regular raises at 12–15bb; in a LearnWPT hand review on PokerNews the advice is to switch to push-fold from about 12bb when it folds to you in late position or in the small blind.",
        },
        {
          t: "p",
          text: "Note that push-fold is about spots where you are **first** into the pot. If someone has already opened, that is a different spot, facing an open; at 25 and 40bb it is in our charts and in the [3-bet](/learn/strategy/3-bet) article. And if someone has already shoved, the question is whether to call the shove; that is covered below.",
        },
      ],
    },
    {
      id: "why",
      title: "Why a short stack shoves instead of raising",
      toc: "Why shove",
      blocks: [
        {
          t: "p",
          text: "With a deep stack the usual move is an [open-raise](/learn/glossary/open-raise) to 2–2.5bb. With a short stack it works worse for two reasons: after the raise you have almost no room left to play, and your opponent gets an easy answer, an all-in.",
        },
        { t: "h3", text: "You raise, they shove" },
        {
          t: "p",
          text: "Say you have 15bb in the cutoff, blinds 0.5/1, no ante to keep it simple. You open to 2bb and the big blind (with a bigger stack) shoves. Now you need to put in 13bb more, and there is already 2 + 0.5 + 15 = 17.5bb in the pot. After your call the pot is 30.5bb, so calling pays off if you win at least 43% of the time (13 ÷ 30.5). The [pot odds](/learn/glossary/pot-odds) are so good that folding a medium hand after a raise just gifts your opponents 2bb, and calling means playing the same all-in, only with your opponent having made the decision for you.",
        },
        { t: "h3", text: "No room after the flop" },
        {
          t: "p",
          text: "If the big blind just calls your raise, the pot is 2 + 2 + 0.5 = 4.5bb with 13bb behind for each player. The [SPR](/learn/glossary/spr) is about 2.9 (13 ÷ 4.5): a pot-sized bet is already a third of the stack, and after two called half-pot bets the pot is bigger than what you have left (13 − 2.25 − 4.5 = 6.25bb behind with 18bb in the pot). You are almost immediately [pot committed](/learn/glossary/pot-committed). There is no room to outplay anyone after the flop with a stack like that; more on how the stack and the pot drive bet size in the [bet sizing](/learn/strategy/bet-sizing) article.",
        },
        { t: "h3", text: "Fold equity" },
        {
          t: "p",
          text: "The main advantage of a shove is [fold equity](/learn/glossary/fold-equity). Against a 2bb raise your opponent can answer with a cheap call or a shove. Against a shove they have to decide whether to risk their whole stack (or a big part of it), and they fold far more often. Every such fold gives you the blinds and antes uncontested.",
        },
        {
          t: "p",
          text: "The blinds on their own are a small prize. Without antes you risk 15bb to win 1.5bb, and a pure bluff with no chance to win would only break even if they folded 91% of the time (15 ÷ 16.5). But a shove almost always has [equity](/learn/glossary/equity) too: even the smallest pair is a slight favourite against offsuit ace-king. So a shove makes money two ways: the pot you win right away, and your chances when you do get called.",
        },
      ],
    },
    {
      id: "nash",
      title: "Nash tables: what they are and why we don't have them",
      toc: "Nash tables",
      blocks: [
        {
          t: "p",
          text: "When people search for \"push-fold charts\" they usually mean Nash tables. These solve a simplified heads-up game: the small blind may only shove or fold, the big blind may only call or fold. The solution is a Nash equilibrium: shoving and calling ranges for each stack size such that neither player gains by changing theirs while the other sticks to the table.",
        },
        {
          t: "p",
          text: "The well-known HoldemResources tables list, for each hand, the largest [effective stack](/learn/glossary/effective-stack) in big blinds at which it is still shoved (or called); there are no-ante and ante versions. The same page notes the tables are simplified: at some stack sizes a hand is really played as a mix. And the site itself says playing pure push-fold is typically only recommended up to around 10bb.",
        },
        {
          t: "p",
          text: "We don't have Nash tables or charts below 15bb yet, and we won't make up numbers for them. What we have is opening charts at 15bb for every seat at an 8-max table. They are not pure push-fold: some hands are played as a normal open-raise, and the small blind limps a lot. [Solvers](/learn/glossary/solver) play this way too: in a GTO Wizard study, at 25bb and below the solver builds a shoving range next to its normal opens, mostly from later positions. So a \"15bb push-fold table\" is, strictly speaking, a simplification.",
        },
        {
          t: "callout",
          tone: "note",
          title: "Equilibrium is not the maximum against a given opponent.",
          text: "A Nash strategy guards against the worst case: it can't be beaten, but it doesn't squeeze the most out of weak opponents either. If your opponent calls too rarely, you can shove wider than the table; if too often, tighter and stronger.",
        },
      ],
    },
    {
      id: "positions",
      title: "Shoving by position: what our 15bb charts say",
      toc: "Shoving by position",
      blocks: [
        {
          t: "p",
          text: "Position changes the shove more than anything else. From the first seat seven opponents act after you, and the chance that someone has a calling hand is high. From the button there are only the two blinds. So the later the seat, the wider the range. Below is the share of hands played (all-in and raise together) at 15bb and where the line falls for pairs and weak hands:",
        },
        {
          t: "openTable",
          stack: 15,
          rows: [
            { hero: "UTG", note: "All-in: pairs 99–77, AQo, KQs; 66 and A9o fold. Raise: AA–TT, AK, AQs, plus ATo, A5s–A8s, KQo, K9s" },
            { hero: "UTG1", note: "Pairs shove from 66, 55 folds" },
            { hero: "LJ", note: "Same as UTG1: all-in from 66, 55 folds" },
            { hero: "HJ", note: "All-in from 33, 22 still folds" },
            { hero: "CO", note: "All-in: pairs 99–22, A5o–A9o; A4o and A3o raise, A2o folds" },
            { hero: "BTN", note: "All-in: 22, A2o, A7o, suited K6s, Q8s, J8s; K8o and 72o fold" },
          ],
        },
        {
          t: "p",
          text: "These are charts for an 8-handed table. At 6-max the first seat plays like the LJ row: the same number of players act after you. The UTG to button charts were computed for 12bb and are shown at 15bb; the charts page says so.",
        },
        { t: "h3", text: "Why the strongest hands don't shove" },
        {
          t: "p",
          text: "The most surprising part of the chart is the top of the range. AA, KK, QQ, JJ, TT and AKs from every seat UTG to button are, by our 15bb chart, a normal raise to {{raise:15:BTN}}, not an all-in. Medium hands (from the first seat, for example, pairs 77–99, AQo and KQs) shove instead.",
        },
        {
          t: "p",
          text: "The logic is the same as with 3-bets. A strong hand doesn't need a fold: it prefers a small raise that opponents happily shove over or call. A medium hand does need the fold: after a raise and someone else's shove it would be in an awkward spot, and shoving right away takes the cheaper answers away from your opponents. If you shove only the medium hands and raise only the strong ones, an attentive opponent will notice, so in practice many players at 15bb simply shove both because it's simpler. Still, it's worth knowing that the chart does it differently.",
        },
        {
          t: "p",
          text: "One more detail: in every seat some weaker hands go into the raise too: from UTG, for example, A5s and K9s; on the button, even K4s. That raise is cheaper than a shove: if the blinds fold, you risked 2bb, not 15. What to do with these hands when someone shoves over them the opening chart doesn't say: we have no charts for facing a 3-bet or a shove.",
        },
        {
          t: "p",
          text: "How many hands to play: from the first seat at 15bb, {{open:15:UTG}}; from the cutoff, {{open:15:CO}}; from the button, {{open:15:BTN}}. It's the same picture as with deep stacks (see [positions](/learn/strategy/positions)), only the move is different.",
        },
        {
          t: "tool",
          tool: "ranges",
          text: "Open the 15bb button chart and switch seats: you can see the share of all-ins grow with each seat and where the line falls for pairs and aces.",
          href: "/learn/tools/ranges?stack=15&sit=open&hero=BTN",
        },
      ],
    },
    {
      id: "small-blind",
      title: "The small blind at 15bb",
      toc: "Small blind",
      blocks: [
        {
          t: "p",
          text: "The small blind is a special case. Only the big blind is left to act and you already have half a bet in, so it's tempting to shove very wide. But our 15bb small-blind chart (from GTO Wizard data, simplified by us) works differently from the other seats: its most common action is a [limp](/learn/glossary/limp), simply calling the big blind.",
        },
        {
          t: "list",
          items: [
            "**All-in**: small pairs 22–55 and weak offsuit aces like A2o. They play poorly out of position after the flop, and a shove realizes their equity right away.",
            "**Limp**: lots of hands, including 66 and even AKs. Getting in costs only half a big blind, and the pot stays small.",
            "**Raise to {{raise:15:SB}}**: AA, for example. Many strong hands, such as KK–88, the chart plays as a mix: sometimes a raise, sometimes a limp.",
            "**Fold**: the weakest hands, such as 72o.",
          ],
        },
        {
          t: "p",
          text: "That's why the small blind's opening share at 15bb can't be summed up in one number. If a strategy with limps feels complicated, push-fold from the small blind is a reasonable simplification, but remember: it's a simplification, not what the chart shows.",
        },
      ],
    },
    {
      id: "calling",
      title: "Calling a shove: pot odds and equity",
      toc: "Calling a shove",
      blocks: [
        {
          t: "p",
          text: "We have no charts for calling a shove, but you can work the decision out without them, from pot odds. Example: the button shoves 15bb, blinds 0.5/1, no ante, you're in the big blind with a bigger stack. You need to put in 14bb, there's already 15 + 0.5 + 1 = 16.5bb in the pot, and after your call it will be 30.5bb. Calling pays off if you win at least 46% of the time (14 ÷ 30.5).",
        },
        {
          t: "p",
          text: "Next you need your hand's equity. Preflop all-ins almost always come down to a few typical matchups:",
        },
        {
          t: "table",
          head: ["Matchup", "Example", "Equity"],
          rows: [
            ["Pair vs two [overcards](/learn/glossary/overcard)", "{7s}{7d} vs {Ah}{Kc}", "55% vs 45%"],
            ["Smallest pair vs AK", "{2s}{2d} vs {Ah}{Kc}", "53% vs 47%"],
            ["[Dominated](/learn/glossary/dominated-hand) ace", "{Ah}{5c} vs {Ad}{Js}", "29% vs 71%"],
            ["Higher pair vs lower pair", "{Js}{Jd} vs {5h}{5c}", "80% vs 20%"],
          ],
          caption: "Equity from our calculator, every board enumerated, rounded to whole numbers.",
        },
        {
          t: "p",
          text: "A pair against two higher cards is a classic [coin flip](/learn/glossary/coin-flip), close to fifty-fifty. A dominated ace is the worst matchup to call with: A5 against AJ has less than a third. That's why against a shove from early position, where the range is narrow and full of strong aces, weak aces are usually folded, while against a wide button shove they become a call much more often.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Count equity against a range, not one hand.",
          text: "The shover doesn't show their cards. Work out which hands they can shove from that seat (our 15bb chart is a good starting point) and compare your hand's equity against that whole set with your pot odds. You can check specific matchups in the [equity calculator](/learn/tools/equity), and how to estimate ranges is in the [hand ranges](/learn/strategy/hand-ranges) article.",
        },
      ],
    },
    {
      id: "example",
      title: "Example hand: a button shove",
      toc: "Example hand",
      blocks: [
        {
          t: "p",
          text: "A tournament, blinds 0.5/1, [big blind ante](/learn/glossary/big-blind-ante) of 1bb. It folds to you. You're on the button with 15bb and {Ah}{7c}. By our 15bb chart A7o on the button is always an all-in. You shove. In the small blind river_rat, with 20bb, folds; now it's up to pokerfox in the big blind, who started the hand with 25bb.",
        },
        {
          t: "pokerTable",
          street: "Preflop",
          pot: "17.5bb",
          board: [],
          seats: [
            { pos: 1, name: "You · BTN", stack: "0bb", bet: "15bb", marker: "D", state: "active", cards: ["Ah", "7c"] },
            { pos: 2, name: "river_rat · SB", stack: "19.5bb", bet: "0.5bb", marker: "SB", state: "folded", cards: [] },
            { pos: 3, name: "pokerfox · BB", stack: "23bb", bet: "1bb", marker: "BB", cards: ["Kd", "Qs"] },
            { pos: 4, name: "UTG", stack: "30bb", state: "folded", cards: [] },
            { pos: 5, name: "HJ", stack: "18bb", state: "folded", cards: [] },
            { pos: 6, name: "CO", stack: "22bb", state: "folded", cards: [] },
          ],
          caption: "A 15bb button shove. The pot is 15 + 0.5 + 1 + 1 (ante) = 17.5bb.",
        },
        {
          t: "p",
          text: "The effective stack is 15bb: your stack is the smaller one, so pokerfox risks not his whole stack but only the 14bb call. He needs to put in 14bb, the pot after his call will be 31.5bb, so calling pays off with 44% equity or more (14 ÷ 31.5). The ante made the call a little cheaper than in the no-ante example above (46% there).",
        },
        {
          t: "p",
          text: "pokerfox holds {Kd}{Qs}. Against your exact hand he has 42.5%, a bit short. But he can't see your hand. By our chart the button also shoves hands that KQo is well ahead of: against K6s it has 69%. Against small pairs like 22, about 49%. By our estimate, against the button's whole 15bb shoving range KQo has more than the 44% it needs, so calling is the right decision here, even though against A7o in this particular hand pokerfox is slightly behind.",
        },
        {
          t: "p",
          text: "Notice the order of the reasoning: not \"what does he have?\" but \"what does he shove from here, and do I have enough equity against all of it?\" The same arithmetic is covered in detail in the [odds and outs](/learn/strategy/odds-and-outs) article.",
        },
      ],
    },
    {
      id: "antes",
      title: "Antes, effective stack and M-ratio",
      toc: "Antes and stack",
      blocks: [
        {
          t: "p",
          text: "An [ante](/learn/glossary/ante) grows the pot that sits on the table before anyone acts. With a 1bb big blind ante there are 2.5bb in it instead of 1.5bb, two thirds more. A shove that wins that pot becomes more profitable: a pure bluff at 15bb needs 91% folds without an ante (15 ÷ 16.5) and only 86% with one (15 ÷ 17.5). That's why people shove wider with antes than without.",
        },
        {
          t: "p",
          text: "A handy way to measure a stack is the [M-ratio](/learn/glossary/m-ratio): how many orbits you'd last paying only the blinds and antes. 15bb with no ante is M = 10 (15 ÷ 1.5); with a 1bb big blind ante it's M = 6 (15 ÷ 2.5). The same stack in big blinds is \"shorter\" when there's an ante.",
        },
        {
          t: "p",
          text: "And count the effective stack, not your own: the smaller of your stack and the stack of whoever can call. If you're in the small blind with 30bb and the big blind has 8bb, your shove risks only 8bb, so the spot is really a push-fold one even though you're deep. The reverse holds too: with 12bb against a big blind who covers you, you risk all 12.",
        },
        {
          t: "p",
          text: "Other tournament factors change the decision to shove as well. On the [bubble](/learn/glossary/bubble) and at the final table busting costs more than the chips you'd win; that is what the [ICM model](/learn/glossary/icm) measures, covered in the [ICM and the bubble](/learn/strategy/icm-bubble) article. In [bounty](/learn/glossary/bounty) tournaments there's a reward for knocking you out, so opponents call shoves more often and your fold equity shrinks. How play changes over a tournament is in the [tournament stages](/learn/strategy/mtt-stages) article.",
        },
        {
          t: "p",
          text: "Finally, your opponents. In a GTO Wizard study (button, 20bb, big blind ante), against opponents who never bluff preflop the solver nearly stops shoving and opens with a raise, and the more aggressive the players behind, the more all-ins. Against a [calling station](/learn/glossary/calling-station) small pairs and weak aces shove a little more often, suited Broadways less often.",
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
          title: "Waiting for a premium hand while the stack melts",
          text: "With 15bb and an ante every orbit costs 2.5bb: six orbits and the stack is gone. If you fold everything but JJ+ and AK, by the time they come your shove won't scare anyone. On the button our 15bb chart shoves even 22 and A2o.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Raise-folding medium hands",
          text: "Opening to 2bb with a medium hand and folding to a shove throws away 2bb, time after time. In our 15bb chart medium hands shove right away. The normal raise in the chart goes to the strongest hands (AA–TT, AKs) and to some weak ones, for which a small raise is cheaper than a shove (K4s on the button, for example).",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Calling a shove \"because it's an ace\"",
          text: "A5 against A-J has 29% equity, worse than any pair against two higher cards. Against a narrow shove from the first seat a weak ace is usually dominated, and calling with it is an expensive mistake. Shover's range first, then pot odds, then the decision.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What is push-fold in poker?",
      a: "A short-stack strategy: preflop you either put in all your chips (a shove, all-in) or fold. It's mostly used in tournaments with a stack of about 10 big blinds or less; at 12–15bb shoves are mixed with regular raises.",
    },
    {
      q: "At what stack size should you play push-fold?",
      a: "There's no hard line. People often say 10–15bb or less; the HoldemResources Nash tables recommend pure push-fold up to around 10bb. Our 15bb charts already mix all-ins and normal raises.",
    },
    {
      q: "Do you have 10bb or Nash push-fold charts?",
      a: "No. Our [charts](/learn/tools/ranges) start at 15bb; we don't have Nash tables or charts for calling a shove yet. At 15bb the charts show, for each seat, which hands to shove, which to raise and which to fold.",
    },
    {
      q: "What are Nash push-fold tables?",
      a: "Equilibrium shoving and calling ranges for a heads-up game: the small blind only shoves or folds, the big blind only calls or folds. Neither player gains by deviating while the other sticks to the table.",
    },
    {
      q: "How do I decide whether to call a shove?",
      a: "Work out your pot odds: the amount to call divided by the final pot. For example, calling a 15bb shove from the big blind with no ante needs about 46% equity. Then estimate your hand's equity against the shover's whole range and compare.",
    },
  ],
  related: ["mtt-stages", "icm-bubble", "odds-and-outs"],
  terms: ["push-fold", "shove"],
  claims: CLAIMS,
  sources: [
    "Shoves, raises, limps and folds by position: our [preflop charts](/learn/tools/ranges) for opens at 15bb at an 8-handed table (UTG to button computed for 12bb; the small blind from GTO Wizard data, simplified by us, raising to 2.5bb). We have no charts below 15bb, no charts for calling a shove and no Nash tables.",
    "Matchup equities: our [equity calculator](/learn/tools/equity), every board enumerated. The estimate of KQo against the button's shoving range: the same calculator over our 15bb button chart.",
    "Nash tables (heads-up \"shove or fold\" vs \"call or fold\", effective stack, ante versions, push-fold recommended up to around 10bb): HoldemResources.net, \"Heads-up Push/Fold Nash Equilibrium\".",
    "Push-fold from about 12bb in late position and the small blind: LearnWPT on PokerNews, \"Push or Fold? Short-Stacked With Jack-Five Suited in the Small Blind\"; bounties and fold equity: PokerNews, \"How Push-Fold Strategy Changes in Bounty Tournaments\".",
    "Shoving against different opponents (button, 20bb, big blind ante): GTO Wizard on PokerNews, \"When to Open Shove vs. Different Player Profiles\".",
  ],
  seo: {
    title: "Push-fold strategy: short stack shoving guide",
    description: "Push-fold strategy: why a short stack goes all-in, Nash tables, our 15bb charts by position, the small blind and when to call a shove.",
  },
};

export default page;
