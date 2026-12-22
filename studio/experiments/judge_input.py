"""The reference Russian lines and an English script of the same ranges, for the judge (experiment).

Lines are matched by time, never by number, so scripts made with different line cuts can be compared.
usage: judge_input.py <gold.json> <script.json> <result.json>
"""
import json, sys
from pathlib import Path
gold, script, result = json.loads(Path(sys.argv[1]).read_text()), json.loads(Path(sys.argv[2]).read_text()), Path(sys.argv[3])
stamp = lambda ms: f"{ms // 60000:02}:{ms // 1000 % 60:02}"
ranges, flags = [], []
for part in gold['parts']:
    inside = [l for l in script['lines'] if l['endMs'] > part['startMs'] and l['startMs'] < part['endMs']]
    if not inside:
        sys.exit(f"script has no lines in {stamp(part['startMs'])}-{stamp(part['endMs'])}")
    ranges.append({'range': f"{stamp(part['startMs'])}-{stamp(part['endMs'])}",
                   'reference_ru': [{'at': stamp(l['startMs']), 'ru': l['text']} for l in part['lines']],
                   'dub_en': [{'at': stamp(l['startMs']), 'en': l['en']} for l in inside]})
    flags += [{'at': stamp(l['startMs']), 'tier': (l['flag'] or {}).get('tier') or (l['flag'] or {}).get('importance'),
               'score': (l['flag'] or {}).get('score', 0)} for l in inside if l['flag']]
result.write_text(json.dumps(ranges, ensure_ascii=False, indent=1))
# the judge never sees the flags: errors are found first and matched with the flags afterwards
result.with_suffix('.flags.json').write_text(json.dumps(flags, ensure_ascii=False, indent=1))
print([(r['range'], len(r['reference_ru']), len(r['dub_en'])) for r in ranges], 'пометок', len(flags))
