import { expect, test, type Page } from '@playwright/test';

// Skips the animations, so that these tests check the game and not the clock.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const orders = (page: Page) => page.getByRole('button', { name: 'End turn' });
const ready = (page: Page) => expect(orders(page)).toBeEnabled({ timeout: 60_000 });

async function begin(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Start the battle' }).click();
  await ready(page);
}

test('a squad that is too heavy cannot start', async ({ page }) => {
  await page.goto('./');
  for (const slot of [1, 2]) await page.getByRole('radiogroup', { name: `Chassis for mech ${slot}` }).getByText('Millstone').click();
  await expect(page.getByRole('status')).toContainText('The boats can carry 100 tonnes');
  await expect(page.getByRole('button', { name: 'Start the battle' })).toBeDisabled();
});

test('the field is drawn, and loads without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await begin(page);
  await expect(page.getByText('Setting out the street')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('.stage canvas')).toBeVisible();
  await expect(page.getByText('The battlefield could not be drawn')).toHaveCount(0);
  for (const name of ['Turn the view left', 'Turn the view right', 'Zoom in', 'Zoom out']) await page.getByRole('button', { name }).click();
  expect(errors).toEqual([]);
});

test('a mech can walk with only the keyboard, and take the move back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no keyboard to test');
  await begin(page);
  const field = page.getByRole('application');
  await expect(page.getByText('Setting out the street')).toHaveCount(0, { timeout: 60_000 });
  await field.focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('status')).toContainText('2 tiles, 1 action point');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('group', { name: 'Your squad' })).toContainText('5 of 6 points');
  await ready(page);
  await page.getByRole('button', { name: 'Undo move' }).click();
  await expect(page.getByRole('group', { name: 'Your squad' })).not.toContainText('5 of 6 points');
});

test('on a phone, the first tap shows a move and the second makes it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Needs a touch screen');
  await begin(page);
  await expect(page.getByText('Setting out the street')).toHaveCount(0, { timeout: 60_000 });
  const box = await page.locator('.stage canvas').boundingBox();
  if (!box) throw new Error('There is no field');
  const status = page.getByRole('status');
  const squad = page.getByRole('group', { name: 'Your squad' });
  // Feel around the lower left, where the squad starts, for a tile the first mech can reach.
  for (let step = 0; step < 12; step += 1) {
    const [x, y] = [box.x + box.width * (0.12 + 0.04 * (step % 4)), box.y + box.height * (0.5 + 0.06 * Math.floor(step / 4))];
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(100);
    if (!(await status.innerText()).includes('Tap again to go')) continue;
    await expect(squad).not.toContainText(/[0-5] of 6 points/);
    await page.touchscreen.tap(x, y);
    await expect(squad).toContainText(/[0-5] of 6 points/);
    return;
  }
  throw new Error('No tap found a move');
});

test('a target shows its odds, and how they are worked out', async ({ page }) => {
  await begin(page);
  // The enemy comes closer by itself, so somebody is soon in reach.
  const inReach = page.locator('.foes button').filter({ hasText: 'up to' });
  for (let round = 0; round < 3 && (await inReach.count()) === 0; round += 1) {
    await orders(page).click();
    await ready(page);
  }
  await inReach.first().click();
  const odds = page.locator('.fire-list .working').first();
  await odds.locator('summary').click();
  await expect(odds.getByRole('table')).toContainText('accuracy');
  await page.locator('.fire-list button.main:enabled').first().click();
  await expect(page.getByRole('button', { name: /^Fire/ }).filter({ hasText: 'Fired' }).first()).toBeVisible();
});

test('a battle ends in a report, and can be fought again', async ({ page }) => {
  test.setTimeout(180_000);
  await begin(page);
  const report = page.getByRole('heading', { name: 'What decided it' });
  // A squad that only waits always loses in the end.
  const next = page.locator('.orders-bar button:enabled', { hasText: 'End turn' });
  for (let round = 0; round < 30; round += 1) {
    await expect(report.or(next)).toBeVisible({ timeout: 60_000 });
    if (await report.isVisible()) break;
    await next.click();
  }
  await expect(report).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/of your action points went unused/)).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Fight again' }).click();
  await ready(page);
});
