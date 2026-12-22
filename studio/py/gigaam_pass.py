"""Full-file GigaAM pass: words with times for both heads (readable text and raw lowercase).

Runs in studio/.venv-gigaam (torch + gigaam). Model files live in studio/models/gigaam.
--tempo and --shift-ms give the model the same speech slower or cut on other boundaries; a different cut often
recovers words the plain pass lost. Times are always written on the original scale.
"""

import argparse
import json
from pathlib import Path
import subprocess
import tempfile
from time import perf_counter

import gigaam
import torch


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wav", type=Path, help="Aligned 16 kHz mono WAV from ingest")
    parser.add_argument("output", type=Path, help="Directory for words.json, words.raw.json and params.json")
    parser.add_argument("--model", default="v4_rnnt")
    parser.add_argument("--tempo", type=float, default=1.0, help="Playback speed given to the model, e.g. 0.85")
    parser.add_argument("--shift-ms", type=int, default=0, help="Drop this much from the start to move the cuts")
    args = parser.parse_args()
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    root = Path(__file__).resolve().parent.parent / "models" / "gigaam"
    started = perf_counter()
    model = gigaam.load_model(args.model, device=device, download_root=str(root), fp16_encoder=False)
    with tempfile.TemporaryDirectory() as tmp:
        wav = args.wav
        if args.tempo != 1.0 or args.shift_ms:
            wav = Path(tmp) / "audio.wav"
            command = ["ffmpeg", "-v", "error", "-y", "-ss", f"{args.shift_ms / 1000:.3f}", "-i", str(args.wav)]
            if args.tempo != 1.0:
                command += ["-af", f"atempo={args.tempo}"]
            subprocess.run(command + ["-ar", "16000", "-ac", "1", str(wav)], check=True)
        result = model.transcribe_longform(str(wav), word_timestamps=True, vad_model_path=None)
    results = result if isinstance(result, dict) else {"e2e": result}

    def original(seconds):
        return round(seconds * 1000 * args.tempo) + args.shift_ms

    args.output.mkdir(parents=True, exist_ok=True)
    counts = {}
    for head, longform in results.items():
        words = [{"id": f"g{index}", "text": word.text, "startMs": original(word.start), "endMs": original(word.end)}
                 for index, word in enumerate((w for segment in longform.segments for w in segment.words or []), 1)]
        name = "words.json" if head in {"e2e", "text"} else f"words.{head}.json"
        (args.output / name).write_text(json.dumps(words, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        counts[head] = len(words)
    params = {"engine": "gigaam", "model": args.model, "tempo": args.tempo, "shiftMs": args.shift_ms,
              "device": device, "seconds": round(perf_counter() - started, 1), "words": counts}
    (args.output / "params.json").write_text(json.dumps(params, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(params))


if __name__ == "__main__":
    main()
