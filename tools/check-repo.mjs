// Stops secrets and oversized files from entering the repository.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const MAX_BYTES = 1024 * 1024;

const SECRETS = [
  ['private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['Google API key', /\bAIza[A-Za-z0-9_-]{35}/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['Stripe live key', /\b[rs]k_live_[A-Za-z0-9]{16,}/],
];

/** Returns the problems in one file. Never includes the secret itself. */
export function findProblems(path, size, text) {
  const problems = [];
  if (size > MAX_BYTES) problems.push(`${path}: ${size} bytes is over the ${MAX_BYTES} byte limit`);
  if (/(^|\/)\.env(\.|$)/.test(path)) problems.push(`${path}: environment files must not be committed`);
  text.split('\n').forEach((line, index) => {
    for (const [name, pattern] of SECRETS) {
      if (pattern.test(line)) problems.push(`${path}:${index + 1}: looks like a ${name}`);
    }
  });
  return problems;
}

function main() {
  const listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
  });
  const problems = [];
  for (const path of new Set(listed.split('\0').filter(Boolean))) {
    const stats = statSync(path, { throwIfNoEntry: false });
    if (!stats?.isFile()) continue;
    problems.push(...findProblems(path, stats.size, stats.size > MAX_BYTES ? '' : readFileSync(path, 'latin1')));
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
    return;
  }
  console.log('No secrets or oversized files found.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
