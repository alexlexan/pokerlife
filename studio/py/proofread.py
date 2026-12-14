"""Semantic pass: ask Claude where the Russian ASR likely distorted speech, anchored to word ids.

The model only proposes hypotheses. Triage checks each one against the audio before anything changes.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import difflib
import hashlib
import json
from pathlib import Path
import re
import subprocess

from check_speech import parse_whisper, words_from_whisper


CHUNK_MS = 240_000
OVERLAP_SEGMENTS = 2
ANCHOR_SLACK_MS = 3000
PARALLEL_CALLS = 4
PROMPT_FILE = Path(__file__).parent.parent / "guides" / "proofread.md"
KINDS = {"term", "card", "amount", "action", "negation", "mishearing", "repeat", "cut"}


def keys(text):
    return re.findall(r"\w+(?:-\w+)*", text.casefold().replace("ё", "е"))


def chunks(segments):
    """Split segments into ~4 minute chunks that overlap by a couple of segments for context."""
    result, start = [], 0
    while start < len(segments):
        end = start
        while end < len(segments) and segments[end]["offsets"]["to"] - segments[start]["offsets"]["from"] <= CHUNK_MS:
            end += 1
        end = max(end, start + 1)
        result.append(segments[max(0, start - OVERLAP_SEGMENTS):end])
        start = end
    return result


def render_examples(confusions, case):
    usable = [item for item in confusions if item.get("case") != case]
    if not usable:
        return ""
    lines = ["Подтверждённые ошибки распознавания из других роликов (услышано → сказано):"]
    lines += [f"- «{item['heard']}» → «{item['said']}»" for item in usable]
    return "\n".join(lines)


def render_prompt(template, examples, segments):
    body = "".join(f"[{s['offsets']['from'] / 1000:.2f}-{s['offsets']['to'] / 1000:.2f}] {s['text'].strip()}\n"
                   for s in segments)
    return template.replace("{{examples}}", examples).strip() + "\n\n" + body


def parse_flags(text):
    start, end = text.find("["), text.rfind("]")
    if start < 0 or end < start:
        raise ValueError("No JSON array in the proofreader answer.")
    flags = json.loads(text[start:end + 1])
    clean = []
    for flag in flags:
        if not isinstance(flag, dict) or not str(flag.get("heard", "")).strip():
            continue
        clean.append({
            "startMs": round(float(flag.get("startS", 0)) * 1000), "endMs": round(float(flag.get("endS", 0)) * 1000),
            "heard": str(flag["heard"]).strip(), "suspect": str(flag.get("suspect", "")).strip(),
            "kind": flag.get("kind") if flag.get("kind") in KINDS else "mishearing",
            "confidence": flag.get("confidence") if flag.get("confidence") in {"high", "medium", "low"} else "low",
            "why": str(flag.get("why", "")).strip(),
        })
    return clean


def anchor(flag, words):
    """Find the flagged words near the reported time. Returns (word ids, score) or None."""
    target = keys(flag["heard"])
    if not target:
        return None
    nearby = [(index, word) for index, word in enumerate(words)
              if word["segmentFromMs"] - ANCHOR_SLACK_MS <= flag["endMs"]
              and word["segmentToMs"] + ANCHOR_SLACK_MS >= flag["startMs"]]
    if not nearby:
        return None
    best = None
    size = len(target)
    for position in range(len(nearby)):
        for width in {max(1, size - 1), size, size + 1}:
            window = nearby[position:position + width]
            if len(window) < width:
                continue
            candidate = [key for _, word in window for key in keys(word["text"])]
            score = difflib.SequenceMatcher(None, candidate, target, autojunk=False).ratio()
            if best is None or score > best[0]:
                best = (score, [word["id"] for _, word in window])
    if best[0] < 0.6:
        return None
    return best[1], round(best[0], 3)


def call_claude(prompt, claude, model, cache_dir):
    key = hashlib.sha256(json.dumps({"prompt": prompt, "model": model}, ensure_ascii=False).encode()).hexdigest()
    cached = cache_dir / f"{key}.txt"
    if cached.exists():
        return cached.read_text(encoding="utf-8"), True
    command = [str(claude), "-p", "--tools", "", "--output-format", "text"]
    if model:
        command += ["--model", model]
    result = subprocess.run(command, input=prompt, capture_output=True, text=True, timeout=900)
    if result.returncode != 0:
        raise RuntimeError(f"claude -p failed ({result.returncode}): {result.stderr.strip()[:500]}")
    parse_flags(result.stdout)  # never cache an unusable answer
    cache_dir.mkdir(parents=True, exist_ok=True)
    cached.write_text(result.stdout, encoding="utf-8")
    return result.stdout, False


def proofread(segments, duration, confusions, case, *, claude="claude", model=None, cache_dir):
    template = PROMPT_FILE.read_text(encoding="utf-8")
    examples = render_examples(confusions, case)
    words = words_from_whisper(segments, duration)
    for word in words:
        offsets = segments[word["tokenRefs"][0]["segment"]]["offsets"]
        word["segmentFromMs"], word["segmentToMs"] = offsets["from"], offsets["to"]
    by_id = {word["id"]: word for word in words}
    flags, unanchored, hits = [], [], 0
    prompts = [render_prompt(template, examples, part) for part in chunks(segments)]
    with ThreadPoolExecutor(max_workers=PARALLEL_CALLS) as pool:
        answers = list(pool.map(lambda prompt: call_claude(prompt, claude, model, cache_dir), prompts))
    for answer, cached in answers:
        hits += cached
        for flag in parse_flags(answer):
            found = anchor(flag, words)
            if not found:
                unanchored.append(flag)
                continue
            ids, score = found
            if any(ids == item["wordIds"] for item in flags):
                continue  # the same place reported by two overlapping chunks
            spans = [(by_id[i]["startMs"], by_id[i]["endMs"]) if by_id[i]["startMs"] is not None
                     else (by_id[i]["segmentFromMs"], by_id[i]["segmentToMs"]) for i in ids]
            flags.append({**flag, "wordIds": ids, "anchorScore": score,
                          "text": " ".join(by_id[i]["text"] for i in ids),
                          "startMs": min(s for s, _ in spans), "endMs": max(e for _, e in spans)})
    return {"model": model, "promptTemplateSha256": hashlib.sha256(template.encode()).hexdigest(),
            "examples": examples, "chunkPromptsSha256": [hashlib.sha256(prompt.encode()).hexdigest() for prompt in prompts], "cacheHits": hits,
            "flags": sorted(flags, key=lambda flag: flag["startMs"]), "unanchored": unanchored}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("asr", type=Path)
    parser.add_argument("--terms", type=Path, default=Path(__file__).parent.parent / "guides" / "asr-terms.json")
    parser.add_argument("--claude", default="claude")
    parser.add_argument("--model")
    args = parser.parse_args()
    manifest = json.loads((args.project / "manifest.json").read_text(encoding="utf-8"))
    raw = (args.asr / "transcript.raw.json").read_bytes()
    terms = json.loads(args.terms.read_text(encoding="utf-8"))
    result = proofread(parse_whisper(raw)["transcription"], manifest["timeline"]["durationMs"],
                       terms.get("confusions", []), manifest["slug"], claude=args.claude, model=args.model,
                       cache_dir=args.project / "asr" / ".proofread-cache")
    result = {"rawTranscriptSha256": hashlib.sha256(raw).hexdigest(), **result}
    (args.asr / "proofread.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"flags": len(result["flags"]), "unanchored": len(result["unanchored"]),
                      "cacheHits": result["cacheHits"]}))


if __name__ == "__main__":
    main()
