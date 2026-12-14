"""One command from an ingested project to the RU review queue.

First pass Whisper (GPU) with the profile prompt and the video's names, an independent pass without a prompt,
Silero VAD, semantic proofreading by Claude, then triage with acoustic re-checks. Every step is cached by its
inputs, so a rerun with a new profile repeats only what changed.
"""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

from check_speech import parse_whisper
from proofread import proofread


STUDIO = Path(__file__).resolve().parent.parent
PYTHON = STUDIO / ".venv" / "bin" / "python"
WHISPER = STUDIO / "work" / "tools" / "whisper.cpp-1.8.2" / "build" / "bin" / "whisper-cli"
MODEL = STUDIO / "models" / "ggml-large-v3-turbo.bin"
VAD_MODEL = STUDIO / "models" / "silero-vad-v6.2.onnx"
TERMS = STUDIO / "guides" / "asr-terms.json"


def sha256(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def short(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:10]


def effective_terms(terms, case):
    """Leave-one-out: an alias learned only from this very video does not help to score that video."""
    sources = terms.get("aliasSources", {})
    aliases = {heard: said for heard, said in terms["aliases"].items() if sources.get(heard, []) != [case]}
    return {**terms, "aliases": aliases}


def first_pass(project, revision, audio, audio_hash, prompt, *, gpu, name):
    params = {"sourceRevision": revision, "audioSha256": audio_hash, "engine": "whisper.cpp v1.8.2",
              "model": MODEL.name, "modelSha256": sha256(MODEL), "language": "ru", "prompt": prompt,
              "vad": False, "dtw": "large.v3.turbo", "threads": 4, "gpu": gpu, "flashAttention": False}
    run = project / "asr" / f"r{revision}-{name}-{short(params)}"
    if (run / "transcript.raw.json").exists():
        return run, True
    run.mkdir(parents=True, exist_ok=True)
    (run / "params.json").write_text(json.dumps(params, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    command = [str(WHISPER), "-m", str(MODEL), "-f", str(audio), "-l", "ru", "-t", "4", "-nfa",
               "-dtw", "large.v3.turbo", "--output-json-full", "--output-txt",
               "--output-file", str(run / "transcript.raw")]
    if prompt:
        command += ["--prompt", prompt]
    if not gpu:
        command.append("--no-gpu")
    with (run / "whisper.stdout.log").open("w") as out, (run / "whisper.stderr.log").open("w") as err:
        subprocess.run(command, stdout=out, stderr=err, check=True)
    (run / "transcript.raw.txt").rename(run / "transcript.txt")
    return run, False


def vad(project, audio, audio_hash):
    speech = project / "speech.json"
    if speech.exists() and json.loads(speech.read_text())["audioSha256"] == audio_hash:
        return
    with speech.open("w") as out:
        subprocess.run([str(PYTHON), str(STUDIO / "py" / "silero_vad.py"), str(audio), "--model", str(VAD_MODEL)],
                       stdout=out, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("--names", help="Names, channels and tournaments of this video for the Whisper prompt")
    parser.add_argument("--terms", type=Path, default=TERMS)
    parser.add_argument("--output", type=Path, help="Triage directory (default reports/triage-<profile>-<n>)")
    parser.add_argument("--claude-model", help="Model for proofreading (default: the claude CLI default)")
    parser.add_argument("--no-proofread", action="store_true")
    parser.add_argument("--no-second-pass", action="store_true")
    parser.add_argument("--spot-checks", type=int)
    args = parser.parse_args()

    project = args.project.resolve()
    manifest = json.loads((project / "manifest.json").read_text(encoding="utf-8"))
    case, revision, duration = manifest["slug"], manifest["revision"], manifest["timeline"]["durationMs"]
    audio = project / manifest["ingest"]["outputs"]["audio16k"]["path"]
    audio_hash = sha256(audio)
    context_file = project / "context.json"
    context = json.loads(context_file.read_text(encoding="utf-8")) if context_file.exists() else {}
    if args.names is not None:
        context["names"] = args.names
        context_file.write_text(json.dumps(context, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    terms = effective_terms(json.loads(args.terms.read_text(encoding="utf-8")), case)
    profile_path = project / f"profile.{short(terms)}.json"
    profile_path.write_text(json.dumps(terms, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    prompt = " ".join(filter(None, [terms["prompt"], context.get("names")]))
    log = {"case": case}
    first, cached = first_pass(project, revision, audio, audio_hash, prompt, gpu=True, name="first")
    log["firstPass"] = {"run": first.name, "cached": cached}
    second = None
    if not args.no_second_pass:
        second, cached = first_pass(project, revision, audio, audio_hash, "", gpu=True, name="plain")
        log["secondPass"] = {"run": second.name, "cached": cached}
    vad(project, audio, audio_hash)

    triage = [str(PYTHON), str(STUDIO / "py" / "triage_speech.py"), str(project), str(first), "",
              "--whisper-cli", str(WHISPER), "--model", str(MODEL), "--restore-timing", "--lexical-review",
              "--terms", str(profile_path)]
    if second:
        triage += ["--second-pass", str(second)]
    if not args.no_proofread:
        raw = (first / "transcript.raw.json").read_bytes()
        result = proofread(parse_whisper(raw)["transcription"], duration, terms.get("confusions", []), case,
                           model=args.claude_model, cache_dir=project / "asr" / ".proofread-cache")
        result = {"rawTranscriptSha256": hashlib.sha256(raw).hexdigest(), **result}
        semantic = first / f"proofread.{short(result['chunkPromptsSha256'])}.json"
        semantic.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        triage += ["--proofread", str(semantic)]
        log["proofread"] = {"flags": len(result["flags"]), "unanchored": len(result["unanchored"]),
                            "cacheHits": result["cacheHits"]}
    if args.spot_checks is not None:
        triage += ["--spot-checks", str(args.spot_checks)]
    output = args.output
    if output is None:
        index = 1
        while (output := project / "reports" / f"triage-{short(terms)}-{index}").exists():
            index += 1
    output.parent.mkdir(parents=True, exist_ok=True)
    triage[4] = str(output)
    subprocess.run(triage, check=True)
    queue = json.loads((output / "queue.json").read_text(encoding="utf-8"))
    log.update(output=str(output), firstPassRun=str(first), **{key: queue.get(key) for key in (
        "listenCount", "listenMs", "priorityCount", "priorityMs", "autoFixedCount", "resolvedCount",
        "spotCheckCount", "spotCheckMs")})
    print(json.dumps(log, ensure_ascii=False))


if __name__ == "__main__":
    sys.exit(main())
