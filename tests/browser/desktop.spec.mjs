import { test, expect as baseExpect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/* The same app on wide windows: a side menu instead of the dock, pages beside it, dialogs in the middle. */
const expect = baseExpect.configure({ timeout: 15_000 }); // software-drawn characters hold a slow runner, as in phone-panels.spec
const open = async (page, { width = 1440, height = 900, theme = 'light', lang = 'en' } = {}) => {
  await page.setViewportSize({ width, height });
  await page.route(/googleapis\.com|firebaseio\.com|\/api\//, (route) => route.abort());
  await page.addInitScript(([l, th]) => {
    localStorage.setItem('ifs.lang', JSON.stringify(l));
    localStorage.setItem('ifs.theme', JSON.stringify(th));
    localStorage.setItem('ifs.onboarded', 'true');
    localStorage.setItem('ifs.help.seen', 'true');
  }, [lang, theme]);
  await page.goto('/');
  await expect(page.locator('.side-nav, .dock').first()).toBeVisible();
};
const menu = (page) => page.getByRole('navigation', { name: 'Menu' });
const visit = (page, name) => menu(page).getByRole('button', { name }).click();
/** Nothing the person can use may sit under the menu or past the window's right edge. */
const outside = (page) => page.evaluate(() => {
  const rail = document.querySelector('.side-nav')?.getBoundingClientRect().right ?? 0;
  return [...document.querySelectorAll('.uni-rail, .app-main button, .app-main input, .modal-layer button, .modal-layer input')]
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && !el.parentElement.closest('.uni-rail') && !el.closest('[role=dialog][aria-modal=true]') && (r.left < rail - 1 || r.right > innerWidth + 1); })
    .map((el) => `${el.className} ${(el.getAttribute('aria-label') ?? el.textContent).slice(0, 30)}`);
});

const PLACES = ['Base', 'Sky', 'Cabinet', 'Journal', /AI Coach/, 'Universe', 'Check-in', 'Practice', 'Synastry', 'You'];
for (const [width, height, theme] of [[1440, 900, 'light'], [1024, 700, 'dark']]) {
  test(`every place in the menu fits and passes axe with contrast on (${width}x${height}, ${theme})`, async ({ page }) => {
    await open(page, { width, height, theme });
    await expect(page.locator('.dock')).toHaveCount(0);
    for (const place of PLACES) {
      await visit(page, place);
      const item = menu(page).getByRole('button', { name: place });
      await expect(item, `${place} is marked as the current place`).toHaveAttribute('aria-current', 'page');
      await expect(menu(page).locator('[aria-current=page]')).toHaveCount(1);
      await expect(page.getByText('waking the system…')).toHaveCount(0);
      expect(await outside(page), String(place)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(place)).toBe(true);
      const { violations } = await new AxeBuilder({ page }).include('.phone').analyze();
      expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(' ')} ${n.any[0]?.message ?? ''}`)), String(place)).toEqual([]);
    }
  });
}

test('the menu stays usable beside a page, by pointer and by keyboard, and Back returns', async ({ page }) => {
  await open(page);
  await visit(page, 'Cabinet');
  await visit(page, 'Journal');
  const journal = page.getByRole('dialog', { name: 'Journal' });
  await expect(journal).toBeVisible();
  await expect(journal).toHaveAttribute('aria-modal', 'false');
  await menu(page).getByRole('button', { name: 'Practice' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Practice' })).toBeVisible();
  await expect(journal).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.part-card').first()).toBeVisible();
});

test('a page that is still loading does not take focus back from the menu', async ({ page }) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route(/assets\/overlays-.*\.js/, async (route) => { await held; await route.continue(); });
  await open(page);
  await visit(page, 'Journal');
  await expect(page.getByRole('dialog', { name: 'Journal' })).toBeVisible();
  const practice = menu(page).getByRole('button', { name: 'Practice' });
  await practice.focus();
  release();
  await expect(page.getByRole('dialog', { name: 'Journal' }).locator('textarea').first()).toBeVisible();
  await expect(practice).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Practice' })).toBeVisible();
});

test('a part opens as a dialog that holds focus and covers the menu; Escape closes it', async ({ page }) => {
  await open(page);
  await visit(page, 'Cabinet');
  await page.locator('.part-card').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect(page.locator('.side-nav')).toHaveAttribute('inert', '');
  const box = await page.locator('.sheet').boundingBox();
  expect(Math.abs(box.x + box.width / 2 - 720), 'centred').toBeLessThan(3);
  for (let i = 0; i < 14; i += 1) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.querySelector('[role=dialog]').contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('the wheel lists every part by name, and a name opens its part', async ({ page }) => {
  await open(page);
  await visit(page, 'Cabinet');
  await page.getByRole('button', { name: 'Wheel', exact: true }).click();
  const names = page.getByRole('list', { name: 'Parts on the wheel' }).getByRole('button');
  await expect(names).toHaveCount(15);
  await names.filter({ hasText: 'Captain Critic' }).hover();
  await expect(page.locator('.wheel-sector.near')).toHaveCount(1);
  await names.filter({ hasText: 'Captain Critic' }).click();
  await expect(page.locator('.sheet')).toContainText('Captain Critic');
});

test('an assessment takes the whole window, and leaving it brings the menu back', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /147-item/ }).click();
  await expect(page.locator('.side-nav')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(menu(page)).toBeVisible();
});

test('resizing swaps the menu and the dock without losing the page or what was typed', async ({ page }) => {
  await open(page);
  await visit(page, 'Journal');
  await page.getByLabel('What happened?').fill('A hard call');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.side-nav')).toHaveCount(0);
  await expect(page.getByLabel('What happened?')).toHaveValue('A hard call');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.dock')).toBeVisible();
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(page.locator('.dock')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
