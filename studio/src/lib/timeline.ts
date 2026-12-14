import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { StudioError } from './media.ts';

export interface Timeline {
  video: { index: number; timeBase: string; startPts: string; endPts: string };
  audio: {
    index: number;
    timeBase: string;
    startPts: string;
    sampleRate: number;
    initialGap?: { startPts: string; endPts: string; durationSamples: number };
  };
  durationMs: number;
  audioOffsetMs: number;
  variableFrameRate: boolean;
}

interface ProbeStream {
  index: number;
  codec_name: string;
  codec_type: string;
  time_base: string;
  start_pts?: number;
  duration_ts?: number;
  sample_rate?: string;
  disposition?: { default?: number; attached_pic?: number };
}

interface Fraction {
  numerator: bigint;
  denominator: bigint;
}

interface DecodedFrame {
  pts?: bigint;
  duration?: bigint;
  sampleCount?: bigint;
}

async function ffprobe(args: string[], onLine: (line: string) => void): Promise<void> {
  const child = spawn('ffprobe', ['-v', 'error', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
  let diagnostics = '';
  child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
    diagnostics = (diagnostics + chunk).slice(-4096);
  });

  const completion = new Promise<{ status: number | null; signal?: string | null; error?: NodeJS.ErrnoException }>((resolve) => {
    child.once('error', (error) => resolve({ status: null, error }));
    child.once('close', (status, signal) => resolve({ status, signal }));
  });
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  try {
    for await (const line of lines) onLine(line);
  } catch (error) {
    child.kill();
    await completion;
    throw error;
  } finally {
    lines.close();
  }

  const { status, signal, error } = await completion;
  if (error?.code === 'ENOENT') {
    throw new StudioError('ffprobe_unavailable', 'ffprobe is required on PATH.', error);
  }
  if (status !== 0 || diagnostics.trim()) {
    const detail = diagnostics.trim() || error?.message || signal || `exit ${status}`;
    throw new StudioError('ffprobe_failed', `ffprobe failed: ${detail}`, error);
  }
}

async function readStreams(file: string): Promise<ProbeStream[]> {
  let output = '';
  await ffprobe([
    '-show_streams', '-show_format', '-show_entries',
    'stream=index,codec_name,codec_type,time_base,start_pts,duration_ts,sample_rate:stream_disposition=default,attached_pic:format=format_name',
    '-of', 'json', '-i', file,
  ], (line) => { output += `${line}\n`; });

  const result = JSON.parse(output) as { streams?: ProbeStream[]; format?: { format_name?: string } };
  if (!result.format?.format_name?.split(',').includes('mp4')) {
    throw new StudioError('invalid_input', 'The source must use the MP4 container.');
  }
  return (result.streams ?? []).sort((left, right) => left.index - right.index);
}

function parseTimeBase(timeBase: string, index: number): Fraction {
  const fields = /^(\d+)\/(\d+)$/.exec(timeBase);
  if (!fields || BigInt(fields[1]) === 0n || BigInt(fields[2]) === 0n) {
    throw new StudioError('invalid_timeline', `Stream ${index} has an invalid time base: ${timeBase}.`);
  }
  return { numerator: BigInt(fields[1]), denominator: BigInt(fields[2]) };
}

function parseInteger(value: string | undefined): bigint | undefined {
  return value && /^-?\d+$/.test(value) ? BigInt(value) : undefined;
}

async function readFrames(file: string, index: number, onFrame: (frame: DecodedFrame) => void): Promise<void> {
  await ffprobe([
    '-select_streams', String(index), '-show_frames', '-show_entries',
    'frame=pts,best_effort_timestamp,duration,pkt_duration,nb_samples',
    '-of', 'compact=p=1:nk=0', '-i', file,
  ], (line) => {
    const [section, ...entries] = line.split('|');
    if (section !== 'frame') return;
    const fields = Object.fromEntries(entries.map((entry) => entry.split('=', 2)));
    onFrame({
      pts: parseInteger(fields.pts) ?? parseInteger(fields.best_effort_timestamp),
      duration: parseInteger(fields.duration) ?? parseInteger(fields.pkt_duration),
      sampleCount: parseInteger(fields.nb_samples),
    });
  });
}

function timestamp(frame: DecodedFrame, index: number, after?: bigint): bigint {
  if (frame.pts === undefined) {
    const location = after === undefined ? 'at the first frame' : `after PTS ${after}`;
    throw new StudioError('invalid_timeline', `Stream ${index} has a missing timestamp ${location}.`);
  }
  return frame.pts;
}

function discontinuity(index: number, timeBase: string, start: bigint, end: bigint): StudioError {
  return new StudioError('timeline_discontinuity',
    `Stream ${index} has a timestamp discontinuity between PTS ${start} and ${end} (time base ${timeBase}).`);
}

async function videoTimeline(file: string, stream: ProbeStream): Promise<{ video: Timeline['video']; variableFrameRate: boolean }> {
  const { index, time_base: timeBase } = stream;
  parseTimeBase(timeBase, index);
  let firstPts: bigint | undefined;
  let previousPts: bigint | undefined;
  let previousDuration: bigint | undefined;
  let lastInterval: bigint | undefined;
  let minInterval: bigint | undefined;
  let maxInterval: bigint | undefined;

  await readFrames(file, index, (frame) => {
    const pts = timestamp(frame, index, previousPts);
    firstPts ??= pts;
    if (previousPts !== undefined) {
      const interval = pts - previousPts;
      if (interval <= 0n) throw discontinuity(index, timeBase, previousPts, pts);
      // The next PTS ends this frame's display interval. Packet durations can stay constant in VFR with B-frames.
      if (minInterval === undefined || interval < minInterval) minInterval = interval;
      if (maxInterval === undefined || interval > maxInterval) maxInterval = interval;
      lastInterval = interval;
    }
    previousPts = pts;
    previousDuration = frame.duration;
  });

  if (firstPts === undefined || previousPts === undefined) {
    throw new StudioError('invalid_timeline', `Video stream ${index} has no decoded frames.`);
  }

  let endPts: bigint | undefined;
  if (previousDuration !== undefined && previousDuration > 0n) {
    endPts = previousPts + previousDuration;
  }
  if (typeof stream.start_pts === 'number' && Number.isSafeInteger(stream.start_pts)
    && BigInt(stream.start_pts) === firstPts && typeof stream.duration_ts === 'number'
    && Number.isSafeInteger(stream.duration_ts)) {
    const trackEnd = firstPts + BigInt(stream.duration_ts);
    const trackTail = trackEnd - previousPts;
    // The edit-list duration can supply the last display interval when the decoder reports only a packet duration.
    if (trackTail > 0n && (endPts === undefined || trackEnd <= endPts || trackTail <= (lastInterval ?? 0n))) {
      endPts = trackEnd;
    }
  }
  if (endPts === undefined || endPts <= previousPts) {
    throw new StudioError('invalid_timeline', `Cannot determine the end of video stream ${index} after PTS ${previousPts}.`);
  }

  return {
    video: { index, timeBase, startPts: String(firstPts), endPts: String(endPts) },
    variableFrameRate: minInterval !== undefined && maxInterval !== undefined && maxInterval - minInterval > 1n,
  };
}

async function audioTimeline(file: string, stream: ProbeStream): Promise<Timeline['audio']> {
  const { index, time_base: timeBase } = stream;
  const time = parseTimeBase(timeBase, index);
  const sampleRate = Number(stream.sample_rate);
  if (!Number.isSafeInteger(sampleRate) || sampleRate <= 0) {
    throw new StudioError('invalid_timeline', `Audio stream ${index} has an invalid sample rate.`);
  }
  const ticksToSamples = time.numerator * BigInt(sampleRate);
  const tolerance = ticksToSamples > time.denominator ? ticksToSamples : time.denominator;
  let firstPts: bigint | undefined;
  let previousPts: bigint | undefined;
  let firstFrameSamples: bigint | undefined;
  let initialGap: Timeline['audio']['initialGap'];
  let totalSamples = 0n;
  await readFrames(file, index, (frame) => {
    const pts = timestamp(frame, index, previousPts);
    if (frame.sampleCount === undefined || frame.sampleCount <= 0n) {
      throw new StudioError('invalid_timeline', `Audio stream ${index} has no sample count at PTS ${pts}.`);
    }
    firstPts ??= pts;
    firstFrameSamples ??= frame.sampleCount;
    const expected = totalSamples * time.denominator;
    const observed = (pts - firstPts) * ticksToSamples;
    if (previousPts !== undefined && (pts < previousPts || observed - expected > tolerance || expected - observed > tolerance)) {
      const expectedPts = firstPts + (expected + ticksToSamples / 2n) / ticksToSamples;
      const gapSamples = roundUnits(observed - expected, time.denominator, 1);
      // Some MP4 exports put a short gap after their first AAC frame. The subsequent PTS still anchor the speech.
      if (stream.codec_name !== 'aac' || totalSamples !== firstFrameSamples || gapSamples <= 0 || gapSamples > sampleRate / 20) {
        throw discontinuity(index, timeBase, expectedPts, pts);
      }
      initialGap = { startPts: String(expectedPts), endPts: String(pts), durationSamples: gapSamples };
      totalSamples += BigInt(gapSamples);
    }
    totalSamples += frame.sampleCount;
    previousPts = pts;
  });
  if (firstPts === undefined) {
    throw new StudioError('invalid_timeline', `Audio stream ${index} has no decoded frames.`);
  }
  return { index, timeBase, startPts: String(firstPts), sampleRate, initialGap };
}

export function timelineSamples(timeline: Timeline, sampleRate: number): { offsetSamples: number; durationSamples: number } {
  if (!Number.isSafeInteger(sampleRate) || sampleRate <= 0) {
    throw new StudioError('invalid_timeline', `Invalid sample rate: ${sampleRate}.`);
  }
  const { video, audio } = timeline;
  const videoTime = parseTimeBase(video.timeBase, video.index);
  const audioTime = parseTimeBase(audio.timeBase, audio.index);
  const videoStart = BigInt(video.startPts) * videoTime.numerator;
  const audioStart = BigInt(audio.startPts) * audioTime.numerator;
  const offset = audioStart * videoTime.denominator - videoStart * audioTime.denominator;
  const duration = (BigInt(video.endPts) - BigInt(video.startPts)) * videoTime.numerator;
  return {
    offsetSamples: roundUnits(offset, audioTime.denominator * videoTime.denominator, sampleRate),
    durationSamples: roundUnits(duration, videoTime.denominator, sampleRate),
  };
}

function roundUnits(numerator: bigint, denominator: bigint, units: number): number {
  const scaled = numerator * BigInt(units);
  const absolute = scaled < 0n ? -scaled : scaled;
  const rounded = (2n * absolute + denominator) / (2n * denominator);
  const result = Number(scaled < 0n ? -rounded : rounded);
  if (!Number.isSafeInteger(result)) {
    throw new StudioError('invalid_timeline', 'Timeline exceeds the supported range.');
  }
  return result;
}

export async function probeTimeline(file: string, audioStreamIndex?: number): Promise<Timeline> {
  const streams = await readStreams(file);
  const videos = streams.filter((stream) => stream.codec_type === 'video' && stream.disposition?.attached_pic !== 1);
  const videoStream = videos.find((stream) => stream.disposition?.default === 1) ?? videos[0];
  if (!videoStream) throw new StudioError('missing_video_stream', 'No video stream found.');

  const audioStreams = streams.filter((stream) => stream.codec_type === 'audio');
  if (audioStreams.length === 0) throw new StudioError('missing_audio_stream', 'No audio stream found.');
  const indexes = audioStreams.map((stream) => stream.index).join(', ');
  if (audioStreamIndex === undefined && audioStreams.length > 1) {
    throw new StudioError('audio_stream_required', `Select an audio stream by its absolute index: ${indexes}.`);
  }
  const audioStream = audioStreamIndex === undefined ? audioStreams[0] : audioStreams.find((stream) => stream.index === audioStreamIndex);
  if (!audioStream) {
    throw new StudioError('invalid_audio_stream', `Stream ${audioStreamIndex} is not an audio stream. Available indexes: ${indexes}.`);
  }

  const { video, variableFrameRate } = await videoTimeline(file, videoStream);
  const audio = await audioTimeline(file, audioStream);
  const timeline = { video, audio, variableFrameRate, durationMs: 0, audioOffsetMs: 0 };
  const { durationSamples, offsetSamples } = timelineSamples(timeline, 1000);
  return { ...timeline, durationMs: durationSamples, audioOffsetMs: offsetSamples };
}
