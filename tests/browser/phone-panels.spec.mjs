import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Emulated phone width (390 x 844, from playwright.config.mjs). This is not a real device.
test.beforeEach(async ({ page }) => {
  // Real UI, local data and WebGL; no production identity, AI or Firestore writes.
  await page.route(/googleapis\.com|firebaseio\.com|\/api\//, (route) => route.abort());
  await page.addInitScript(() => {
    if (!localStorage.getItem('ifs.lang')) localStorage.setItem('ifs.lang', '"en"');
    localStorage.setItem('ifs.onboarded', 'true');
    localStorage.setItem('ifs.help.seen', 'true');
  });
});

// On failure, name the elements that stick out, so an overflow can be fixed rather than guessed at.
const noHorizontalScroll = async (page) => {
  try {
    // Software WebGL here can hold the main thread for seconds (felt thumbnails), delaying
    // each evaluate; a slow answer is not an overflow, so allow the same 15 s as other waits.
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), { timeout: 15_000 }).toBe(true);
  } catch (error) {
    const offenders = await page.evaluate(() => [...document.querySelectorAll('body *')]
      .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
      .slice(0, 8)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 50)} right=${Math.round(el.getBoundingClientRect().right)}`));
    throw new Error(`Horizontal overflow at ${await page.evaluate(() => `${document.documentElement.scrollWidth}>${window.innerWidth}`)}: ${offenders.join(' | ')}`, { cause: error });
  }
};

test('the Cabinet fits a phone width and has no axe violations with the new panels', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'You', exact: true }).click();
  await noHorizontalScroll(page);
  const accessibility = await new AxeBuilder({ page }).include('.phone').disableRules(['color-contrast']).analyze();
  expect(accessibility.violations).toEqual([]);
});

test('each Innerverse panel fits a phone width and has no axe violations', async ({ page }) => {
  await page.goto('/?go=universe');
  for (const name of [/Replay/, /Negotiate/, /Coordinates/, /Rest/]) {
    await page.getByRole('button', { name }).first().click();
    const host = page.locator('.iv-panel-host');
    await expect(host).toBeVisible();
    await noHorizontalScroll(page);
    const accessibility = await new AxeBuilder({ page }).include('.iv-panel-host').disableRules(['color-contrast']).analyze();
    expect(accessibility.violations, `panel ${name}`).toEqual([]);
    await host.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(host).toHaveCount(0);
  }
});

test('each Innerverse panel closes on Escape and returns focus to its tray button', async ({ page }) => {
  await page.goto('/?go=universe');
  for (const name of [/Replay/, /Negotiate/, /Coordinates/, /Rest/, /List/]) {
    const opener = page.locator('.tray-btn').filter({ hasText: name });
    await opener.click();
    await expect(page.locator('.iv-panel-host')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.iv-panel-host')).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
});

test('the Journal layer labels every field', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Journal/ }).first().click();
  const layer = page.getByRole('dialog');
  await expect(layer).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include('.phone').disableRules(['color-contrast']).analyze();
  expect(accessibility.violations).toEqual([]);
});

test('the Cabinet screen opened from home has no axe violations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Cabinet/ }).first().click();
  // Software WebGL (swiftshader) here can hold the main thread for seconds while
  // felt thumbnails compile shaders; a real GPU does not. Allow for it.
  await page.getByText('About saving and this device').click();
  await expect(page.locator('section[aria-labelledby="e17-title"]')).toBeVisible({ timeout: 15_000 });
  await noHorizontalScroll(page);
  const accessibility = await new AxeBuilder({ page }).include('.phone').disableRules(['color-contrast']).analyze();
  expect(accessibility.violations).toEqual([]);
});

test('the Practice layer has no axe violations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Practice/ }).first().click();
  // As for the Cabinet above: software WebGL can hold the main thread while felt shaders compile (failed 1 in 6 at 5 s).
  await expect(page.locator('section[aria-labelledby="e05-title"]')).toBeVisible({ timeout: 15_000 });
  await noHorizontalScroll(page);
  const accessibility = await new AxeBuilder({ page }).include('.phone').disableRules(['color-contrast']).analyze();
  expect(accessibility.violations).toEqual([]);
});
