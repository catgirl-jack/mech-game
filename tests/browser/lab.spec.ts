import { expect, test, type Page } from '@playwright/test';
import weapons from '../../src/content/weapons.json' with { type: 'json' };

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Refit Drover' }).click();
});

const status = 'Ready to fight.';
const slugCannon = weapons.find(({ id }) => id === 'slug-cannon');

/** Reads the weight shown, so that these tests still pass when the balance changes. */
async function shownWeight(page: Page) {
  const text = await page.getByText(/^[\d,]+ of [\d,]+ kg/).innerText();
  return Number(text.split(' ')[0]?.replace(/,/g, ''));
}

test('fitting parts updates the numbers, and says why a mech is not ready', async ({ page }) => {
  await expect(page.getByRole('status')).toContainText(status);
  const before = await shownWeight(page);

  const torso = page.getByRole('region', { name: 'Torso' });
  await torso.getByLabel('Fit a part to torso').selectOption('slug-cannon');
  expect(await shownWeight(page)).toBe(before + (slugCannon?.weight ?? NaN));
  await expect(torso.getByText('8 of 8 slots')).toBeVisible();

  await page.getByLabel('Fit a part to left arm').selectOption('slug-cannon');
  await page.getByLabel('Fit a part to right arm').selectOption('slug-cannon');
  await expect(page.getByRole('status')).toContainText(/Weight is over the limit by \d+: \d+ used, 40000 allowed/);

  // Taking off every cannon always brings it back under, whatever they weigh.
  const cannons = page.getByRole('button', { name: /^Remove Slug cannon/ });
  while ((await cannons.count()) > 0) await cannons.first().click();
  await expect(page.getByRole('status')).toContainText(status);
});

test('every total shows its working', async ({ page }) => {
  for (const name of ['Weight', 'Power', 'Heat, firing everything', 'Cooling', 'Stride', 'Cost']) {
    const summary = page.locator('.working summary').filter({ has: page.getByText(name, { exact: true }) });
    await summary.click();
    await expect(summary.locator('xpath=..').getByRole('table')).toBeVisible();
  }
});

test('a refit is kept for the briefing, and can be put back', async ({ page }) => {
  await page.getByRole('button', { name: 'Remove Rocket rack from right arm' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('article', { name: 'Mech 1' })).not.toContainText('Rocket rack');
  await page.getByRole('button', { name: 'Refit Drover' }).click();
  await page.getByRole('button', { name: 'Put back the standard fit' }).click();
  await expect(page.getByRole('button', { name: 'Remove Rocket rack from right arm' })).toBeVisible();
});

test('a mech can be built with only the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no keyboard to test');
  await page.getByRole('slider', { name: 'Head armour' }).focus();
  await page.keyboard.press('Home');
  await expect(page.getByRole('region', { name: 'Head' })).toContainText('0 of 22');

  await page.getByRole('button', { name: 'Remove Slug cannon from torso' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove Slug cannon from torso' })).toHaveCount(0);
});

test('nothing runs off the side of a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByText('Parts list, with every stat').click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
