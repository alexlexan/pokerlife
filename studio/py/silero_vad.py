"""Detect speech on Studio's aligned mono PCM WAV and print JSON to stdout."""

import argparse
import hashlib
import json
from pathlib import Path
import wave

import numpy as np
import onnxruntime as ort


SAMPLE_RATE = 16_000
WINDOW = 512
CONTEXT = 64
SPEECH_THRESHOLD = 0.5
SILENCE_THRESHOLD = 0.35
SILENCE_WINDOWS = 3


def probabilities(session, samples):
    state = np.zeros((2, 1, 128), dtype=np.float32)
    context = np.zeros(CONTEXT, dtype=np.float32)
    sample_rate = np.array(SAMPLE_RATE, dtype=np.int64)
    for start in range(0, len(samples), WINDOW):
        chunk = samples[start:start + WINDOW]
        if len(chunk) < WINDOW:
            chunk = np.pad(chunk, (0, WINDOW - len(chunk)))
        audio = np.concatenate((context, chunk))
        probability, state = session.run(None, {
            "input": audio[None, :], "state": state, "sr": sample_rate,
        })
        context = audio[-CONTEXT:]
        yield float(probability.item())


def speech_intervals(scores, sample_count):
    start = None
    silence = 0
    for index, probability in enumerate(scores):
        if start is None:
            if probability >= SPEECH_THRESHOLD:
                start = index * WINDOW
        elif probability < SILENCE_THRESHOLD:
            silence += 1
            if silence == SILENCE_WINDOWS:
                end = (index + 1 - silence) * WINDOW
                yield start, end
                start, silence = None, 0
        else:
            silence = 0
    if start is not None:
        yield start, min(sample_count, (index + 1 - silence) * WINDOW)


def sha256(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wav", type=Path)
    parser.add_argument("--model", type=Path, required=True)
    args = parser.parse_args()

    with wave.open(str(args.wav), "rb") as wav:
        if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) != (SAMPLE_RATE, 1, 2):
            parser.error("Expected 16 kHz, mono, signed PCM16 WAV.")
        samples = np.frombuffer(wav.readframes(wav.getnframes()), dtype="<i2").astype(np.float32) / 32768

    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(str(args.model), options, providers=["CPUExecutionProvider"])
    windows = list(speech_intervals(probabilities(session, samples), len(samples)))
    intervals = [{"startMs": round(start / 16), "endMs": round(end / 16)} for start, end in windows]
    print(json.dumps({
        "audioSha256": sha256(args.wav),
        "model": args.model.name,
        "modelSha256": sha256(args.model),
        "onnxRuntime": ort.__version__,
        "sampleRate": SAMPLE_RATE,
        "windowSamples": WINDOW,
        "speechThreshold": SPEECH_THRESHOLD,
        "silenceThreshold": SILENCE_THRESHOLD,
        "silenceWindows": SILENCE_WINDOWS,
        "intervals": [interval for interval in intervals if interval["startMs"] < interval["endMs"]],
    }, indent=2))


if __name__ == "__main__":
    main()
