import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { StudioError } from './lib/media.ts';
import type { Timeline } from './lib/timeline.ts';

interface Artifact {
  path: string;
  sha256: string;
  bytes: number;
}

export interface Manifest {
  schemaVersion: 1;
  slug: string;
  revision: number;
  timeline: Timeline & { alignedAudio: { rate: number; offsetSamples: number; durationSamples: number }[] };
  ingest: {
    status: 'complete';
    version: 1;
    tools: { ffmpeg: string; ffprobe: string };
    elapsedMs: number;
    outputs: Record<'source' | 'sourceMetadata' | 'audio48k' | 'audio16k', Artifact>;
  };
}

export async function describeArtifact(directory: string, file: string, path: string): Promise<Artifact> {
  const absolute = join(directory, file);
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(absolute)) hash.update(chunk);
  return { path, sha256: hash.digest('hex'), bytes: (await stat(absolute)).size };
}

export async function nextRevision(project: string, slug: string): Promise<number> {
  let contents: string;
  try {
    contents = await readFile(join(project, 'manifest.json'), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return 1;
    throw error;
  }
  try {
    const manifest = JSON.parse(contents) as Manifest;
    if (manifest.schemaVersion === 1 && manifest.slug === slug && manifest.revision > 0
      && Number.isSafeInteger(manifest.revision + 1)) return manifest.revision + 1;
  } catch (error) {
    throw new StudioError('invalid_manifest', 'Cannot read the accepted manifest.', error);
  }
  throw new StudioError('invalid_manifest', 'Cannot identify the accepted revision.');
}
