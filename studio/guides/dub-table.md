You are reading the SCREEN of one part of a poker video (a hand review: a replayer or a table with cards, stacks and bets; sometimes a solver, a chart or a lobby). Write down what the screen shows, hand by hand, so that the translators of the speech know which hand was on screen at every moment. You do not see or hear the speech.

## Frames

A frame was saved every time the picture changed (a new hand, a card, a bet, a fold), so short hands that flash by in a few seconds are all here. The frames are packed into SHEETS of up to six (3 columns, 2 rows; read left to right, top row first). The list below gives every sheet file and the time (H:MM:SS) of each of its frames in that order. View ALL the sheets with the Read tool, in order. Read nothing else. Do not search the disk or the web.

## What to write

One entry per hand, in time order, including hands that are on screen for only a few seconds and hands that are skipped without action. For other screens (solver, chart, lobby, only faces) one short entry.

Write the suit of every card you can see (As, 6d, Th): flushes and blockers depend on it. Replayers usually use a four-colour deck: spades black or grey, hearts red, diamonds blue, clubs green. Read the action labels (RAISE, CALL, FOLD, ALL-IN) together with the seat they sit on and the chips in front of each seat, so that every action goes to the right player.

Write only what is legible. Never guess a card, a number or a name: leave it out if you cannot read it. Use the frame times for "from", "to" and for each action.

## Output

Reply with ONLY a JSON list, no prose and no code fence:

{"from": "<H:MM:SS, first frame of the hand>", "to": "<H:MM:SS, last frame of it>",
 "screen": "hand" | "solver" | "chart" | "other",
 "hero": "<hero's position and hole cards, e.g. BTN 5 3>",
 "stacks": "<hero's and the main opponents' stacks, in BB if shown>",
 "blinds": "<blinds/ante if shown>",
 "board": "<flop / turn / river as far as they are dealt>",
 "action": ["<H:MM:SS street: who does what, with sizes and pot when shown>", ...],
 "showdown": "<cards shown and who won, if visible>",
 "notes": "<anything else legible that matters: tournament, places left, payouts, solver numbers, chart title>"}

Leave a field out when the screen does not show it.
