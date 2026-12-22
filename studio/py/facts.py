"""Tell whether two readings of the same speech differ in a poker fact (card, number, action, negation)."""

import difflib
import re


# A change touching any of these words alters a poker fact and always needs a listener to confirm it.
CRITICAL = re.compile(
    r"\d|^(?:не|нет|ни|туз\w*|корол\w*|дам\w*|валет\w*|десят\w*|девят\w*|восьм\w*|семер\w*|шест\w*|"
    r"пят\w*|четыр\w*|четв\w*|тро\w*|трёх|трех|двой\w*|дв[ау]\w*|буб\w*|черв\w*|треф\w*|пик\w*|крест\w*|"
    r"колл?\w*|рейз\w*|фолд\w*|чек\w*|бет\w*|став\w*|пас\w*|\w*пуш\w*|олл-ин\w*|блеф\w*|стек\w*|банк\w*|"
    r"откр\w*|выкин\w*|выкид\w*|сбро\w*|сбра\w*|вскр\w*|защи\w*|лимп\w*|3-?бет\w*|"
    r"тысяч\w*|сот\w*|половин\w*|процент\w*|бб|мб)$"
)
AMBIGUOUS = re.compile(r"[/()]|\bили\b")


NUMBERS = {"один": "1", "одна": "1", "два": "2", "две": "2", "три": "3", "четыре": "4", "пять": "5",
           "шесть": "6", "семь": "7", "восемь": "8", "девять": "9", "десять": "10"}
X_FORMS = {"икс", "кс", "х", "x", "о", "офф", "оф"}
FILLERS = {"да", "ну", "так", "там", "вот", "это", "или", "и", "а", "то", "есть", "типа", "как", "бы", "же",
           "ой", "блин", "короче", "значит", "собственно", "говоря", "в", "общем", "все", "всё"}
SIMILAR = 0.8


def keys(text):
    return re.findall(r"\w+(?:-\w+)*", text.casefold().replace("ё", "е"))


def norm(key):
    """Spelling-free form for comparing readings: 6-о, шестьо and 6о agree; две and 2 agree."""
    parts = [NUMBERS.get(part, part) for part in key.replace("э", "е").split("-")]
    parts = ["x" if part in X_FORMS else part for part in parts]
    joined = "".join(parts)
    for word, digit in NUMBERS.items():
        if joined.startswith(word) and joined[len(word):] in X_FORMS:
            return digit + "x"
    return re.sub(r"^(\d+)(x|о|офф|оф|кс|икс)$", r"\1x", joined)


def norm_keys(text):
    return [norm(key) for key in keys(text)]


def heard_in(words, text):
    """Every word (normalized) is in the text, allowing small spelling differences and joined pairs."""
    pool = norm_keys(text)
    pool += [a + b for a, b in zip(pool, pool[1:])]
    pool += [norm(part) for key in keys(text) if "-" in key for part in key.split("-")]
    return all(any(similar(item, word) for item in pool) for word in map(norm, words))


def similar(first, second):
    """Same word up to spelling. Numbers, short words and suits/ranks of different stems never match."""
    if first == second:
        return True
    if re.findall(r"\d+", first) != re.findall(r"\d+", second) or min(len(first), len(second)) < 5:
        return False
    if is_critical(first) != is_critical(second):
        return False  # растушку is not a spelling of крестушку: one side names a card, the other does not
    if is_critical(first) and first[:3] != second[:3]:
        return False
    return difflib.SequenceMatcher(None, first, second).ratio() >= SIMILAR


def is_critical(key):
    return bool(CRITICAL.search(key)) and key not in FILLERS


def critical_change(before, after, unaided=None):
    """A poker fact changes when a fact word disappears, or a new fact word appears that an unprompted reading
    of the same audio does not contain. Turning a non-word into a term (ауин → олл-ин) is a spelling repair
    only when an independent reading also hears the term."""
    if negation_flips(before, after):
        return True
    matcher = difflib.SequenceMatcher(None, list(map(norm, before)), list(map(norm, after)), autojunk=False)
    for op, i1, i2, j1, j2 in matcher.get_opcodes():
        if op == "equal":
            continue
        mine, theirs = before[i1:i2], after[j1:j2]
        if mine and theirs and len(mine) != len(theirs) and respelled(mine, theirs):
            continue  # the same words joined or split differently: чекбэхайнд / чек бихаинд
        # Negation was compared as a count above; here it only moved (не такой простой = такой непростой).
        removed = [key for key in mine if key not in {"не", "ни"} and not heard_in([key], " ".join(theirs))]
        added = [key for key in theirs if key not in {"не", "ни"} and not heard_in([key], " ".join(mine))]
        if any(is_critical(key) for key in removed):
            return True
        if any(is_critical(key) and (unaided is None or not heard_in([key], unaided)) for key in added):
            return True
    return False


def negation_flips(before, after):
    """плохой → неплохой, коллируем → не коллируем: the number of negations differs.

    A standalone не/ни always counts; a не- prefix counts only when the other side has the same word without it,
    so «непростой» = «не такой простой», and «недорого» is just a word."""
    def count(side, other):
        stems = set(map(norm, other))
        return sum(key in {"не", "ни"} or (key.startswith("не") and len(key) > 4 and key[2:] in stems)
                   for key in map(norm, side))
    return count(before, after) != count(after, before)


def respelled(before, after):
    """Joined spelling is close and every short fact word (не, чек, digits) survives, at least as a prefix."""
    if not similar("".join(map(norm, before)), "".join(map(norm, after))):
        return False
    for side, other in ((before, after), (after, before)):
        others = [norm(key) for key in other]
        for key in map(norm, side):
            if (len(key) < 5 and is_critical(key)) or key.isdigit():
                if not any(item == key or item.startswith(key) for item in others):
                    return False
    return True


def fact_differs(first, second):
    """Two readings disagree about a fact (ignoring spelling, numerals written as words and hyphens)."""
    return critical_change(first, second) or critical_change(second, first)
