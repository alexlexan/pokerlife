"""Which poker facts of the reference are present in at least one reading (experiment).

A fact is a card, number, action or negation word of a reference line. It is available in a reading when the
reading has that word (same sound) within the line's time span plus a margin, as many times as the reference.
usage: fact_recall.py <gold.json> name=words-file-or-asr-dir ...   (the first reading is the base)
"""
import collections, json, sys
from pathlib import Path
sys.path.insert(0, 'py')
from facts import is_critical
from score_gold import sound, tokens
from whisper_json import pass_words

MARGIN = 1500
gold = json.loads(Path(sys.argv[1]).read_text())
def load(path):
    path = Path(path)
    if path.is_dir(): return pass_words(path)
    words = json.loads(path.read_text()); last = 0
    for word in words:
        last = word['startMs'] if word.get('startMs') is not None else last; word['at'] = last
    return words
readings = {name: load(path) for name, path in (item.split('=') for item in sys.argv[2:])}
facts = []   # (line label, token sound, index within the line's equal tokens)
have = {name: set() for name in readings}
for part in gold['parts']:
    for line in part['lines']:
        wanted = collections.Counter(sound(t) for t in tokens(line['text']) if is_critical(t) and t != '*')
        label = f"{line['startMs'] // 60000:02}:{line['startMs'] // 1000 % 60:02}"
        for name, words in readings.items():
            heard = collections.Counter(sound(t) for t in tokens(' '.join(
                w['text'] for w in words if line['startMs'] - MARGIN <= w['at'] < line['endMs'] + MARGIN)))
            for token, count in wanted.items():
                for index in range(min(count, heard[token])): have[name].add((label, token, index))
        facts += [(label, token, index) for token, count in wanted.items() for index in range(count)]
total = set(facts)
print(f'фактов в эталоне: {len(total)}')
for name in readings: print(f'  {name:16} нет {len(total - have[name]):3}')
order, got = [next(iter(readings))], set(have[next(iter(readings))])
print(f'\nнабираем по одному, начиная с {order[0]}: нет {len(total - got)}')
while len(order) < len(readings):
    best = max((n for n in readings if n not in order), key=lambda n: len(have[n] - got))
    if not have[best] - got: break
    got |= have[best]; order.append(best)
    print(f'  + {best:16} нет {len(total - got):3}')
print('\nнет ни в одном прочтении:')
for label, token, index in sorted(total - set().union(*have.values())): print(f'  {label} {token}')
