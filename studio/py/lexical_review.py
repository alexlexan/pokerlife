"""Rank unusual Russian words for bounded audio review."""

import re


LEXICAL_CONTEXT_MS = 2500
LEXICAL_MS_PER_TEN_MINUTES = 60_000
RUSSIAN_WORD = re.compile(r"[а-я]{5,}(?:-[а-я]+)*")


def lexical_candidates(words, normalized, is_known, poker_terms, allowed_words, is_poker_fact, excluded_ids):
    domain_terms = set(poker_terms)
    vocabulary = domain_terms | set(allowed_words)

    def domain_word(key):
        return key in domain_terms or (key not in {"не", "нет"} and is_poker_fact(key))

    def known_form(key):
        return key in vocabulary or is_known(key)

    candidates = []
    for index, (word, key) in enumerate(zip(words, normalized, strict=True)):
        if (word["id"] in excluded_ids or word["startMs"] is None or word["endMs"] <= word["startMs"]
                or not RUSSIAN_WORD.fullmatch(key) or known_form(key)
                or ("-" in key and all(known_form(part) for part in key.split("-")))):
            continue
        neighbors = normalized[max(0, index - 3):index] + normalized[index + 1:index + 4]
        poker_context = any(domain_word(neighbor) for neighbor in neighbors)
        possible_join = any(is_known(key[:cut]) and is_known(key[cut:]) for cut in range(3, len(key) - 2))
        signal = {
            "code": "unusual_word", "wordId": word["id"], "text": word["text"],
            "startMs": word["startMs"], "endMs": word["endMs"], "confidence": word["confidence"],
            "pokerContext": poker_context, "possibleJoin": possible_join,
        }
        candidates.append(signal)
    return sorted(candidates, key=lambda signal: (
        not signal["pokerContext"], not signal["possibleJoin"], signal["confidence"], signal["startMs"],
    ))


def add_lexical_windows(windows, candidates, duration, *, reserved_ms=0):
    # Charge the entire clip, even when it overlaps the usual review queue.
    budget = duration * LEXICAL_MS_PER_TEN_MINUTES // 600_000
    selected = 0
    for signal in candidates:
        start, end = signal["startMs"], signal["endMs"]
        window = next((item for item in windows if item["startMs"] <= start and end <= item["endMs"]), None)
        if window is None:
            window = {"startMs": max(0, start - LEXICAL_CONTEXT_MS),
                      "endMs": min(duration, end + LEXICAL_CONTEXT_MS), "signals": []}
        if not window.get("lexicalReview"):
            length = window["endMs"] - window["startMs"]
            if reserved_ms + selected + length > budget:
                continue
            selected += length
            window["lexicalReview"] = True
            if not window["signals"]:
                windows.append(window)
        window["signals"].append(signal)

    windows.sort(key=lambda window: (window["startMs"], window["endMs"]))
    for index, window in enumerate(windows, start=1):
        window["id"] = f"{index:02d}"
    return {"budgetMs": budget, "selectedMs": selected, "candidateCount": len(candidates),
            "selectedCount": sum(signal["code"] == "unusual_word"
                                 for window in windows for signal in window["signals"])}
