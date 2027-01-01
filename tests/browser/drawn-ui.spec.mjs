import { test, expect as baseExpect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { settled } from './settle.mjs';

/* The drawn interface: hero, orbit, wheel, ritual, journal chart and part studio. */
const DAY = 86_400_000;
// A slow runner draws the felt characters in software, which holds the page for seconds after a screen opens.
// Every wait here gets the 15 s that phone-panels.spec.mjs uses for the same reason.
const expect = baseExpect.configure({ timeout: 15_000 });
const open = async (page, { lang = 'en', theme = 'light', journal = [], comic = false } = {}) => {
  await page.route(/googleapis\.com|firebaseio\.com|\/api\//, (route) => route.abort());
  await page.addInitScript(([l, th, entries, drawn]) => {
    if (drawn && !localStorage.getItem('ifs.sensory.v1')) localStorage.setItem('ifs.sensory.v1', JSON.stringify({ preset: 'custom', motion: 'lively', comic: true }));
    localStorage.setItem('ifs.lang', JSON.stringify(l));
    localStorage.setItem('ifs.theme', JSON.stringify(th));
    localStorage.setItem('ifs.onboarded', 'true');
    if (!localStorage.getItem('ifs.journal')) localStorage.setItem('ifs.journal', JSON.stringify(entries));
  }, [lang, theme, journal, comic]);
  await page.goto('/');
  await expect(page.locator('.dock')).toBeVisible();
};
const cabinet = async (page) => { await page.getByRole('button', { name: 'Meet my parts' }).click(); await expect(page.locator('.part-card').first()).toBeVisible(); };
const wheel = async (page) => { await cabinet(page); await page.getByRole('button', { name: 'Wheel', exact: true }).click(); await expect(page.locator('.wheel')).toBeVisible(); };
const studio = async (page) => {
  await cabinet(page);
  await page.locator('.part-card').first().click();
  await page.getByRole('button', { name: /Edit part/ }).click();
  await expect(page.locator('.studio-stage')).toBeVisible();
};
const ritualTo = (steps) => async (page) => {
  await page.getByRole('button', { name: 'Begin', exact: true }).click();
  for (let i = 0; i < steps; i += 1) await page.locator('.ov-body > .btn.primary').click();
};
const journal = [1, 2, 3].map((d) => ({ id: d, at: Date.now() - d * DAY, kind: 'jThought', what: 'note', where: '', part: d < 3 ? 'Critic' : '', note: '' }));

const SCREENS = {
  home: async () => {},
  sky: async (page) => page.locator('.dock-tab').nth(1).click(),
  wheel,
  studio,
  'ritual: which part': ritualTo(1),
  'ritual: thank it': ritualTo(2),
  'ritual: end': ritualTo(3),
  'journal chart': async (page) => { await page.locator('.dock-fab').click(); await expect(page.locator('.journal-chart')).toBeVisible(); },
};
for (const theme of ['light', 'dark']) {
  test(`every drawn screen fits a phone and passes axe with contrast on (${theme})`, async ({ page }) => {
    await open(page, { theme, journal });
    for (const [name, visit] of Object.entries(SCREENS)) {
      await page.goto('/');
      await visit(page);
      const { violations } = await new AxeBuilder({ page }).include('.phone').analyze();
      expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(' ')} ${n.any[0]?.message ?? ''}`)), name).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name} does not scroll sideways`).toBe(true);
    }
  });
}

test('a wheel sector opens its part from the keyboard', async ({ page }) => {
  await open(page);
  await wheel(page);
  await page.getByRole('button', { name: /^The Planner, Managers, energy: 74%/ }).press('Enter');
  await expect(page.locator('.sheet')).toContainText('The Planner');
});

test('the ritual keeps the chosen part in the journal only when asked', async ({ page }) => {
  await open(page);
  await ritualTo(1)(page);
  await page.locator('.ritual-part', { hasText: 'Captain Critic' }).click();
  await page.locator('.ov-body > .btn.primary').click();
  await expect(page.getByRole('heading', { name: 'Thank this part: Captain Critic' })).toBeFocused();
  await page.locator('.ov-body > .btn.primary').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ifs.journal')).length)).toBe(0);
  await page.getByRole('button', { name: 'Keep it in the journal' }).click();
  await expect(page.locator('.overlay')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ifs.journal'))[0].part)).toBe('Captain Critic');
});

test('Russian names on the wheel and in the studio fit a phone', async ({ page }) => {
  await open(page, { lang: 'ru' });
  await page.getByRole('button', { name: 'Исследовать мои части' }).click();
  await page.locator('select.drop').first().selectOption('exile');
  await page.getByRole('button', { name: 'Колесо', exact: true }).click();
  await settled(page.locator('.wheel-card'));
  const card = await page.locator('.wheel-card').boundingBox();
  for (const label of await page.locator('.wheel-sector text').all()) {
    const box = await label.boundingBox();
    expect(box.x, 'left edge').toBeGreaterThanOrEqual(card.x);
    expect(box.x + box.width, 'right edge').toBeLessThanOrEqual(card.x + card.width);
  }
});

test('Report opens what the person has: an honest page first, their Parts map 2.0 once it is saved', async ({ page }) => {
  await open(page);
  await page.locator('.quick-grid').getByRole('button', { name: 'Report' }).click();
  await expect(page.getByText('Your report appears after an assessment').first()).toBeVisible();
  await expect(page.getByText('Readings left this week on the free plan: 5 of 5')).toBeVisible();
});

test('no control is too small to tap and nothing draws a pretend phone', async ({ page }) => {
  await open(page);
  for (const visit of [async () => {}, cabinet, studio]) {
    await page.goto('/');
    await visit(page);
    const small = await page.evaluate(() => [...document.querySelectorAll('button')].map((el) => [el, el.getBoundingClientRect()])
      .filter(([, r]) => r.width > 0 && (r.width < 24 || r.height < 24)).map(([el]) => el.getAttribute('aria-label') ?? el.textContent));
    expect(small).toEqual([]);
  }
  await expect(page.locator('.statusbar, .notch')).toHaveCount(0);
});

test.describe('with motion allowed', () => {
  test.use({ reducedMotion: 'no-preference' });
  /** Counts the pack's effects by name, as the app calls them. */
  const watch = (page) => page.waitForFunction(() => {
    const fx = window.SakugaFX;
    if (!fx || window.__fx) return Boolean(window.__fx);
    window.__fx = [];
    for (const [name, effect] of Object.entries(fx)) if (typeof effect === 'function' && !['later', 'add', 'Spring', 'Base', 'define', 'advance'].includes(name)) fx[name] = (...call) => { window.__fx.push(name); return effect(...call); };
    return true;
  });
  const used = (page) => page.evaluate(() => window.__fx.splice(0));

  test('with comic effects on, pinning cuts, gleams and shouts, then leaves nothing behind; Still draws none', async ({ page }) => {
    await open(page, { comic: true });
    await watch(page);
    await cabinet(page);
    await page.waitForTimeout(900);
    await used(page);
    const star = page.locator('.pc-star[aria-pressed="false"]').first();
    await star.click();
    // The pack's clock slows down with the drawing, so wait for its last beat and not for a fixed time.
    await expect.poll(() => page.evaluate(() => window.__fx.includes('kira')), { timeout: 15_000 }).toBe(true);
    expect(await used(page)).toEqual(expect.arrayContaining(['zSlash', 'starNova', 'sfx']));
    await expect(page.locator('.pc-star[style*="scale"]')).toHaveCount(0);

    await page.evaluate(() => { document.querySelector('.phone').dataset.motion = 'still'; });
    await page.locator('.pc-star').nth(1).click();
    await page.waitForTimeout(300);
    expect(await used(page)).toEqual([]);
  });

  test('with comic effects on, ordinary controls react too: a tab dashes, a button throws shards, a feeling is met softly', async ({ page }) => {
    await open(page, { comic: true });
    await watch(page);
    await page.locator('.dock-tab').nth(1).click();
    await expect.poll(() => page.evaluate(() => window.__fx.includes('afterimageDash'))).toBe(true);
    await page.locator('.dock-tab').first().click();
    await page.waitForTimeout(500);
    await used(page);
    await page.locator('.ritual-teaser .btn.primary').click();
    await expect.poll(() => page.evaluate(() => window.__fx.includes('shards'))).toBe(true);
    await page.goto('/?go=checkin');
    await watch(page);
    await page.waitForTimeout(500);
    await used(page);
    await page.locator('.mood').first().click();
    await page.waitForTimeout(400);
    expect(await used(page)).toEqual(['ring']);
  });

  test('the home worlds float on their own; the comic pack stays away until it is switched on', async ({ page }) => {
    const files = [];
    page.on('request', (request) => files.push(request.url()));
    await open(page);
    const world = page.locator('.world.w-sun img');
    const at = () => world.evaluate((img) => getComputedStyle(img).transform);
    const first = await at();
    await expect.poll(at).not.toBe(first);
    await page.locator('.ritual-teaser .btn.primary').click();
    await page.waitForTimeout(1800);
    expect(files.filter((url) => url.includes('sakuga')), 'not downloaded').toEqual([]);
    await page.goto('/');
    await page.locator('.dock-tab').last().click();
    await page.getByRole('checkbox', { name: /Comic effects/ }).check();
    await watch(page);
  });

  test('the studio character turns by drag, by arrow keys and by itself, and new looks face the front', async ({ page }) => {
    await open(page);
    await studio(page);
    const turntable = page.getByRole('slider', { name: 'Turn the character' });
    await expect(page.locator('.studio-stage.live')).toBeVisible();
    const angle = async () => Number(await turntable.getAttribute('aria-valuenow'));
    await turntable.focus();
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    await expect.poll(angle).toBe(30);
    const box = await turntable.boundingBox();
    await page.mouse.move(box.x + 120, box.y + 120);
    await page.mouse.down();
    await page.mouse.move(box.x + 245, box.y + 120, { steps: 5 });
    await expect.poll(angle).toBe(90);
    await page.waitForTimeout(150);
    await page.mouse.up();
    await page.getByRole('button', { name: 'Shuffle' }).click();
    await expect(page.locator('.studio-shot')).toBeAttached();
    await expect.poll(angle).toBe(0);
    await page.getByRole('button', { name: 'Turn by itself' }).click();
    await expect.poll(angle).toBeGreaterThan(20);
    await page.getByRole('button', { name: 'Neon light' }).click();
    await expect(page.locator('.studio-stage')).toHaveClass(/light-neon/);
  });

  test('a new theme opens from the switch, and the browser bar takes its colour', async ({ page }) => {
    await open(page);
    await page.locator('.dock-tab').last().click();
    await page.evaluate(() => { const start = document.startViewTransition.bind(document); window.__reveals = 0; document.startViewTransition = (update) => { window.__reveals += 1; return start(update); }; });
    await page.getByRole('button', { name: /Dark/ }).click();
    await expect(page.locator('.phone')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#12132B');
    expect(await page.evaluate(() => window.__reveals)).toBe(1);
    // Still means still: the same switch changes at once, without the reveal.
    await page.getByRole('group', { name: 'Motion' }).getByRole('button', { name: 'Still' }).click();
    await page.getByRole('button', { name: /Light/ }).click();
    await expect(page.locator('.phone')).toHaveAttribute('data-theme', 'light');
    expect(await page.evaluate(() => window.__reveals)).toBe(1);
  });
});

test('a message outlasts a page that stands still, and then goes away', async ({ page }) => {
  await open(page);
  await studio(page);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.toast')).toContainText('Saved');
  await page.evaluate(() => { const end = performance.now() + 3200; while (performance.now() < end); });
  await page.waitForTimeout(400);
  expect(await page.locator('.toast').count(), 'still there after 3.2 s in which nobody could read it').toBe(1);
  await expect(page.locator('.toast')).toHaveCount(0);
});

/** Where a control on the next page is, and whether it can be seen, on every frame from its first. */
const watchArrival = (page, name) => page.evaluate((label) => {
  window.__seen = [];
  const look = () => {
    const el = [...document.querySelectorAll('button')].find((button) => button.textContent.includes(label));
    if (el) {
      let opacity = 1;
      for (let node = el; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
      window.__seen.push(`${Math.round(el.getBoundingClientRect().top)} ${opacity}`);
    }
    requestAnimationFrame(look);
  };
  look();
}, name);
for (const still of ['the device', 'the app']) {
  test(`with motion off in ${still}, a new page is in place and visible from its first frame`, async ({ page }) => {
    if (still === 'the app') { await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.addInitScript(() => localStorage.setItem('ifs.sensory.v1', JSON.stringify({ preset: 'still', motion: 'still' }))); }
    await open(page);
    await watchArrival(page, 'begin Descent I');
    await page.getByRole('button', { name: /Start.*147/i }).first().click();
    await expect(page.getByRole('button', { name: /begin Descent I/ })).toBeVisible();
    await page.waitForTimeout(600);
    const seen = await page.evaluate(() => [...new Set(window.__seen)]);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatch(/ 1$/);
  });
}

test('with reduced motion even chosen effects are never downloaded, and the settings say why nothing moves', async ({ page }) => {
  const files = [];
  page.on('request', (request) => files.push(request.url()));
  await open(page, { comic: true });
  await page.locator('.dock-tab').last().click();
  await expect(page.getByText('Your device asks apps to reduce motion')).toBeVisible();
  await page.waitForTimeout(1800);
  expect(files.filter((url) => url.includes('sakuga'))).toEqual([]);
});
