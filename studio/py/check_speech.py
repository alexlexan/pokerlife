"""Build a preliminary word map and ASR/VAD coverage report for a Studio experiment."""

import argparse
import json
from pathlib import Path
import re


def repair(text):
    """Whisper may cut one UTF-8 letter between two tokens; joined halves become the letter again."""
    return text.encode("utf-8", "surrogateescape").decode("utf-8", "replace")


def parse_whisper(raw):
    """Read whisper.cpp full JSON even when a token holds half of a multi-byte letter."""
    if isinstance(raw, (bytes, bytearray)):
        raw = bytes(raw).decode("utf-8", "surrogateescape")
    result = json.loads(raw)
    for segment in result.get("transcription", []):
        if isinstance(segment, dict) and isinstance(segment.get("text"), str):
            segment["text"] = repair(segment["text"])
    return result


def words_from_whisper(transcription, duration):
    words = []
    for segment_index, segment in enumerate(transcription):
        parts = []
        tokens = {}

        def finish_word():
            if not parts:
                return
            text = repair("".join(parts))
            if any(character.isalnum() for character in text):
                offsets = [token.get("offsets") for token in tokens.values()]
                timed = [item for item in offsets if item and 0 <= item["from"] < item["to"] <= duration]
                start = min((item["from"] for item in timed), default=None)
                end = max((item["to"] for item in timed), default=None)
                confidence = min(token["p"] for token in tokens.values())
                words.append({
                    "id": f"w{len(words) + 1}", "text": text, "startMs": start, "endMs": end,
                    "confidence": confidence,
                    "reviewTiming": len(timed) != len(offsets) or confidence < 0.5,
                    "tokenRefs": [{"segment": segment_index, "token": index} for index in tokens],
                })
            parts.clear()
            tokens.clear()

        for token_index, token in enumerate(segment["tokens"]):
            if token["text"].startswith("[_") and token["text"].endswith("]"):
                continue
            for part in re.findall(r"\s+|\S+", token["text"]):
                if part.isspace():
                    finish_word()
                else:
                    parts.append(part)
                    tokens[token_index] = token
        finish_word()
    return words


def union(intervals):
    merged = []
    for start, end in sorted(intervals):
        if merged and start <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(end, merged[-1][1]))
        else:
            merged.append((start, end))
    return merged


def uncovered(start, end, coverage):
    cursor = start
    for left, right in coverage:
        if left >= end:
            break
        if right <= cursor:
            continue
        if left > cursor:
            yield cursor, left
        cursor = min(end, right)
    if cursor < end:
        yield cursor, end


def evaluate(words, intervals, duration, tolerance, minimum_gap):
    timed = [word for word in words if word["startMs"] is not None]
    word_coverage = union((max(0, word["startMs"] - tolerance), min(duration, word["endMs"] + tolerance)) for word in timed)
    speech = union((interval["startMs"], interval["endMs"]) for interval in intervals)
    findings = []
    for start, end in speech:
        for left, right in uncovered(start, end, word_coverage):
            empty = (left, right) == (start, end)
            if empty or right - left >= minimum_gap:
                findings.append({"code": "no_words" if empty else "speech_gap", "startMs": left, "endMs": right})

    padded_speech = union((max(0, start - tolerance), min(duration, end + tolerance)) for start, end in speech)
    for left, right in uncovered(0, duration, padded_speech):
        if right - left < 1000:
            continue
        for word in timed:
            if left <= word["startMs"] < word["endMs"] <= right:
                findings.append({"code": "word_in_silence", "startMs": word["startMs"], "endMs": word["endMs"], "wordId": word["id"]})
    return sorted(findings, key=lambda finding: (finding["startMs"], finding["endMs"]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("asr", type=Path, help="Directory containing params.json and transcript.raw.json")
    parser.add_argument("speech", type=Path)
    parser.add_argument("--duration-ms", type=int, required=True)
    parser.add_argument("--tolerance-ms", type=int, default=150)
    parser.add_argument("--minimum-gap-ms", type=int, default=350)
    args = parser.parse_args()
    if min(args.duration_ms, args.minimum_gap_ms) < 1 or args.tolerance_ms < 0:
        parser.error("Expected positive duration and gap, and a nonnegative tolerance.")

    asr = parse_whisper((args.asr / "transcript.raw.json").read_bytes())
    config = json.loads((args.asr / "params.json").read_text())
    speech = json.loads(args.speech.read_text())
    if speech["audioSha256"] != config["audioSha256"]:
        parser.error("Whisper and Silero must use the same WAV.")
    words = words_from_whisper(asr["transcription"], args.duration_ms)
    (args.asr / "words.json").write_text(json.dumps(words, ensure_ascii=False, indent=2) + "\n")
    findings = evaluate(words, speech["intervals"], args.duration_ms, args.tolerance_ms, args.minimum_gap_ms)
    print(json.dumps({
        "revision": config["sourceRevision"], "audioSha256": config["audioSha256"],
        "durationMs": args.duration_ms, "toleranceMs": args.tolerance_ms, "minimumGapMs": args.minimum_gap_ms,
        "minimumSilenceMs": 1000,
        "wordCount": len(words), "wordsToReview": sum(word["reviewTiming"] for word in words),
        "speechWindowCount": len(speech["intervals"]), "findings": findings,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
