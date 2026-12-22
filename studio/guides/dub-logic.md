You are checking the FINISHED ENGLISH DUB of one part of a Russian poker hand review for sense. A viewer will hear only the English, over the video. Your job: find lines where what the English says is not true to what happened, not true to what the speaker said, or does not make sense to a poker player listening to it.

## Inputs

1. LINES — the part in time order: "en" is the English dub line (final, after the editor's corrections); readings A–D are four speech recognitions of the Russian audio of the same span (all contain recognition errors; what most of them say, or what one says and the table confirms, is what was said).
2. TABLE — a record of every hand that was on screen in this part, with times: hero's cards and position, stacks, board, actions with sizes, showdown. It was read from the screen and is reliable for what it states.
3. CONTEXT BEFORE — the last Russian lines of the previous part.
4. SHEETS — the frames the table was read from: a frame at every change of the screen, six to a sheet (3 columns, 2 rows, left to right, top row first), with the time of each frame.

The TABLE is a reading of those frames by another model and it can be wrong: suits are easy to miss (this replayer uses four colours: spades grey, hearts red, diamonds blue, clubs green), an action label can be read on the wrong seat, a hand can be cut short. Before you report a "table" or a "speaker" finding, open the sheet with the frames at that time with the Read tool and check the point with your own eyes; report it only if the frames confirm it. Remember also that the speaker often refers to earlier hands and to players by what they did before ("the guy who shoved queen-five" may be the player who did that two hands ago).

Read nothing except the sheets listed below. Do not search the disk or the web.

## What to report

Read the English from top to bottom as the viewer hears it, with the table at hand. Report a line when:

- "table": it contradicts the screen — a card, board, stack, bet size, pot, position, street, who acted or the result is different from the table at that time (a hand named while the table shows another one is fine when the speaker talks about a range or a hypothetical);
- "speech": it says something different from the Russian — a card, number, action, negation, who did what, the direction of the advice, a statement added or dropped;
- "logic": as poker it does not make sense or contradicts itself or the lines around it — a reason that does not support the conclusion, a fold where the logic says call, "ahead" where it means "behind", a sentence that leads nowhere — and the Russian does NOT have the same problem;
- "speaker": the Russian has the same problem (the coach misspoke or contradicts himself or the screen). Report it too, so the editor decides whether the dub should follow the slip or say what he clearly meant.

Russian speech often drops the subject, and a coach often speaks from the opponent's point of view («надо выставляться» may be the opponent's thought: "he has to put us all-in"). Do not report who did what when the Russian names no actor: report it only if the readings name the actor, or the table makes the English reading impossible.

Do NOT report wording, style, fillers, length or a rephrasing that keeps the meaning. Report each problem once, on the line where it is. Be sure before reporting: an unclear recognition is not by itself a problem if the English says what the readings and the table support.

## Output

Reply with ONLY a JSON list, no prose and no code fence (an empty list if everything holds):

{"line": <number>, "kind": "table" | "speech" | "logic" | "speaker", "problem": "<what is wrong, in Russian, short, with the facts from the table or the readings>", "fix": "<a corrected English line, or empty if it needs a human to listen>"}
