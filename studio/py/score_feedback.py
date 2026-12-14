"""Score one triage result against the operator's confirmed findings for the same video.

Findings are matched by time and text, not by word ids, so a new ASR run or profile is scored on the same
calibration notes. Each confirmed finding lands in exactly one bucket:

already_correct — the first pass already has the right words;
auto_fixed      — an automatic correction produced the right words;
queued          — a review window covers it;
spot_check      — only a random control clip covers it (found by luck, counts as a miss of the queue);
missed          — nothing covers it;
auto_wrong      — an automatic correction changed these words into something else than the operator heard.

A finding of kind "correct" marks text the operator heard as right (for example an answered control clip):
any automatic correction there is auto_wrong, otherwise it is "verified".
"""

import argparse
import json
from pathlib import Path

from hypotheses import fact_differs, heard_in, keys


MARGIN_MS = 300


def overlaps(item, start, end, margin=MARGIN_MS):
    return item["startMs"] < end + margin and item["endMs"] > start - margin


def classify(finding, queue, corrections, words):
    start, end = finding["startMs"], finding["endMs"]
    before, after = keys(finding["before"]), keys(finding["after"])
    wrong = [key for key in before if key not in after]
    needed = [key for key in after if key not in before]
    for item in corrections:
        if overlaps(item, start, end, 0):
            fixed = item["after"]
            if finding["kind"] == "correct" and not heard_in(keys(fixed), finding["after"]):
                return "auto_wrong"
            # Wrong only when the correction writes words the operator did not hear; a partial fix is not wrong.
            added = [key for key in keys(fixed) if not heard_in([key], item["before"])]
            if wrong and set(keys(item["before"])) & set(wrong) and added \
                    and not heard_in(added, finding["after"]):
                return "auto_wrong"
    if finding["kind"] == "correct":
        return "verified"
    heard = [key for word in words if word["startMs"] is not None and overlaps(word, start, end, 0)
             for key in keys(word["text"])]
    heard_text = " ".join(heard)
    if finding["kind"] != "repeat" and (wrong or needed) and not any(heard_in([key], heard_text) for key in wrong) \
            and heard_in(needed, heard_text):
        return "already_correct"
    for item in corrections:
        if overlaps(item, start, end):
            if needed and heard_in(needed, item["after"]):
                return "auto_fixed"
    windows = [window for window in queue["windows"] if overlaps(window, start, end, 0)]
    if any(window["status"] == "listen" for window in windows):
        return "queued"
    if any(window["status"] == "spot_check" for window in windows):
        return "spot_check"
    return "missed"


def score(queue, corrections, words, feedback):
    results = []
    for finding in feedback["findings"]:
        if finding["status"] != "confirmed":
            continue
        bucket = classify(finding, queue, corrections, words)
        results.append({"id": finding["id"], "kind": finding["kind"], "bucket": bucket,
                        "critical": fact_differs(keys(finding["before"]), keys(finding["after"]))})
    count = lambda name: sum(item["bucket"] == name for item in results)
    actionable = [item for item in results if item["bucket"] not in {"already_correct", "verified"}
                  and item["kind"] != "correct"]
    caught = sum(item["bucket"] in {"auto_fixed", "queued"} for item in actionable)
    return {
        "case": feedback["case"], "split": feedback["split"], "profileSha256": queue["profileSha256"],
        "confirmed": len(results), "alreadyCorrect": count("already_correct"), "autoFixed": count("auto_fixed"),
        "queued": count("queued"), "spotCheck": count("spot_check"), "missed": count("missed") + count("spot_check"),
        "missedCritical": sum(item["critical"] and item["bucket"] in {"missed", "spot_check"} for item in results),
        "recall": round(caught / len(actionable), 3) if actionable else 1.0,
        "autoWrong": count("auto_wrong"), "corrections": len(corrections), "listenMs": queue["listenMs"], "durationMs": queue["durationMs"],
        "results": results,
    }


def score_directory(triage, words, feedback):
    queue = json.loads((triage / "queue.json").read_text(encoding="utf-8"))
    corrections_file = triage / "corrections.json"
    corrections = json.loads(corrections_file.read_text(encoding="utf-8"))["corrections"] \
        if corrections_file.exists() else []
    return score(queue, corrections, words, feedback)


def main():
    from check_speech import parse_whisper, words_from_whisper
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("triage", type=Path, help="Output directory of triage_speech.py")
    parser.add_argument("asr", type=Path, help="First-pass ASR run the triage used")
    parser.add_argument("feedback", type=Path, help="studio/calibration/<case>.json")
    args = parser.parse_args()
    queue = json.loads((args.triage / "queue.json").read_text(encoding="utf-8"))
    raw = parse_whisper((args.asr / "transcript.raw.json").read_bytes())
    words = words_from_whisper(raw["transcription"], queue["durationMs"])
    feedback = json.loads(args.feedback.read_text(encoding="utf-8"))
    print(json.dumps(score_directory(args.triage, words, feedback), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
