// Runs thousands of fights and prints how each weapon, chassis and contract is doing. Takes about a minute.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const output = await build({
  configFile: false,
  logLevel: 'error',
  build: { ssr: 'src/balance/run.ts', write: false },
});
const { code } = (Array.isArray(output) ? output[0] : output).output[0];
const folder = mkdtempSync(join(tmpdir(), 'balance-'));
try {
  const file = join(folder, 'run.mjs');
  writeFileSync(file, code);
  await import(pathToFileURL(file).href);
} finally {
  rmSync(folder, { recursive: true });
}
