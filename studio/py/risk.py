"""How dangerous a doubtful dub line is for the viewer: one score per line from all the evidence, and a tier.

The score depends on WHAT may have changed (a negation, the direction of advice, a card, an action, a size), not on
how sure the model that found it was. The weights are a first guess to be tuned on the operator's edits.
"""

KINDS = {"negation": 100, "direction": 100, "card": 90, "action": 90, "size": 80, "added": 70, "dropped": 60,
         "speaker": 50, "other": 30, "name": 5}
PAIR = 70             # a risky word pair from guides/dub-terms.json
FACTS_DIFFER = 80     # code sees different cards or numbers in the two translations
TWO_SOURCES = 30      # the comparison and the checker both point at the line
TRANSLATOR_SHARE = 0.5  # the translator's own doubt counts as half of a finding of the same kind
TRANSLATOR_ALSO = 10    # ... and adds a little when somebody else already points at the line
RED, ORANGE = 80, 40
SETTLED_DROP = 40     # a re-listen settled the line: it goes one tier down


def tier_of(score):
    return "red" if score >= RED else "orange" if score >= ORANGE else "grey"


def assess(kinds, pair=False, facts_differ=False, two_sources=False, doubt=None, settled=False):
    """kinds: what the comparison and the checker said had changed; doubt: the kind of the translator's own doubt.
    Each piece of evidence counts once. A dictionary hit is a check by code on words the recognisers may have
    lost, so a re-listen of the same audio cannot lower it."""
    score = max([KINDS.get(kind, KINDS["other"]) for kind in kinds], default=0)
    if facts_differ and not {"card", "size"} & set(kinds):
        score = max(score, FACTS_DIFFER)
    if doubt:
        score = score + TRANSLATOR_ALSO if score else KINDS.get(doubt, KINDS["other"]) * TRANSLATOR_SHARE
    if pair:
        score += PAIR
    if two_sources:
        score += TWO_SOURCES
    if settled and not pair:
        score -= SETTLED_DROP
    return score, tier_of(score)
