// Strategy article "Poker tilt". Keep the structure identical to ru/tilt.ts; claims live in claims/tilt.ts (shared by
// both). Tilt types are Jared Tendler's (checked on the book excerpt); winner's tilt is Ed Miller's "happy tilt".
import { CLAIMS } from "../claims/tilt";
import type { StrategyPage } from "../types";

const page: StrategyPage = {
  slug: "tilt",
  group: "mind",
  title: "Tilt",
  h1: "Poker tilt: what it is and how to stop tilting",
  level: "beginner",
  minutes: 12,
  updated: "2026-12-18",
  published: "2026-12-18",
  card: "Why your game falls apart after a bad beat, how to spot tilt, and what to do before, during and after a session.",
  lead: "Poker [tilt](/learn/glossary/tilt) is when your emotions start making the decisions for you: after a painful hand you play extra hands, call just to see, and try to win it all back. Everyone tilts, from beginners to pros, and it can cost several buy-ins in a single session. Here are the kinds of tilt, how to spot it in yourself and in your opponents, and a simple plan that keeps you from handing out buy-ins.",
  takeaways: [
    "Tilt is any emotional state that pulls you away from your normal game. It isn't only anger: fear and euphoria count too.",
    "A common root of tilt is variance: even a strong hand loses regularly, and that isn't injustice, it's math.",
    "Set your anti-tilt rules before you play: a stop-loss, a time limit, short breaks and reviewing hands after the session.",
    "An opponent on tilt is a reason to play a little sharper, not a reason to needle them.",
  ],
  sections: [
    {
      id: "what",
      title: "What tilt is",
      blocks: [
        {
          t: "p",
          text: "The word comes from pinball: shake the machine too hard and it shows \"TILT\" and cuts the flippers, so the ball rolls on its own and the player has no say anymore. Poker works the same way. After a painful loss your head keeps working, but frustration is now making the calls: you want your money back right now, you want to punish the guy who beat you, or you just want to play something.",
        },
        {
          t: "p",
          text: "PokerNews defines tilt as any emotional state that makes a player deviate from their optimal strategy. That's broader than it sounds. Anger is the most visible form, but fear (you stop making [value bets](/learn/glossary/value-bet) and fold strong hands), boredom and overconfidence after a big win can all put you on tilt too.",
        },
        {
          t: "p",
          text: "Just as important: tilt isn't a character trait, it's a state. It comes and goes, and you can work on it like any other [leak](/learn/glossary/leak) in your game: notice it, write it down, find the cause and decide in advance what you'll do next time.",
        },
      ],
    },
    {
      id: "kinds",
      title: "Types of tilt",
      blocks: [
        {
          t: "p",
          text: "The best-known breakdown comes from mental game coach Jared Tendler in \"The Mental Game of Poker\" (co-written with Barry Carter). He identifies seven types of tilt. In practice they overlap, and many players have their favourites.",
        },
        {
          t: "table",
          head: ["Type of tilt", "What sets it off", "What it looks like at the table"],
          rows: [
            ["Running bad tilt", "A long stretch where nothing goes right", "\"It's not my day anyway\": playing on autopilot, not paying attention"],
            ["Injustice tilt", "A [bad beat](/learn/glossary/bad-beat) or a [cooler](/learn/glossary/cooler)", "Anger at an opponent who \"had no business\" calling"],
            ["Hate-losing tilt", "Losing any pot, even a small one", "Refusing to fold calmly: \"I'm not giving him this pot\""],
            ["Mistake tilt", "You played a hand badly yourself", "Beating yourself up, followed by even stranger decisions"],
            ["Entitlement tilt", "Losing to a weaker player", "Feeling that winning is owed to you by your skill"],
            ["Revenge tilt", "One opponent beat you or got under your skin", "Hunting a single player, extra raises aimed at him"],
            ["Desperation tilt", "A big loss in the session", "Trying to win it back at any cost: higher stakes, a \"last\" deposit"],
          ],
          caption: "Jared Tendler's seven types of tilt; the descriptions are our summary.",
        },
        {
          t: "p",
          text: "One type that amateurs know well isn't on that list: winner's tilt. Ed Miller in Card Player calls it \"happy tilt\": after a big win a player enters pots wider than usual, rarely folds and, if they like to bluff, bluffs more. Miller writes that such players \"feel bulletproof\" and stop thinking clearly about their decisions.",
        },
        {
          t: "callout",
          tone: "note",
          title: "Build your tilt profile.",
          text: "Tendler suggests answering a few questions right after a session, while it's fresh: what set you off, what you told yourself, how it felt physically and when you stopped thinking. Your answers add up to your tilt profile, and it's worth writing down. After a few entries you'll see which type of tilt is yours and how it starts.",
        },
      ],
    },
    {
      id: "signs",
      title: "Signs of tilt: how to spot it in yourself",
      toc: "Signs of tilt",
      blocks: [
        {
          t: "p",
          text: "From the inside, tilt is almost invisible: your decisions feel reasonable, it's just \"what the spot calls for today\". So watch what you do, not how you feel. Rough rule: if you recognize two or three items, you're most likely already tilting.",
        },
        {
          t: "list",
          items: [
            "**You play hands outside your chart.** For example, you open K7 or Q9 offsuit from early position, even though in our 100bb charts both are a fold from UTG.",
            "**You call \"to see\".** You already know you're behind, but you pay off to showdown because \"maybe he's bluffing again\".",
            "**You bluff players who never fold.** A bluff barely works against a [calling station](/learn/glossary/calling-station), but on tilt that's exactly who you want to push off a hand.",
            "**You go after one opponent.** You enter pots because the player who beat you is in them, not because you have the right hand and position.",
            "**You move up to win it back.** You sit at a bigger game or fire an extra [re-entry](/learn/glossary/re-entry) in a tournament that wasn't in your plan.",
            "**You decide too fast, or stop betting altogether.** Angry tilt speeds up your clicks; fearful tilt turns every opponent bet into \"he has the nuts, obviously\".",
          ],
        },
        {
          t: "p",
          text: "There are physical signals that show up before the mistakes: a racing heart, shallow breathing, an inner voice going \"of course, again\". PokerNews advises catching tilt at this stage: it's much easier to control while it's just starting.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "A one-question check.",
          text: "Before you enter a pot, ask yourself: would I play this hand at the start of the session if I were winning? If the answer is no, you're playing your emotions, not your cards.",
        },
      ],
    },
    {
      id: "variance",
      title: "A common root of tilt: variance",
      toc: "Variance",
      blocks: [
        {
          t: "p",
          text: "Much tilt grows out of one misunderstanding: the feeling that correct play should win every hand. But in poker you control your decisions, not the cards. Over a short stretch [variance](/learn/glossary/variance) decides, and even a perfectly played hand loses regularly.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            { cards: ["As", "Ad"], title: "You: AA", note: "Pair of aces: 95.5% before the river", win: true },
            { cards: ["Kc", "Kh"], title: "Opponent: KK", note: "Pair of kings: 4.5%, two outs" },
          ],
          board: ["9s", "7d", "2c", "4h"],
          caption: "Aces against kings before the river. The kings need one of the two kings left: {Kd} or {Ks}.",
        },
        {
          t: "p",
          text: "A classic example. You're dealt {As}{Ad}, your opponent has {Kc}{Kh}, and all the chips go in before the flop. At that point the aces have about 81% and the kings about 19%. For the kings this is a cooler: hardly anyone folds that hand, and nobody made a mistake. After the turn the kings have two outs left, {Kd} and {Ks}. There are 44 unseen cards (52 minus four in the players' hands and four on the board), so the chance is 2 in 44, about 4.5%.",
        },
        {
          t: "p",
          text: "The river is the {Ks}, and the pot goes to your opponent. For you it's a bad beat; for him it's a [suck-out](/learn/glossary/suck-out). It hurts, but notice: play that preflop all-in 100 times and the aces lose about 19 of them. It isn't \"unfair\" and the site isn't rigged; that's just the normal frequency. Your profit comes from getting the money in with 81%, not from winning every one of those pots.",
        },
        {
          t: "p",
          text: "A run of several hands like that in a row is a [downswing](/learn/glossary/downswing). How to get through one without hurting your money is covered in the article on [bankroll management](/learn/strategy/bankroll): the buy-in cushion and the points at which to move down. A healthy bankroll reduces tilt on its own: when a day's loss is a small slice of your poker money, it's much easier to let it go.",
        },
        {
          t: "tool",
          tool: "equity",
          text: "See for yourself how often a strong hand loses: an equity calculator for any hands and boards.",
        },
      ],
    },
    {
      id: "plan",
      title: "An anti-tilt plan: before, during and after play",
      toc: "Anti-tilt plan",
      blocks: [
        {
          t: "p",
          text: "Fighting tilt with willpower at the table is a poor strategy: that's exactly when you think least clearly. Make the decisions in advance, with a cool head, and write them down. Here's a simple plan you can adapt to yourself.",
        },
        {
          t: "steps",
          items: [
            {
              title: "Before the session: a stop-loss and a time limit",
              text: "Decide at what loss you get up from the table. For cash games, PokerNews advises walking away after losing two or three buy-ins, however well you think you're playing. In tournaments, decide in advance how many entries you're willing to buy, re-entries included. And set a time limit: playing far longer than planned is one of the common causes of tilt.",
            },
            {
              title: "Before the session: an A-game checklist",
              text: "Write down three to five points about how you play at your best: \"I open by the chart\", \"I don't call the river without a reason\", \"I don't bluff calling stations\". Keep the list in front of you and check it when things go wrong.",
            },
            {
              title: "During: short breaks",
              text: "Feel the first signals? Get up from the table. Nathan Williams (BlackRain79) on PokerNews recommends sitting out of all your tables for five minutes at that point, taking a walk, and calmly deciding whether to keep playing or stop.",
            },
            {
              title: "During: slow down and mark the hand",
              text: "If you carry on, take a few extra seconds on every decision and talk yourself through your opponent's range. Don't analyze a tricky hand at the table: mark it and come back to it later.",
            },
            {
              title: "After: review and notes",
              text: "Go over the marked hands with a fresh head, with an equity calculator or a friend. Judge the decisions, not the results: a correct call that lost is still correct. Add to your tilt profile what set you off today.",
            },
          ],
        },
        {
          t: "p",
          text: "A separate rule: don't sit down to play tired, drunk, angry after work, or when your head is somewhere else. PokerNews lists fatigue, alcohol, stress and sessions longer than planned among the causes of tilt. This is one case where the best decision is made before the first hand.",
        },
        {
          t: "callout",
          tone: "note",
          title: "If poker has stopped being a game.",
          text: "If you keep reloading your account to win it back, or can't stop, that's no longer tilt but a reason to take a long break. Many poker rooms let you set a deposit limit or lock yourself out of your account for a while.",
        },
      ],
    },
    {
      id: "opponents",
      title: "An opponent on tilt: how to spot it and how to play",
      toc: "Opponents on tilt",
      blocks: [
        {
          t: "p",
          text: "You're not the only one who tilts; your opponents do too. The signs are the same, just seen from outside: a player who sat quietly for an hour loses a big pot and suddenly plays every other hand, bets faster and bigger, and comments on hands in the chat or at the table. If you keep notes on player types, that's a cue to change the label; more in the article on [player types](/learn/strategy/player-types). Tilt can be quiet, too: the opponent stops defending the blinds and folds to any pressure.",
        },
        {
          t: "p",
          text: "Alan Schoonmaker in Card Player splits tilting opponents into two groups, and you play each one differently.",
        },
        {
          t: "grid",
          items: [
            {
              title: "Gone wild",
              text: "Plays like a [maniac](/learn/glossary/maniac). Tighten your preflop entries and bluff less. With a strong hand, don't be quick to fold on the river: he often bets with worse.",
            },
            {
              title: "Scared",
              text: "Folds to any pressure. Steal his blinds more often and bluff more, and skip thin value bets against him. Respect his bets and raises: if he's putting money in, he has a hand.",
            },
          ],
        },
        {
          t: "p",
          text: "Against winner's tilt, Ed Miller gives similar advice with the focus on value: this player calls far too wide. Value-bet thinner, play strong hands fast and don't try to bluff him: he's the worst opponent to bluff. The behavioural details (timing, bet sizes, table talk) are covered in the article on [tells](/learn/strategy/tells).",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Don't needle.",
          text: "Schoonmaker calls criticizing a tilting player extremely foolish: a jab is more likely to sober him up or make him leave the table than win you chips. Be polite, don't explain opponents' mistakes to them, and just play your game. Deliberately getting under people's skin is bad etiquette, and it has nothing to do with strategy.",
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
          title: "\"One more hand and I'm out\"",
          text: "Your stop-loss has been hit, but you stay to \"win back at least some of it\". That's exactly when the rule matters most: a decision made in advance beats the one you'll make while down. Get up and close the table.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Treating a bad beat as your mistake",
          text: "You got all your chips in with 81% and lost, and you conclude that \"aces should be played more carefully\". That's how running-bad tilt turns into fearful tilt. Judge a decision by what you knew when you made it, not by the river card.",
        },
        {
          t: "callout",
          tone: "warn",
          title: "Missing your own winner's tilt",
          text: "After a big win it feels like it's your day and you can play wider. That's tilt too, just a pleasant one. Go back to your checklist: chips you've won are worth exactly as much as your own.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What is tilt in poker, in simple terms?",
      a: "It's the state where, after a setback (or a big win), emotions start deciding for you: you play extra hands, call without a reason and try to win it back fast. The word comes from pinball, where \"TILT\" cut off the controls.",
    },
    {
      q: "How do you avoid tilt in poker?",
      a: "Set rules before you play: a stop-loss (in cash games, for example, two or three buy-ins), a time limit and a number of tournament entries. At the table, take short breaks at the first signs of anger, and review tricky hands after the session. And don't play tired or after drinking.",
    },
    {
      q: "How do you get off tilt in the middle of a session?",
      a: "Get up from the table for at least five minutes, take a walk and decide honestly whether to keep playing or stop. If you carry on, slow down and play strictly by your chart. If your stop-loss has been hit, stop, no exceptions.",
    },
    {
      q: "How can you tell an opponent is on tilt?",
      a: "He changes style sharply after losing a pot: plays many more hands, bets faster and bigger, argues or comments. Less often tilt is quiet: the player starts folding to any pressure. Against the wild one, play tighter and bluff less; against the scared one, do the opposite: steal the blinds and apply pressure.",
    },
  ],
  related: ["bankroll", "player-types", "tells"],
  terms: ["tilt", "bad-beat", "cooler", "suck-out", "leak"],
  claims: CLAIMS,
  sources: [
    "Definition of tilt, its causes and signs, catching it early, and the two-to-three buy-in stop-loss for cash games: PokerNews, Matthew Pitt, \"What Is Tilt in Poker and How to Avoid It?\" (February 2026), pokernews.com/strategy/what-is-tilt-in-poker-and-how-to-avoid-it-50422.htm.",
    "Five-minute breaks and marking hands to review after the session: PokerNews, Nathan Williams, \"5 Effective Ways to Reduce Tilt at the Micros\", pokernews.com/strategy/5-effective-ways-to-reduce-tilt-at-the-micros-22850.htm.",
    "The seven types of tilt and the tilt profile: Jared Tendler and Barry Carter, \"The Mental Game of Poker\"; book excerpt at thehendonmob.com/?p=1927.",
    "Winner's tilt (\"happy tilt\"): Ed Miller, \"Avoiding Happy Tilt\", Card Player (2011). How to play against tilting opponents and why not to needle them: Alan Schoonmaker, \"Tilt – Part III: Exploiting It\", Card Player (2006).",
    "AA vs KK equities: our [equity calculator](/learn/tools/equity); hands \"outside the chart\": our 100bb opening charts. Term definitions follow the PokerLoop [glossary](/learn/glossary).",
  ],
  seo: {
    title: "Poker tilt: types, signs and how to stop tilting",
    description: "Poker tilt explained: what it is, the main types of tilt, how to spot it in yourself and your opponents, and a plan to stop losing money to emotions.",
  },
};

export default page;
