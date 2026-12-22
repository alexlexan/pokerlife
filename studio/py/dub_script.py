"""One command from an ingested project to the English dub script and its review page.

Whisper (large-v3-turbo, whole file, with a poker prompt) and GigaAM read the Russian speech; a frame is taken
every 10 seconds; Claude writes the English dub lines part by part from both readings and the frames, and flags
the places where it is not sure of the meaning. Every step is kept on disk and skipped on a rerun.

Result: <project>/en/script.json and <project>/en/review.html.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import random
import json
from pathlib import Path
import re
import subprocess
import sys

import risk
import screen_events
from script_check import english_facts, load_pairs, risky_pairs
from whisper_json import parse_whisper


STUDIO = Path(__file__).resolve().parent.parent
WHISPER = STUDIO / "work" / "tools" / "whisper.cpp-1.8.2" / "build" / "bin" / "whisper-cli"
MODEL = STUDIO / "models" / "ggml-large-v3-turbo.bin"
GIGAAM_PYTHON = STUDIO / ".venv-gigaam" / "bin" / "python"
TRANSLATOR = STUDIO / "guides" / "dub-translator.md"
REVIEWER = STUDIO / "guides" / "dub-reviewer.md"
EDITOR = STUDIO / "guides" / "dub-editor.md"
COMPARE = STUDIO / "guides" / "dub-compare.md"
ARBITER = STUDIO / "guides" / "dub-arbiter.md"
TABLE = STUDIO / "guides" / "dub-table.md"
EXAMPLES = STUDIO / "guides" / "dub-examples.json"
POLISH = STUDIO / "guides" / "dub-polish.md"
LOGIC = STUDIO / "guides" / "dub-logic.md"
RULES = STUDIO / "guides" / "dubbing.md"
GLOSSARY = STUDIO.parent / "newsroom" / "guides" / "glossary.md"
PAGE = STUDIO / "py" / "review_page.html"
PROMPT = ("Разбор покерной раздачи. Солвер, диапазон, префлоп, флоп, тёрн, ривер, чек бихайнд, чек-рейз, олл-ин, "
          "колл, блеф, сайзинг, индифферентно.")
PART_MINUTES = 5
FRAME_EVERY_MS = 10_000
CONTEXT_LINES = 3
PARALLEL = 4
RELISTEN_MARGIN_MS = 3000
ARBITER_FRAMES_MS = 20_000   # frames this close to a disputed line go to the arbiter
SPOT_CHECKS = 10
EXAMPLES_SHOWN = 40   # the operator's latest corrections shown to the translators
SHEET, SHEETS_MAX = 6, 26   # screen-change frames per sheet, sheets per part
MIN_LINE_MS, MAX_LINE_MS, PAUSE_MS, LONG_PAUSE_MS = 3000, 10_000, 600, 1500
# Readings given to the translator: letter, asr/ folder, words file, extra gigaam_pass.py arguments, description.
# A is always the Whisper pass: its segments are the lines.
READINGS = [
    ("A", "whisper", None, None, "Whisper, the most accurate one overall; it is your base."),
    ("B", "gigaam", "words.json", [], "GigaAM, an independent engine: less accurate overall, but it sometimes hears "
     "right exactly where Whisper is wrong, especially short words like «не». Numbers are digits."),
    ("C", "gigaam", "words.raw.json", [], "the same GigaAM pass before its text clean-up: lowercase, no punctuation, "
     "numbers as words. Sometimes keeps a word that B's clean-up changed."),
    ("D", "gigaam-ctc-shift", "words.raw.json", ["--model", "v4_ctc", "--shift-ms", "7000"], "another GigaAM model "
     "(CTC) on the same audio cut at other places: lowercase, numbers as words. The weakest reading overall, but a "
     "different cut sometimes recovers a card, a number or a short word that all the others lost."),
]


def stamp(ms):
    return f"{ms // 3600000}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02}"


def whisper_pass(project, audio, audio_hash, prompt):
    run = project / "asr" / "whisper"
    params = {"audioSha256": audio_hash, "engine": "whisper.cpp v1.8.2", "model": MODEL.name, "language": "ru",
              "prompt": prompt, "dtw": "large.v3.turbo"}
    saved = run / "params.json"
    if (run / "transcript.raw.json").exists() and saved.exists() and json.loads(saved.read_text()) == params:
        return run
    run.mkdir(parents=True, exist_ok=True)
    command = [str(WHISPER), "-m", str(MODEL), "-f", str(audio), "-l", "ru", "-t", "4", "-nfa",
               "-dtw", "large.v3.turbo", "--output-json-full", "--output-file", str(run / "transcript.raw"),
               "--prompt", prompt]
    with (run / "whisper.log").open("w") as log:
        subprocess.run(command, stdout=log, stderr=subprocess.STDOUT, check=True)
    saved.write_text(json.dumps(params, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return run


def gigaam_pass(project, audio, audio_hash, name, extra):
    run = project / "asr" / name
    mark = run / "audio.sha256"
    if (run / "words.json").exists() and mark.exists() and mark.read_text() == audio_hash:
        return run
    subprocess.run([str(GIGAAM_PYTHON), str(STUDIO / "py" / "gigaam_pass.py"), str(audio), str(run), *extra],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    mark.write_text(audio_hash)
    return run


def utterances(segments, duration):
    """Whisper segments joined into lines of one thought: a line ends on a sentence end or a pause once it is
    MIN_LINE_MS long, on a long pause, or before it would pass MAX_LINE_MS. A line lasts until the next one starts."""
    lines, current = [], []
    for index, segment in enumerate(segments):
        current.append(segment)
        following = segments[index + 1] if index + 1 < len(segments) else None
        length = segment["offsets"]["to"] - current[0]["offsets"]["from"]
        pause = following["offsets"]["from"] - segment["offsets"]["to"] if following else LONG_PAUSE_MS
        if (pause >= LONG_PAUSE_MS or following["offsets"]["to"] - current[0]["offsets"]["from"] > MAX_LINE_MS
                or length >= MIN_LINE_MS and (pause >= PAUSE_MS or segment["text"].rstrip().endswith((".", "?", "!", "…")))):
            lines.append({"startMs": current[0]["offsets"]["from"], "speechEndMs": segment["offsets"]["to"],
                          "text": " ".join(item["text"].strip() for item in current)})
            current = []
    for index, line in enumerate(lines):
        line["endMs"] = lines[index + 1]["startMs"] if index + 1 < len(lines) else duration
    if lines:
        lines[0]["startMs"] = 0
    return lines


def split_parts(lines):
    """Parts of about PART_MINUTES, each ending on a line."""
    parts, current = [], []
    for line in lines:
        if current and line["startMs"] >= (len(parts) + 1) * PART_MINUTES * 60000:
            parts.append(current)
            current = []
        current.append(line)
    if parts and current and current[-1]["endMs"] - current[0]["startMs"] < 60000:
        parts[-1] += current   # a tail under a minute joins the previous part
    elif current:
        parts.append(current)
    return parts


def timed(path):
    """Words of a words file with "at": a word without its own time sits where the previous one started."""
    words, last = json.loads(path.read_text()), 0
    for word in words:
        last = word["startMs"] if word.get("startMs") is not None else last
        word["at"] = last
    return words


def prepare_parts(project, source, duration, whisper):
    readings = {letter: timed(project / "asr" / folder / file) for letter, folder, file, _, _ in READINGS if file}
    segments = [segment for segment in parse_whisper((whisper / "transcript.raw.json").read_bytes())["transcription"]
                if segment["text"].strip()]
    folders, previous = [], []
    for number, part in enumerate(split_parts(utterances(segments, duration)), 1):
        folder = project / "en" / f"part{number:02}"
        (folder / "frames").mkdir(parents=True, exist_ok=True)
        rows = [{"line": index, "from": stamp(line["startMs"]), "to": stamp(line["endMs"]),
                 "startMs": line["startMs"], "endMs": line["endMs"],
                 "seconds": round((line["speechEndMs"] - line["startMs"]) / 1000, 1), "A": line["text"],
                 **{letter: " ".join(w["text"] for w in words if line["startMs"] <= w["at"] < line["endMs"])
                    for letter, words in readings.items()}}
                for index, line in enumerate(part, 1)]
        payload = {"contextBefore": [row["A"] for row in previous[-CONTEXT_LINES:]], "lines": rows}
        (folder / "readings.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        start, end = part[0]["startMs"], part[-1]["endMs"]
        for ms in range(start - start % FRAME_EVERY_MS, end, FRAME_EVERY_MS):
            frame = folder / "frames" / f"{stamp(ms).replace(':', '-')}.jpg"
            if not frame.exists():
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{ms / 1000:.3f}", "-i", str(source),
                                "-frames:v", "1", "-vf", "scale=960:-1", "-q:v", "4", str(frame)], check=True)
        folders.append(folder)
        previous = rows
    return folders


def screen_sheets(project, source, source_hash, folders):
    """A frame at every change of the screen, packed into sheets of SHEET for the table reader; each part gets
    screen.json {"sheets": [{"file": ..., "times": [...]}]}."""
    saved = project / "en" / "events.json"
    events = json.loads(saved.read_text()) if saved.exists() else {}
    if events.get("sourceSha256") != source_hash:
        events = {"sourceSha256": source_hash, "times": screen_events.events(source)}
        saved.write_text(json.dumps(events) + "\n")
    jobs = []
    for folder in folders:
        rows = json.loads((folder / "readings.json").read_text())["lines"]
        start, end = rows[0]["startMs"], rows[-1]["endMs"]
        times = [at for at in events["times"] if start <= at < end] or [start]
        if len(times) > SHEET * SHEETS_MAX:   # keep the sheets readable: thin out evenly
            times = [times[round(i * (len(times) - 1) / (SHEET * SHEETS_MAX - 1))] for i in range(SHEET * SHEETS_MAX)]
        plan = folder / "screen.json"
        if plan.exists() and json.loads(plan.read_text()).get("times") == times:
            continue
        work = folder / "screen"
        if work.exists():
            for old in work.iterdir():
                old.unlink()
        work.mkdir(exist_ok=True)
        jobs.append((folder, times))

    def grab(job):
        folder, index, at = job
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{at / 1000:.3f}", "-i", str(source), "-frames:v", "1",
                        "-vf", "scale=640:-1", "-q:v", "4", str(folder / "screen" / f"f{index:03}.jpg")], check=True)

    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(grab, [(folder, index, at) for folder, times in jobs for index, at in enumerate(times)]))
    for folder, times in jobs:
        sheets = []
        for number in range(0, len(times), SHEET):
            file = folder / "screen" / f"sheet{number // SHEET + 1:02}.jpg"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-start_number", str(number), "-i",
                            str(folder / "screen" / "f%03d.jpg"), "-frames:v", "1", "-vf", "tile=3x2", "-q:v", "4",
                            str(file)], check=True)
            sheets.append({"file": str(file), "times": [stamp(at) for at in times[number:number + SHEET]]})
        for frame in (folder / "screen").glob("f*.jpg"):
            frame.unlink()
        (folder / "screen.json").write_text(json.dumps({"times": times, "sheets": sheets}, indent=1) + "\n")


def parse_table(text):
    found = re.search(r"\[.*\]", text, re.DOTALL)
    items = json.loads(found.group(0)) if found else None
    if not isinstance(items, list) or not all(isinstance(item, dict) and "from" in item for item in items):
        raise ValueError("answer is not a JSON list of screen entries")
    return items


def table(folder, claude, model):
    """What was on screen in the part, hand by hand, read from the screen-change frames alone."""
    sheets = json.loads((folder / "screen.json").read_text())["sheets"]
    listing = "\n".join(f"{sheet['file']}\n   frames: {', '.join(sheet['times'])}" for sheet in sheets)
    return ask_claude(folder, "table", TABLE.read_text(encoding="utf-8") + "\n\n## SHEETS\n\n" + listing,
                      parse_table, claude, model)


TABLE_NOTE = """## TABLE

What a separate reader took from the screen of this part: every hand that was shown, with times, read from a frame
at each change of the picture. Hands often flash by in a few seconds, so the frames you see yourself (one every 10
seconds) miss many of them: this list is the fuller record of what was on screen. Match a line to the hand that was
on screen at its time, or just before it: speakers often comment on a hand as it is being replaced by the next.
Treat cards, stacks, bets, positions and results in the list as established facts and use them to settle what the
readings leave unclear («тут 6 подколили» while the hero held A6 is "we called with ace-six"). The speakers also
discuss ranges and hypothetical hands that are not on screen: a hand named in the speech is not wrong just because
the table shows another one.

"""


def examples_note():
    """The operator's corrections as a prompt section, or nothing while there are none."""
    examples = json.loads(EXAMPLES.read_text(encoding="utf-8"))["examples"][-EXAMPLES_SHOWN:]
    if not examples:
        return ""
    return ("## OPERATOR'S CORRECTIONS\n\nHow the studio's editor corrected machine lines from earlier videos: the Russian, "
            "the machine English and the English the editor chose. They show the English we want, in meaning and in style. "
            "Learn the pattern; do not copy the wording into lines where it does not fit.\n\n"
            + json.dumps(examples, ensure_ascii=False, indent=1))


def learn(examples):
    """Add new corrections to dub-examples.json; the same Russian with the same English is kept once."""
    if not examples:
        return 0
    data = json.loads(EXAMPLES.read_text(encoding="utf-8"))
    known = {(item["ru"], item["en"]) for item in data["examples"]}
    fresh = [item for item in examples if (item["ru"], item["en"]) not in known]
    data["examples"].extend(fresh)
    EXAMPLES.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return len(fresh)


def parse_answer(text, count):
    """The JSON list of the answer; raises when it is not one object per line."""
    found = re.search(r"\[.*\]", text, re.DOTALL)
    items = json.loads(found.group(0)) if found else None
    if not isinstance(items, list) or [item.get("line") for item in items] != list(range(1, count + 1)):
        raise ValueError("answer is not one object per input line")
    for item in items:
        flag = item.get("flag")
        if not isinstance(item.get("en"), str) or (flag is not None and flag.get("kind") not in risk.KINDS):
            raise ValueError(f"line {item.get('line')}: bad fields")
    return items


def readings_note():
    return "\n".join(f"   - {letter} = {about}" for letter, _, _, _, about in READINGS)


def ask_claude(folder, name, prompt, parse, claude, model):
    """One cached Claude call in the part's folder; True when the saved answer was reused."""
    key = hashlib.sha256(json.dumps([prompt, model, name], ensure_ascii=False).encode()).hexdigest()
    out, mark = folder / f"{name}.json", folder / f"{name}.sha256"
    if out.exists() and mark.exists() and mark.read_text() == key:
        return True
    command = [str(claude), "-p", "--tools", "Read", "--allowedTools", "Read", "--output-format", "text"]
    if model:
        command += ["--model", model]
    error = None
    for _ in range(2):
        result = subprocess.run(command, input=prompt, capture_output=True, text=True, timeout=1800, cwd=folder)
        try:
            if result.returncode != 0:
                raise ValueError(f"claude -p failed ({result.returncode}): {result.stderr.strip()[:300]}")
            items = parse(result.stdout)
        except (ValueError, json.JSONDecodeError) as problem:
            error = problem
            continue
        out.write_text(json.dumps(items, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        mark.write_text(key)
        return False
    raise RuntimeError(f"{folder.name} {name}: {error}")


def material(folder, payload, lines):
    frames = sorted((folder / "frames").iterdir())
    return [
        TABLE_NOTE + (folder / "table.json").read_text(encoding="utf-8"),
        "## CONTEXT BEFORE\n\n" + ("\n".join(payload["contextBefore"]) or "(this is the start of the video)"),
        "## FRAMES\n\n" + "\n".join(str(frame) for frame in frames),
        "## LINES\n\n" + json.dumps(lines, ensure_ascii=False, indent=1),
    ]


def translate(folder, claude, model, name="out"):
    """The English lines of a part. Called twice (out, out2): the same task done independently a second time."""
    payload = json.loads((folder / "readings.json").read_text())
    lines = [{key: row[key] for key in ("line", "from", "to", "seconds", *(r[0] for r in READINGS))}
             for row in payload["lines"]]
    prompt = "\n\n".join([
        TRANSLATOR.read_text(encoding="utf-8").replace("{READINGS}", readings_note()),
        "## Studio rules\n\n" + RULES.read_text(encoding="utf-8"),
        "## Glossary\n\n" + GLOSSARY.read_text(encoding="utf-8"),
        examples_note(),
        *material(folder, payload, lines),
    ])
    return ask_claude(folder, name, prompt, lambda text: parse_answer(text, len(lines)), claude, model)


def parse_findings(text, count):
    found = re.search(r"\[.*\]", text, re.DOTALL)
    items = json.loads(found.group(0)) if found else None
    if not isinstance(items, list):
        raise ValueError("answer is not a JSON list")
    for item in items:
        if (item.get("line") not in range(1, count + 1) or item.get("kind") not in risk.KINDS
                or not isinstance(item.get("fix"), str) or not isinstance(item.get("why"), str)):
            raise ValueError(f"bad finding: {str(item)[:80]}")
    return items


def parse_edits(text, count):
    found = re.search(r"\[.*\]", text, re.DOTALL)
    items = json.loads(found.group(0)) if found else None
    if not isinstance(items, list):
        raise ValueError("answer is not a JSON list")
    for item in items:
        if item.get("line") not in range(1, count + 1) or not isinstance(item.get("en"), str) or not item["en"].strip():
            raise ValueError(f"bad edit: {str(item)[:80]}")
    return items


def edit(folder, claude, model):
    """The English editor: sees only the English lines and their lengths, improves the wording."""
    payload = json.loads((folder / "readings.json").read_text())
    english = json.loads((folder / "out.json").read_text())
    lines = [{"line": row["line"], "seconds": row["seconds"], "en": item["en"]}
             for row, item in zip(payload["lines"], english)]
    prompt = "\n\n".join([EDITOR.read_text(encoding="utf-8"),
                           "## Studio rules\n\n" + RULES.read_text(encoding="utf-8"),
                           "## Glossary\n\n" + GLOSSARY.read_text(encoding="utf-8"),
                           examples_note(),
                           "## LINES\n\n" + json.dumps(lines, ensure_ascii=False, indent=1)])
    return ask_claude(folder, "edit", prompt, lambda text: parse_edits(text, len(lines)), claude, model)


def final_english(folder):
    """The translator's lines with the editor's wording laid over. An edit that changes the cards or numbers of
    its line is refused by code: the editor does not see the original and must not touch facts."""
    lines = json.loads((folder / "out.json").read_text())
    refused = []
    for change in json.loads((folder / "edit.json").read_text()) if (folder / "edit.json").exists() else []:
        line = lines[change["line"] - 1]
        if english_facts(change["en"]) == english_facts(line["en"]):
            line["en"], line["edited"] = change["en"].strip(), change.get("why", "")
        else:
            refused.append(change["line"])
    return lines, refused


def parse_differences(text, count):
    found = re.search(r"\[.*\]", text, re.DOTALL)
    items = json.loads(found.group(0)) if found else None
    if not isinstance(items, list):
        raise ValueError("answer is not a JSON list")
    for item in items:
        if (item.get("line") not in range(1, count + 1) or item.get("kind") not in risk.KINDS
                or not isinstance(item.get("difference"), str)):
            raise ValueError(f"bad difference: {str(item)[:80]}")
    return items


def compare(folder, claude, model):
    """Where the working English and the second independent translation say different things."""
    english, _ = final_english(folder)
    second = json.loads((folder / "out2.json").read_text())
    lines = [{"line": first["line"], "first": first["en"], "second": other["en"]} for first, other in zip(english, second)]
    prompt = COMPARE.read_text(encoding="utf-8") + "\n\n## LINES\n\n" + json.dumps(lines, ensure_ascii=False, indent=1)
    return ask_claude(folder, "diff", prompt, lambda text: parse_differences(text, len(lines)), claude, model)


def check(folder, claude, model):
    """An independent second reading of the finished English lines against the same readings and frames."""
    payload = json.loads((folder / "readings.json").read_text())
    english, _ = final_english(folder)
    lines = [{**{key: row[key] for key in ("line", "from", "to", "seconds", *(r[0] for r in READINGS))}, "en": item["en"]}
             for row, item in zip(payload["lines"], english)]
    prompt = "\n\n".join([REVIEWER.read_text(encoding="utf-8").replace("{READINGS}", readings_note()),
                           "## Studio rules\n\n" + RULES.read_text(encoding="utf-8"),
                           *material(folder, payload, lines)])
    return ask_claude(folder, "check", prompt, lambda text: parse_findings(text, len(lines)), claude, model)


def evidence(folder, pairs):
    """Everything that speaks against each line of a part, before any re-listening: {line number: {...}}."""
    rows = json.loads((folder / "readings.json").read_text())["lines"]
    english, _ = final_english(folder)
    second = json.loads((folder / "out2.json").read_text())
    findings = {item["line"]: item for item in json.loads((folder / "check.json").read_text())}
    differences = {item["line"]: item for item in json.loads((folder / "diff.json").read_text())}
    found = {}
    for row, line, other in zip(rows, english, second):
        number = row["line"]
        finding, difference, doubt = findings.get(number), differences.get(number), line.get("flag")
        readings = {letter: row[letter] for letter, *_ in READINGS}
        risky = risky_pairs(readings, line["en"], pairs)
        facts_differ = english_facts(line["en"]) != english_facts(other["en"])
        kinds = [item["kind"] for item in (difference, finding) if item]
        if not (kinds or risky or facts_differ or doubt):
            continue
        weigh = dict(kinds=kinds, pair=bool(risky), facts_differ=facts_differ,
                     two_sources=bool(finding and difference), doubt=doubt and doubt["kind"])
        score, tier = risk.assess(**weigh)
        reasons, alternatives = [], []
        if risky:
            reasons += ["Словарь: " + why for why in risky]
        if difference:
            reasons.append("Два перевода расходятся: " + difference["difference"])
        elif facts_differ:
            reasons.append("В двух переводах разные карты или числа")
        if difference or facts_differ:
            alternatives.append(other["en"])
        if finding:
            reasons.append("Проверка смысла: " + finding["why"])
            alternatives.append(finding["fix"])
        if doubt:
            reasons.append("Переводчик: " + doubt["why"])
            alternatives += doubt.get("alternatives") or []
        found[number] = {"score": score, "tier": tier, "weigh": weigh, "reasons": reasons, "second": other["en"],
                         "alternatives": [text for text in dict.fromkeys(alternatives) if text != line["en"]],
                         "by": [name for name, present in (("terms", risky), ("compare", difference or facts_differ),
                                                           ("checker", finding), ("translator", doubt)) if present]}
    return found


def disputed(found):
    return sorted(number for number, item in found.items() if item["tier"] != "grey")


def relisten(folders, found, audio, audio_hash):
    """Recognise the disputed lines again as short clips; each part gets again.json {line: {reading: text}}."""
    clips, wanted = [], {}
    for folder in folders:
        rows = {row["line"]: row for row in json.loads((folder / "readings.json").read_text())["lines"]}
        wanted[folder] = {number: [max(0, rows[number]["startMs"] - RELISTEN_MARGIN_MS),
                                   rows[number]["startMs"] + round(rows[number]["seconds"] * 1000) + RELISTEN_MARGIN_MS]
                          for number in disputed(found[folder])}
        saved = json.loads((folder / "again.json").read_text()) if (folder / "again.json").exists() else {}
        if saved.get("audioSha256") == audio_hash and saved.get("clips") == {str(n): c for n, c in wanted[folder].items()}:
            continue
        clips += [{"id": f"{folder.name}:{number}", "startMs": start, "endMs": end}
                  for number, (start, end) in wanted[folder].items()]
    if clips:
        todo, done = folders[0].parent / "relisten.todo.json", folders[0].parent / "relisten.done.json"
        todo.write_text(json.dumps(clips), encoding="utf-8")
        subprocess.run([str(GIGAAM_PYTHON), str(STUDIO / "py" / "gigaam_clips.py"), str(audio), str(todo), str(done)],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        heard = json.loads(done.read_text())
        for folder in folders:
            mine = {key.split(":")[1]: value for key, value in heard.items() if key.split(":")[0] == folder.name}
            if mine or not wanted[folder]:
                (folder / "again.json").write_text(json.dumps(
                    {"audioSha256": audio_hash, "clips": {str(n): c for n, c in wanted[folder].items()}, "heard": mine},
                    ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        todo.unlink()
        done.unlink()
    for folder in folders:
        if not (folder / "again.json").exists():
            (folder / "again.json").write_text(json.dumps({"audioSha256": audio_hash, "clips": {}, "heard": {}}) + "\n")


def parse_settled(text, numbers):
    found = re.search(r"\[.*\]", text, re.DOTALL)
    items = json.loads(found.group(0)) if found else None
    if not isinstance(items, list) or sorted(item.get("line") for item in items) != numbers:
        raise ValueError("answer is not one object per disputed line")
    for item in items:
        if not isinstance(item.get("en"), str) or not item["en"].strip() or not isinstance(item.get("settled"), bool):
            raise ValueError(f"line {item.get('line')}: bad fields")
    return items


def settle(folder, found, claude, model):
    """The arbiter: decides the disputed lines of a part from the old readings, the re-listen and the frames."""
    numbers = disputed(found)
    if not numbers:
        (folder / "settle.json").write_text("[]\n")
        return True
    rows = json.loads((folder / "readings.json").read_text())["lines"]
    english, _ = final_english(folder)
    again = json.loads((folder / "again.json").read_text())["heard"]
    near = lambda index: [{"ru": rows[i]["A"], "en": english[i]["en"]} for i in index if 0 <= i < len(rows)]
    lines = [{"line": n, "from": rows[n - 1]["from"], "seconds": rows[n - 1]["seconds"],
              "readings": {letter: rows[n - 1][letter] for letter, *_ in READINGS}, "again": again.get(str(n), {}),
              "first": english[n - 1]["en"], "second": found[n]["second"], "doubts": found[n]["reasons"],
              "before": near([n - 3, n - 2]), "after": near([n])} for n in numbers]
    times = [rows[n - 1]["startMs"] for n in numbers]
    frames = [frame for frame in sorted((folder / "frames").iterdir())
              if any(abs(frame_ms(frame) - at) <= ARBITER_FRAMES_MS for at in times)]
    prompt = "\n\n".join([ARBITER.read_text(encoding="utf-8").replace("{READINGS}", readings_note()),
                           "## Studio rules\n\n" + RULES.read_text(encoding="utf-8"),
                           examples_note(),
                           TABLE_NOTE + (folder / "table.json").read_text(encoding="utf-8"),
                           "## FRAMES\n\n" + "\n".join(str(frame) for frame in frames),
                           "## DISPUTED LINES\n\n" + json.dumps(lines, ensure_ascii=False, indent=1)])
    return ask_claude(folder, "settle", prompt, lambda text: parse_settled(text, numbers), claude, model)


def settled_english(folder):
    """The English of a part after the editor and the arbiter, one string per line."""
    english = [item["en"] for item in final_english(folder)[0]]
    settle_file = folder / "settle.json"
    for item in json.loads(settle_file.read_text()) if settle_file.exists() else []:
        english[item["line"] - 1] = item["en"].strip()
    return english


def polished_english(folder):
    """The settled English with the final editor's changes laid over: (lines, {line: why}). As with the first
    editor, a change that alters the cards or numbers of its line is refused by code."""
    english, changed = settled_english(folder), {}
    polish_file = folder / "polish.json"
    for item in json.loads(polish_file.read_text()) if polish_file.exists() else []:
        if english_facts(item["en"]) == english_facts(english[item["line"] - 1]):
            english[item["line"] - 1] = item["en"].strip()
            changed[item["line"]] = item.get("why", "")
    return english, changed


def polish(folder, claude, model):
    """The final editor: quality of the English, connection between lines and with the picture."""
    rows = json.loads((folder / "readings.json").read_text())["lines"]
    lines = [{"line": row["line"], "from": row["from"], "seconds": row["seconds"], "en": en}
             for row, en in zip(rows, settled_english(folder))]
    prompt = "\n\n".join([POLISH.read_text(encoding="utf-8"),
                           "## Studio rules\n\n" + RULES.read_text(encoding="utf-8"),
                           examples_note(),
                           "## TABLE\n\n" + (folder / "table.json").read_text(encoding="utf-8"),
                           "## LINES\n\n" + json.dumps(lines, ensure_ascii=False, indent=1)])
    return ask_claude(folder, "polish", prompt, lambda text: parse_edits(text, len(lines)), claude, model)


LOGIC_KINDS = {"table": ("не сходится со столом", 100), "speech": ("не то, что сказано", 100),
               "logic": ("нелогично в английском", 100), "speaker": ("оговорка самого тренера", 45)}


def parse_logic(text, count):
    found = re.search(r"\[.*\]", text, re.DOTALL)
    items = json.loads(found.group(0)) if found else None
    if not isinstance(items, list):
        raise ValueError("answer is not a JSON list")
    for item in items:
        if item.get("line") not in range(1, count + 1) or item.get("kind") not in LOGIC_KINDS or not item.get("problem"):
            raise ValueError(f"bad finding: {str(item)[:80]}")
    return items


def logic(folder, claude, model):
    """The last check: the finished English read as the viewer hears it, against the table, the Russian and sense."""
    payload = json.loads((folder / "readings.json").read_text())
    lines = [{"line": row["line"], "from": row["from"], "en": en, **{letter: row[letter] for letter, *_ in READINGS}}
             for row, en in zip(payload["lines"], polished_english(folder)[0])]
    prompt = "\n\n".join([LOGIC.read_text(encoding="utf-8").replace("{READINGS}", readings_note()),
                           "## TABLE\n\n" + (folder / "table.json").read_text(encoding="utf-8"),
                           "## CONTEXT BEFORE\n\n" + ("\n".join(payload["contextBefore"]) or "(start of the video)"),
                           "## SHEETS\n\n" + "\n".join(f"{sheet['file']}\n   frames: {', '.join(sheet['times'])}"
                                                        for sheet in json.loads((folder / "screen.json").read_text())["sheets"]),
                           "## LINES\n\n" + json.dumps(lines, ensure_ascii=False, indent=1)])
    return ask_claude(folder, "logic", prompt, lambda text: parse_logic(text, len(lines)), claude, model)


def frame_ms(frame):
    hours, minutes, seconds = map(int, frame.stem.split("-"))
    return ((hours * 60 + minutes) * 60 + seconds) * 1000


def collect(project, folders, found, slug):
    lines = []
    for folder in folders:
        rows = json.loads((folder / "readings.json").read_text())["lines"]
        settled = {item["line"]: item for item in json.loads((folder / "settle.json").read_text())}
        final, _ = polished_english(folder)
        findings = {}
        for item in json.loads((folder / "logic.json").read_text()):
            findings.setdefault(item["line"], []).append(item)
        for row, item, last in zip(rows, final_english(folder)[0], final):
            english, flag, case = item["en"], None, found[folder].get(row["line"])
            if case:
                decided, reasons, alternatives = settled.get(row["line"]), list(case["reasons"]), list(case["alternatives"])
                score, tier = case["score"], case["tier"]
                if decided:
                    if decided["en"].strip() != english:
                        alternatives.insert(0, english)
                        english = decided["en"].strip()
                    reasons.insert(0, ("Переслушано, решено: " if decided["settled"] else "Переслушано, не решено: ")
                                   + decided.get("why", "") + (f" Услышано: «{decided['heard']}»" if decided.get("heard") else ""))
                    if decided["settled"]:
                        score, tier = risk.assess(**case["weigh"], settled=True)
                flag = {"tier": tier, "score": score, "why": reasons, "by": list(case["by"]), "alternatives": alternatives}
            if last != english:   # the final editor's wording
                if flag:
                    flag["alternatives"].insert(0, english)
                english = last
            for finding in findings.get(row["line"], []):
                about, weight = LOGIC_KINDS[finding["kind"]]
                flag = flag or {"tier": "grey", "score": 0, "why": [], "by": [], "alternatives": []}
                flag["why"].insert(0, f"Итоговая проверка, {about}: {finding['problem']}")
                if finding.get("fix", "").strip():
                    flag["alternatives"].insert(0, finding["fix"].strip())
                flag["by"].append("logic")
                flag["score"] = max(flag["score"], weight)
                flag["tier"] = risk.tier_of(flag["score"])
            if flag:
                flag["alternatives"] = [text for text in dict.fromkeys(flag["alternatives"]) if text != english]
            lines.append({"startMs": row["startMs"], "endMs": row["endMs"], "ru": row["A"], "ruOther": row["B"],
                          "en": english, "flag": flag})
    clean = [line for line in lines if not line["flag"]]
    for line in random.Random(slug).sample(clean, min(SPOT_CHECKS, len(clean))):
        line["spot"] = True   # a random unflagged line: shows how much slips past the flags
    kept = apply_edits(lines, project / "en" / "edits.json")
    script = {"case": slug, "lines": lines}
    (project / "en" / "script.json").write_text(json.dumps(script, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    page = PAGE.read_text(encoding="utf-8").replace("__CASE__", slug).replace(
        "__DATA__", json.dumps({**script, "audio": "audio.m4a"}, ensure_ascii=False).replace("</", "<\\/"))
    (project / "en" / "review.html").write_text(page, encoding="utf-8")
    return lines, kept


def apply_edits(lines, path):
    """The operator's saved script (edits.json, as downloaded from the page) laid over a fresh one. A line's edit is
    kept only while the line still starts at the same time with the same Russian text; the rest are returned."""
    if not path.exists():
        return {"kept": 0, "lost": [], "learned": 0}
    current = {(line["startMs"], line["ru"]): line for line in lines}
    kept, lost, examples = 0, [], []
    for old in json.loads(path.read_text())["lines"]:
        line = current.get((old["startMs"], old["ru"]))
        if line is None:
            if old.get("edited") or old.get("checked"):
                lost.append({"startMs": old["startMs"], "ru": old["ru"], "en": old["en"]})
        elif old.get("edited") or old.get("checked"):
            if old.get("edited") and old["en"].strip() != line["en"].strip():
                examples.append({"ru": line["ru"], "machine": line["en"], "en": old["en"].strip()})
            line.update(en=old["en"], edited=bool(old.get("edited")), checked=bool(old.get("checked")))
            kept += 1
    return {"kept": kept, "lost": lost, "learned": learn(examples)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("--names", default="", help="Names, nicknames and the tournament of this video for Whisper")
    parser.add_argument("--claude", default="claude")
    parser.add_argument("--claude-model", help="Model for the translation (default: the claude CLI default)")
    parser.add_argument("--parts", help="Translate only these parts, e.g. 1-2,8 (for a trial run)")
    args = parser.parse_args()
    project = args.project.resolve()
    manifest = json.loads((project / "manifest.json").read_text(encoding="utf-8"))
    outputs, duration = manifest["ingest"]["outputs"], manifest["timeline"]["durationMs"]
    audio, audio_hash = project / outputs["audio16k"]["path"], outputs["audio16k"]["sha256"]

    whisper = whisper_pass(project, audio, audio_hash, " ".join(filter(None, [PROMPT, args.names])))
    for folder, extra in {r[1]: r[3] for r in READINGS if r[2]}.items():
        gigaam_pass(project, audio, audio_hash, folder, extra)
    folders = prepare_parts(project, project / outputs["source"]["path"], duration, whisper)
    listen = project / "en" / "audio.m4a"
    if not listen.exists():
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(project / outputs["audio48k"]["path"]), "-ac", "1",
                        "-c:a", "aac", "-b:a", "64k", str(listen)], check=True)
    if args.parts:
        wanted = set()
        for item in args.parts.split(","):
            first, _, last = item.partition("-")
            wanted.update(range(int(first), int(last or first) + 1))
        folders = [folder for number, folder in enumerate(folders, 1) if number in wanted]
    screen_sheets(project, project / outputs["source"]["path"], outputs["source"]["sha256"], folders)
    with ThreadPoolExecutor(max_workers=PARALLEL) as pool:
        list(pool.map(lambda folder: table(folder, args.claude, args.claude_model), folders))
        cached = list(pool.map(lambda folder: translate(folder, args.claude, args.claude_model), folders))
        list(pool.map(lambda folder: translate(folder, args.claude, args.claude_model, "out2"), folders))
        list(pool.map(lambda folder: edit(folder, args.claude, args.claude_model), folders))
        list(pool.map(lambda folder: compare(folder, args.claude, args.claude_model), folders))
        list(pool.map(lambda folder: check(folder, args.claude, args.claude_model), folders))
        pairs = load_pairs()
        found = {folder: evidence(folder, pairs) for folder in folders}
        relisten(folders, found, audio, audio_hash)
        list(pool.map(lambda folder: settle(folder, found[folder], args.claude, args.claude_model), folders))
        list(pool.map(lambda folder: polish(folder, args.claude, args.claude_model), folders))
        list(pool.map(lambda folder: logic(folder, args.claude, args.claude_model), folders))
    lines, edits = collect(project, folders, found, manifest["slug"])
    flags = [line["flag"] for line in lines if line["flag"]]
    print(json.dumps({"case": manifest["slug"], "parts": len(folders), "partsFromCache": sum(cached),
                      "lines": len(lines), "flags": {tier: sum(flag["tier"] == tier for flag in flags)
                                                     for tier in ("red", "orange", "grey")},
                      "flagsBy": {name: sum(name in flag["by"] for flag in flags)
                                  for name in ("terms", "compare", "checker", "translator", "logic")},
                      "editsKept": edits["kept"], "editsLost": edits["lost"], "examplesLearned": edits["learned"],
                      "review": str(project / "en" / "review.html")}, ensure_ascii=False))


if __name__ == "__main__":
    sys.exit(main())
