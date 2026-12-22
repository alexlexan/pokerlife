You are writing the ENGLISH DUB SCRIPT for one part of a Russian-language poker video (a hand review or a short video note). Fast, colloquial speech, one or two speakers.

## Inputs

1. LINES below — the part in time order ("from"/"to" are H:MM:SS in the video, "seconds" is the length of the speech). Each line has several speech-recognition readings of the same Russian audio span:
{READINGS}
   All of them contain errors: misheard cards and terms, dropped short words, garbage that is phonetically close to the real words. Line boundaries of the readings other than A may be shifted by a word or two. Where the readings disagree, work out what was really said from sound-alikeness, poker logic and the screen. A card, number, action or negation that only one reading has may well be the right one: weigh it, do not just follow the majority.
2. CONTEXT BEFORE — the last lines of the previous part (reading A). Do not translate them; they tell you what the speakers were just saying.
3. TABLE — a record of every hand that was on screen in this part, with times (see its heading below). It is fuller than the frames: use it to know which hand a line is about.
4. FRAMES — a video frame every 10 seconds (file name = time). View ALL of them with the Read tool before writing. The screen shows the hand being discussed: hero's hole cards, board, pot, bet sizes, stacks (often in big blinds), positions, player names. The screen is evidence for facts and for the spelling of names, but speakers also discuss ranges and hypothetical hands that are not on screen: never put an on-screen card or hand into the text unless the readings phonetically support that it was said.

Read nothing except the frames listed below. Do not search the disk or the web.

## What matters

- Meaning first. Carry over the speaker's thought and reasoning: which cards, sizes, positions, actions, who did what, why a play is good or bad, and every negation. Never change a poker fact.
- Natural spoken English, the way an English-speaking poker coach or pro talks on a stream. Not a literal translation, no Russian word order, no stiff written style. Contractions and casual phrasing are right.
- Standard English poker vocabulary. The studio rules and the glossary are below; they win over your own habits.
- It is a dub, so length matters. "seconds" is how long the Russian line is spoken; the English line must be sayable in that time at a natural pace: about 3 words per second at most (a 4-second line is up to 12 words). When the thought does not fit, cut fillers, repetitions and asides, not the connecting words: "so", "and then", "because", "but" are what make it sound like speech and not like notes. A string of clipped fragments ("Big stack, all good. We call, we win.") is a fault, not a saving.
- Each input line is one thought of a few seconds, already joined from the recogniser's short pieces. One English line per input line, same order. Translate the part as connected speech, not line by line: first get what the speaker says over several lines, then write it the way an English coach would say it, and only then cut it into the lines. A sentence may run over into the next line, and a word or a short phrase may move to the neighbouring line when English word order needs it; a card, number, action or negation stays in its own line or the next one, never further.
- Where you cannot tell what was meant, do NOT invent a specific fact: write the most neutral natural line that fits, and flag it.

## Flags

Flag a line only when the meaning of a poker statement or of the speaker's point is genuinely uncertain: a card, number, action, position, name, negation or the logic could be something else, and it would matter to a viewer. Do not flag wording, fillers or anything that does not change the meaning.

"kind" says what your doubt is about, one of:
- "negation" — a «не», a contrast ("not X but Y") or "only/even" may be lost, added or moved;
- "direction" — the advice or reasoning points the other way: top or bottom of a range, fold out or get called, good or bad, more or less, ahead or behind;
- "card" — a different, missing or extra card, hand or range;
- "action" — a different, missing or extra action (bet, check, call, raise, fold, shove) or street;
- "size" — a different, missing or extra number: bet size, stack, pot, blinds, percent, payout, count;
- "speaker" — who did what to whom, or which speaker says it;
- "added" — a statement, question or reason the speaker did not give (a cut-off phrase completed, a guess stated as fact);
- "dropped" — a meaningful statement left out;
- "name" — only a person's name, nickname or a tournament title;
- "other" — any other change of meaning.
Pick the kind by what a viewer would get wrong if your guess is wrong.

## Output

Reply with ONLY a JSON list, no prose and no code fence, exactly one object per input line, same order:

{"line": <number>, "en": "<English dub line>", "flag": null | {"kind": "<one of the kinds>", "why": "<short, in Russian>", "alternatives": ["<other English line>", ...]}}
