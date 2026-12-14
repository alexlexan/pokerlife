"""Select and re-recognize short stretches of questionable Russian speech for Studio PoC."""

import argparse
from bisect import bisect_right
from functools import lru_cache
import hashlib
from importlib.metadata import version
import json
from pathlib import Path
import re
import subprocess
from time import perf_counter
import wave

from align_words import METHOD, restored_word_timings
from asr_retry_cache import cache_path, restore_cached, sha256_file, store_cached
from check_speech import evaluate, words_from_whisper
from lexical_review import LEXICAL_CONTEXT_MS, LEXICAL_MS_PER_TEN_MINUTES, add_lexical_windows, lexical_candidates


WEAK_TOKEN = 0.30
WEAK_FACT = 0.50
CONTEXT_MS = 1400
UTTERANCE_MARGIN_MS = 600
MAX_UTTERANCE_WINDOW_MS = 8000
UTTERANCE_EXTENSION_PERCENT = 20
BOUNDARY_REPLAY_RESERVE_PERCENT = 10
UNFINISHED_ENDINGS = {"и", "или", "между", "с", "со", "в", "на", "до", "от"}
POKER_FACT = re.compile(
    r"\d|^(?:не|нет|туз\w*|корол\w*|дам\w*|валет\w*|пятер\w*|шестер\w*|буб\w*|"
    r"черв\w*|треф\w*|флоп\w*|терн\w*|ривер\w*|олл-ин|колл?\w*|рейз\w*|фолд\w*|"
    r"чек\w*|бет\w*|став\w*|стек\w*|блайнд\w*)$"
)
LABELS = {
    "no_words": "VAD слышит речь, слов нет",
    "speech_gap": "часть окна VAD без слов",
    "word_in_silence": "слово в паузе по VAD",
    "repeat": "соседние реплики совпадают",
    "term_variant": "известный вариант термина",
    "missing_timing": "нет надёжной метки слова",
    "low_confidence": "низкая уверенность",
    "weak_fact": "низкая уверенность в покерном факте",
    "unusual_word": "необычное слово или возможная склейка",
}
PRIORITY_CODES = {"no_words", "speech_gap", "repeat", "weak_fact"}
RETRY_RANK = {"no_words": 0, "speech_gap": 0, "repeat": 1, "weak_fact": 2, "term_variant": 3, "unusual_word": 4}


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def keys(text):
    return re.findall(r"[\w]+(?:-[\w]+)*", text.casefold().replace("ё", "е"))


def speech_review_span(word, segments):
    if word["startMs"] is not None:
        return word["startMs"], word["endMs"]
    refs = word["tokenRefs"]
    segment = segments[refs[0]["segment"]]
    span = segment["offsets"]
    points = []
    for ref in refs:
        offsets = segments[ref["segment"]]["tokens"][ref["token"]].get("offsets")
        if offsets and offsets["from"] == offsets["to"] and span["from"] <= offsets["from"] <= span["to"]:
            points.append(offsets["from"])
    # A zero-duration timestamp can point to a listening position without defining a subtitle interval.
    return (min(points), max(points)) if points else (span["from"], span["to"])


def signals_for(words, segments, vad, duration, aliases, *, coverage_words=None):
    signals = evaluate(words if coverage_words is None else coverage_words, vad, duration, tolerance=150, minimum_gap=350)
    for word in words:
        if word["startMs"] is None:
            span = segments[word["tokenRefs"][0]["segment"]]["offsets"]
            signals.append({"code": "missing_timing", "startMs": span["from"], "endMs": span["to"],
                            "wordId": word["id"], "text": word["text"], "tokenRefs": word["tokenRefs"]})
        normalized = keys(word["text"])
        word_key = " ".join(normalized)
        candidate = None
        if word_key in aliases:
            code, candidate = "term_variant", aliases[word_key]
        elif word["confidence"] < WEAK_FACT and any(POKER_FACT.search(key) for key in normalized):
            code = "weak_fact"
        elif word["confidence"] < WEAK_TOKEN:
            code = "low_confidence"
        else:
            continue
        start, end = speech_review_span(word, segments)
        signals.append({"code": code, "startMs": start, "endMs": end, "wordId": word["id"],
                        "text": word["text"], "confidence": word["confidence"], "candidate": candidate})

    for previous, current in zip(segments, segments[1:]):
        before, after = keys(previous["text"]), keys(current["text"])
        if len(before) >= 3 and before == after and current["offsets"]["from"] - previous["offsets"]["to"] <= 1000:
            signals.append({"code": "repeat", "startMs": current["offsets"]["from"],
                            "endMs": current["offsets"]["to"], "text": current["text"].strip()})
    return sorted(signals, key=lambda signal: (signal["startMs"], signal["endMs"]))


def windows_for(signals, duration):
    windows = []
    for signal in signals:
        if signal["code"] == "missing_timing":
            continue
        start = max(0, signal["startMs"] - CONTEXT_MS)
        end = min(duration, signal["endMs"] + CONTEXT_MS)
        if end <= start:
            continue
        if windows and start <= windows[-1]["endMs"] and end - windows[-1]["startMs"] <= 28_000:
            windows[-1]["endMs"] = max(windows[-1]["endMs"], end)
            windows[-1]["signals"].append(signal)
        else:
            windows.append({"id": f"{len(windows) + 1:02d}", "startMs": start, "endMs": end, "signals": [signal]})
    return windows


def local_words(words, start, end):
    return " ".join(word["text"] for word in words if word["startMs"] is not None
                    and 2 * start <= word["startMs"] + word["endMs"] < 2 * end)


def extract_clips(wav, output, windows, words, *, suffix=""):
    with wave.open(str(wav), "rb") as source:
        if (source.getframerate(), source.getnchannels(), source.getsampwidth()) != (16000, 1, 2):
            raise ValueError("Expected the aligned 16 kHz mono PCM16 WAV.")
        sample_count = source.getnframes()
        for item in windows:
            start, end = item["startMs"], item["endMs"]
            source.setpos(min(sample_count, start * 16))
            item["audio"] = f"{item['id']}{suffix}.wav"
            with wave.open(str(output / item["audio"]), "wb") as clip:
                clip.setparams(source.getparams())
                clip.writeframes(source.readframes((end - start) * 16))
            item["original"] = local_words(words, start, end)


def retry_windows(windows, mode, limit=None):
    pending = [window for window in windows if window["status"] == "listen"]
    if mode == "fast":
        pending = [window for window in pending if any(signal["code"] in RETRY_RANK for signal in window["signals"])]
    if limit is None:
        return pending
    return sorted(pending, key=lambda window: (
        min(RETRY_RANK.get(signal["code"], len(RETRY_RANK)) for signal in window["signals"]), window["startMs"],
    ))[:limit]


def fit_utterance_windows(windows, segments, words_by_id, duration, budget):
    proposed = []
    for window in windows:
        start, end = window["startMs"], window["endMs"]
        bounds = [segments[words_by_id[signal["wordId"]]["tokenRefs"][0]["segment"]]["offsets"]
                  for signal in window["signals"] if signal.get("wordId") in words_by_id]
        if not bounds:
            continue
        left, right = min(span["from"] for span in bounds), max(span["to"] for span in bounds)
        new_start = max(0, left - UTTERANCE_MARGIN_MS) if left < start else start
        new_end = min(duration, right + UTTERANCE_MARGIN_MS) if right > end else end
        extra = (start - new_start) + (new_end - end)
        if extra > 0 and new_end - new_start <= MAX_UTTERANCE_WINDOW_MS:
            priority = min(RETRY_RANK.get(signal["code"], len(RETRY_RANK)) for signal in window["signals"])
            proposed.append((priority, extra, start, new_start, new_end, window))

    spent = 0
    for _, extra, _, start, end, window in sorted(proposed, key=lambda proposal: proposal[:3]):
        if spent + extra <= budget:
            window["utteranceOriginalBounds"] = {"startMs": window["startMs"], "endMs": window["endMs"]}
            window.update(startMs=start, endMs=end)
            spent += extra
    return spent


def extend_unfinished_windows(windows, vad, budget):
    speech = sorted(vad, key=lambda span: span["endMs"])
    speech_ends = [span["endMs"] for span in speech]
    replay = []
    spent = 0
    for window in windows:
        alternatives = window.get("alternatives", {})
        text = alternatives.get("glossary", "")
        normalized = keys(text)
        if "firstAttempt" in window or not normalized or normalized[-1] not in UNFINISHED_ENDINGS:
            continue
        start, end = window["startMs"], window["endMs"]
        index = bisect_right(speech_ends, end)
        if index == len(speech) or speech[index]["startMs"] > end + UTTERANCE_MARGIN_MS:
            continue
        new_end = speech_ends[index]
        length = new_end - start
        if length > MAX_UTTERANCE_WINDOW_MS or spent + length > budget:
            continue
        window["firstAttempt"] = {"endMs": end, "audio": window["audio"], "alternatives": alternatives.copy()}
        window["endMs"] = new_end
        replay.append(window)
        spent += length
    return replay, spent


def retry_variants(args, windows, prompt, engine_hash, model_hash, *, suffix=""):
    started = perf_counter()
    stats = {"windows": len(windows), "decoded": 0, "cacheHits": 0}
    base_options = ['--language', 'ru', '--threads', '4', '--no-gpu', '--no-flash-attn', '--output-json-full']
    command = [str(args.whisper_cli), '--model', str(args.model)]
    variants = [('glossary', ['--prompt', prompt])]
    if args.retry_mode == "comparison":
        variants.insert(0, ('plain', []))
    for name, options in variants:
        fingerprint = {"whisperCliSha256": engine_hash, "modelSha256": model_hash, "options": base_options + options}
        misses = []
        outputs = []
        for window in windows:
            audio = args.output / window["audio"]
            prefix = args.output / f"{window['id']}{suffix}.{name}"
            result_path = Path(str(prefix) + ".json")
            cached = cache_path(args.project / "asr" / ".retry-cache", audio, fingerprint)
            outputs.append((window, result_path))
            if restore_cached(cached, result_path):
                stats["cacheHits"] += 1
            else:
                misses.append((audio, prefix, result_path, cached))
        if misses:
            inputs = [arg for audio, _, _, _ in misses for arg in ('--file', str(audio))]
            output_args = [arg for _, prefix, _, _ in misses for arg in ('--output-file', str(prefix))]
            with (args.output / f"whisper-{name}{suffix}.log").open("w") as log:
                subprocess.run(command + base_options + options + inputs + output_args,
                               stdout=log, stderr=subprocess.STDOUT, check=True)
            for _, _, result_path, cached in misses:
                store_cached(result_path, cached)
            stats["decoded"] += len(misses)
        for window, result_path in outputs:
            result = load_json(result_path)
            text = " ".join(segment["text"].strip() for segment in result["transcription"])
            window.setdefault("alternatives", {})[name] = text
    return {**stats, "elapsedSeconds": round(perf_counter() - started, 3)}


def disposition(window):
    original = keys(window["original"])
    codes = {signal["code"] for signal in window["signals"]}
    if (codes == {"low_confidence"} and len(original) >= 3
            and len(window.get("alternatives", {})) == 2
            and all(keys(text) == original for text in window["alternatives"].values())):
        return "corroborated"
    return "listen"


def apply_confirmations(windows, edits, words):
    by_id = {word["id"]: word for word in words}
    confirmed = set()
    for edit in edits:
        if edit["status"] not in {"confirmed_term", "confirmed_partial_omission"}:
            continue
        ids = edit["wordIds"]
        if not ids or any(word_id not in by_id for word_id in ids):
            raise ValueError(f"Missing word anchors in operator edit: {ids}")
        serialized = json.dumps([by_id[word_id] for word_id in ids], ensure_ascii=False,
                                sort_keys=True, separators=(",", ":")).encode()
        if hashlib.sha256(serialized).hexdigest() != edit["baseInputHash"]:
            raise ValueError(f"Word anchors changed in operator edit: {ids}")
        confirmed.update(ids)
    for window in windows:
        if all(signal.get("wordId") in confirmed for signal in window["signals"]):
            window["status"] = "operator_confirmed"


def timecode(ms):
    minutes, remainder = divmod(ms, 60_000)
    seconds, fraction = divmod(remainder, 1000)
    return f"{minutes:02d}:{seconds:02d}.{fraction:03d}"


def listening_time(windows):
    end = total = 0
    for window in windows:
        total += max(0, window["endMs"] - max(end, window["startMs"]))
        end = max(end, window["endMs"])
    return total


def write_report(output, windows, params):
    listen = [window for window in windows if window["status"] == "listen"]
    priority = [window for window in listen if any(signal["code"] in PRIORITY_CODES for signal in window["signals"])]
    save_json(output / "queue.json", {**params, "windowCount": len(windows), "listenCount": len(listen),
              "listenMs": listening_time(listen), "priorityCount": len(priority),
              "priorityMs": listening_time(priority), "windows": windows})
    lines = ["# Очередь проверки RU", "",
             f"Для прослушивания отобрано {len(listen)} из {len(windows)} интервалов. "
             f"Общая длительность с контекстом — {listening_time(listen) / 1000:.1f} с.", "",
             f"Сначала идут {len(priority)} интервалов с пропусками, дублями и сомнительными покерными фактами "
             f"({listening_time(priority) / 1000:.1f} с).", "",
             "Сопоставление служит для отбора. Перевод покерных фактов требует подтверждённого текста.", ""]
    timing = params.get("timing")
    if timing and timing["untimedWords"]:
        lines += [f"Тайминги {timing['untimedWords']} слов требуют отдельного восстановления. "
                  "Список с опорными сегментами и ссылками на токены — в [отчёте о таймингах](timing.json).", ""]
    if timing and timing["restoredWords"]:
        lines += [f"Интервалы {timing['restoredWords']} слов оценены по соседним меткам. "
                  "[Карта слов с оценками](words.aligned.json).", ""]
    priority_ids = {window["id"] for window in priority}
    for window in priority + [item for item in listen if item["id"] not in priority_ids]:
        reasons = ", ".join(dict.fromkeys(LABELS[s["code"]] for s in window["signals"]))
        lines += [f"## {timecode(window['startMs'])}–{timecode(window['endMs'])}", "",
                  f"[{window['audio']}]({window['audio']}) · {reasons}", "", f"Исходный ASR — {window['original']}", ""]
        for signal in window["signals"]:
            if signal.get("candidate"):
                lines += [f"Вариант из словаря — «{signal['text']}» → «{signal['candidate']}».", ""]
            if signal["code"] == "unusual_word":
                lines += [f"Проверить на слух — «{signal['text']}».", ""]
        for name, text in window.get("alternatives", {}).items():
            label = "Со словарём" if name == "glossary" else "Без подсказки"
            lines += [f"{label} — {text or 'речь не распознана'}", ""]
    (output / "review.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("asr", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--whisper-cli", type=Path)
    parser.add_argument("--model", type=Path)
    parser.add_argument("--retry-mode", choices=("fast", "comparison"), default="fast")
    parser.add_argument("--retry-limit", type=int, help="Maximum number of windows to re-recognize")
    parser.add_argument("--operator-edits", type=Path)
    parser.add_argument("--restore-timing", action="store_true", help="Estimate missing word intervals from nearby timestamps")
    parser.add_argument("--lexical-review", action="store_true",
                        help="Also review unusual Russian words within a separate audio budget")
    parser.add_argument("--terms", type=Path, default=Path(__file__).parent.parent / "guides" / "asr-terms.json")
    args = parser.parse_args()
    if bool(args.whisper_cli) != bool(args.model):
        parser.error("Pass --whisper-cli and --model together.")
    if args.retry_limit is not None and args.retry_limit < 0:
        parser.error("Expected a nonnegative retry limit.")

    manifest = load_json(args.project / "manifest.json")
    speech = load_json(args.project / "speech.json")
    params = load_json(args.asr / "params.json")
    audio = manifest["ingest"]["outputs"]["audio16k"]
    wav = args.project / audio["path"]
    with wav.open("rb") as file:
        actual_hash = hashlib.file_digest(file, "sha256").hexdigest()
    if not (actual_hash == audio["sha256"] == params["audioSha256"] == speech["audioSha256"]
            and manifest["revision"] == params["sourceRevision"]):
        parser.error("The WAV, ASR and VAD must refer to the current source revision.")

    terms = load_json(args.terms)
    if args.lexical_review:
        try:
            from pymorphy3 import MorphAnalyzer
        except ImportError:
            parser.error("--lexical-review requires studio/py/requirements-lexical.txt")
        known_word = lru_cache(maxsize=16384)(MorphAnalyzer(lang="ru").word_is_known)
    raw = args.asr / "transcript.raw.json"
    raw_bytes = raw.read_bytes()
    raw_hash = hashlib.sha256(raw_bytes).hexdigest()
    segments = json.loads(raw_bytes)["transcription"]
    edits = []
    if args.operator_edits:
        record = load_json(args.operator_edits)
        if (record["baseRevision"] != manifest["revision"]
                or record["rawTranscriptSha256"] != raw_hash):
            parser.error("The operator edits belong to a different transcript revision.")
        edits = record["edits"]
    duration = manifest["timeline"]["durationMs"]
    words = words_from_whisper(segments, duration)
    aligned_words = restored_word_timings(words, segments, duration) if args.restore_timing else words
    signals = signals_for(aligned_words, segments, speech["intervals"], duration, terms["aliases"], coverage_words=words)
    timing_signals = [signal for signal in signals if signal["code"] == "missing_timing"]
    windows = windows_for(signals, duration)
    for window in windows:
        window["status"] = "listen"
    try:
        apply_confirmations(windows, edits, words)
    except ValueError as error:
        parser.error(str(error))
    if args.lexical_review:
        glossary = load_json(Path(__file__).parent.parent / "guides" / "asr-terms.json")
        poker_terms = sorted(set(glossary["lexicalVocabulary"])
                             | {key for text in terms.get("lexicalVocabulary", []) for key in keys(text)}
                             | {key for text in terms["aliases"].values() for key in keys(text)})
        allowed_words = sorted({key for text in terms.get("lexicalAllow", []) for key in keys(text)})
        normalized = [" ".join(keys(word["text"])) for word in words]
        existing_ids = {signal.get("wordId") for signal in signals if signal["code"] != "missing_timing"}
        candidates = lexical_candidates(words, normalized, known_word, poker_terms, allowed_words,
                                        POKER_FACT.fullmatch, existing_ids)
        budget = duration * LEXICAL_MS_PER_TEN_MINUTES // 600_000
        extension_budget = budget * UTTERANCE_EXTENSION_PERCENT // 100
        replay_reserve = budget * BOUNDARY_REPLAY_RESERVE_PERCENT // 100 if args.whisper_cli else 0
        words_by_id = {word["id"]: word for word in words}
        base_windows = retry_windows(windows, args.retry_mode, args.retry_limit)
        utterance_ms = fit_utterance_windows(base_windows, segments, words_by_id, duration, extension_budget)
        lexical_stats = add_lexical_windows(windows, candidates, duration, reserved_ms=utterance_ms + replay_reserve)
        remaining = min(extension_budget - utterance_ms,
                        budget - utterance_ms - replay_reserve - lexical_stats["selectedMs"])
        lexical_windows = [window for window in windows if window.get("lexicalReview")
                           and not window.get("utteranceOriginalBounds")]
        utterance_ms += fit_utterance_windows(lexical_windows, segments, words_by_id, duration, remaining)
        windows.sort(key=lambda window: (window["startMs"], window["endMs"]))
        lexical_stats["utteranceExtensionMs"] = utterance_ms
        for window in windows:
            window["status"] = "listen"
        apply_confirmations(windows, edits, words)
    args.output.mkdir(parents=True, exist_ok=False)
    extract_clips(wav, args.output, windows, aligned_words)
    profile = {"triageVersion": 4, "weakToken": WEAK_TOKEN, "weakFact": WEAK_FACT, "contextMs": CONTEXT_MS,
               "prompt": terms["prompt"], "aliases": terms["aliases"],
               "firstPass": {key: params.get(key) for key in ("engine", "modelSha256", "prompt", "language", "dtw", "vad")},
               "vad": {key: speech.get(key) for key in ("modelSha256", "onnxRuntime", "windowSamples", "speechThreshold",
                                                        "silenceThreshold", "silenceWindows")}}
    if args.restore_timing:
        profile["timingRestore"] = METHOD
    if args.lexical_review:
        profile["lexicalReview"] = {
            "version": 2, "contextMs": LEXICAL_CONTEXT_MS, "budgetMsPerTenMinutes": LEXICAL_MS_PER_TEN_MINUTES,
            "utteranceMarginMs": UTTERANCE_MARGIN_MS, "maxUtteranceWindowMs": MAX_UTTERANCE_WINDOW_MS,
            "utteranceExtensionPercent": UTTERANCE_EXTENSION_PERCENT,
            "boundaryReplayReservePercent": BOUNDARY_REPLAY_RESERVE_PERCENT,
            "unfinishedEndings": sorted(UNFINISHED_ENDINGS),
            "vocabulary": poker_terms, "allowedWords": allowed_words,
            "dependencies": {name: version(name) for name in ("pymorphy3", "pymorphy3-dicts-ru", "dawg2-python")},
        }
    if args.model:
        profile["retryModelSha256"] = sha256_file(args.model)
        profile["retryEngineSha256"] = sha256_file(args.whisper_cli)
        profile["retryMode"] = args.retry_mode
        profile["retryLimit"] = args.retry_limit
    profile_hash = hashlib.sha256(json.dumps(profile, sort_keys=True, ensure_ascii=False,
                                             separators=(",", ":")).encode()).hexdigest()
    settings = {"sourceRevision": manifest["revision"], "audioSha256": actual_hash, "durationMs": duration,
                "rawTranscriptSha256": raw_hash, "profileSha256": profile_hash, **profile}
    restored_count = sum(word.get("timingSource") == METHOD for word in aligned_words)
    timing_status = "needs_alignment" if timing_signals else "estimated" if restored_count else "all_words_timed"
    timing = {"status": timing_status, "untimedWords": len(timing_signals), "restoredWords": restored_count}
    settings["timing"] = timing
    timing_input = {"sourceRevision": manifest["revision"], "audioSha256": actual_hash, "rawTranscriptSha256": raw_hash}
    save_json(args.output / "timing.json", {**timing, **timing_input, "signals": timing_signals})
    if args.restore_timing:
        save_json(args.output / "words.aligned.json", {**timing_input, "method": METHOD, "words": aligned_words})
    if args.operator_edits:
        settings["operatorEditsSha256"] = hashlib.sha256(args.operator_edits.read_bytes()).hexdigest()
    if args.lexical_review:
        settings["lexicalStats"] = lexical_stats
    write_report(args.output, windows, settings)
    if args.whisper_cli:
        pending = retry_windows(windows, args.retry_mode, args.retry_limit)
        settings["retry"] = retry_variants(args, pending, terms["prompt"],
                                           profile["retryEngineSha256"], profile["retryModelSha256"])
        if args.lexical_review:
            remaining = budget - utterance_ms - lexical_stats["selectedMs"]
            replay, spent = extend_unfinished_windows(pending, speech["intervals"], remaining)
            lexical_stats["boundaryReplayMs"] = spent
            if replay:
                extract_clips(wav, args.output, replay, aligned_words, suffix="-extended")
                settings["boundaryRetry"] = retry_variants(
                    args, replay, terms["prompt"], profile["retryEngineSha256"], profile["retryModelSha256"],
                    suffix="-extended",
                )
                windows.sort(key=lambda window: (window["startMs"], window["endMs"]))
        for window in pending:
            window["status"] = disposition(window)
        write_report(args.output, windows, settings)


if __name__ == "__main__":
    main()
