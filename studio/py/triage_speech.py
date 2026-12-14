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
from check_speech import evaluate, parse_whisper, words_from_whisper
from hypotheses import FILLERS, fact_differs, heard_in, judge_candidate, pass_conflicts, spot_check_windows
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
    "semantic_suspect": "вычитка: фраза не похожа на сказанное",
    "pass_conflict": "два прохода ASR расходятся в факте",
}
PRIORITY_CODES = {"no_words", "speech_gap", "repeat", "weak_fact"}
RETRY_RANK = {"no_words": 0, "speech_gap": 0, "repeat": 1, "weak_fact": 2, "semantic_suspect": 2,
              "pass_conflict": 3, "term_variant": 3, "unusual_word": 4, "low_confidence": 5}
# Signals that independent readings plus a clean semantic read may close without a listener.
SOFT_CODES = {"low_confidence", "unusual_word", "weak_fact"}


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


def untimed_points(words, segments):
    """Zero-length token positions of words Whisper did not time: evidence that the word was heard there."""
    points = []
    for word in words:
        if word["startMs"] is None:
            start, end = speech_review_span(word, segments)
            if end - start <= 1000:  # a token point, not the fallback span of the whole segment
                points.append((start, end))
    return points


EXPLAINED_GAP_MS = 600


def explained_gap(signal, points):
    """A short VAD gap with an untimed word's token point inside it is that word, not missing speech."""
    return (signal["endMs"] - signal["startMs"] <= EXPLAINED_GAP_MS
            and any(signal["startMs"] <= start and end <= signal["endMs"] for start, end in points))


def signals_for(words, segments, vad, duration, aliases, *, coverage_words=None):
    coverage = words if coverage_words is None else coverage_words
    points = untimed_points(coverage, segments)
    signals = [signal for signal in evaluate(coverage, vad, duration, tolerance=150, minimum_gap=350)
               if signal["code"] != "speech_gap"
               or not explained_gap(signal, points)]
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


HINT_CONTEXT_MS = 1500


def retry_hinted(args, wav, words, duration, windows, prompt, engine_hash, model_hash):
    """Re-read each hypothesis on its own short clip with that hypothesis in the prompt.

    One hypothesis per decode: several hints in one prompt make Whisper drop phrases."""
    started = perf_counter()
    stats = {"signals": 0, "decoded": 0, "cacheHits": 0}
    for window in windows:
        hypotheses = [signal for signal in window["signals"]
                      if signal["code"] == "semantic_suspect" and signal.get("candidate")]
        for index, signal in enumerate(hypotheses, start=1):
            clip = {"id": f"{window['id']}h{index}", "startMs": max(0, signal["startMs"] - HINT_CONTEXT_MS),
                    "endMs": min(duration, signal["endMs"] + HINT_CONTEXT_MS)}
            extract_clips(wav, args.output, [clip], words)
            partial = retry_variants(args, [clip], prompt, engine_hash, model_hash,
                                     variants=[("hinted", f"{prompt} {signal['candidate']}")])
            signal["hinted"], signal["hintedAudio"] = clip["alternatives"]["hinted"], clip["audio"]
            stats["signals"] += 1
            stats["decoded"] += partial["decoded"]
            stats["cacheHits"] += partial["cacheHits"]
    return {**stats, "elapsedSeconds": round(perf_counter() - started, 3)}


def retry_variants(args, windows, prompt, engine_hash, model_hash, *, suffix="", variants=None):
    started = perf_counter()
    stats = {"windows": len(windows), "decoded": 0, "cacheHits": 0}
    base_options = ['--language', 'ru', '--threads', '4', '--no-flash-attn', '--output-json-full']
    command = [str(args.whisper_cli), '--model', str(args.model)]
    if variants is not None:
        variants = [(name, ['--prompt', text]) for name, text in variants]
    else:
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
            result = parse_whisper(result_path.read_bytes())
            text = " ".join(segment["text"].strip() for segment in result["transcription"])
            window.setdefault("alternatives", {})[name] = text
    return {**stats, "elapsedSeconds": round(perf_counter() - started, 3)}


def disposition(window, *, semantic_pass=False):
    """Decide whether a listener is needed. Every closed signal records why in signal["verdict"]."""
    original = keys(window["original"])
    codes = {signal["code"] for signal in window["signals"]}
    alternatives = window.get("alternatives", {})
    if (codes == {"low_confidence"} and len(original) >= 3 and len(alternatives) == 2
            and all(keys(text) == original for text in alternatives.values())):
        return "corroborated"
    if not semantic_pass:
        return "listen"
    unaided = alternatives.get("glossary", "")
    second = window.get("secondPass")
    flagged = {word_id for signal in window["signals"] if signal["code"] == "semantic_suspect"
               for word_id in signal["wordIds"]}
    for signal in window["signals"]:
        code = signal["code"]
        if code == "semantic_suspect":
            signal["verdict"] = judge_candidate(signal["text"], signal["candidate"],
                                                signal.get("hinted", ""), signal["confidence"], unaided,
                                                signal.get("odd"))
        elif code == "term_variant":
            supported = set(keys(signal["candidate"])) <= set(keys(unaided))
            signal["verdict"] = "accept" if supported else "open"
        elif code == "pass_conflict":
            # The second pass disagrees; the dictionary retry decides only if it repeats the first pass.
            mine, theirs = keys(signal["text"]), keys(signal["candidate"])
            if mine and heard_in(mine, unaided) and not heard_in(theirs, unaided):
                signal["verdict"] = "reject"
            elif theirs and heard_in(theirs, unaided) and not heard_in(mine, unaided):
                # Two independent readings against the first pass: the second pass wins the vote.
                signal["verdict"] = "confirm" if fact_differs(mine, theirs) else "accept"
            else:
                signal["verdict"] = "open"
        elif code in SOFT_CODES:
            heard = keys(signal["text"])
            if signal.get("wordId") in flagged or not heard:
                fine = False
            elif all(key in FILLERS for key in heard):
                fine = True  # a filler word carries no fact; proofreading saw nothing wrong around it
            elif code == "weak_fact":
                # A doubtful poker fact closes only when two independent readings repeat it.
                fine = second is not None and heard_in(heard, unaided) and heard_in(heard, second)
            else:
                fine = heard_in(heard, unaided)
            signal["verdict"] = "reject" if fine else "open"
        else:
            signal["verdict"] = "open"
    verdicts = {signal["verdict"] for signal in window["signals"]}
    if verdicts & {"open", "confirm"}:
        return "listen"
    return "auto_fixed" if "accept" in verdicts else "resolved"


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


def auto_corrections(windows):
    result = []
    for window in windows:
        # An accepted correction applies even when another signal keeps the window in the queue.
        for signal in window["signals"]:
            if signal.get("verdict") == "accept":
                ids = signal.get("wordIds") or [signal["wordId"]]
                result.append({"windowId": window["id"], "windowStatus": window["status"],
                               "code": signal["code"], "wordIds": ids,
                               "startMs": signal["startMs"], "endMs": signal["endMs"],
                               "before": signal["text"], "after": signal["candidate"],
                               "evidence": {**window.get("alternatives", {}), "hinted": signal.get("hinted"),
                                            "secondPass": window.get("secondPass")}})
    return result


def write_auto_transcript(path, segments, words, corrections):
    """Readable draft: first pass with accepted corrections, each replacement in [[brackets]]."""
    replace, skip = {}, set()
    for item in corrections:
        replace[item["wordIds"][0]] = item["after"]
        skip.update(item["wordIds"][1:])
    by_segment = {}
    for word in words:
        if word["id"] in skip:
            continue
        text = f"[[{replace[word['id']]}]]" if word["id"] in replace else word["text"]
        by_segment.setdefault(word["tokenRefs"][0]["segment"], []).append(text)
    lines = [f"[{timecode(segment['offsets']['from'])}] {' '.join(by_segment.get(index, []))}"
             for index, segment in enumerate(segments)]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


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


VERDICT_LABELS = {"accept": "принято автоматически", "confirm": "звук подтверждает, но меняется факт",
                  "reject": "звук не подтвердил", "open": "не решено"}
ALT_LABELS = {"glossary": "Со словарём", "plain": "Без подсказки", "hinted": "С гипотезой вычитки"}


def needs_decision(window):
    return any(signal["code"] in PRIORITY_CODES or signal.get("verdict") == "confirm"
               for signal in window["signals"])


def write_report(output, windows, params):
    listen = [window for window in windows if window["status"] == "listen"]
    priority = [window for window in listen if needs_decision(window)]
    fixed = [window for window in windows if window["status"] == "auto_fixed"]
    closed = [window for window in windows if window["status"] in {"resolved", "corroborated"}]
    checks = [window for window in windows if window["status"] == "spot_check"]
    save_json(output / "queue.json", {**params, "windowCount": len(windows), "listenCount": len(listen),
              "listenMs": listening_time(listen), "priorityCount": len(priority),
              "priorityMs": listening_time(priority), "autoFixedCount": len(fixed), "resolvedCount": len(closed),
              "spotCheckCount": len(checks), "spotCheckMs": listening_time(checks), "windows": windows})
    lines = ["# Очередь проверки RU", "",
             f"Слушать: {len(listen)} интервалов, {listening_time(listen) / 1000:.1f} с. "
             f"Из них {len(priority)} с пропусками, дублями или изменением покерного факта "
             f"({listening_time(priority) / 1000:.1f} с). "
             f"Закрыто автоматически: {len(fixed)} с правкой, {len(closed)} без правки. "
             f"Контрольных отрывков: {len(checks)} ({listening_time(checks) / 1000:.1f} с).", "",
             "Ответ оператора по каждому интервалу: «верно» или что сказано на самом деле. "
             "Ответы становятся замечаниями калибровки (`studio/calibration/`).", ""]
    timing = params.get("timing")
    if timing and timing["untimedWords"]:
        lines += [f"Тайминги {timing['untimedWords']} слов требуют отдельного восстановления. "
                  "Список с опорными сегментами и ссылками на токены — в [отчёте о таймингах](timing.json).", ""]
    if timing and timing["restoredWords"]:
        lines += [f"Интервалы {timing['restoredWords']} слов оценены по соседним меткам. "
                  "[Карта слов с оценками](words.aligned.json).", ""]
    priority_ids = {window["id"] for window in priority}
    if listen:
        lines += ["## Нужна проверка", ""]
    for window in priority + [item for item in listen if item["id"] not in priority_ids]:
        reasons = ", ".join(dict.fromkeys(LABELS[s["code"]] for s in window["signals"]))
        lines += [f"### {window['id']} · {timecode(window['startMs'])}–{timecode(window['endMs'])}", "",
                  f"[{window['audio']}]({window['audio']}) · {reasons}", "", f"Исходный ASR — {window['original']}", ""]
        for signal in window["signals"]:
            verdict = VERDICT_LABELS.get(signal.get("verdict"), "")
            if signal["code"] in {"semantic_suspect", "pass_conflict", "term_variant"} and signal.get("candidate"):
                source = {"semantic_suspect": "Вычитка", "pass_conflict": "Второй проход",
                          "term_variant": "Словарь"}[signal["code"]]
                lines += [f"{source} — «{signal['text']}» → «{signal['candidate']}»"
                          + (f" ({verdict})" if verdict else "") + ".", ""]
                if signal.get("hinted") is not None:
                    lines += [f"С гипотезой ([{signal['hintedAudio']}]({signal['hintedAudio']})) — "
                              f"{signal['hinted'] or 'речь не распознана'}", ""]
            if signal["code"] == "unusual_word":
                lines += [f"Проверить на слух — «{signal['text']}».", ""]
        for name, text in window.get("alternatives", {}).items():
            lines += [f"{ALT_LABELS.get(name, name)} — {text or 'речь не распознана'}", ""]
    if fixed:
        lines += ["## Исправлено автоматически", "",
                  "Вычитка или словарь предложили правку, повторное распознавание с ней подтвердило слова, "
                  "покерные факты не меняются.", ""]
        for window in fixed:
            for signal in window["signals"]:
                if signal.get("verdict") == "accept":
                    lines.append(f"- {timecode(signal['startMs'])} [{window['audio']}]({window['audio']}) — "
                                 f"«{signal['text']}» → «{signal['candidate']}»")
        lines.append("")
    if checks:
        lines += ["## Контрольные отрывки", "",
                  "Случайные фразы вне очереди. Ошибка здесь — пропуск системы, он учит её искать такие места.", ""]
        for window in checks:
            lines += [f"- {window['id']} · {timecode(window['startMs'])} [{window['audio']}]({window['audio']}) — "
                      f"{window['original']}"]
        lines.append("")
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
    parser.add_argument("--proofread", type=Path, help="proofread.json from proofread.py for the same transcript")
    parser.add_argument("--second-pass", type=Path, help="ASR run directory of an independent full pass")
    parser.add_argument("--spot-checks", type=int, help="Control clips outside the queue (default from the profile)")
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
    segments = parse_whisper(raw_bytes)["transcription"]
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
    semantic = None
    if args.proofread:
        semantic = load_json(args.proofread)
        if semantic["rawTranscriptSha256"] != raw_hash:
            parser.error("The proofreading belongs to a different transcript.")
        signals += [{"code": "semantic_suspect", "startMs": flag["startMs"], "endMs": flag["endMs"],
                     "wordId": flag["wordIds"][0], "wordIds": flag["wordIds"], "text": flag["text"],
                     "candidate": flag["suspect"], "kind": flag["kind"], "confidence": flag["confidence"],
                     "why": flag["why"]} for flag in semantic["flags"]]
    if semantic and args.lexical_review:
        # Words the dictionary does not know: a repeated Whisper reading cannot clear them.
        vocabulary = {key for text in terms.get("lexicalVocabulary", []) for key in keys(text)} \
            | {key for text in terms["aliases"].values() for key in keys(text)}
        for signal in signals:
            if signal["code"] == "semantic_suspect":
                signal["odd"] = any(re.fullmatch(r"[а-я]+(?:-[а-я]+)*", key) and key not in vocabulary
                                    and not all(known_word(part) for part in key.split("-"))
                                    for key in keys(signal["text"]))
    second_hash = None
    if args.second_pass:
        second_raw = (args.second_pass / "transcript.raw.json").read_bytes()
        second_hash = hashlib.sha256(second_raw).hexdigest()
        other = words_from_whisper(parse_whisper(second_raw)["transcription"], duration)
        signals += pass_conflicts(aligned_words, other)
    else:
        other = None
    signals.sort(key=lambda signal: (signal["startMs"], signal["endMs"]))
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
    if other is not None:
        for window in windows:
            window["secondPass"] = local_words(other, window["startMs"], window["endMs"])
    profile = {"triageVersion": 4, "weakToken": WEAK_TOKEN, "weakFact": WEAK_FACT, "contextMs": CONTEXT_MS,
               "prompt": terms["prompt"], "aliases": terms["aliases"],
               "semanticPass": semantic and {key: semantic[key] for key in ("model", "promptTemplateSha256", "examples")},
               "secondPassSha256": second_hash, "review": terms.get("review", {}),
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
        if semantic:
            settings["hintedRetry"] = retry_hinted(args, wav, aligned_words, duration, pending, terms["prompt"],
                                                   profile["retryEngineSha256"], profile["retryModelSha256"])
        for window in pending:
            window["status"] = disposition(window, semantic_pass=bool(semantic))
        corrections = auto_corrections(windows)
        save_json(args.output / "corrections.json", {**timing_input, "profileSha256": profile_hash,
                                                     "corrections": corrections})
        write_auto_transcript(args.output / "transcript.auto.txt", segments, words, corrections)
        settings["autoFixed"] = len(corrections)
    per_ten = terms.get("review", {}).get("spotChecksPerTenMinutes", 1) if args.spot_checks is None else None
    count = args.spot_checks if args.spot_checks is not None else -(-duration * per_ten // 600_000)
    checks = spot_check_windows(segments, windows, duration, count, actual_hash)
    for index, window in enumerate(checks, start=1):
        window["id"] = f"S{index}"
    extract_clips(wav, args.output, checks, aligned_words)
    windows += checks
    windows.sort(key=lambda window: (window["startMs"], window["endMs"]))
    write_report(args.output, windows, settings)


if __name__ == "__main__":
    main()
