"""Can the acoustic model tell the right Russian text from a wrong one? (experiment)

For every reference line where the main Whisper reading differs from the reference, GigaAM CTC scores both texts
against the audio of the line; we count how often the reference text fits the sound better. Lines with digits are
skipped: the model's alphabet has letters only. Runs in studio/.venv-gigaam.
usage: ctc_choose.py <gold.json> <project>
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'py'))
import gigaam, torch
from whisper_json import pass_words

gold, project = json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2])
audio = project / json.loads((project / 'manifest.json').read_text())['ingest']['outputs']['audio16k']['path']
model = gigaam.load_model('v4_ctc', device='cpu', download_root=str(Path(__file__).resolve().parent.parent / 'models' / 'gigaam'), fp16_encoder=False)
vocab, blank = model.decodings['raw'].tokenizer.vocab, model.decodings['raw'].blank_id
index = {char: i for i, char in enumerate(vocab)}

def plain(text):
    text = re.sub(r'\[\s*нрзб\s*\]', ' ', text.casefold().replace('ё', 'е'))
    return ' '.join(''.join(c if c in index else ' ' for c in text).split())

def scores(start, end, texts):
    with tempfile.NamedTemporaryFile(suffix='.wav') as clip:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{start / 1000:.3f}', '-t', f'{(end - start) / 1000:.3f}',
                        '-i', str(audio), clip.name], check=True)
        with torch.no_grad():
            encoded, lengths = model.forward(*model.prepare_wav(clip.name))
            logp = model.heads['raw'](encoded)            # batch, time, vocab
    out = []
    for text in texts:
        target = torch.tensor([[index[c] for c in text]])
        loss = torch.nn.functional.ctc_loss(logp.transpose(0, 1), target, lengths, torch.tensor([len(text)]),
                                            blank=blank, reduction='sum', zero_infinity=True)
        out.append(-loss.item())
    return out

whisper = pass_words(project / 'asr' / 'whisper')
other = json.loads((project / 'asr' / 'gigaam' / 'words.raw.json').read_text())
right = wrong = skipped = same = 0
three_right = three = 0
rows = []
for part in gold['parts']:
    for line in part['lines']:
        heard = plain(' '.join(w['text'] for w in whisper if line['startMs'] <= w['at'] < line['endMs']))
        truth = plain(line['text'])
        if heard == truth:
            same += 1; continue
        if re.search(r'\d', line['text']) or 'нрзб' in line['text'] or not heard or not truth:
            skipped += 1; continue
        third = plain(' '.join(w['text'] for w in other if w['startMs'] is not None and line['startMs'] <= w['startMs'] < line['endMs']))
        texts = [truth, heard] + ([third] if third and third not in (truth, heard) else [])
        got = scores(max(0, line['startMs'] - 150), line['endMs'] + 150, texts)
        ok = got[0] > got[1]
        right += ok; wrong += not ok
        if len(texts) == 3:
            three += 1; three_right += got[0] == max(got)
        rows.append((ok, round(got[0] - got[1], 1), line['startMs'] // 1000, truth[:70], heard[:70]))
print(f'реплик: совпали {same}, пропущено (цифры, нрзб) {skipped}, проверено {right + wrong}')
print(f'эталон звучит правдоподобнее Whisper: {right} из {right + wrong}')
print(f'эталон лучший из трёх (с GigaAM): {three_right} из {three}')
for ok, gap, at, truth, heard in sorted(rows, key=lambda r: r[1])[:12]:
    print(('  ' if ok else '✗ '), gap, f'{at // 60:02}:{at % 60:02}', '|', truth, '|', heard)
