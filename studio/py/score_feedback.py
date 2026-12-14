"""Score RU triage against independently noted errors on the same ASR transcript."""

import argparse
import json
from pathlib import Path


def score(queue, feedback):
    if any(queue[key] != feedback[key] for key in ("sourceRevision", "audioSha256", "rawTranscriptSha256")):
        raise ValueError("Queue and feedback must refer to the same WAV and ASR transcript.")
    if queue.get("operatorEditsSha256"):
        raise ValueError("Score the queue captured before applying the operator's answers.")
    signals = [signal for window in queue["windows"] if window["status"] == "listen" for signal in window["signals"]]
    results = []
    for edit in feedback["findings"]:
        if edit["status"] != "confirmed":
            continue
        codes = sorted({signal["code"] for signal in signals if matches(edit, signal)})
        results.append({"id": edit["id"], "kind": edit["kind"], "signals": codes})
    return {
        "case": feedback["case"], "split": feedback["split"], "fullyReviewed": feedback["fullyReviewed"],
        "profileSha256": queue["profileSha256"], "confirmed": len(results),
        "detected": sum(bool(item["signals"]) for item in results),
        "unconfirmed": len(feedback["findings"]) - len(results),
        "listenMs": queue["listenMs"], "durationMs": queue["durationMs"], "results": results,
    }


def matches(edit, signal):
    if edit["kind"] == "repeat":
        return signal["code"] == "repeat" and signal["startMs"] == edit["startMs"]
    if edit["kind"] == "missing_speech":
        overlap = min(edit["endMs"], signal["endMs"]) - max(edit["startMs"], signal["startMs"])
        return signal["code"] in {"no_words", "speech_gap"} and overlap > 0
    return signal.get("wordId") in edit["wordIds"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("queue", type=Path)
    parser.add_argument("feedback", type=Path)
    args = parser.parse_args()
    try:
        result = score(json.loads(args.queue.read_text(encoding="utf-8")),
                       json.loads(args.feedback.read_text(encoding="utf-8")))
    except (ValueError, KeyError) as error:
        parser.error(str(error))
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
