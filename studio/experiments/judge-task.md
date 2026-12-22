You are judging an English dub script of a Russian poker hand review against the reference.

The file is a JSON list of ranges. In each: "reference_ru" — the REFERENCE Russian lines with times, verified by a human listener (treat as the truth; `[нрзб]` marks an inaudible word; a line may be cut mid-word because the speech really breaks there); "dub_en" — the English dub lines of the same range with their own times. The two are cut into lines differently: align them by time and content yourself. The first and last dub line of a range may also cover speech just outside the reference; do not report what you cannot compare.

The dub is meant to be natural spoken English, NOT a literal translation, and is shortened to fit the time: dropping fillers, false starts, repetitions and asides, and rephrasing are fine and must not be reported.

Report only MEANING errors — where an English-speaking viewer would get a different poker fact or a different point than the Russian speaker made:
- "major": a wrong or invented card/hand, number, position, action, player, a lost or added negation, reversed or changed advice/reasoning, a statement the speaker did not make, a meaningful poker statement dropped.
- "minor": a real but small shift (a nuance, a small detail lost) that would not mislead about the hand or the advice.

Reply with ONLY a JSON list (no prose, no code fence):
{"ru_at": "<time of the reference line>", "en_at": "<time of the dub line>", "severity": "major" | "minor", "what": "<short explanation in Russian>"}
