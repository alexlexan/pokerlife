"""Listen again to short pieces of the audio with both GigaAM models, at normal speed and slowed down.

A short clip is decoded differently from the same seconds inside a long file, and often gives back a card or a
short word the full pass lost. Runs in studio/.venv-gigaam.
usage: gigaam_clips.py <audio.16k.wav> <clips.json> <out.json>    clips: [{"id": ..., "startMs": ..., "endMs": ...}]
"""

import json
from pathlib import Path
import subprocess
import sys
import tempfile

import gigaam
import torch

TEMPOS = (1.0, 0.85)
MODELS = ("v4_rnnt", "v4_ctc")


def text_of(result):
    """The raw-head text when the model has two heads, else its only text."""
    if isinstance(result, dict):
        result = result.get("raw") or next(iter(result.values()))
    if isinstance(result, str):
        return result
    if hasattr(result, "text"):
        return result.text
    return " ".join(segment.text for segment in result.segments)


def main():
    wav, clips, out = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text()), Path(sys.argv[3])
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    root = Path(__file__).resolve().parent.parent / "models" / "gigaam"
    heard = {str(clip["id"]): {} for clip in clips}
    with tempfile.TemporaryDirectory() as tmp:
        files = {}
        for clip in clips:
            for tempo in TEMPOS:
                path = Path(tmp) / f"{clip['id']}-{tempo}.wav"
                command = ["ffmpeg", "-v", "error", "-y", "-ss", f"{clip['startMs'] / 1000:.3f}",
                           "-t", f"{(clip['endMs'] - clip['startMs']) / 1000:.3f}", "-i", str(wav)]
                if tempo != 1.0:
                    command += ["-af", f"atempo={tempo}"]
                subprocess.run(command + ["-ar", "16000", "-ac", "1", str(path)], check=True)
                files[clip["id"], tempo] = path
        for name in MODELS:
            model = gigaam.load_model(name, device=device, download_root=str(root), fp16_encoder=False)
            for (clip_id, tempo), path in files.items():
                result = model.transcribe_longform(str(path), vad_model_path=None)
                key = name.split("_")[1] + ("" if tempo == 1.0 else "-slow")
                heard[str(clip_id)][key] = text_of(result).strip()
            del model
    out.write_text(json.dumps(heard, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
