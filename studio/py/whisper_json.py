"""Read whisper.cpp full JSON: repair split UTF-8 and build words with times from tokens."""

import json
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


def pass_words(path):
    """Words with times from an asr/ directory: Whisper raw JSON or an engine's words.json."""
    raw = path / "transcript.raw.json"
    if raw.exists():
        words = words_from_whisper(parse_whisper(raw.read_bytes())["transcription"], 10 ** 9)
    else:
        words = json.loads((path / "words.json").read_text())
    last = 0
    for word in words:   # a word without its own time sits where the previous one started
        last = word["startMs"] if word.get("startMs") is not None else last
        word["at"] = last
    return words
