"""Score ASR passes against the operator's reference text (studio/calibration/gold/<case>.json).

Two numbers per pass: word errors and places where a poker fact differs (cards, amounts, actions, negations).
Different spellings of the same speech are not errors: 3-бет = трибэт, полтора = 1,5, колл = кол, туз король =
тузкороль. A reference «[нрзб]» matches anything.
"""

import argparse
import json
from pathlib import Path
import re

from whisper_json import pass_words
from facts import fact_differs


UNKNOWN = "*"
NUMBER_WORDS = {
    "ноль": 0, "нуля": 0, "один": 1, "одна": 1, "одно": 1, "одного": 1, "одной": 1, "одну": 1,
    "два": 2, "две": 2, "двух": 2, "три": 3, "трех": 3, "четыре": 4, "четырех": 4, "пять": 5, "пяти": 5,
    "шесть": 6, "шести": 6, "семь": 7, "семи": 7, "восемь": 8, "восьми": 8, "девять": 9, "девяти": 9,
    "десять": 10, "десяти": 10, "одиннадцать": 11, "двенадцать": 12, "тринадцать": 13, "четырнадцать": 14,
    "пятнадцать": 15, "шестнадцать": 16, "семнадцать": 17, "восемнадцать": 18, "девятнадцать": 19,
    "двадцать": 20, "двадцати": 20, "тридцать": 30, "тридцати": 30, "сорок": 40, "сорока": 40,
    "пятьдесят": 50, "пятидесяти": 50, "шестьдесят": 60, "шестидесяти": 60, "семьдесят": 70,
    "семидесяти": 70, "восемьдесят": 80, "восьмидесяти": 80, "девяносто": 90, "сто": 100, "ста": 100,
    "двести": 200, "триста": 300, "четыреста": 400, "пятьсот": 500, "шестьсот": 600, "семьсот": 700,
    "восемьсот": 800, "девятьсот": 900, "полтора": 1.5, "полторы": 1.5,
}
THOUSAND = re.compile(r"^(?:тысяч[аиу]?|тыс)$")
MILLION = re.compile(r"^(?:миллион(?:а|ов)?|млн)$")


def show(number):
    return str(int(number)) if float(number).is_integer() else f"{number:g}"


def tokens(text):
    """Words of a text with numbers in one canonical form."""
    text = text.casefold().replace("ё", "е").replace("э", "е").replace("%", " процентов ")
    text = re.sub(r"\[\s*нрзб\s*\]", f" {UNKNOWN} ", text)
    text = re.sub(r"(?<=\d)[  ](?=\d{3}\b)", "", text)   # 25 000 → 25000
    text = re.sub(r"(?<=\d),(?=\d)", ".", text)               # 1,5 → 1.5
    text = re.sub(r"(\d+(?:\.\d+)?) ?к\b(?! \d)", lambda found: show(float(found.group(1)) * 1000), text)   # 25к → 25000
    raw = re.findall(r"\d+(?:\.\d+)?|[^\W\d_]+|\*", text)
    out = []
    for index, word in enumerate(raw):
        number = out[-1] if out and isinstance(out[-1], float) else None
        if re.fullmatch(r"\d+(?:\.\d+)?", word):
            out.append(float(word))
        elif word in NUMBER_WORDS:
            value = float(NUMBER_WORDS[word])
            if number is not None and ((number % 100 in range(20, 100, 10) and 1 <= value <= 9)
                                       or (number >= 100 and number % 100 == 0 and value < 100)):
                out[-1] = number + value
            else:
                out.append(value)
        elif THOUSAND.match(word):
            if number is not None:
                out[-1] = number * 1000
            else:
                out.append(1000.0)
        elif MILLION.match(word):
            if number is not None:
                out[-1] = number * 1_000_000
            else:
                out.append(1_000_000.0)
        elif word.startswith("половин") and number is not None and raw[index - 1] == "с":
            out[-1] = number + 0.5
        elif word == "с" and number is not None and index + 1 < len(raw) and raw[index + 1].startswith("половин"):
            continue
        else:
            three = re.fullmatch(r"(?:три|тре)(бе[тд]\w*)", word)   # трибет = 3-бет
            if three:
                out.append(3.0)
                word = three.group(1)
            out.append(word)
    return [show(item) if isinstance(item, float) else item for item in out]


def sound(word):
    """Spelling-free form: voiced/unvoiced pairs, doubled letters and и/е/ы do not tell words apart."""
    if word[0].isdigit() or word == UNKNOWN:
        return word
    for voiced, unvoiced in ("бп", "дт", "гк", "зс", "вф", "жш"):
        word = word.replace(voiced, unvoiced)
    word = re.sub(r"[иы]", "е", word).replace("ь", "").replace("ъ", "")
    return re.sub(r"(.)\1+", r"\1", word)


def same_stems(mine, theirs):
    """Another case or number of the same words (бет / бета, дамы / даму) is a word error, not another fact."""
    return len(mine) == len(theirs) and all(
        not first[0].isdigit() and sound(first)[:3] == sound(second)[:3] and abs(len(first) - len(second)) <= 2
        for first, second in zip(mine, theirs))


def align(reference, heard):
    """Minimal word edits as (reference slice, heard slice) regions that differ."""
    rows, columns = len(reference) + 1, len(heard) + 1
    cost = [list(range(columns))] + [[row] + [0] * (columns - 1) for row in range(1, rows)]
    for row in range(1, rows):
        line, above, word = cost[row], cost[row - 1], reference[row - 1]
        for column in range(1, columns):
            line[column] = min(above[column - 1] + (word != heard[column - 1] and word != UNKNOWN),
                               above[column] + 1, line[column - 1] + 1)
    regions, row, column, end = [], len(reference), len(heard), None
    while row or column:
        same = row and column and (reference[row - 1] == heard[column - 1] or reference[row - 1] == UNKNOWN)
        if same and cost[row][column] == cost[row - 1][column - 1]:
            if end:
                regions.append((row, end[0], column, end[1]))
                end = None
            row, column = row - 1, column - 1
            continue
        end = end or (row, column)
        if row and column and cost[row][column] == cost[row - 1][column - 1] + 1:
            row, column = row - 1, column - 1
        elif row and cost[row][column] == cost[row - 1][column] + 1:
            row -= 1
        else:
            column -= 1
    if end:
        regions.append((0, end[0], 0, end[1]))
    return regions[::-1]


def score(reference_text, heard_text):
    reference, heard = tokens(reference_text), tokens(heard_text)
    regions = align([sound(word) for word in reference], [sound(word) for word in heard])
    errors, facts, places = 0, 0, []
    for r1, r2, h1, h2 in regions:
        mine, theirs = reference[r1:r2], heard[h1:h2]
        if UNKNOWN in reference[max(r1 - 1, 0):r2 + 1]:
            continue   # the operator could not make these words out either
        if "".join(map(sound, mine)) == "".join(map(sound, theirs)):
            continue   # the same sounds split into words differently
        fact = fact_differs(mine, theirs) and not same_stems(mine, theirs)
        errors += max(len(mine), len(theirs))
        facts += fact
        places.append({"at": r1, "reference": " ".join(mine), "heard": " ".join(theirs), "fact": fact})
    words = sum(word != UNKNOWN for word in reference)
    return {"words": words, "errors": errors, "wer": round(100 * errors / max(words, 1), 1), "facts": facts,
            "places": places}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("gold", type=Path)
    parser.add_argument("passes", nargs="+", type=Path, help="asr/ directories to score")
    parser.add_argument("-v", "--verbose", action="store_true", help="List every differing place")
    args = parser.parse_args()
    gold = json.loads(args.gold.read_text())
    print(f"{'проход':34} {'слов':>5} {'ошибок':>7} {'WER':>6} {'факты':>6}")
    for path in args.passes:
        words = pass_words(path)
        total = {"words": 0, "errors": 0, "facts": 0}
        listing = []
        for part in gold["parts"]:
            reference = " ".join(line["text"] for line in part["lines"])
            heard = " ".join(word["text"] for word in words if part["startMs"] <= word["at"] < part["endMs"])
            result = score(reference, heard)
            for key in total:
                total[key] += result[key]
            listing += result["places"]
        wer = 100 * total["errors"] / max(total["words"], 1)
        print(f"{path.name:34} {total['words']:5} {total['errors']:7} {wer:5.1f}% {total['facts']:6}")
        if args.verbose:
            for place in listing:
                print(f"   {'ФАКТ' if place['fact'] else '    '} {place['reference'] or '∅'}  →  {place['heard'] or '∅'}")


if __name__ == "__main__":
    main()
