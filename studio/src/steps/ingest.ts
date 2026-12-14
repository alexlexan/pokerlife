import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, rename, rm, rmdir, stat, statfs, writeFile } from 'node:fs/promises';
import { basename, extname, join, relative } from 'node:path';
import { mediaCommand, StudioError } from '../lib/media.ts';
import { probeTimeline, timelineSamples } from '../lib/timeline.ts';
import type { Timeline } from '../lib/timeline.ts';
import { describeArtifact, nextRevision } from '../manifest.ts';
import type { Manifest } from '../manifest.ts';

const sampleRates = [48_000, 16_000] as const;

async function requireSpace(directory: string, bytes: bigint): Promise<void> {
  const space = await statfs(directory, { bigint: true });
  if (space.bavail * space.bsize < bytes) {
    throw new StudioError('insufficient_disk_space', `Need at least ${bytes} free bytes in ${directory}.`);
  }
}

async function writeAlignedWav(source: string, output: string, timeline: Timeline, rate: number): Promise<void> {
  const { durationSamples, offsetSamples } = timelineSamples(timeline, rate);
  if (durationSamples <= 0) throw new StudioError('invalid_timeline', 'Video is shorter than one audio sample.');

  const skip = Math.max(0, -offsetSamples);
  const delay = Math.min(durationSamples, Math.max(0, offsetSamples));
  const end = skip + durationSamples;
  const filters = [];
  if (timeline.audio.initialGap) {
    filters.push('asetpts=PTS-STARTPTS', 'aresample=async=1:first_pts=0:min_comp=0.000001:min_hard_comp=0.000001');
  }
  filters.push(`aresample=${rate}`, 'aformat=sample_fmts=s16:channel_layouts=mono', 'asetpts=N/SR/TB');
  if (delay > 0) filters.push(`adelay=${delay}S`);
  filters.push(`apad=whole_len=${end}`, `atrim=start_sample=${skip}:end_sample=${end}`, 'asetpts=N/SR/TB');
  await mediaCommand('ffmpeg', [
    '-v', 'error', '-xerror', '-nostdin', '-i', source, '-map', `0:${timeline.audio.index}`,
    '-map_metadata', '-1', '-af', filters.join(','), '-c:a', 'pcm_s16le', '-rf64', 'auto', output,
  ]);

  const metadata = JSON.parse(await mediaCommand('ffprobe', [
    '-v', 'error', '-select_streams', 'a:0', '-show_entries',
    'stream=codec_name,channels,sample_rate,time_base,duration_ts', '-of', 'json', output,
  ]));
  const wav = metadata.streams[0];
  if (wav?.codec_name !== 'pcm_s16le' || wav.channels !== 1 || Number(wav.sample_rate) !== rate
    || wav.time_base !== `1/${rate}` || wav.duration_ts !== durationSamples) {
    throw new StudioError('invalid_wav', `Unexpected format or sample count in ${basename(output)}.`);
  }
}

export async function ingest(work: string, slug: string, file: string, audioStream?: number): Promise<Manifest> {
  const start = performance.now();
  let sourceStat;
  try {
    sourceStat = await stat(file, { bigint: true });
  } catch (error) {
    throw new StudioError('invalid_input', `Cannot read the source: ${file}`, error);
  }
  if (!sourceStat.isFile() || extname(file).toLowerCase() !== '.mp4') {
    throw new StudioError('invalid_input', 'Choose an MP4 file.');
  }

  const project = join(work, slug);
  const revisions = join(project, 'revisions');
  await mkdir(revisions, { recursive: true });
  const lock = join(project, '.ingest-lock');
  try {
    await mkdir(lock);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      throw new StudioError('project_locked', `An import holds the lock for ${slug}.`);
    }
    throw error;
  }

  let staging: string | undefined;
  let pendingManifest: string | undefined;
  try {
    const revision = await nextRevision(project, slug);
    const ffmpeg = (await mediaCommand('ffmpeg', ['-version'])).split('\n')[0];
    const ffprobe = (await mediaCommand('ffprobe', ['-version'])).split('\n')[0];
    await requireSpace(project, sourceStat.size);
    const token = randomUUID();
    staging = await mkdtemp(join(project, '.ingest-'));
    const revisionDir = join(revisions, `${revision}-${token}`);
    const artifactPath = relative(project, revisionDir);
    const sourceFile = join(staging, 'source.mp4');
    await copyFile(file, sourceFile);
    const copiedFrom = await stat(file, { bigint: true });
    if (copiedFrom.dev !== sourceStat.dev || copiedFrom.ino !== sourceStat.ino || copiedFrom.size !== sourceStat.size
      || copiedFrom.mtimeNs !== sourceStat.mtimeNs || copiedFrom.ctimeNs !== sourceStat.ctimeNs) {
      throw new StudioError('source_changed', 'The source changed while it was being copied. Retry with a closed recording.');
    }
    const timeline = await probeTimeline(sourceFile, audioStream);
    const samples = sampleRates.map(rate => ({ rate, ...timelineSamples(timeline, rate) }));
    await requireSpace(project, samples.reduce((bytes, item) => bytes + 2n * BigInt(item.durationSamples), 8192n));

    await writeAlignedWav(sourceFile, join(staging, 'audio.48k.wav'), timeline, 48_000);
    await writeAlignedWav(sourceFile, join(staging, 'audio.16k.wav'), timeline, 16_000);
    const source = await describeArtifact(staging, 'source.mp4', join(artifactPath, 'source.mp4'));
    await writeFile(join(staging, 'source.json'), JSON.stringify({
      revision, filename: basename(file), sha256: source.sha256, bytes: source.bytes, video: timeline.video, audio: timeline.audio,
    }, null, 2) + '\n');
    const outputs = {
      source,
      sourceMetadata: await describeArtifact(staging, 'source.json', join(artifactPath, 'source.json')),
      audio48k: await describeArtifact(staging, 'audio.48k.wav', join(artifactPath, 'audio.48k.wav')),
      audio16k: await describeArtifact(staging, 'audio.16k.wav', join(artifactPath, 'audio.16k.wav')),
    };
    const manifest: Manifest = {
      schemaVersion: 1, slug, revision,
      timeline: { ...timeline, alignedAudio: samples },
      ingest: { version: 1, status: 'complete', tools: { ffmpeg, ffprobe }, elapsedMs: Math.round(performance.now() - start), outputs },
    };
    const manifestJson = JSON.stringify(manifest, null, 2) + '\n';
    await writeFile(join(staging, 'manifest.json'), manifestJson);
    pendingManifest = join(project, `.manifest-${token}.json`);
    await writeFile(pendingManifest, manifestJson, { flag: 'wx' });
    await rename(staging, revisionDir);
    staging = undefined;
    await rename(pendingManifest, join(project, 'manifest.json'));
    pendingManifest = undefined;
    return manifest;
  } finally {
    try {
      if (staging) await rm(staging, { recursive: true, force: true });
      if (pendingManifest) await rm(pendingManifest, { force: true });
    } finally {
      await rmdir(lock);
    }
  }
}
