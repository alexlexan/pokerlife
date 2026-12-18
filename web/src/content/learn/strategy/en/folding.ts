// Strategy article "When to fold in poker". Keep the structure identical to ru/folding.ts; claims live in
// claims/folding.ts (shared by both).
import { CLAIMS } from "../claims/folding";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "folding",
  group: "streets",
  title: "When to fold in poker",
  h1: "When to fold in poker: preflop, draws and the river",
  level: "beginner",
  minutes: 11,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "Why folding is the most common and a profitable decision: dominated hands, draws at the wrong price, top pair against a nit's raise, and the hero call.",
  lead: "When to fold in poker is a question worth more money than any fancy bluff. Folding is the most common action at the table: before the flop you throw away most of your hands, and after the flop a fold saves chips whenever the price of a call is higher than your chances. Here is which hands to fold against a raise, when to give up a draw, how to let go of a strong-looking hand on the river, and how a hero call differs from a disciplined fold.",
  takeaways: [
    "Most hands are folded before the flop: at 100bb our charts open {{open:100:UTG}} from UTG, and everything else is a fold.",
    "Fold dominated hands against a raise: at 40bb, KJ offsuit against a UTG open is a fold from both the cutoff and the button.",
    "A draw is worth a call only if your chance to hit is at least the equity you need: call / (pot + bet + call).",
    "Chips already in the pot are not yours. Decide on the price of the call now, not on how much you have put in.",
    "Call a big river bet only if the opponent has at least the required share of bluffs: 33.3% against a pot-sized bet.",
  ],
  sections: [
    {
      id: "why",
      title: "Why folding is the most common decision",
      toc: "Why fold",
      blocks: [
        {
          t: "p",
          text: "To [fold](/learn/glossary/fold) is to throw your cards away: you leave the hand, and the chips you have already bet stay in the pot. Beginners feel a fold is a loss. In fact it is the most common decision and one of the most profitable: every fold in a bad spot is chips you didn't hand to an opponent.",
        },
        {
          t: "p",
          text: "Most folds happen before the flop. In our 100bb charts (8-handed table) you open {{open:100:UTG}} of hands from UTG and {{open:100:BTN}} from the button. Everything else is a fold: even on the button more than half of your hands go into the muck. KJ offsuit from UTG at 100bb, for example, is a fold. Which hands to play and why position matters so much is covered in [\"Poker starting hands\"](/learn/strategy/starting-hands) and [\"Poker positions\"](/learn/strategy/positions#how-many).",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Don't fold when you can check.",
          text: "If there is no bet in front of you, a [check](/learn/glossary/check) costs nothing: you see the next card or the showdown for free. Folding without a bet just gives away your chance to win the pot.",
        },
      ],
    },
    {
      id: "preflop",
      title: "Folding preflop against a raise: dominated hands",
      toc: "Folding to a raise",
      blocks: [
        {
          t: "p",
          text: "Once someone has raised, you are playing against their range, not against random cards. The most expensive hands here are [dominated](/learn/glossary/dominated-hand) ones: they share a card with the raiser's strong hands but have a weaker kicker. When they pair up, they often lose to the same pair with a better kicker, and they lose a big pot.",
        },
        {
          t: "p",
          text: "Our charts for answering an open are built for 40bb and 25bb (we have no 100bb charts for facing an open). At 40bb against a UTG open, the cutoff and the button fold KJ, QJ, KT and A9 offsuit. The first seat's range is full of AK, AQ, AJ and KQ, the hands that dominate them. Against the same open the cutoff also folds the small pairs 44, 33 and 22.",
        },
        {
          t: "table",
          head: ["Hand", "CO vs UTG", "BTN vs UTG", "BB vs UTG"],
          rows: [
            ["KJo", "Fold", "Fold", "Call"],
            ["QJo", "Fold", "Fold", "Call"],
            ["KTo", "Fold", "Fold", "Call"],
            ["A9o", "Fold", "Fold", "Call"],
          ],
          caption: "Our 40bb charts (based on the SPR charts), default opponent. The big blind calls: part of its bet is already in the pot, so it has the least to add.",
        },
        {
          t: "p",
          text: "Who raised matters. A cutoff open is wider and weaker, so the same KJ offsuit on the button at 40bb is a call. One hand: a fold against the first seat and a call against a late one.",
        },
        {
          t: "p",
          text: "If you opened and an opponent came back with a [3-bet](/learn/glossary/3-bet), the bar is even higher. We don't have charts for facing a 3-bet yet; the general principles are in [\"3-bet in poker\"](/learn/strategy/3-bet#facing): out of position you call less, and with a short stack the choice often comes down to all-in or fold.",
        },
        {
          t: "tool",
          tool: "ranges",
          text: "Open the 40bb spot \"button against a UTG open\" and find KJ, QJ, KT and A9 offsuit.",
          href: "/learn/tools/ranges?stack=40&sit=vsOpen&hero=BTN&vs=UTG",
        },
      ],
    },
    {
      id: "draws",
      title: "Folding a draw when the price is wrong",
      toc: "Folding draws",
      blocks: [
        {
          t: "p",
          text: "A draw is a hand that is one card short. Whether to call or fold with it depends not on how pretty the draw is but on the price: compare your chance to hit with the [pot odds](/learn/glossary/pot-odds). Required equity = call / (pot + bet + call). How to count outs and odds is covered in detail in [\"Poker odds and outs\"](/learn/strategy/odds-and-outs#pot-odds).",
        },
        {
          t: "pokerTable",
          street: "Turn",
          pot: "175",
          board: ["Ks", "7d", "6h", "2c"],
          seats: [
            { pos: 1, name: "You", stack: "950", state: "active", cards: ["9c", "8c"] },
            { pos: 4, name: "Opponent", stack: "875", bet: "75", cards: ["xx", "xx"] },
          ],
          caption: "The pot was 100, the opponent bets 75, three quarters of the pot. You have an open-ended straight draw: any ten or five makes it.",
        },
        {
          t: "p",
          text: "You hold an [open-ended straight draw](/learn/glossary/open-ended-straight-draw), 8 outs. With one card to come, your chance to make the straight is 17.4%. Final pot: 100 + 75 + 75 = 250. Required equity: 75 / 250 = 30%. 17.4% is less than 30%, so the call loses money: this is a fold.",
        },
        {
          t: "p",
          text: "With a [gutshot](/learn/glossary/gutshot) (4 outs) on the turn your chance is even lower, 8.7%. Even a small bet of 25 into 100 needs 25 / (100 + 25 + 25) ≈ 16.7%, and a gutshot doesn't cover it.",
        },
        {
          t: "p",
          text: "Only [implied odds](/learn/glossary/implied-odds) justify calling at the wrong price: the money the opponent will pay when your draw comes in. That works only if they have a deep stack and pay off river bets. How much you need to win later is worked out in the section [on implied odds](/learn/strategy/odds-and-outs#implied). If everyone can see the straight on the river, or the opponent will fold to your bet, count only what is already in the pot.",
        },
      ],
    },
    {
      id: "river",
      title: "Folding a strong-looking hand on the river",
      toc: "River folds",
      blocks: [
        {
          t: "p",
          text: "The hardest fold is [top pair](/learn/glossary/top-pair) with a good kicker. The hand looks strong, but on the river what matters is not your hand but what the opponent takes this exact action with. An example. At 100bb you open {Ac}{Kd} from the button, and a nit calls from the big blind.",
        },
        {
          t: "pokerTable",
          street: "River",
          pot: "350",
          board: ["Kh", "9s", "5c", "2d", "7h"],
          seats: [
            { pos: 1, name: "You", bet: "50", state: "active", cards: ["Ac", "Kd"] },
            { pos: 4, name: "Nit", bet: "200", cards: ["xx", "xx"] },
          ],
          caption: "Numbers are simplified: the pot is 100 before the river. The nit checks, you bet 50, he raises to 200.",
        },
        {
          t: "p",
          text: "You bet the flop, the [nit](/learn/glossary/nit) called, and the turn went check-check. On the river he checks, you bet 50, and he [check-raises](/learn/glossary/check-raise) to 200. Work out the price: you need to add 150, the final pot is 100 + 50 + 200 + 150 = 500, and the required equity is 150 / 500 = 30%. The call pays only if at least 30% of the nit's raises are bluffs.",
        },
        {
          t: "p",
          text: "What can he hold? A [set](/learn/glossary/set) (99, 77, 55 or 22), [two pair](/learn/glossary/two-pair), a straight with 86 (5-6-7-8-9). All of them beat your top pair. And a nit hardly ever bluff-raises the river: without a strong hand he checks and folds. As [\"Poker player types\"](/learn/strategy/player-types) puts it, a nit's raise on the turn or river is almost always a strong hand, and there is no shame in folding top pair here.",
        },
        {
          t: "p",
          text: "The same rule works against a passive player who has only called all night. A [calling station](/learn/glossary/calling-station) pays off with any pair but raises almost only with strong hands. If such an opponent suddenly raises the river, that is a reason to fold, not to call \"to see it\".",
        },
      ],
    },
    {
      id: "showdown-value",
      title: "Showdown value: check instead of bet-and-fold",
      toc: "Showdown value",
      blocks: [
        {
          t: "p",
          text: "[Showdown value](/learn/glossary/showdown-value) is the strength of a medium hand that can win at showdown but is too weak to [bet for value](/learn/glossary/value-bet). An example: you hold {Jh}{Tc} on {Ks}{Jc}{6d}{3h}{2s}, a [middle pair](/learn/glossary/middle-pair). The opponent checks to you on the river.",
        },
        {
          t: "p",
          text: "If you bet, you will mostly get called by better hands, kings and jacks with a better kicker, while missed draws like Q-T, which you already beat, will fold. Worse, if you get raised you have to fold a hand that could have won at showdown. Betting middle pair here turns it into a bluff. Checking behind keeps its showdown value: you see the opponent's cards for free and beat everything weaker.",
        },
        {
          t: "callout",
          tone: "note",
          title: "Rule of thumb.",
          text: "Before a river bet, ask: \"What worse hand pays me?\" If almost no worse hands will call while better ones call or raise, check. Then you won't have to choose between a fold and an expensive call.",
        },
      ],
    },
    {
      id: "hero-call",
      title: "Hero call or disciplined fold",
      toc: "Hero call",
      blocks: [
        {
          t: "p",
          text: "A [hero call](/learn/glossary/hero-call) is a call with a weak hand against a big bet, betting that the opponent is bluffing. On streams a good hero call looks spectacular, but the decision should rest on counting, not on a feeling. A hand that beats only bluffs is a [bluff catcher](/learn/glossary/bluff-catcher), and there is a simple test for it: the share of bluffs in the opponent's betting range against the equity you need.",
        },
        {
          t: "table",
          head: ["Opponent's bet", "Math (pot 100)", "Bluffs needed, at least"],
          rows: [
            ["⅓ pot", "33 / (100 + 33 + 33) = 33 / 166", "≈ 20%"],
            ["½ pot", "50 / (100 + 50 + 50) = 50 / 200", "25%"],
            ["¾ pot", "75 / (100 + 75 + 75) = 75 / 250", "30%"],
            ["Pot", "100 / (100 + 100 + 100) = 100 / 300", "≈ 33.3%"],
            ["Two pots", "200 / (100 + 200 + 200) = 200 / 500", "40%"],
          ],
          caption: "Required equity = call / final pot. The bigger the bet, the more bluffs the opponent needs for your call to pay.",
        },
        {
          t: "p",
          text: "How to apply it is shown in detail in [\"Poker hand ranges\"](/learn/strategy/hand-ranges#reading). There the opponent bets ¾ pot on the river with 18 strong combos and 8 bluffs: 8 / 26 ≈ 30.8%, just above the 30% needed, a borderline call. If the opponent bluffs a little less, the same call becomes a fold.",
        },
        {
          t: "list",
          items: [
            "**A hero call** is justified when you have a [read](/learn/glossary/read): the opponent has shown bluffs, pushes in every hand like a [maniac](/learn/glossary/maniac), or their line contains few strong hands.",
            "**A disciplined fold** is for players who hardly ever bluff the river: a nit, a passive recreational player, someone betting big for the first time in an hour.",
            "**Without a read**, a rule of thumb: against an unknown opponent, start by folding borderline hands and adjust once you know the player.",
          ],
        },
      ],
    },
    {
      id: "sunk-cost",
      title: "\"I've already put in so much\": the chips in the pot aren't yours",
      toc: "\"Already invested\"",
      blocks: [
        {
          t: "p",
          text: "A common beginner thought: \"I've bet three streets, it would be silly to fold now.\" But the chips in the pot no longer belong to you; whoever has the best hand will win them. The decision rests only on what lies ahead: what the call costs now and how often you win. Your earlier bets don't enter that math.",
        },
        {
          t: "p",
          text: "The exception is when you are [pot committed](/learn/glossary/pot-committed). That is not \"I've already invested\" but the same arithmetic: what's left of your stack is small next to the pot, so the call becomes very cheap. Say the pot is 1,000, you have 200 left, and the opponent moves all-in. You add 200, the final pot is 1,000 + 200 + 200 = 1,400, and the required equity is 200 / 1,400 ≈ 14.3%. With cards still to come, almost any pair or draw has 14%, so folding here is usually a mistake. How to avoid getting into such spots with a weak hand is covered in the section [on SPR](/learn/strategy/bet-sizing#spr).",
        },
      ],
    },
    {
      id: "tournaments",
      title: "Tournaments: fold more near the bubble",
      toc: "Tournaments",
      blocks: [
        {
          t: "p",
          text: "In a cash game chips are money; in a tournament they aren't. Just before the payouts, on the [bubble](/learn/glossary/bubble), busting costs more than winning the same number of chips gains you: whoever busts on the bubble leaves with nothing. This is what [ICM](/learn/glossary/icm) describes, the model that converts tournament chips into money based on the payout structure.",
        },
        {
          t: "p",
          text: "The practical takeaway is simple: near the bubble and at the final table, hands you would happily call an all-in with early in the tournament are often worth folding, especially when an opponent with a bigger stack can knock you out. It works the other way too: your opponents near the bubble also gain by folding more, so a big stack can pressure them with bets.",
        },
        {
          t: "tool",
          tool: "icm",
          text: "Enter final-table stacks and payouts and see how much money each player's chips are worth.",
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
          title: "Calling the river \"to see it\"",
          text: "Curiosity is an expensive habit. If the count says the opponent has fewer bluffs than the share you need, a river call loses money in the long run, even though you sometimes catch a bluff. If you want to know what they had, watch other people's showdowns.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Folding to every bet",
          text: "The opposite extreme. A third-pot bluff pays if you fold more than 33 / (100 + 33) ≈ 25% of the time. Whoever gives up the pot to every small bet pays opponents to bluff with any two cards. Against small bets you need very little equity: about 20%, per the table above.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Not letting go of a big pair",
          text: "Pocket kings or queens are a strong hand before the flop, but not after a nit's three big bets on an ace-high board. Judge your hand by the opponent's actions, not by how good your cards looked preflop.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "When should you fold in poker?",
      a: "Preflop: every hand outside the chart for your seat, and dominated hands against a raise. After the flop: when your chance to win is below the equity you need, call / (pot + bet + call). On the river: when the opponent has fewer bluffs than that share.",
    },
    {
      q: "How often should you fold preflop?",
      a: "Most of the time. In our 100bb charts you open {{open:100:UTG}} of hands from UTG and {{open:100:BTN}} from the button when everyone folds to you. Against a raise there are even fewer hands worth playing.",
    },
    {
      q: "Should you ever fold top pair?",
      a: "Sometimes, yes. If a tight or passive opponent suddenly raises the turn or river, almost all of their range beats top pair. Compare the share of bluffs you can expect with the equity you need: facing a raise where you need 30% and there are almost no bluffs, top pair is a fold.",
    },
    {
      q: "What is a hero call?",
      a: "A call with a weak hand against a big bet, betting that the opponent is bluffing. It's justified if the betting range has at least as many bluffs as the equity you need: for example, 30% against a ¾-pot bet.",
    },
    {
      q: "Can you fold when there is no bet?",
      a: "The rules allow it, but it's a mistake: a check costs nothing, while a fold gives up the pot without a fight. Fold when there is a bet in front of you.",
    },
  ],
  related: ["starting-hands", "odds-and-outs", "player-types"],
  terms: ["fold", "hero-call", "showdown-value"],
  claims: CLAIMS,
  sources: [
    "100bb opens: [our preflop charts](/learn/tools/ranges), a version of GTO Wizard's charts simplified for recreational players. 40bb answers to an open: the SPR charts.",
    "Odds by outs: combinatorics (46 unseen cards on the turn); pot odds and bluff shares are worked out in the text.",
    "How nits and calling stations play: [\"Poker player types\"](/learn/strategy/player-types) and its sources.",
    "Terms follow the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "When to fold in poker: preflop, draws, river",
    description: "When to fold in poker: dominated hands against a raise, draws at the wrong price, top pair vs a nit's raise, the hero call and ICM on the bubble.",
  },
};

export default page;
