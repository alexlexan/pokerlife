"""Reuse a Whisper retry only for the same WAV bytes and decoding settings."""

import hashlib
import json
import os
from pathlib import Path
import tempfile


def sha256_file(path: Path) -> str:
    """Hash the file without loading it into memory."""
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def cache_path(cache_dir: Path, audio: Path, fingerprint: dict) -> Path:
    """Derive a key independent of the clip name and output directory."""
    key = {"audioSha256": sha256_file(audio), "recognition": fingerprint}
    encoded = json.dumps(key, sort_keys=True, ensure_ascii=False,
                         separators=(",", ":"), allow_nan=False).encode("utf-8")
    return cache_dir / f"{hashlib.sha256(encoded).hexdigest()}.json"


def _whisper_bytes(path: Path) -> bytes:
    payload = path.read_bytes()
    result = json.loads(payload.decode("utf-8", "surrogateescape"))
    if not isinstance(result, dict) or not isinstance(result.get("transcription"), list):
        raise ValueError(f"Invalid Whisper full JSON: {path}")
    for segment in result["transcription"]:
        offsets = segment.get("offsets") if isinstance(segment, dict) else None
        if (not isinstance(offsets, dict) or type(offsets.get("from")) is not int
                or type(offsets.get("to")) is not int or offsets["to"] < offsets["from"]
                or not isinstance(segment.get("text"), str) or not isinstance(segment.get("tokens"), list)):
            raise ValueError(f"Invalid Whisper full JSON segment: {path}")
    return payload


def _atomic_write(path: Path, payload: bytes) -> None:
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".retry-", delete=False) as file:
            temporary = Path(file.name)
            file.write(payload)
        os.replace(temporary, path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def restore_cached(cache_file: Path, output: Path) -> bool:
    """Materialize a valid cache entry, or return false on a cache miss."""
    try:
        payload = _whisper_bytes(cache_file)
    except (FileNotFoundError, ValueError):
        return False
    _atomic_write(output, payload)
    return True


def store_cached(source: Path, cache_file: Path) -> None:
    """Publish a validated result without exposing partially written JSON."""
    payload = _whisper_bytes(source)
    cache_file.parent.mkdir(parents=True, exist_ok=True)
    _atomic_write(cache_file, payload)
