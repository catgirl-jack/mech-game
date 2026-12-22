import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('a fight can be paused, stepped through, sped up and replayed', async ({ page }) => {
  await page.getByRole('button', { name: 'Fight' }).click();
  await expect(page.getByRole('heading', { name: 'Your Drover against Kiln' })).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();

  const slider = page.getByRole('slider', { name: 'Round' });
  await slider.fill('0');
  await expect(page.getByRole('img', { name: '600 metres apart' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back' })).toBeDisabled();

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText(/^Round 1 of/)).toBeVisible();
  const first = await page.locator('.fighters').innerText();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  expect(await page.locator('.fighters').innerText()).toBe(first);

  await page.getByText('4×', { exact: true }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('button', { name: 'Watch again' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
});

test('each shot shows how its chance was worked out', async ({ page }) => {
  await page.getByRole('button', { name: 'Fight' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('slider', { name: 'Round' }).fill('3');
  const shot = page.locator('.log details').first();
  await shot.locator('summary').click();
  await expect(shot).toContainText(/Chance to hit: \d+ \(.* accuracy\)/);
});

test('a mech that is too heavy is refused, with the reason', async ({ page }) => {
  await page.getByText('Scrap dogs', { exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Drover is too heavy for this contract');
  await expect(page.getByRole('button', { name: 'Fight' })).toBeDisabled();
  await page.getByText('Tinker', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Fight' })).toBeEnabled();
});

test('the fight button is always in reach on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only the phone layout keeps it on screen');
  await page.getByRole('heading', { name: 'Your mech' }).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 300);
  await expect(page.getByRole('button', { name: 'Fight' })).toBeInViewport();
});

test('nobody who prefers less motion has a fight start by itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Fight' }).click();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
});
