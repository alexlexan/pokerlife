"""Checks of an English dub line against the Russian readings that need no model: numbers and cards that were
dropped or appeared from nowhere, and risky word pairs from guides/dub-terms.json."""

import json
from pathlib import Path
import re

from score_gold import tokens


TERMS = Path(__file__).resolve().parent.parent / "guides" / "dub-terms.json"
RU_RANKS = [(r"^ту[зс]", "A"), (r"^корол", "K"), (r"^дам(?:а|у|ы|ой|ами|ок|ки|ку|очк\w*)?$", "Q"), (r"^вал(?:ет|ьт)", "J"),
            (r"^дво(?:йк|ек|ечк)", 2.0), (r"^тро(?:йк|ек|ечк)", 3.0), (r"^четвер(?:к|ок|очк)", 4.0),
            (r"^пятер(?:к|ок|очк)", 5.0), (r"^шестер(?:к|ок|очк)", 6.0), (r"^семер(?:к|ок|очк)", 7.0),
            (r"^восьмер(?:к|ок|очк)", 8.0), (r"^девят(?:к|ок|очк)", 9.0), (r"^десят(?:к|ок|очк)", 10.0)]
RU_PARTS = [(r"^пол(?:пот|банк|овин)", "half"), (r"^трет[ьи]$", "third"), (r"^четверт[ьи]$", "quarter")]
EN_WORDS = {"zero": 0, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9,
            "ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14, "fifteen": 15, "sixteen": 16,
            "seventeen": 17, "eighteen": 18, "nineteen": 19, "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50,
            "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90,
            "deuce": 2, "trey": 3, "twos": 2, "threes": 3, "fours": 4, "fives": 5, "sixes": 6, "sevens": 7,
            "eights": 8, "nines": 9, "tens": 10, "deuces": 2, "treys": 3}
EN_RANKS = {"ace": "A", "aces": "A", "king": "K", "kings": "K", "queen": "Q", "queens": "Q", "jack": "J", "jacks": "J"}
EN_PARTS = {"half": "half", "third": "third", "quarter": "quarter"}
BET_RU = re.compile(r"\b(?:\d|три|четыре|пять|шесть)[- ]?(?:б[еэа][тй]|bet)\w*|\b(?:три|фо|файв)б[еэ]т\w*", re.IGNORECASE)
BET_EN = re.compile(r"\b(?:\d|three|four|five|six)[- ]?bet\w*", re.IGNORECASE)


SHORT = {"А": "A", "A": "A", "К": "K", "K": "K", "Д": "Q", "Q": "Q", "В": "J", "Ж": "J", "J": "J", "T": 10.0}
SHORT_HAND = re.compile(r"(?<![А-Яа-яЁёA-Za-z0-9])([АКДВЖAKQJT2-9]{2,3})[СОсоso]?(?![А-Яа-яЁёA-Za-z0-9])")


def russian_facts(text):
    """Numbers, card ranks and pot fractions named in a Russian reading."""
    found = set()
    for hand in SHORT_HAND.findall(text):   # К6С, КЖ, AK
        if not hand.isdigit():
            found.update(SHORT.get(letter, float(letter) if letter.isdigit() else letter) for letter in hand)
    for token in tokens(BET_RU.sub(" ", text)):
        if isinstance(token, float) or re.fullmatch(r"\d+(?:\.\d+)?", str(token)):
            found.add(float(token))
            continue
        for pattern, value in RU_RANKS + RU_PARTS:
            if re.search(pattern, token):
                found.add(value)
    return found


EN_SHORT = re.compile(r"(?<![A-Za-z0-9])([AKQJT2-9]{2,3})[so]?(?![A-Za-z0-9])")
EN_SHORT_RANKS = {"A": "A", "K": "K", "Q": "Q", "J": "J", "T": 10.0}


def english_facts(text):
    short = [EN_SHORT_RANKS.get(letter, float(letter) if letter.isdigit() else letter)
             for hand in EN_SHORT.findall(text) if not hand.isdigit() for letter in hand]   # AK, KQs, T9
    text = BET_EN.sub(" ", EN_SHORT.sub(lambda m: " " if not m.group(1).isdigit() else m.group(0), text).casefold()).replace(",", "")
    text = re.sub(r"\bone and a half\b", "1.5", text)
    text = re.sub(r"\b([a-z]+)[- ]k\b", lambda m: f"{m.group(1)} thousand" if m.group(1) in EN_WORDS else m.group(0), text)
    text = re.sub(r"(\d+(?:\.\d+)?) ?k\b", lambda m: str(float(m.group(1)) * 1000), text)
    text = re.sub(r"(\d+(?:\.\d+)?) ?(?:m|mil)\b", lambda m: str(float(m.group(1)) * 1_000_000), text)
    found, last = [], None   # last: index in found of a number that the next word may extend
    for word in re.findall(r"\d+(?:\.\d+)?|[a-z]+", text):
        if re.fullmatch(r"\d+(?:\.\d+)?", word):
            found.append(float(word)); last = len(found) - 1
        elif word in EN_WORDS:
            value = float(EN_WORDS[word])
            if last is not None and found[last] % 100 in range(20, 100, 10) and 1 < value <= 9 and word[-1] != "s":
                found[last] += value
            elif last is not None and found[last] >= 100 and found[last] % 100 == 0 and value < 100 and word[-1] != "s":
                found[last] += value
            else:
                found.append(value); last = len(found) - 1
        elif word in {"hundred", "thousand"}:
            scale = 100 if word == "hundred" else 1000
            if last is None:
                found.append(float(scale)); last = len(found) - 1
            else:
                found[last] *= scale
        elif word in {"million", "mil"} and last is not None:
            found[last] *= 1_000_000
        elif word in {"and", "a"} and last is not None:
            continue
        elif word == "half" and last is not None and re.search(r"and a half", text):
            found[last] += 0.5; found.append("half"); last = None
        else:
            if word in EN_RANKS:
                found.append(EN_RANKS[word])
            elif word in EN_PARTS:
                found.append(EN_PARTS[word])
            last = None
    return set(found) | set(short)


def show(value):
    return value if isinstance(value, str) else (str(int(value)) if value.is_integer() else f"{value:g}")


def check_line(readings, english, pairs):
    """Reasons to look at the line: readings is {letter: Russian text}, A first."""
    base, *others = [russian_facts(text) for text in readings.values()]
    agreed = {value for value in base if any(value in other for other in others)}
    anywhere = base.union(*others)
    said = english_facts(english)
    loose = {"half", "third", "quarter"}   # also everyday English words, so only their loss is checked
    reasons = []
    def scaled(value, where):   # 10 and 10K, 500 and 0.5K are one fact said two ways
        return isinstance(value, float) and (value * 1000 in where or value / 1000 in where)

    small = {0.0, 1.0}   # «один», «ноль» are mostly not numbers
    dropped = sorted(show(v) for v in agreed - said - small if not (v == 1.5 and "half" in said or scaled(v, said)))
    added = sorted(show(v) for v in said - anywhere - loose - small if not scaled(v, anywhere))
    if dropped:
        reasons.append("в русском названо, в английском нет: " + ", ".join(dropped))
    if added:
        reasons.append("в английском есть, в русских прочтениях нет: " + ", ".join(added))
    return reasons + risky_pairs(readings, english, pairs)


def risky_pairs(readings, english, pairs):
    """Explanations of the dictionary pairs whose Russian word is in a reading and English word in the line."""
    russian = " ".join(readings.values()).casefold().replace("ё", "е")
    return [pair["why"] for pair in pairs
            if re.search(pair["ru"], russian) and re.search(pair["en"], english, re.IGNORECASE)]


def load_pairs():
    return json.loads(TERMS.read_text(encoding="utf-8"))["pairs"]
