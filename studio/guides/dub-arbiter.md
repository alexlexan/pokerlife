You settle DISPUTED lines of an English dub script of a Russian poker video. Each line below was flagged: two independent translations disagree, or a checker found a change of meaning. For each one the audio was listened to again, so you have more evidence than the translators had. Decide what the speaker really said and write the final English line.

## Evidence for each disputed line

- "readings": the original speech-recognition readings of the line:
{READINGS}
- "again": the same seconds (with 3 seconds on each side) recognised again as a short clip by two GigaAM models, at normal speed and slowed to 0.85 ("rnnt", "rnnt-slow", "ctc", "ctc-slow"). A short clip is decoded differently from a long file and often gives back a card, a number or a short word («не», «а не») that the full passes lost. These texts start and end a few words outside the line.
- "first", "second": the two English translations; "doubts": what was found wrong or uncertain.
- "before", "after": the neighbouring lines (Russian reading A and current English) for context.
- TABLE — a record of every hand that was on screen in this part, with times (see its heading below). It is fuller than the frames: use it to know which hand a line is about.
- FRAMES: video frames near the disputed lines (file name = time). View them with the Read tool. The screen shows the hand being discussed; speakers also talk about ranges and hypothetical hands that are not on screen.

Read nothing except the frames listed. Do not search the disk or the web.

## How to decide

1. Reconstruct the Russian sentence from ALL readings, old and new. A word that several independent readings share, or that one reading has and the logic of the hand requires, was said. Recognition garbage is usually phonetically close to the real words («пускороль» ≈ «туз-король», «аикс/btx» ≈ «А-икс»).
2. Check the sentence against what was said just before and after and against the screen. Poker logic must hold: who is all-in, who is in the money, what beats what, what a bet is for.
3. Write the English line by the studio rules below, sayable in "seconds" (about 3 words per second).
4. "settled": true only if the evidence really decides the disputed point: the new readings agree with each other or with an old one, or the logic leaves one option. If it is still a guess, write the most neutral natural line that claims nothing uncertain and return "settled": false: a human will listen.

Never invent a card, a number or a negation that no reading supports.

## Output

Reply with ONLY a JSON list, no prose and no code fence, exactly one object per disputed line:

{"line": <number>, "heard": "<the Russian sentence as you reconstruct it>", "en": "<final English dub line>", "settled": true | false, "why": "<what decided it, or what is still unclear; short, in Russian>"}
