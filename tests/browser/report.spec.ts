import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Fight' }).click();
  await page.getByRole('button', { name: 'Skip to the report' }).click();
});

test('the report names a cause, shows the odds and accounts for the damage', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 2, name: /^(You won|You lost|A draw)$/ })).toBeVisible();
  await expect(page.getByText(/this mech wins \d+ of 100 fights against Kiln/)).toBeVisible();

  const table = page.getByRole('region', { name: 'Where the damage went' }).getByRole('table');
  for (const column of [1, 2]) {
    const cells = await table.locator(`tbody tr > :nth-child(${column + 1})`).allInnerTexts();
    const values = cells.map((text) => Number(text.replace('−', '-').replace(/[+,]/g, '')));
    const done = values.pop() ?? NaN;
    // Each line is rounded by itself, so the sum may be out by up to half a point for each.
    expect(Math.abs(values.reduce((sum, value) => sum + value, 0) - done)).toBeLessThanOrEqual(values.length / 2);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the odds do not change when the same mech fights again', async ({ page }) => {
  const odds = page.getByText(/this mech wins \d+ of 100/);
  const before = await odds.innerText();
  await page.getByRole('button', { name: 'Fight again' }).click();
  await page.getByRole('button', { name: 'Skip to the report' }).click();
  expect(await odds.innerText()).toBe(before);
});

test('the build is still there after a fight', async ({ page }) => {
  await page.getByRole('button', { name: 'Back to the workshop' }).click();
  await page.getByRole('button', { name: 'Remove Slug cannon from torso' }).click();
  await page.getByRole('button', { name: 'Fight' }).click();
  await page.getByRole('button', { name: 'Skip to the report' }).click();
  await page.getByRole('button', { name: 'Back to the workshop' }).click();
  await expect(page.getByRole('button', { name: 'Remove Slug cannon from torso' })).toHaveCount(0);
});
