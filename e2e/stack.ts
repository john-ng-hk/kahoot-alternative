import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export function assertLocal(url: string): void {
  let hostname: string;

  try {
    hostname = new URL(url).hostname;
  } catch {
    throw new Error(`Invalid Supabase URL: ${url}`);
  }

  if (hostname !== '127.0.0.1' && hostname !== 'localhost') {
    throw new Error(`Refusing to use non-local Supabase URL: ${url}`);
  }
}

function parseStatus(output: string): Record<string, string> {
  return Object.fromEntries(
    output.split(/\r?\n/).flatMap((line) => {
      const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)=(.*)\s*$/);
      if (!match) return [];

      const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
      return [[match[1], value]];
    }),
  );
}

export async function readStack(): Promise<{
  url: string;
  anonKey: string;
  mailApi: string;
}> {
  let stdout: string;
  let stderr: string;

  try {
    ({ stdout, stderr } = await execFileAsync('supabase', ['status', '-o', 'env'], {
      encoding: 'utf8',
    }));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not read the local Supabase stack. Start it with "supabase start". ${detail}`,
    );
  }

  const values = parseStatus(stdout);
  const url = values.API_URL ?? values.SUPABASE_URL;
  const anonKey = values.ANON_KEY ?? values.PUBLISHABLE_KEY;
  const mailApi = values.MAILPIT_URL ?? values.INBUCKET_URL;

  if (!url || !anonKey || !mailApi) {
    throw new Error(
      `Supabase is running, but "supabase status -o env" did not include an API URL, anon or publishable key, and mail catcher URL.${stderr ? ` ${stderr.trim()}` : ''}`,
    );
  }

  return { url, anonKey, mailApi };
}

/** Same as readStack, for the Playwright config, which must export an object and cannot await. */
export function readStackSync(): { url: string; anonKey: string; mailApi: string } {
  let stdout: string;

  try {
    stdout = execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8' });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not read the local Supabase stack. Start it with "supabase start". ${detail}`,
    );
  }

  const values = parseStatus(stdout);
  const url = values.API_URL ?? values.SUPABASE_URL;
  const anonKey = values.ANON_KEY ?? values.PUBLISHABLE_KEY;
  const mailApi = values.MAILPIT_URL ?? values.INBUCKET_URL;

  if (!url || !anonKey || !mailApi) {
    throw new Error(
      'Supabase is running, but "supabase status -o env" did not include an API URL, anon or publishable key, and mail catcher URL.',
    );
  }

  return { url, anonKey, mailApi };
}
