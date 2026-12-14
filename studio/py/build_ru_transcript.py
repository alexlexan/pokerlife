"""Build and verify an immutable RU pilot revision from saved ASR and operator decisions."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import tempfile

from check_speech import parse_whisper, words_from_whisper


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def digest(payload):
    return hashlib.sha256(payload).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def timecode(ms):
    minutes, remainder = divmod(ms, 60000)
    hours, minutes = divmod(minutes, 60)
    seconds, fraction = divmod(remainder, 1000)
    return f"{hours:02}:{minutes:02}:{seconds:02}.{fraction:03}"


def is_partial_omission(edit, segment_words, omitted):
    def tokens(text):
        return re.findall(r"\w+(?:-\w+)*", text)

    before = tokens(edit["before"])
    after = tokens(edit["after"])
    start = segment_words.index(omitted[0]["id"])
    end = start + len(omitted)
    return (bool(after) and bool(edit.get("reason", "").strip()) and len(before) == len(segment_words)
            and segment_words[start:end] == edit["wordIds"]
            and before[start:end] == [token for word in omitted for token in tokens(word["text"])]
            and after == before[:start] + before[end:])


def build(project, asr, edits_file):
    manifest = read(project / "manifest.json")
    config = read(asr / "params.json")
    vad = read(project / "speech.json")
    raw_bytes = (asr / "transcript.raw.json").read_bytes()
    edits = read(edits_file)
    raw_hash = digest(raw_bytes)
    audio_hash = manifest["ingest"]["outputs"]["audio16k"]["sha256"]
    if (config["sourceRevision"] != manifest["revision"] or config["audioSha256"] != audio_hash
            or vad["audioSha256"] != audio_hash or edits["baseRevision"] != manifest["revision"]
            or edits["sourceRun"] != asr.name or edits["rawTranscriptSha256"] != raw_hash):
        raise ValueError("ASR, VAD and operator edits must match the imported source revision.")
    source_segments = parse_whisper(raw_bytes)["transcription"]
    duration = manifest["timeline"]["durationMs"]
    words = words_from_whisper(source_segments, duration)
    by_id = {word["id"]: word for word in words}
    anchors = {}
    for word in words:
        anchors.setdefault(word["tokenRefs"][0]["segment"], []).append(word["id"])

    operations = {}
    for edit in edits["edits"]:
        operations.setdefault(edit["segment"], {})[digest(canonical(edit))] = edit
    findings, decisions, segments = [], [], []
    previous_end = 0
    for index, source in enumerate(source_segments):
        start, end = source["offsets"]["from"], source["offsets"]["to"]
        text = source["text"].strip()
        if not 0 <= previous_end <= start < end <= duration:
            findings.append({"kind": "segment_time", "segment": index})
        previous_end = max(previous_end, end)
        proposals = operations.pop(index, {})
        applied = None
        if len(proposals) > 1:
            findings.append({"kind": "edit_conflict", "segment": index, "operationIds": sorted(proposals)})
        elif proposals:
            operation_id, edit = next(iter(proposals.items()))
            decision = {"operationId": operation_id, "segment": index}
            ids = edit["wordIds"]
            current_anchors = [by_id[word_id] for word_id in ids if word_id in anchors.get(index, [])]
            if ((edit["startMs"], edit["endMs"], edit["before"]) != (start, end, text)
                    or not ids or len(ids) != len(current_anchors)
                    or edit["baseInputHash"] != digest(canonical(current_anchors))):
                status = "stale_edit"
            elif edit["status"] == "confirmed_term" and edit["after"].strip():
                status, applied = "applied", operation_id
                text = edit["after"].strip()
            elif edit["status"] == "confirmed_partial_omission" and is_partial_omission(
                    edit, anchors[index], current_anchors):
                applied = operation_id
                text = edit["after"].strip()
                status = "applied"
                decision.update(status="partially_omitted", startMs=current_anchors[0]["startMs"],
                                endMs=current_anchors[-1]["endMs"], wordIds=ids, reason=edit["reason"])
            elif (edit["status"] == "confirmed_omission" and not edit["after"].strip()
                  and edit.get("reason", "").strip()):
                decisions.append({"operationId": operation_id, "segment": index, "status": "omitted",
                                  "startMs": start, "endMs": end, "reason": edit["reason"]})
                continue
            else:
                status = "needs_listen"
            decision.setdefault("status", status)
            decisions.append(decision)
            if status != "applied":
                findings.append({"kind": status, "segment": index, "startMs": start, "endMs": end})
        segments.append({"id": f"asr-{index}", "startMs": start, "endMs": end, "text": text,
                         "wordIds": anchors.get(index, []), "operationId": applied,
                         "verification": "operator_edit" if applied else "first_asr"})

    for index in sorted(operations):
        findings.append({"kind": "stale_edit", "segment": index, "operationIds": sorted(operations[index])})
    checks = [
        {"id": "source_revision", "status": "passed"},
        {"id": "segment_times", "status": "blocked" if any(f["kind"] == "segment_time" for f in findings) else "passed"},
        {"id": "operator_decisions", "status": "blocked" if any(f["kind"] != "segment_time" for f in findings) else "passed"},
        *({"id": check, "status": "pending"} for check in ("speech_coverage", "critical_facts", "independent_audit")),
    ]
    transcript = {"schemaVersion": 1, "sourceRevision": manifest["revision"], "durationMs": duration,
                  "sourceSha256": manifest["ingest"]["outputs"]["source"]["sha256"],
                  "audioSha256": audio_hash, "rawTranscriptSha256": raw_hash,
                  "segments": segments}
    qa = {"transcriptSha256": digest(canonical(transcript)), "status": "needs_review" if findings else "draft",
          "checks": checks, "findings": findings, "decisions": decisions}
    return transcript, qa


def verify(revision):
    receipt = read(revision / "receipt.json")
    files = ("transcript.ru.json", "qa.json", "transcript.ru.txt")
    if set(receipt) != set(files) or revision.name != digest(canonical(receipt)):
        raise ValueError("Invalid revision receipt.")
    for name in files:
        if digest((revision / name).read_bytes()) != receipt[name]:
            raise ValueError(f"{name} does not match the revision.")
    qa = read(revision / "qa.json")
    if qa["transcriptSha256"] != receipt["transcript.ru.json"]:
        raise ValueError("QA belongs to a different transcript.")
    return qa["status"]


def publish(output, transcript, qa):
    text = "".join(f"[{timecode(s['startMs'])}–{timecode(s['endMs'])}] {s['text']}\n"
                   for s in transcript["segments"]).encode()
    files = {"transcript.ru.json": canonical(transcript), "qa.json": canonical(qa), "transcript.ru.txt": text}
    receipt = {name: digest(payload) for name, payload in files.items()}
    key = digest(canonical(receipt))
    output.mkdir(parents=True, exist_ok=True)
    revision = output / key
    with tempfile.TemporaryDirectory(dir=output, prefix=".building-") as work:
        staging = Path(work) / key
        staging.mkdir()
        for name, payload in {**files, "receipt.json": canonical(receipt)}.items():
            (staging / name).write_bytes(payload)
        verify(staging)
        if not revision.exists():
            try:
                staging.rename(revision)
            except OSError:
                if not revision.is_dir():
                    raise
    verify(revision)
    return revision


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    assembly = commands.add_parser("build")
    for name in ("project", "asr", "edits", "output"):
        assembly.add_argument(name, type=Path)
    commands.add_parser("verify").add_argument("revision", type=Path)
    args = parser.parse_args()
    try:
        if args.command == "build":
            revision = publish(args.output, *build(args.project, args.asr, args.edits))
            print(json.dumps({"revision": str(revision), "status": verify(revision)}))
        else:
            print(verify(args.revision))
    except (OSError, KeyError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
