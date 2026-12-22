import { describe, expect, it } from 'vitest';
import { findProblems, MAX_BYTES } from './check-repo.mjs';

// Fake secrets are assembled here so that this file passes its own check.
const fakes = {
  'private key': ['-----BEGIN', 'RSA PRIVATE KEY-----'].join(' '),
  'GitHub token': 'ghp_' + 'a'.repeat(36),
  'Anthropic key': 'sk-' + 'ant-' + 'a'.repeat(24),
  'AWS access key': 'AKIA' + 'A'.repeat(16),
  'Google API key': 'AIza' + 'a'.repeat(35),
  'Slack token': 'xoxb-' + '1'.repeat(12),
  'Stripe live key': 'sk_' + 'live_' + 'a'.repeat(16),
};

describe('repository check', () => {
  it.each(Object.entries(fakes))('catches a planted %s without printing it', (name, secret) => {
    const problems = findProblems('src/a.ts', 10, `first line\nconst x = '${secret}';`);
    expect(problems).toEqual([`src/a.ts:2: looks like a ${name}`]);
    expect(problems.join()).not.toContain(secret);
  });

  it('catches oversized files and environment files', () => {
    expect(findProblems('art.png', MAX_BYTES + 1, '')).toHaveLength(1);
    expect(findProblems('art.png', MAX_BYTES, '')).toHaveLength(0);
    expect(findProblems('server/.env.local', 1, '')).toHaveLength(1);
  });

  it('accepts ordinary code', () => {
    expect(findProblems('src/a.ts', 20, 'const heat = 24;\n')).toEqual([]);
  });
});
