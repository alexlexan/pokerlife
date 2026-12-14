"""Full-file GigaAM pass (experiment): writes words with timestamps in the same shape as words_from_whisper.

Runs in studio/.venv-gigaam (torch + gigaam). Model files live in studio/models/gigaam.
"""

import argparse
import json
from pathlib import Path
from time import perf_counter

import gigaam
import torch


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wav", type=Path, help="Aligned 16 kHz mono WAV from ingest")
    parser.add_argument("output", type=Path, help="Directory for words.json and params.json")
    parser.add_argument("--model", default="v4_rnnt")
    args = parser.parse_args()
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    root = Path(__file__).resolve().parent.parent / "models" / "gigaam"
    started = perf_counter()
    model = gigaam.load_model(args.model, device=device, download_root=str(root), fp16_encoder=False)
    loaded = perf_counter()
    result = model.transcribe_longform(str(args.wav), word_timestamps=True,
                                       vad_model_path=None)
    finished = perf_counter()
    results = result if isinstance(result, dict) else {"text": result}
    args.output.mkdir(parents=True, exist_ok=True)
    counts = {}
    for head, longform in results.items():
        words, segments = [], []
        for segment in longform.segments:
            segments.append({"text": segment.text, "startMs": round(segment.start * 1000),
                             "endMs": round(segment.end * 1000)})
            for word in segment.words or []:
                words.append({"id": f"g{len(words) + 1}", "text": word.text,
                              "startMs": round(word.start * 1000), "endMs": round(word.end * 1000)})
        suffix = "" if head in {"e2e", "text"} else f".{head}"
        (args.output / f"words{suffix}.json").write_text(json.dumps(words, ensure_ascii=False, indent=1) + "\n",
                                                         encoding="utf-8")
        (args.output / f"transcript{suffix}.txt").write_text(
            "".join(f"[{s['startMs'] / 1000:.2f}] {s['text']}\n" for s in segments), encoding="utf-8")
        counts[head] = {"words": len(words), "segments": len(segments)}
    params = {"engine": f"gigaam {gigaam.__version__ if hasattr(gigaam, '__version__') else '1.0.0'}",
              "model": args.model, "device": device, "loadSeconds": round(loaded - started, 1),
              "transcribeSeconds": round(finished - loaded, 1), "heads": counts}
    (args.output / "params.json").write_text(json.dumps(params, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(params))


if __name__ == "__main__":
    main()
