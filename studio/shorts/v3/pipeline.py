"""Batch commands for the approved PokerLoop V3 format."""

import argparse, hashlib, json, os, re, subprocess, sys, tempfile
from pathlib import Path
from functools import lru_cache
from shorts_equity import deck, score

HERE = Path(__file__).resolve().parent
FPS = 30000 / 1001
WORK = Path(os.environ.get("STUDIO_WORK_DIR", HERE.parents[1] / "work"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def money(v):
    return type(v) == int and v >= 0


def check(plan):
    require(
        plan["template"] == "pokerloop-v3"
        and re.fullmatch("[a-z0-9][a-z0-9-]*", plan["id"]),
        "template/id",
    )
    names = plan["names"]
    hands = plan["hands"]
    board = plan["board"]
    require(
        len(names) == len(hands) == 2 and all(len(h) == 2 for h in hands),
        "two players required",
    )
    guest = plan.get("guest")
    if guest:
        require(len(guest["hand"]) == 2, "third player's cards")
    cards = hands[0] + hands[1] + board + (guest["hand"] if guest else [])
    require(
        len(set(cards)) == len(cards) and set(cards) <= set(deck),
        "invalid/duplicate cards",
    )
    require(
        len(board) in (0, 3, 4, 5) and len(plan["flips"]) == len(board), "board/flips"
    )
    require(money(plan["bigBlind"]) and plan["bigBlind"] > 0, "bigBlind")
    timeline = []
    for s, n, c, h0, h1, y in plan["cuts"]:
        require(
            s >= 0
            and money(n)
            and 0 < n <= 180 * FPS
            and (not timeline or s > timeline[-1]),
            "cut order/length",
        )
        require(
            money(y)
            and y % 2 == 0
            and y <= 516
            and 0 < min(h0, h1) <= max(h0, h1) <= 924
            and abs(c - 1280) + max(h0, h1) * 540 / 1190 <= 1280,
            "crop outside working area",
        )
        timeline.extend(s + i / FPS for i in range(n))
    require(timeline and len(timeline) <= 180 * FPS, "empty or too long")
    events = plan["events"]
    require(
        events[0]["at"] == timeline[0] and events[0]["street"] == "PREFLOP",
        "start on first preflop frame",
    )
    total = sum(events[0]["stacks"]) + events[0]["pot"] + events[0].get("guestStack", 0)
    require(total > 0, "empty stacks")
    texts = names + [plan["series"]] + ([guest["name"]] if guest else [])
    last = -1
    streets = ["PREFLOP", "FLOP", "TURN", "RIVER"]
    street = 0
    for i, e in enumerate(events):
        at = e["at"]
        require(
            last < at <= timeline[-1]
            and (
                "winner" in e or any(at <= t < at + 1 / FPS + 0.00001 for t in timeline)
            ),
            f"event {i} hidden by cut or out of order",
        )
        last = at
        j = streets.index(e["street"])
        require(street <= j <= street + 1, f"street {i}")
        street = j
        require(
            len(e["stacks"]) == len(e["labels"]) == 2
            and all(money(x) for x in e["stacks"] + [e["pot"]]),
            f"amounts {i}",
        )
        require(
            (e["turn"] in (-1, 0, 1) or (guest and e.get("guestLabel") and e["turn"] == 2))
            and all(e.get(key, 0) in (0, 1) for key in ("winner", "glow", "chips")),
            f"player {i}",
        )
        end = "winner" in e
        if guest:
            require(money(e.get("guestStack")), f"third player's stack {i}")
            if "guestLabel" in e:
                texts.append(e["guestLabel"])
            if i and "guestLabel" not in e:
                require(e["guestStack"] == events[i - 1]["guestStack"], "third player must appear while acting")
            if end:
                require("guestLabel" not in e, "third player must fold before the result")
        require(
            end == (i == len(events) - 1)
            and sum(e["stacks"]) + e.get("guestStack", 0) + (0 if end else e["pot"]) == total,
            f"chip conservation/result {i}",
        )
        if end:
            require(
                e.get("finish", "showdown") in ("fold", "showdown")
                and (len(board) == 5 or e.get("finish") == "fold"),
                "incomplete showdown",
            )
            w = e["winner"]
            require(
                i > 0
                and e["turn"] == -1
                and e["pot"] == events[i - 1]["pot"]
                and all(
                    e["stacks"][z]
                    == events[i - 1]["stacks"][z] + (e["pot"] if z == w else 0)
                    for z in range(2)
                ),
                "record unmatched returns before awarding pot",
            )
            require(set(e.get("highlight", [])) <= set(hands[w] + board), "highlight")
            if len(board) == 5 and e.get("finish", "showdown") != "fold":
                require(
                    score(hands[w] + board) > score(hands[1 - w] + board),
                    "wrong winner or split pot",
                )
        if "questionAt" in e:
            q = e["questionAt"]
            require(
                not end
                and at < q < events[i + 1]["at"]
                and any(q <= t < q + 1 / FPS + 0.00001 for t in timeline),
                "questionAt",
            )
        require(not ("highlight" in e and not end), "early highlight")
        texts.extend(e["labels"] + [e.get("title", "OK")])
    require(
        all(s.strip() and s.isascii() and s.isprintable() for s in texts),
        "English labels required",
    )
    require(len(board) == [0, 3, 4, 5][street], "missing street")
    prev = -1
    for j, flip in enumerate(plan["flips"]):
        expected = streets[max(1, j - 1)]
        require(
            prev < flip
            and sum(flip <= t <= flip + 11 / FPS for t in timeline) >= 10
            and next(e for e in reversed(events) if e["at"] <= flip)["street"]
            == expected,
            "flip timing",
        )
        prev = flip
    require(not board or events[-1]["at"] >= prev + 5 / FPS, "result before last card")
    if "reveal" in plan:
        reveal = plan["reveal"]
        require(isinstance(reveal, dict) and type(reveal.get("player")) is int
                and reveal["player"] in (0, 1), "reveal player")
        require(money(reveal.get("frames")) and 45 <= reveal["frames"] <= 300
                and len(timeline) + reveal["frames"] <= 180 * FPS, "reveal duration")
        title = reveal.get("title", "REVEAL")
        require(isinstance(title, str) and title.strip() and title.isascii()
                and title.isprintable(), "reveal title")
        require(not any(e.get("highlight") for e in events[:-1]), "early highlight")
        timeline.extend([timeline[-1]] * reveal["frames"])
    return timeline


@lru_cache(None)
def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(4 << 20), b""):
            h.update(block)
    return h.hexdigest()


def probe(path):
    return json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-of", "json", path]
        )
    )["streams"]


def run(path, args):
    p = json.loads(path.read_text())
    timeline = check(p)
    source = (args.source or WORK / p["source"]).resolve()
    require(digest(source) == p["sourceSha256"], "source SHA-256 mismatch")
    video = next(s for s in probe(source) if s["codec_type"] == "video")
    require(
        (video["width"], video["height"], video["avg_frame_rate"])
        == (2560, 1440, "30000/1001")
        and timeline[-1] < float(video["duration"]),
        "expected 1440p 29.97 fps and complete cuts",
    )
    print(
        p["id"], len(timeline), "frames", round(len(timeline) / FPS, 3), "s", flush=True
    )
    if args.command == "check":
        return
    dest = args.out / p["id"]
    dest.mkdir(parents=True, exist_ok=True)
    preview = args.command == "preview"
    target = dest / ("preview.jpg" if preview else "short.mp4")
    if preview:
        require(not (dest / "cuts.jpg").exists(), "cuts.jpg exists, choose another --out")
    require(not target.exists(), "already exists, choose another --out")
    with tempfile.TemporaryDirectory(dir=dest) as tmp:
        result = Path(tmp) / target.name
        job = dict(p, source=str(source), output=str(result), preview=preview)
        subprocess.run(
            [sys.executable, HERE / "render.py"],
            input=json.dumps(job),
            text=True,
            check=True,
        )
        if not preview:
            streams = probe(result)
            v = streams[0]
            require(
                len(streams) == 1
                and (
                    v["codec_name"],
                    v["width"],
                    v["height"],
                    v["avg_frame_rate"],
                    int(v["nb_frames"]),
                )
                == ("h264", 1080, 1920, "30000/1001", len(timeline)),
                "export failed QC",
            )
            checksum = digest(result)
            if args.command == "verify":
                require(
                    checksum == (HERE / "reference.sha256").read_text().split()[0],
                    "reference differs, compare tool versions and frames",
                )
            cues = [
                dict(
                    e,
                    shortSeconds=round(
                        next(i for i, t in enumerate(timeline) if t >= e["at"]) / FPS, 3
                    ),
                )
                for e in p["events"]
            ]
            report = {
                "plan": p,
                "events": cues,
                "sha256": checksum,
                "frames": len(timeline),
            }
            if "reveal" in p:
                first = len(timeline) - p["reveal"]["frames"]
                report["reveal"] = dict(p["reveal"], startFrame=first,
                    shortSeconds=round(first / FPS, 3), fullyVisibleSeconds=round((first+18) / FPS, 3))
            (dest / "report.json").write_text(json.dumps(report, indent=2) + "\n")
        if preview:
            os.link(result.with_name("cuts.jpg"), dest / "cuts.jpg")
            print(dest / "cuts.jpg")
        os.link(result, target)
    print(target)


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("command", choices=["check", "preview", "render", "verify"])
    cli.add_argument("plans", type=Path, nargs="*")
    cli.add_argument("--source", type=Path)
    cli.add_argument("--out", type=Path, default=WORK / "shorts-v3")
    args = cli.parse_args()
    if args.command == "verify" and args.plans:
        cli.error("verify uses the fixed reference only")
    failed = False
    for path in args.plans or [HERE / "reference.json"]:
        try:
            run(path, args)
        except (
            AttributeError,
            OverflowError,
            ValueError,
            TypeError,
            KeyError,
            IndexError,
            StopIteration,
            OSError,
            subprocess.CalledProcessError,
        ) as err:
            failed = True
            print(path, err, file=sys.stderr)
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
