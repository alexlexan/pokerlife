import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

const studio = fileURLToPath(new URL('../bin/studio', import.meta.url));
const commands = ['ffmpeg', 'ffprobe'];
const missing = commands.filter(command => spawnSync(command, ['-version']).status !== 0);
const mediaTestOptions = { skip: missing.length > 0 ? `Missing media tools: ${missing.join(', ')}` : false };
const size = 64;
const fps = 25;

type Output = { path: string; sha256: string };
type Manifest = {
  timeline: {
    video: { startPts: string; timeBase: string };
    audio: { index: number };
    durationMs: number;
    audioOffsetMs: number;
    variableFrameRate: boolean;
  };
  ingest: { outputs: { source: Output; sourceMetadata: Output; audio48k: Output; audio16k: Output } };
};

function fixtureDirectory(context: TestContext) {
  const directory = mkdtempSync(join(tmpdir(), 'studio-ingest-'));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

function runMedia(command: string, args: string[]) {
  const result = spawnSync(command, args, { timeout: 30_000, maxBuffer: 16 * 1024 * 1024 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, `${command}: ${result.stderr.toString()}`);
  return result.stdout;
}

function signal(duration: number, marks: number[], sampleRate = 48_000) {
  const pulses = marks.map(mark => `between(t,${mark.toFixed(3)},${(mark + 0.06).toFixed(3)})`).join('+');
  return `aevalsrc='0.8*sin(2*PI*440*t)*(${pulses})':s=${sampleRate}:d=${duration}`;
}

function createFixture(file: string, options: {
  duration: number;
  videoMarks?: number[];
  videoOffset?: number;
  videoFilter?: string;
  outputOffset?: number;
  audioCodec?: 'alac' | 'aac';
  audioFilter?: string;
  bFrames?: number;
  audio: { duration: number; marks: number[]; offset?: number; sampleRate?: number }[];
}) {
  const args = ['-v', 'error', '-nostdin', '-y'];
  if (options.videoOffset) args.push('-itsoffset', String(options.videoOffset));
  args.push('-f', 'lavfi', '-i', `color=c=black:s=${size}x${size}:r=${fps}:d=${options.duration}`);
  for (const track of options.audio) {
    if (track.offset) args.push('-itsoffset', String(track.offset));
    args.push('-f', 'lavfi', '-i', signal(track.duration, track.marks, track.sampleRate));
  }

  const filters = [];
  if (options.videoMarks) {
    const frames = options.videoMarks.map(mark => `eq(n,${Math.round(mark * fps)})`).join('+');
    filters.push(`drawbox=c=white:t=fill:enable='${frames}'`);
  }
  if (options.videoFilter) filters.push(options.videoFilter);
  if (filters.length > 0) args.push('-vf', filters.join(','));
  args.push('-map', '0:v:0');
  options.audio.forEach((_, index) => args.push('-map', `${index + 1}:a:0`));
  if (options.audioFilter) args.push('-af', options.audioFilter);
  args.push('-c:v', 'mpeg4', '-bf', String(options.bFrames ?? 0), '-pix_fmt', 'yuv420p',
    '-threads:v', '1', '-fps_mode', 'passthrough', '-c:a', options.audioCodec ?? 'alac');
  if (options.outputOffset) args.push('-output_ts_offset', String(options.outputOffset));
  runMedia('ffmpeg', [...args, file]);
}

function invokeIngest(directory: string, source: string, slug: string, audioStream?: number) {
  const work = join(directory, 'work');
  const args = ['ingest', source, '--slug', slug];
  if (audioStream !== undefined) args.push('--audio-stream', String(audioStream));
  const result = spawnSync(studio, args, {
    env: { ...process.env, STUDIO_WORK_DIR: work },
    encoding: 'utf8',
    timeout: 30_000,
  });
  assert.ifError(result.error);
  return { ...result, project: join(work, slug), json: JSON.parse(result.stdout) };
}

function expectComplete(result: ReturnType<typeof invokeIngest>, slug: string, findings: unknown[] = []) {
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.json.slug, slug);
  assert.ok(Number.isInteger(result.json.revision) && result.json.revision > 0);
  assert.equal(result.json.status, 'complete');
  assert.deepEqual(result.json.findings, findings);
  assert.equal(result.json.nextAction, 'transcribe');
  const manifest: Manifest = JSON.parse(readFileSync(join(result.project, 'manifest.json'), 'utf8'));
  for (const output of Object.values(manifest.ingest.outputs)) {
    const actual = createHash('sha256').update(readFileSync(join(result.project, output.path))).digest('hex');
    assert.equal(output.sha256, actual, output.path);
  }
  return manifest;
}

function readWav(file: string) {
  const buffer = readFileSync(file);
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buffer.toString('ascii', 8, 12), 'WAVE');
  let sampleRate = 0;
  let samples: Buffer | undefined;
  for (let offset = 12; offset + 8 <= buffer.length;) {
    const chunk = buffer.toString('ascii', offset, offset + 4);
    const length = buffer.readUInt32LE(offset + 4);
    const data = offset + 8;
    assert.ok(data + length <= buffer.length);
    if (chunk === 'fmt ') {
      assert.equal(buffer.readUInt16LE(data), 1, 'PCM encoding');
      assert.equal(buffer.readUInt16LE(data + 2), 1, 'mono');
      sampleRate = buffer.readUInt32LE(data + 4);
      assert.equal(buffer.readUInt16LE(data + 14), 16, '16-bit samples');
    }
    if (chunk === 'data') samples = buffer.subarray(data, data + length);
    offset = data + length + (length % 2);
  }
  assert.ok(sampleRate > 0 && samples);
  return { sampleRate, samples };
}

function peaks(wav: ReturnType<typeof readWav>, start: number, end: number) {
  let maximum = 0;
  let first = Infinity;
  for (let index = Math.round(start * wav.sampleRate); index < Math.round(end * wav.sampleRate); index++) {
    const amplitude = Math.abs(wav.samples.readInt16LE(index * 2));
    maximum = Math.max(maximum, amplitude);
    if (amplitude > 1000 && first === Infinity) first = index / wav.sampleRate;
  }
  return { maximum, first };
}

function videoMarks(file: string) {
  const frames = runMedia('ffmpeg', ['-v', 'error', '-nostdin', '-i', file, '-map', '0:v:0',
    '-threads:v', '1', '-fps_mode', 'passthrough', '-pix_fmt', 'gray', '-f', 'rawvideo', 'pipe:1']);
  const marks = [];
  for (let offset = 0; offset < frames.length; offset += size * size) {
    if (frames[offset] > 200) marks.push(offset / (size * size) / fps);
  }
  return marks;
}

for (const offset of [0.4, -0.4]) {
  test(`aligns ${offset * 1000} ms audio offset to decoded video through long pauses`, mediaTestOptions, context => {
    const directory = fixtureDirectory(context);
    const source = join(directory, 'screen review.mp4');
    const duration = 24;
    const marks = [0.6, 12, 23.4];
    const audioMarks = marks.map(mark => mark - offset);
    if (offset < 0) audioMarks.push(0.1, 24.5);
    createFixture(source, {
      duration,
      videoMarks: marks,
      videoOffset: Math.max(0, -offset),
      audio: [{ duration: offset > 0 ? 23.2 : 24.6, marks: audioMarks, offset: Math.max(0, offset) }],
    });

    const result = invokeIngest(directory, source, 'offset');
    const manifest = expectComplete(result, 'offset');
    const imported = join(result.project, manifest.ingest.outputs.source.path);
    assert.deepEqual(readFileSync(imported), readFileSync(source));
    const flashes = videoMarks(imported);
    assert.deepEqual(flashes, marks);
    assert.equal(manifest.timeline.audioOffsetMs, offset * 1000);
    assert.equal(manifest.timeline.durationMs, duration * 1000);
    assert.equal(manifest.timeline.variableFrameRate, false);

    const outputs = manifest.ingest.outputs;
    for (const [file, sampleRate] of [[outputs.audio48k, 48_000], [outputs.audio16k, 16_000]] as const) {
      const wav = readWav(join(result.project, file.path));
      assert.equal(wav.sampleRate, sampleRate);
      assert.equal(wav.samples.length / 2, sampleRate * duration);
      assert.ok(peaks(wav, 0, 0.45).maximum <= 4, 'aligned leading silence');
      assert.ok(peaks(wav, 0.8, 11.8).maximum <= 4, 'preserved 11-second pause');
      assert.ok(peaks(wav, 23.7, 24).maximum <= 4, 'aligned trailing silence');
      const errors = flashes.map(flash => {
        const marker = peaks(wav, flash - 0.025, flash + 0.085);
        assert.ok(marker.maximum > 10_000, `marker at ${flash} s`);
        const errorMs = (marker.first - flash) * 1000;
        assert.ok(Math.abs(errorMs) <= 12, `error at ${flash} s was ${errorMs} ms`);
        return errorMs;
      });
      const driftMs = errors.at(-1)! - errors[0];
      assert.ok(Math.abs(driftMs) <= 12, 'end-to-end drift');
      context.diagnostic(JSON.stringify({ offsetMs: offset * 1000, sampleRate, flashes, errorsMs: errors, driftMs }));
    }
  });
}

test('imports variable frame rates from a nonzero first video timestamp', mediaTestOptions, context => {
  const directory = fixtureDirectory(context);
  const source = join(directory, 'vfr.mp4');
  createFixture(source, {
    duration: 1.24,
    videoFilter: "select='eq(n,0)+eq(n,1)+eq(n,10)+eq(n,30)'",
    outputOffset: 2,
    bFrames: 2,
    audio: [{ duration: 1.24, marks: [0.4] }],
  });

  const result = invokeIngest(directory, source, 'vfr');
  const manifest = expectComplete(result, 'vfr');
  const { video, audioOffsetMs, durationMs, variableFrameRate } = manifest.timeline;
  const [numerator, denominator] = video.timeBase.split('/').map(Number);
  assert.equal(Number(video.startPts) * numerator / denominator, 2);
  assert.equal(variableFrameRate, true);
  assert.equal(audioOffsetMs, 0);
  assert.equal(durationMs, 1240);
  const wav = readWav(join(result.project, manifest.ingest.outputs.audio16k.path));
  assert.equal(wav.samples.length / 2, 19_840);
  assert.ok(peaks(wav, 0.39, 0.47).maximum > 10_000);
});

test('requires a stream selection for multiple audio tracks and uses its absolute index', mediaTestOptions, context => {
  const directory = fixtureDirectory(context);
  const source = join(directory, 'tracks.mp4');
  createFixture(source, {
    duration: 2,
    audio: [{ duration: 2, marks: [0.5] }, { duration: 2, marks: [1.25] }],
  });
  const ambiguous = invokeIngest(directory, source, 'tracks');
  assert.notEqual(ambiguous.status, 0);
  assert.equal(ambiguous.json.findings[0].code, 'audio_stream_required');

  const invalid = invokeIngest(directory, source, 'tracks', 0);
  assert.notEqual(invalid.status, 0);
  assert.equal(invalid.json.findings[0].code, 'invalid_audio_stream');

  const result = invokeIngest(directory, source, 'tracks', 2);
  const manifest = expectComplete(result, 'tracks');
  assert.equal(manifest.timeline.audio.index, 2);
  const wav = readWav(join(result.project, manifest.ingest.outputs.audio16k.path));
  assert.ok(peaks(wav, 0.45, 0.6).maximum <= 4);
  assert.ok(peaks(wav, 1.2, 1.35).maximum > 10_000);
});

test('keeps the accepted revision after a failed import and accepts a valid retry', mediaTestOptions, context => {
  const directory = fixtureDirectory(context);
  const first = join(directory, 'first.mp4');
  createFixture(first, { duration: 1, audio: [{ duration: 1, marks: [0.25] }] });
  const result = invokeIngest(directory, first, 'retry');
  const manifest = expectComplete(result, 'retry');
  const manifestPath = join(result.project, 'manifest.json');
  const accepted = readFileSync(manifestPath);
  const acceptedAudio = join(result.project, manifest.ingest.outputs.audio16k.path);
  const acceptedWav = readFileSync(acceptedAudio);

  const replacement = join(directory, 'replacement.mp4');
  writeFileSync(replacement, 'not a video');
  const failed = invokeIngest(directory, replacement, 'retry');
  assert.notEqual(failed.status, 0);
  assert.deepEqual(readFileSync(manifestPath), accepted);
  assert.deepEqual(readFileSync(acceptedAudio), acceptedWav);

  createFixture(replacement, { duration: 1, audio: [{ duration: 1, marks: [0.6] }] });
  const retried = invokeIngest(directory, replacement, 'retry');
  const updated = expectComplete(retried, 'retry');
  assert.ok(retried.json.revision > result.json.revision);
  assert.notEqual(updated.ingest.outputs.source.sha256, manifest.ingest.outputs.source.sha256);
  assert.deepEqual(readFileSync(acceptedAudio), acceptedWav);
});

test('accounts for AAC priming and resamples 44.1 kHz on the video presentation timeline', mediaTestOptions, context => {
  const directory = fixtureDirectory(context);
  const source = join(directory, 'aac.mp4');
  createFixture(source, {
    duration: 2,
    videoMarks: [0.2, 1.6],
    bFrames: 2,
    audioCodec: 'aac',
    audio: [{ duration: 2, sampleRate: 44_100, marks: [0.2, 1.6] }],
  });
  const manifestResult = invokeIngest(directory, source, 'aac');
  const manifest = expectComplete(manifestResult, 'aac');
  assert.equal(manifest.timeline.audioOffsetMs, 0);
  assert.equal(manifest.timeline.durationMs, 2000);
  const wav = readWav(join(manifestResult.project, manifest.ingest.outputs.audio16k.path));
  assert.equal(wav.samples.length / 2, 32_000);
  const marks = videoMarks(source);
  assert.deepEqual(marks, [0.2, 1.6]);
  for (const mark of marks) {
    const peak = peaks(wav, mark - 0.035, mark + 0.07);
    assert.ok(peak.maximum > 10_000);
    assert.ok(Math.abs(peak.first - mark) < 0.012);
  }
});

test('reports an audio timeline discontinuity without accepting a revision', mediaTestOptions, context => {
  const directory = fixtureDirectory(context);
  const source = join(directory, 'gap.mp4');
  createFixture(source, {
    duration: 2,
    audio: [{ duration: 2, marks: [0.2, 1.6] }],
    audioFilter: "aselect='not(between(t,0.3,0.7))'",
  });
  const result = invokeIngest(directory, source, 'gap');
  assert.notEqual(result.status, 0);
  assert.equal(result.json.findings[0].code, 'timeline_discontinuity');
  assert.match(result.json.findings[0].message, /between PTS \d+ and \d+/);
  assert.throws(() => readFileSync(join(result.project, 'manifest.json')), { code: 'ENOENT' });
});

test('preserves speech timing after a short gap following the first AAC frame', mediaTestOptions, context => {
  const directory = fixtureDirectory(context);
  const source = join(directory, 'aac-initial-gap.mp4');
  createFixture(source, {
    duration: 2,
    videoOffset: 0.04,
    audioCodec: 'aac',
    audio: [{ duration: 2, sampleRate: 44_100, marks: [0.2, 1.6] }],
    audioFilter: "asetnsamples=n=1024,asetpts='PTS+1470*gte(N,1024)'",
  });
  const result = invokeIngest(directory, source, 'aac-gap');
  const manifest = expectComplete(result, 'aac-gap', [{
    code: 'initial_audio_gap_padded', startPts: '1024', endPts: '2494', durationSamples: 1470,
  }]);
  assert.equal(manifest.timeline.audioOffsetMs, -40);
  const wav = readWav(join(result.project, manifest.ingest.outputs.audio16k.path));
  assert.equal(wav.samples.length / 2, 32_000);
  for (const mark of [0.2, 1.6]) {
    const expected = mark + 1470 / 44_100 - 0.04;
    const peak = peaks(wav, expected - 0.02, expected + 0.07);
    assert.ok(peak.maximum > 10_000);
    assert.ok(Math.abs(peak.first - expected) < 0.01, `expected ${expected}s, saw ${peak.first}s`);
  }
});
