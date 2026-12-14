"""Synthesize and mix a local English pilot from manually translated, timed replies."""

import argparse
import hashlib
from importlib.metadata import version
import json
import math
from pathlib import Path
import re
import textwrap
import wave

from kokoro_onnx import Kokoro
import numpy as np
import onnxruntime as ort


TIME = r"\d\d:\d\d:\d\d,\d{3}"
RATE = 24_000
VOICE = "am_michael"


def milliseconds(value):
    hours, minutes, seconds, ms = map(int, re.split(r"[:,]", value))
    return ((hours * 60 + minutes) * 60 + seconds) * 1000 + ms


def timecode(ms):
    seconds, remainder = divmod(ms, 1000)
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f"{hours:02}:{minutes:02}:{seconds:02}.{remainder:03}"


def load_blocks(transcript, translation, boundaries):
    translated = {}
    for line in translation.read_text().splitlines():
        key, text = line.split("|", 1)
        if key in translated or not text.strip():
            raise ValueError(f"Invalid translation row: {line}")
        translated[key] = text.strip()
    blocks, russian = [], []
    for number, line in enumerate(transcript.read_text().splitlines(), 1):
        match = re.fullmatch(rf"\[({TIME})–({TIME})\] (.+)", line)
        if not match:
            raise ValueError(f"Invalid transcript row {number}: {line}")
        start, end = map(milliseconds, match.groups()[:2])
        russian.append((start, end, match[3]))
    joined = {}
    for key in translated:
        if re.fullmatch(r"\d+-\d+", key):
            first, last = map(int, key.split("-"))
            if not 1 <= first < last <= len(russian) or first in joined:
                raise ValueError(f"Invalid joined replies: {key}")
            joined[first] = (key, last)
    consumed = 0
    for number, (start, end, _) in enumerate(russian, 1):
        if number <= consumed:
            continue
        if number in joined:
            key, consumed = joined[number]
            parts = [(key, start, russian[consumed - 1][1])]
        elif str(number) + "a" in translated:
            cuts = [mark for mark in boundaries if start < mark < end]
            if len(cuts) == 2 and str(number) + "b" in translated:
                parts = [(str(number) + "a", cuts[0], cuts[1]), (str(number) + "b", cuts[1], end)]
            elif len(cuts) == 1 and str(number) + "b" not in translated:
                parts = [(str(number) + "a", start, cuts[0])]
            else:
                raise ValueError(f"No matching visual boundaries for split row {number}.")
        else:
            parts = [(str(number), start, end)]
        for key, left, right in parts:
            blocks.append({"id": key, "startMs": left, "endMs": right, "en": translated.pop(key)})
    if translated:
        raise ValueError(f"Unmatched translated rows: {', '.join(translated)}")
    return blocks, russian


def sha256(path):
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def pcm_write(path, samples):
    with wave.open(str(path), "wb") as handle:
        handle.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        handle.writeframes(np.rint(samples * 32767).clip(-32768, 32767).astype("<i2").tobytes())


def synthesize(kokoro, text, voice, speed, cache, identity):
    key = hashlib.sha256(json.dumps([identity, voice, text, speed], sort_keys=True).encode()).hexdigest()
    path = cache / f"{key}.wav"
    if path.exists():
        with wave.open(str(path), "rb") as handle:
            return np.frombuffer(handle.readframes(handle.getnframes()), dtype="<i2").astype(np.float32) / 32767
    samples, rate = kokoro.create(text, voice=voice, speed=speed, lang="en-us", sentence_pause=.16, clause_pause=.07)
    if rate != RATE or not len(samples) or not np.isfinite(samples).all() or not np.any(samples):
        raise ValueError(f"Invalid sound for {text!r}")
    pcm_write(path, samples)
    return samples


def cues(start, end, text):
    lines = textwrap.wrap(text, width=42, break_long_words=False, break_on_hyphens=False)
    chunks = ["\n".join(lines[i:i + 2]) for i in range(0, len(lines), 2)]
    total = sum(len(chunk) for chunk in chunks)
    elapsed, cursor = 0, start
    for chunk in chunks:
        elapsed += len(chunk)
        next_time = start + round((end - start) * elapsed / total)
        yield cursor, next_time, chunk
        cursor = next_time


def extend_short_cues(items, boundaries, duration):
    extended = []
    for index, (start, end, text) in enumerate(items):
        if end - start < 1000:
            previous_end = extended[-1][1] if extended else 0
            next_start = items[index + 1][0] if index + 1 < len(items) else duration
            left = max(previous_end, max((t for t in boundaries if t <= start), default=0))
            right = min(next_start, min((t for t in boundaries if t >= end), default=duration))
            end = min(right, start + 1000)
            start = max(left, end - 1000)
        extended.append((start, end, text))
    return extended


def write_vtt(path, cues_to_write):
    with path.open("w", encoding="utf-8") as handle:
        handle.write("WEBVTT\n\n")
        previous_end = 0
        for left, right, chunk in cues_to_write:
            if not previous_end <= left < right:
                raise ValueError(f"Unordered subtitle cues: {previous_end}, {left}, {right}")
            handle.write(f"{timecode(left)} --> {timecode(right)}\n{chunk}\n\n")
            previous_end = right


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("transcript", type=Path)
    parser.add_argument("translation", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--voices", type=Path, required=True)
    parser.add_argument("--voice-map", type=Path)
    args = parser.parse_args()
    manifest = json.loads((args.project / "manifest.json").read_text())
    reference = json.loads((args.project / "reports/visual-reference.json").read_text())
    if manifest["revision"] != reference["sourceRevision"]:
        parser.error("The visual reference belongs to a different source revision.")
    duration = manifest["timeline"]["durationMs"]
    boundaries = [item["atMs"] for item in reference["streetTransitions"]]
    translation_hash = sha256(args.translation)
    blocks, russian = load_blocks(args.transcript, args.translation, boundaries)
    voice_map = json.loads(args.voice_map.read_text()) if args.voice_map else {"default": VOICE, "rows": {}}
    cache = args.output / "clips"
    cache.mkdir(parents=True, exist_ok=True)
    identity = {"kokoroOnnx": version("kokoro-onnx"), "espeak": version("espeakng-loader"),
                "modelSha256": sha256(args.model), "voicesSha256": sha256(args.voices)}
    session = ort.SessionOptions()
    session.intra_op_num_threads = 4
    session.inter_op_num_threads = 1
    runner = ort.InferenceSession(str(args.model), session, providers=["CPUExecutionProvider"])
    kokoro = Kokoro.from_session(runner, str(args.voices))

    mix = np.zeros(round(duration * RATE / 1000), dtype=np.float32)
    report, subtitles, failures = [], [], []
    previous_end = 0
    for index, block in enumerate(blocks):
        start, end, text = block["startMs"], block["endMs"], block["en"]
        if not previous_end <= start < end <= duration or any(start < boundary < end for boundary in boundaries):
            raise ValueError(f"Invalid window or crossed street boundary: {block}")
        previous_end = end
        row = block["id"].rstrip("ab").split("-")[0]
        voice = voice_map["rows"].get(row, voice_map["default"])
        if text == "-":
            report.append({**block, "voice": voice, "status": "omitted_filler"})
            continue
        start_sample, end_sample = round(start * RATE / 1000), round(end * RATE / 1000)
        slot = end_sample - start_sample
        speed = 1.0
        samples = synthesize(kokoro, text, voice, speed, cache, identity)
        if len(samples) > slot:
            speed = min(1.15, max(1.04, math.ceil(len(samples) / slot * 100) / 100))
            samples = synthesize(kokoro, text, voice, speed, cache, identity)
            if len(samples) > slot and speed != 1.15:
                speed = 1.15
                samples = synthesize(kokoro, text, voice, speed, cache, identity)
        actual_end = start_sample + len(samples)
        data = {**block, "voice": voice, "speed": speed, "actualStartMs": start, "actualEndMs": round(actual_end * 1000 / RATE)}
        if row in voice_map.get("needsReview", []):
            data["voiceStatus"] = "needs_review"
        report.append(data)
        if actual_end > end_sample:
            failures.append(data)
        else:
            fade_samples = min(RATE // 200, len(samples) // 3)
            if fade_samples:
                envelope = np.linspace(0, 1, fade_samples, dtype=np.float32)
                samples[:fade_samples] *= envelope
                samples[-fade_samples:] *= envelope[::-1]
            mix[start_sample:actual_end] = samples
            reading_ms = max(1000, math.ceil(len(text) * 1000 / 20))
            show_until = min(end, max(start + reading_ms, data["actualEndMs"]))
            subtitles.extend(cues(start, show_until, text))
        if (index + 1) % 25 == 0:
            print(f"Synthesized {index + 1}/{len(blocks)} replies, {len(failures)} to shorten", flush=True)
    (args.output / "fit.json").write_text(json.dumps({
        **identity, "voiceMap": voice_map, "translationSha256": translation_hash,
        "durationMs": duration, "blocks": report, "overflows": failures,
        "subtitleTiming": "character-weighted within measured clips and source windows",
    }, ensure_ascii=False, indent=2) + "\n")
    if failures:
        raise SystemExit(f"Shorten {len(failures)} replies listed in fit.json before mixing.")
    pcm_write(args.output / "en.wav", mix)
    write_vtt(args.output / "en.vtt", extend_short_cues(subtitles, boundaries, duration))
    write_vtt(args.output / "ru.vtt", (cue for start, end, text in russian for cue in cues(start, end, text)))


if __name__ == "__main__":
    main()
