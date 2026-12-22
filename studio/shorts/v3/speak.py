"""Generate individual English Qwen takes with the project's voice defaults."""
import argparse
import hashlib
import json
import os
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"
here = Path(__file__).resolve().parent
config = json.loads((here / "voices.json").read_text())
parser = argparse.ArgumentParser()
parser.add_argument("script", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--role", choices=config["roles"], default="shorts")
parser.add_argument("--root", type=Path, default=here.parents[1] / "work/qwen")
parser.add_argument("--seed", type=int, default=3307)
args = parser.parse_args()
voice = config["roles"][args.role]
ref = config["references"][voice]
sample = args.root / ref["file"]
if hashlib.sha256(sample.read_bytes()).hexdigest() != ref["sha256"]:
    raise ValueError(f"Unexpected reference for {voice}")
script = json.loads(args.script.read_text())
rows = script["cues"] if isinstance(script, dict) else script
ids = [row.get("id", i) for i, row in enumerate(rows)]
if not rows or not all(type(i) is int and i >= 0 for i in ids) or len(set(ids)) != len(ids):
    raise ValueError("Expected distinct nonnegative numeric cue IDs")
args.output.mkdir(parents=True, exist_ok=True)
paths = [args.output / f"{voice}{i:02}.wav" for i in ids]
if any(p.exists() for p in paths):
    raise FileExistsError("Use a new takes directory")

import mlx.core as mx
import numpy as np
from mlx_audio.tts.utils import load_model
from scipy.io.wavfile import write

model = load_model((args.root / "base").resolve())
for i, row, dest in zip(ids, rows, paths):
    mx.random.seed(args.seed + i)
    parts = []
    for r in model.generate(text=row["text"], ref_audio=str(sample), ref_text=ref["text"],
                            lang_code="english", temperature=.75, max_tokens=260):
        parts.append(np.asarray(r.audio).flatten())
    x = np.concatenate(parts)
    peak = np.max(np.abs(x))
    if not np.isfinite(peak) or peak < .0001:
        raise ValueError(f"Invalid audio for cue {i}")
    write(dest, r.sample_rate, (x * 27500 / peak).astype(np.int16))
    print(dest, round(len(x) / r.sample_rate, 2))
