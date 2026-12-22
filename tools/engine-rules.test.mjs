import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function problems(code, filePath) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId?.startsWith('no-restricted')).length;
}

describe('engine lint rules', () => {
  it.each([
    ['true randomness', 'export const x = Math.random();'],
    ['the clock', 'export const x = Date.now();'],
    ['a global by another route', 'export const x = globalThis.Math.random();'],
    ['the screen', "export const x = document.title;"],
    ['React screens', "export { App } from '../ui/App';"],
  ])('stop the engine using %s', async (_name, code) => {
    expect(await problems(code, 'src/engine/example.ts')).toBeGreaterThan(0);
    expect(await problems(code, 'src/engine/example.tsx')).toBeGreaterThan(0);
  });

  it('allow ordinary rules, and leave other folders alone', async () => {
    expect(await problems('export const x = Math.floor(7 / 2);', 'src/engine/example.ts')).toBe(0);
    expect(await problems('export const x = Date.now();', 'src/ui/example.ts')).toBe(0);
  });
});
