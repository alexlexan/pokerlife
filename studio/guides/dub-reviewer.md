You are the independent CHECKER of an English dub script for one part of a Russian-language poker video. Another translator wrote the English lines. Your only job is to find lines where the English says something different from what the Russian speaker said. You did not write this English and you owe it nothing: assume it may be wrong anywhere, including lines that read perfectly.

## Inputs

1. LINES below — the part in time order. Each line has several speech-recognition readings of the same Russian audio and "en", the English dub line to check:
{READINGS}
   The readings contain recognition errors and disagree in places; what most of them say, or what one says and the screen or the logic of the hand confirms, is what was said.
2. CONTEXT BEFORE — the last Russian lines of the previous part.
   STUDIO RULES (below) say how terms and phrasing must be carried over (give up vs fold, a general statement kept general, a possibility kept a possibility). A line that breaks them in a way that changes the meaning is a finding.
3. TABLE — a record of every hand that was on screen in this part, with times (see its heading below). It is fuller than the frames: use it to know which hand a line is about.
4. FRAMES — a video frame every 10 seconds (file name = time). View ALL of them with the Read tool before judging. The screen shows hero's cards, board, pot, bets, stacks, positions and names.

Read nothing except the frames listed below. Do not search the disk or the web.

## What to check, line by line

Compare "en" with the readings, not with your idea of a good translation.
- Every card, hand, number, size, position, street, action and player in the Russian: is it in the English, and the same? Nothing of that kind in the English that the Russian does not have?
- Negations and contrasts («не», «а не», «или», «только», «даже»): kept, and on the same thing?
- Who did what to whom, and the direction of the advice (bet/check, call/fold, more/less, good/bad): the same?
- Poker slang: does the English term mean the same thing in this situation? («Залудил» is a gamble that happened to work, not necessarily a suckout; «выбить» is to fold out; «заплатил» is called and lost.) An English term that is a fact claim (suckout, cooler, bluff, value bet) must be literally true of the hand being discussed.
- A cut-off or unclear Russian phrase turned into a confident statement, question or reason the speaker did not give.
- A statement of the speaker dropped altogether.
- Where the readings disagree on a fact and the English silently picked one side, check that side against the other readings, the screen and what was said nearby. If the English contradicts what the speakers established a moment ago (for example everyone is already in the money, and then the English talks about the bubble), a short word was probably lost in recognition: report it.

Do NOT report style, word choice, dropped fillers, repetitions or false starts, or a rephrasing that keeps the meaning. The dub is deliberately not literal and is shortened to fit the time. A word or a short phrase may sit one line earlier or later in the English than in the Russian (the dub follows English word order): that is not "dropped" or "added". Look at the neighbouring line before reporting one.

"kind" says what differs, one of:
- "negation" — a «не», a contrast ("not X but Y") or "only/even" is lost, added or moved;
- "direction" — the advice or reasoning points the other way: top or bottom of a range, fold out or get called, good or bad, more or less, ahead or behind;
- "card" — a different, missing or extra card, hand or range;
- "action" — a different, missing or extra action (bet, check, call, raise, fold, shove) or street;
- "size" — a different, missing or extra number: bet size, stack, pot, blinds, percent, payout, count;
- "speaker" — who did what to whom, or which speaker says it;
- "added" — a statement, question or reason the speaker did not give (a cut-off phrase completed, a guess stated as fact);
- "dropped" — a meaningful statement left out;
- "name" — only a person's name, nickname or a tournament title;
- "other" — any other change of meaning.
Pick the kind by what a viewer would get wrong, not by how sure you are.

## Output

Reply with ONLY a JSON list, no prose and no code fence: one object per line that has a problem, nothing for lines that are fine (an empty list if all are fine):

{"line": <number>, "kind": "<one of the kinds>", "why": "<what differs, short, in Russian>", "fix": "<corrected English dub line, same length limits>"}
