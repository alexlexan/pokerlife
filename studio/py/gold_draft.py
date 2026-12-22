"""Prepare a page where the operator turns a draft into the exact reference text of a few video ranges.

The draft is the first Whisper pass with the operator's earlier answers applied. Under a line the page shows what
GigaAM heard when it differs, so the draft does not pull the reference towards one engine. The page keeps the
work in the browser and downloads gold.json; store it as studio/calibration/gold/<case>.json.
"""

import argparse
import json
from pathlib import Path
import re
import subprocess

from whisper_json import parse_whisper


STUDIO = Path(__file__).resolve().parent.parent


def parse_range(text):
    def ms(stamp):
        minutes, seconds = stamp.split(":")
        return (int(minutes) * 60 + int(seconds)) * 1000
    start, end = text.split("-")
    return ms(start), ms(end)


def squash(text):
    return re.sub(r"\s+", " ", text).strip()


def draft_lines(segments, start, end):
    """One line per Whisper segment; a line lasts until the next one starts, so playback has no holes."""
    picked = [s for s in segments if start <= s["offsets"]["from"] < end and squash(s["text"])]
    lines = []
    for index, segment in enumerate(picked):
        begin = start if index == 0 else segment["offsets"]["from"]
        finish = picked[index + 1]["offsets"]["from"] if index + 1 < len(picked) else end
        lines.append({"startMs": begin, "endMs": finish, "text": squash(segment["text"]), "hints": []})
    return lines


def apply_answers(lines, findings):
    """Put an earlier operator answer into the line when its words are found there, else show it as a hint."""
    for finding in findings:
        if finding["kind"] in {"correct", "repeat"} or not finding.get("after"):
            continue
        touched = [line for line in lines
                   if line["startMs"] < finding["endMs"] and line["endMs"] > finding["startMs"]]
        before = squash(finding["before"])
        for line in touched:
            found = re.search(re.escape(before), line["text"], re.IGNORECASE)
            if found:
                line["text"] = line["text"][:found.start()] + squash(finding["after"]) + line["text"][found.end():]
                line["hints"].append("твой ответ уже внесён")
                break
        else:
            if touched:
                touched[0]["hints"].append(f"твой ответ: «{before}» → «{squash(finding['after'])}»")


def add_other_reading(lines, words, label):
    for line in lines:
        heard = " ".join(word["text"] for word in words
                         if word["startMs"] is not None and line["startMs"] <= word["startMs"] < line["endMs"])
        def plain(text):
            return re.sub(r"[^\w]+", " ", text.casefold().replace("ё", "е")).split()
        if heard and plain(heard) != plain(line["text"]):
            line["hints"].append(f"{label}: {heard}")


PAGE = """<!doctype html><meta charset="utf-8"><title>Эталон · __CASE__</title>
<style>
body{font:15px/1.45 -apple-system,sans-serif;max-width:920px;margin:24px auto;padding:0 16px 120px;color:#1c1c1e;background:#fafafa}
h1{font-size:20px}h2{font-size:16px;margin-top:32px}
.rules{background:#fff;border:1px solid #ddd;border-radius:8px;padding:8px 16px}
.row{display:grid;grid-template-columns:86px 1fr;gap:8px;padding:6px 8px;border-radius:8px}
.row.now{background:#fff3c4}.row.done{opacity:.6}.row.done.now{opacity:1}
button{font:inherit;cursor:pointer}.play{height:30px}
textarea{width:100%;box-sizing:border-box;font:inherit;padding:6px 8px;border:1px solid #bbb;border-radius:6px;resize:vertical}
.hint{font-size:13px;color:#666;margin-top:2px}.hint.mine{color:#a15c00}
.bar{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #ccc;padding:10px 16px;display:flex;gap:12px;align-items:center}
.bar button{padding:6px 12px}kbd{background:#eee;border:1px solid #ccc;border-radius:4px;padding:0 4px;font-size:12px}
</style>
<h1>Эталон · __CASE__</h1>
<div class="rules"><p>В каждой строке должно остаться ровно то, что сказано в её отрезке: все слова по порядку, включая
«ну», «вот», оговорки и повторы, реплики второго человека тоже. Пунктуация и регистр не важны.</p>
<p>Пропущенные слова дописывай, лишние удаляй. Числа и карты пиши как удобно («полтора» и «1,5» равны).
Неразборчивое место — <b>[нрзб]</b>. Серые строки — что услышал другой движок, это подсказка, а не истина.</p>
<p><kbd>Tab</kbd> — строка готова, следующая заиграет сама · <kbd>Ctrl</kbd>+<kbd>Пробел</kbd> — повторить строку ·
<kbd>Shift</kbd>+<kbd>Tab</kbd> — назад. Всё сохраняется в браузере само.</p></div>
<div id="parts"></div>
<div class="bar"><span id="progress"></span>
<label>Скорость <select id="rate"><option>1<option>0.85<option>0.7</select></label>
<button id="save">Скачать gold.json</button><span id="note"></span></div>
<script>
const DATA = __DATA__;
const KEY = 'gold:' + DATA.case + ':' + DATA.draftId;
const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
const rows = [];
let stopAt = null, current = null;
function id(p, i) { return p + ':' + i; }
function store() {
  const out = {};
  rows.forEach(r => out[r.id] = {text: r.area.value, done: r.el.classList.contains('done')});
  localStorage.setItem(KEY, JSON.stringify(out));
  document.getElementById('progress').textContent =
    'Готово ' + rows.filter(r => r.el.classList.contains('done')).length + ' из ' + rows.length;
}
function play(r) {
  rows.forEach(x => { if (x.audio !== r.audio) x.audio.pause(); x.el.classList.remove('now'); });
  r.el.classList.add('now'); current = r;
  r.audio.playbackRate = +document.getElementById('rate').value;
  const from = Math.max(0, (r.line.startMs - r.part.startMs) / 1000 - 0.25);
  stopAt = null;
  const go = () => { r.audio.currentTime = from; stopAt = (r.line.endMs - r.part.startMs) / 1000 + 0.35; r.audio.play(); };
  if (r.audio.readyState >= 1) go(); else r.audio.addEventListener('loadedmetadata', go, {once: true});
}
function stamp(ms) { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
DATA.parts.forEach((part, p) => {
  const box = document.createElement('section');
  box.innerHTML = '<h2>' + stamp(part.startMs) + '–' + stamp(part.endMs) + '</h2>';
  const audio = new Audio(part.audio); audio.preload = 'auto';
  audio.addEventListener('timeupdate', () => { if (stopAt !== null && audio.currentTime >= stopAt) { audio.pause(); stopAt = null; } });
  part.lines.forEach((line, i) => {
    const el = document.createElement('div'); el.className = 'row';
    const button = document.createElement('button'); button.className = 'play'; button.textContent = '▶ ' + stamp(line.startMs);
    const cell = document.createElement('div');
    const area = document.createElement('textarea'); area.rows = Math.max(1, Math.ceil(line.text.length / 85));
    const was = saved[id(p, i)];
    area.value = was ? was.text : line.text;
    if (was && was.done) el.classList.add('done');
    cell.append(area);
    line.hints.forEach(h => { const d = document.createElement('div'); d.className = 'hint' + (h.startsWith('твой') ? ' mine' : ''); d.textContent = h; cell.append(d); });
    el.append(button, cell); box.append(el);
    const r = {id: id(p, i), el, area, line, part, audio};
    rows.push(r);
    button.onclick = () => { play(r); area.focus(); };
    area.oninput = store;
    area.onfocus = () => { if (current !== r) play(r); };
    area.onkeydown = e => {
      const at = rows.indexOf(r);
      if (e.key === 'Tab') {
        e.preventDefault();
        if (!e.shiftKey) el.classList.add('done');
        store();
        const next = rows[at + (e.shiftKey ? -1 : 1)];
        if (next) { next.area.focus(); next.el.scrollIntoView({block: 'center', behavior: 'smooth'}); }
        else { audio.pause(); area.blur(); }
      } else if (e.code === 'Space' && e.ctrlKey) { e.preventDefault(); play(r); }
    };
  });
  document.getElementById('parts').append(box);
});
document.getElementById('save').onclick = () => {
  const left = rows.filter(r => !r.el.classList.contains('done')).length;
  const gold = {case: DATA.case, draftId: DATA.draftId, audioSha256: DATA.audioSha256, parts: DATA.parts.map((part, p) => ({
    startMs: part.startMs, endMs: part.endMs,
    lines: part.lines.map((line, i) => ({startMs: line.startMs, endMs: line.endMs, text: rows.find(r => r.id === id(p, i)).area.value.trim()}))}))};
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(gold, null, 1)], {type: 'application/json'}));
  link.download = 'gold.' + DATA.case + '.json'; link.click();
  document.getElementById('note').textContent = left ? 'Скачано, но не отмечено строк: ' + left : 'Скачано.';
};
store();
</script>
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("ranges", nargs="+", help="Ranges as MM:SS-MM:SS")
    parser.add_argument("--first", default="whisper", help="Directory name of the first Whisper pass in asr/")
    parser.add_argument("--other", default="gigaam", help="Directory in asr/ with words.json of another engine")
    args = parser.parse_args()
    project = args.project.resolve()
    case = project.name
    manifest = json.loads((project / "manifest.json").read_text())
    outputs = manifest["ingest"]["outputs"]
    segments = parse_whisper((project / "asr" / args.first / "transcript.raw.json").read_bytes())["transcription"]
    other = json.loads((project / "asr" / args.other / "words.json").read_text())
    answers = STUDIO / "calibration" / f"{case}.json"
    findings = json.loads(answers.read_text())["findings"] if answers.exists() else []
    out = project / "gold"
    out.mkdir(exist_ok=True)
    parts = []
    for index, text in enumerate(args.ranges, 1):
        start, end = parse_range(text)
        lines = draft_lines(segments, start, end)
        apply_answers(lines, findings)
        add_other_reading(lines, other, "GigaAM")
        audio = f"part{index}.m4a"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{start / 1000:.3f}", "-t", f"{(end - start) / 1000:.3f}",
                        "-i", str(project / outputs["audio48k"]["path"]), "-ac", "1", "-c:a", "aac", "-b:a", "96k",
                        str(out / audio)], check=True)
        parts.append({"startMs": start, "endMs": end, "audio": audio, "lines": lines})
    data = {"case": case, "draftId": f"{args.first}:{','.join(args.ranges)}",
            "audioSha256": outputs["audio16k"]["sha256"], "parts": parts}
    page = PAGE.replace("__CASE__", case).replace("__DATA__", json.dumps(data, ensure_ascii=False).replace("</", "<\\/"))
    (out / "index.html").write_text(page, encoding="utf-8")
    print(out / "index.html", sum(len(part["lines"]) for part in parts), "строк")


if __name__ == "__main__":
    main()
