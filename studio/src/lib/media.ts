import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

export class StudioError extends Error {
  readonly code: string;

  constructor(code: string, message: string, cause?: unknown) {
    super(message, { cause });
    this.code = code;
  }
}

export async function mediaCommand(tool: 'ffmpeg' | 'ffprobe', args: string[]): Promise<string> {
  try {
    const { stdout } = await exec(tool, args, { maxBuffer: 1024 * 1024 });
    return stdout;
  } catch (error) {
    const failed = error as NodeJS.ErrnoException & { stderr?: string };
    if (failed.code === 'ENOENT') {
      throw new StudioError(`${tool}_unavailable`, `${tool} is required on PATH.`, error);
    }
    throw new StudioError(`${tool}_failed`, failed.stderr?.trim() || failed.message, error);
  }
}
