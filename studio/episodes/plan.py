"""Compile a full-hand episode plan into chapter and narration timings."""
import argparse
import json
from pathlib import Path
from math import isfinite


def seconds(value):
    if type(value) not in (int, float) or not isfinite(value) or value < 0:
        raise ValueError(f"Invalid time: {value}")
    return value


def compile_plan(plan, duration):
    cursor = seconds(plan.get("introSeconds", 0))
    previous_end = 0
    chapters = []
    cues = []
    if len(plan["hands"]) < 2:
        raise ValueError("An episode needs at least two hands")
    for hand in plan["hands"]:
        start, end = map(seconds, (hand["in"], hand["out"]))
        if not previous_end <= start < end <= duration:
            raise ValueError(f'Check source boundaries for {hand["title"]}')
        previous_end = end
        chapter = dict(title=hand["title"], episodeStart=round(cursor, 3),
                       sourceIn=start, sourceOut=end)
        cuts = []
        source_cursor = start
        edit_cursor = cursor
        for cut_in, cut_out in hand.get("cuts", [[start, end]]):
            cut_in, cut_out = map(seconds, (cut_in, cut_out))
            if not source_cursor <= cut_in < cut_out <= end:
                raise ValueError(f'Check cuts for {hand["title"]}')
            cuts.append((cut_in, cut_out, edit_cursor))
            source_cursor = cut_out
            edit_cursor += cut_out - cut_in
        if not cuts or cuts[0][0] != start or cuts[-1][1] != end:
            raise ValueError(f'Keep the first and last cut at the boundaries of {hand["title"]}')
        if "cuts" in hand:
            chapter["sourceCuts"] = [
                dict(sourceIn=a, sourceOut=b, episodeStart=round(t, 3))
                for a, b, t in cuts
            ]
        chapters.append(chapter)
        if not hand["comments"]:
            raise ValueError(f'Missing commentary for {hand["title"]}')
        last = start
        for line in hand["comments"]:
            at, until = map(seconds, (line["at"], line["until"]))
            if not last <= at < until <= end or not line["text"].strip():
                raise ValueError(f'Check commentary window for {hand["title"]}')
            last = until
            span = next(((a, t) for a, b, t in cuts if a <= at < until <= b), None)
            if span is None:
                raise ValueError(f'Commentary crosses a cut in {hand["title"]}')
            cut_in, edit_start = span
            cue = dict(text=line["text"], startMs=round((edit_start+at-cut_in)*1000),
                       endMs=round((edit_start+until-cut_in)*1000))
            if "visibleAt" in line:
                visible = seconds(line["visibleAt"])
                visible_span = next(((a, t) for a, b, t in cuts if a <= visible < b), None)
                if visible_span is None:
                    raise ValueError(f'Visibility marker is outside the retained cuts in {hand["title"]}')
                visible_in, visible_start = visible_span
                cue["visibleAtMs"] = round((visible_start+visible-visible_in)*1000)
                if at < visible:
                    raise ValueError(f'Commentary starts before the fact is visible in {hand["title"]}: {line["text"]}')
            cues.append(cue)
        cursor = edit_cursor
    total = cursor + seconds(plan.get("outroSeconds", 0))
    return dict(durationSeconds=round(total, 3), chapters=chapters, cues=cues)


if __name__ == "__main__":
    import subprocess
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    duration = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
        "format=duration", "-of", "csv=p=0", args.source]))
    plan = json.loads(args.plan.read_text())
    if args.source.name != plan["source"]:
        parser.error("Source filename differs from plan")
    print(json.dumps(compile_plan(plan, duration), indent=2, ensure_ascii=False))
