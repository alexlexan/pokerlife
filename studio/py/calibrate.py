"""Self-improvement loop: learn a candidate profile from confirmed findings and keep it only if it is not worse.

learn  — derive aliases and proofreading examples from studio/calibration/*.json into a candidate profile;
eval   — run the whole RU pipeline on every calibration video with a profile and score it;
run    — learn, evaluate the current and the candidate profile on the same audio, accept or keep the old one.

Scoring is leave-one-out: knowledge learned only from a video is hidden when that video is scored
(see transcribe.effective_terms and proofread.render_examples), so the gate measures transfer, not memory.
"""

import argparse
import difflib
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import shutil
import subprocess

from check_speech import parse_whisper, words_from_whisper
from hypotheses import fact_differs, keys
from score_feedback import score_directory


STUDIO = Path(__file__).resolve().parent.parent
CALIBRATION = STUDIO / "calibration"
TERMS = STUDIO / "guides" / "asr-terms.json"
CANDIDATE = STUDIO / "guides" / "asr-terms.candidate.json"
WORK = STUDIO / "work"
PYTHON = STUDIO / ".venv" / "bin" / "python"
LEARNED_KINDS = {"term", "mishearing", "critical_fact"}
# The candidate may cost at most this much more listening for the same or better recall.
LISTEN_TOLERANCE = 1.10


def words_of(text):
    return re.findall(r"\S+", text)


def minimal_pairs(before, after):
    """Changed stretches with one word of context, in the original spelling."""
    left, right = words_of(before), words_of(after)
    matcher = difflib.SequenceMatcher(None, [" ".join(keys(w)) for w in left], [" ".join(keys(w)) for w in right],
                                      autojunk=False)
    pairs = []
    for op, i1, i2, j1, j2 in matcher.get_opcodes():
        if op == "equal":
            continue
        a1, b1 = max(0, i1 - 1), max(0, j1 - 1)
        a2, b2 = min(len(left), i2 + 1), min(len(right), j2 + 1)
        core = (" ".join(left[i1:i2]), " ".join(right[j1:j2]))
        pairs.append({"heard": " ".join(left[a1:a2]).strip(" ,.?!"), "said": " ".join(right[b1:b2]).strip(" ,.?!"),
                      "core": core})
    return pairs


def load_cases():
    return [json.loads(path.read_text(encoding="utf-8")) for path in sorted(CALIBRATION.glob("*.json"))]


def learn(terms, cases):
    aliases, sources = dict(terms["aliases"]), {k: list(v) for k, v in terms.get("aliasSources", {}).items()}
    confusions = list(terms.get("confusions", []))
    seen = {(item["heard"], item["said"]) for item in confusions}
    for case in cases:
        for finding in case["findings"]:
            if finding["status"] != "confirmed" or finding["kind"] not in LEARNED_KINDS or not finding["after"]:
                continue
            for pair in minimal_pairs(finding["before"], finding["after"]):
                heard_core, said_core = pair["core"]
                if (pair["heard"], pair["said"]) not in seen and pair["heard"] and pair["said"]:
                    seen.add((pair["heard"], pair["said"]))
                    confusions.append({"case": case["case"], "heard": pair["heard"], "said": pair["said"],
                                       "kind": finding["kind"], "finding": finding["id"]})
                heard_key = " ".join(keys(heard_core))
                # A one-word term spelling becomes a dictionary alias; meaning changes stay examples only.
                if (finding["kind"] == "term" and len(keys(heard_core)) == 1 and said_core
                        and not fact_differs(keys(heard_core), keys(said_core))):
                    aliases.setdefault(heard_key, said_core.strip(" ,.?!").lower())
                    if case["case"] not in sources.setdefault(heard_key, []):
                        sources[heard_key].append(case["case"])
    return {**terms, "aliases": aliases, "aliasSources": sources, "confusions": confusions}


def ensure_project(case):
    project = WORK / case["case"]
    if (project / "manifest.json").exists():
        return project
    source = WORK / "_reference" / case["case"] / case["sourceFile"]
    if not source.exists():
        raise FileNotFoundError(f"No project and no source for {case['case']}: {source}")
    subprocess.run([str(STUDIO / "bin" / "studio"), "ingest", str(source), "--slug", case["case"]],
                   cwd=STUDIO.parent, check=True)
    return project


def evaluate(terms_path, cases, label):
    results = []
    for case in cases:
        project = ensure_project(case)
        output = project / "reports" / f"eval-{label}"
        if output.exists():
            shutil.rmtree(output)
        command = [str(PYTHON), str(STUDIO / "py" / "transcribe.py"), str(project), "--terms", str(terms_path),
                   "--output", str(output)]
        if case.get("names"):
            command += ["--names", case["names"]]
        log = json.loads(subprocess.run(command, check=True, capture_output=True, text=True).stdout.strip()
                         .splitlines()[-1])
        raw = parse_whisper((Path(log["firstPassRun"]) / "transcript.raw.json").read_bytes())
        queue = json.loads((output / "queue.json").read_text(encoding="utf-8"))
        words = words_from_whisper(raw["transcription"], queue["durationMs"])
        results.append(score_directory(output, words, case))
    total = lambda key: sum(item[key] for item in results)
    return {"label": label, "terms": terms_path.name, "cases": results,
            "missed": total("missed"), "missedCritical": total("missedCritical"), "autoWrong": total("autoWrong"),
            "autoFixed": total("autoFixed"), "queued": total("queued"), "listenMs": total("listenMs"),
            "durationMs": total("durationMs")}


def better_or_equal(candidate, current):
    reasons = []
    for key in ("missedCritical", "autoWrong", "missed"):
        if candidate[key] > current[key]:
            reasons.append(f"{key} {current[key]} → {candidate[key]}")
    if candidate["listenMs"] > current["listenMs"] * LISTEN_TOLERANCE:
        reasons.append(f"listenMs {current['listenMs']} → {candidate['listenMs']}")
    return not reasons, reasons


def summary(result):
    minutes = result["durationMs"] / 600_000 or 1
    return (f"{result['label']}: пропущено {result['missed']} (критических {result['missedCritical']}), "
            f"неверных автоправок {result['autoWrong']}, исправлено само {result['autoFixed']}, "
            f"в очереди {result['queued']}, слушать {result['listenMs'] / 1000 / minutes:.0f} с на 10 минут")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("learn")
    evaluation = commands.add_parser("eval")
    evaluation.add_argument("--terms", type=Path, default=TERMS)
    run = commands.add_parser("run")
    run.add_argument("--dry-run", action="store_true", help="Evaluate, but do not replace the profile")
    args = parser.parse_args()
    cases = load_cases()
    terms = json.loads(TERMS.read_text(encoding="utf-8"))

    if args.command == "learn":
        candidate = learn(terms, cases)
        CANDIDATE.write_text(json.dumps(candidate, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({"aliases": len(candidate["aliases"]) - len(terms["aliases"]),
                          "confusions": len(candidate["confusions"]) - len(terms.get("confusions", []))}))
        return
    if args.command == "eval":
        result = evaluate(args.terms.resolve(), cases, "profile")
        print(summary(result))
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return

    candidate = learn(terms, cases)
    if candidate == terms:
        print("Новых знаний в калибровке нет, профиль не меняется.")
        return
    CANDIDATE.write_text(json.dumps(candidate, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    current = evaluate(TERMS, cases, "current")
    proposed = evaluate(CANDIDATE, cases, "candidate")
    accepted, reasons = better_or_equal(proposed, current)
    record = {"at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "accepted": accepted and not args.dry_run,
              "reasons": reasons, "current": current, "candidate": proposed}
    results = CALIBRATION / "results"
    results.mkdir(exist_ok=True)
    (results / f"{record['at'][:19].replace(':', '')}.json").write_text(
        json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(summary(current))
    print(summary(proposed))
    if accepted and not args.dry_run:
        shutil.copyfile(CANDIDATE, TERMS)
        print("Профиль принят: guides/asr-terms.json обновлён.")
    else:
        print("Профиль не принят: " + ("; ".join(reasons) if reasons else "пробный запуск"))
    CANDIDATE.unlink()


if __name__ == "__main__":
    main()
