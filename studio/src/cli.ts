import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { StudioError } from './lib/media.ts';
import { ingest } from './steps/ingest.ts';

const usage = 'studio ingest <file.mp4> --slug <slug> [--audio-stream <index>]';

async function main(args: string[]): Promise<void> {
  if (args.length === 0 || (args.length === 1 && ['--help', '-h'].includes(args[0]))) {
    process.stdout.write(`${usage}\n`);
    return;
  }
  const [command, ...argv] = args;
  if (command !== 'ingest') throw new StudioError('unknown_command', usage);
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: { slug: { type: 'string' }, 'audio-stream': { type: 'string' } },
      allowPositionals: true,
    });
  } catch (error) {
    throw new StudioError('invalid_arguments', `${(error as Error).message}\n${usage}`, error);
  }
  const { values, positionals } = parsed;
  const slug = values.slug;
  if (positionals.length !== 1 || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) {
    throw new StudioError('invalid_arguments', `${usage}\nUse lowercase letters, digits and hyphens in the slug.`);
  }
  const stream = values['audio-stream'];
  const audioStream = stream === undefined ? undefined : Number(stream);
  if (stream !== undefined && (!/^\d+$/.test(stream) || !Number.isSafeInteger(audioStream))) {
    throw new StudioError('invalid_audio_stream', 'Use the absolute audio stream index reported by ffprobe.');
  }
  const work = resolve(process.env.STUDIO_WORK_DIR || fileURLToPath(new URL('../work', import.meta.url)));
  const manifest = await ingest(work, slug, resolve(positionals[0]), audioStream);
  const gap = manifest.timeline.audio.initialGap;
  const findings = gap ? [{ code: 'initial_audio_gap_padded', ...gap }] : [];
  process.stdout.write(JSON.stringify({
    slug, revision: manifest.revision, status: 'complete', manifest: resolve(work, slug, 'manifest.json'),
    findings, nextAction: 'transcribe',
  }) + '\n');
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  const code = error instanceof StudioError ? error.code : 'ingest_failed';
  const message = error instanceof Error ? error.message : String(error);
  process.stdout.write(JSON.stringify({ status: 'failed', findings: [{ code, message }], nextAction: null }) + '\n');
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
