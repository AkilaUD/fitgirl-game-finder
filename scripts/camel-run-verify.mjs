// Runs the camelRun (Claude Managed Agents-compatible API) check from the command line:
// creates a cloud environment, agent and session, sends one message, then tests a follow-up
// in the same session. Reads CAMELRUN_API_KEY from the environment, or from .env (git-ignored).
// Usage: npm run camelrun:verify
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { verifyCamelRun } from '../server/lib/camelRun.js';

async function loadEnv() {
  try {
    const raw = await readFile(join(process.cwd(), '.env'), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      if (/^\s*#/.test(line)) continue;
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!m) continue;
      const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
      if (!(m[1] in process.env)) process.env[m[1]] = value;
    }
  } catch {}
}
await loadEnv();

if (!process.env.CAMELRUN_API_KEY) {
  console.error('CAMELRUN_API_KEY is not set. Add it to .env or the environment, then run again.');
  process.exit(1);
}

try {
  const result = await verifyCamelRun();
  console.log(JSON.stringify(result, null, 2));
} catch (e) {
  console.error(`camelRun check failed: ${e?.message || e}`);
  process.exit(1);
}