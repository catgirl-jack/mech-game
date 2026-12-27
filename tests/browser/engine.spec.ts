import { expect, test } from '@playwright/test';
import { build } from 'vite';
import { sampleBattle } from '../../src/engine/testing';

test('the engine gives the same results in the browser as in Node', async ({ page }) => {
  const output = await build({
    configFile: false,
    logLevel: 'silent',
    build: { write: false, lib: { entry: 'src/engine/testing.ts', formats: ['iife'], name: 'engine' } },
  });
  const [bundle] = Array.isArray(output) ? output : [output];
  if (!bundle || !('output' in bundle)) throw new Error('The engine did not build');
  await page.addScriptTag({ content: bundle.output[0].code });

  const inBrowser = await page.evaluate(() => {
    const { engine } = globalThis as unknown as { engine: { sampleBattle: (seed: number) => unknown } };
    return Array.from({ length: 25 }, (_, seed) => engine.sampleBattle(seed));
  });
  expect(inBrowser).toEqual(Array.from({ length: 25 }, (_, seed) => sampleBattle(seed)));
});
