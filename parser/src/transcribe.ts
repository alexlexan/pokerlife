import OpenAI from "openai";
import * as fs from "fs";

const MAX_SIZE_BYTES = 25 * 1024 * 1024; // Whisper limit: 25MB

let _openai: OpenAI | null = null;

function getClient(): OpenAI {
  if (!_openai) {
    _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _openai;
}

/**
 * Transcribes a video or audio file using OpenAI Whisper.
 * Returns null if file is too large or transcription fails.
 */
export async function transcribeFile(filePath: string): Promise<string | null> {
  if (!process.env.OPENAI_API_KEY) return null;

  const stats = fs.statSync(filePath);
  if (stats.size > MAX_SIZE_BYTES) {
    console.log(`[whisper] Skipping ${filePath} — ${Math.round(stats.size / 1024 / 1024)}MB exceeds 25MB limit`);
    return null;
  }

  console.log(`[whisper] Transcribing ${filePath} (${Math.round(stats.size / 1024)}KB)...`);

  try {
    const response = await getClient().audio.transcriptions.create({
      file: fs.createReadStream(filePath),
      model: "whisper-1",
    });
    console.log(`[whisper] Done: "${response.text.slice(0, 80)}..."`);
    return response.text;
  } catch (err) {
    console.error("[whisper] Transcription failed:", err);
    return null;
  }
}

/** Transcription is paused unless TG_TRANSCRIBE=1 (owner decision 2026-12-02: not needed for now). */
export function transcriptionEnabled(): boolean {
  return process.env.TG_TRANSCRIBE === "1" && !!process.env.OPENAI_API_KEY;
}

export function isAudioVideo(ext: string): boolean {
  return [".mp4", ".mp3", ".ogg", ".wav", ".m4a", ".webm", ".mpeg"].includes(ext);
}
