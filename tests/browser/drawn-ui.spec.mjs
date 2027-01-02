import { test, expect as baseExpect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { settled } from './settle.mjs';

/* The drawn interface: hero, orbit, wheel, ritual, journal chart and part studio. */
const DAY = 86_400_000;
// A slow runner draws the characters in software, which holds the page for seconds after a screen opens.
// Every wait here gets the 15 s that phone-panels.spec.mjs uses for the same reason.
const expect = baseExpect.configure({ timeout: 15_000 });
const open = async (page, { lang = 'en', theme = 'light', journal = [] } = {}) => {
  await page.route(/googleapis\.com|firebaseio\.com|\/api\//, (route) => route.abort());
  await page.addInitScript(([l, th, entries]) => {
    localStorage.setItem('ifs.lang', JSON.stringify(l));
    localStorage.setItem('ifs.theme', JSON.stringify(th));
    localStorage.setItem('ifs.onboarded', 'true');
    if (!localStorage.getItem('ifs.journal')) localStorage.setItem('ifs.journal', JSON.stringify(entries));
  }, [lang, theme, journal]);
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
for (const theme of ['light', 'dark']) for (const [name, visit] of Object.entries(SCREENS)) {
  test(`a drawn screen fits a phone and passes axe with contrast on: ${name} (${theme})`, async ({ page }) => {
    await open(page, { theme, journal });
    await visit(page);
    const { violations } = await new AxeBuilder({ page }).include('.phone').analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(' ')} ${n.any[0]?.message ?? ''}`))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'it does not scroll sideways').toBe(true);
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
  const sheet = async (page, name = 'Captain Critic') => {
    await cabinet(page);
    await page.locator('.part-card', { hasText: name }).click();
    await expect(page.locator('.alive-view[data-drawn="true"]')).toBeVisible({ timeout: 40_000 });
    await settled(page.locator('.sheet'));
  };
  const puppet = (page) => page.locator('.alive');
  const line = (page) => page.locator('.alive-line');
  const centre = async (page) => { const box = await page.locator('.alive-card').boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
  /** Everything has ended: nothing moves or waits, the marks' layer has left the page, and the body stands as it was. */
  const atRest = async (page) => {
    await page.mouse.move(2, 2); // it leans towards a pointer that stays over it
    // All of it is read in the moment it rests: a little later the page may already live by itself again (alive/director.ts).
    const rest = await page.waitForFunction(() => window.__alive.atRest() && { marks: document.querySelectorAll('.alive-layer').length, act: document.querySelector('.alive').dataset.act, transform: document.querySelector('.alive-card').style.transform }, null, { timeout: 30_000 });
    expect(await rest.jsonValue()).toEqual({ marks: 0, act: 'rest', transform: '' });
  };

  test('a part answers a tap with its own act, lands and comes to rest; three taps are three different answers', async ({ page }) => {
    await open(page);
    await sheet(page);
    await atRest(page);
    const landed = async () => Number(await puppet(page).getAttribute('data-landed') ?? 0);
    const before = await landed();
    await page.locator('.alive-card').click();
    await expect(line(page)).toHaveText('Oh! You… noticed me?');
    await expect(page.locator('.alive-layer')).toHaveCount(1);
    await expect(line(page)).toHaveText('I mean no harm. I am just very afraid for you.');
    await expect.poll(landed).toBe(before + 1);
    await atRest(page);
    // The third in a row brings a friend. The clock is stepped by hand, so a slow computer gets the same three taps.
    await page.evaluate(() => { window.__alive.pause(true); for (let n = 0; n < 800; n += 1) window.__alive.advance(1 / 100); });
    const acts = [];
    for (let i = 0; i < 3; i += 1) {
      await page.locator('.alive-card').click();
      acts.push(await page.evaluate(() => { for (let n = 0; n < 130; n += 1) window.__alive.advance(1 / 120); return document.querySelector('.alive').dataset.act; }));
    }
    expect(acts).toEqual(['act', 'overdo', 'guest']);
    await expect(page.locator('.alive-guest')).toBeVisible();
    await page.evaluate(() => window.__alive.pause(false));
    await expect(page.locator('.alive-guest')).toBeHidden();
    await atRest(page);
  });

  test('a hold is a hug in the middle of anything, from the keyboard too, and losing the hand ends it', async ({ page }) => {
    await open(page);
    await sheet(page);
    const [x, y] = await centre(page);
    await page.mouse.click(x, y);
    await page.mouse.down(); // the act has only begun: the hand wins
    await expect(puppet(page)).toHaveAttribute('data-act', /hug/);
    await expect(line(page)).toHaveText('May I stay like this? It… really helps.');
    await page.mouse.up();
    await atRest(page);
    await expect(line(page), 'the act that was cut short says nothing more').toHaveText('May I stay like this? It… really helps.');
    await page.locator('.alive-card').focus();
    await page.keyboard.down('Enter');
    await expect(puppet(page)).toHaveAttribute('data-act', /hug/);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.up('Enter');
    await atRest(page);
  });

  test('a pull stretches, springs back and is not taken for a tap', async ({ page }) => {
    await open(page);
    await sheet(page, 'The Planner');
    await atRest(page);
    const [x, y] = await centre(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 90, y - 20, { steps: 4 });
    await expect(puppet(page)).toHaveAttribute('data-act', 'pull');
    await expect.poll(async () => (await centre(page))[0]).toBeGreaterThan(x + 15);
    await page.mouse.up();
    await page.mouse.move(2, 2);
    await atRest(page);
    await expect(line(page)).toHaveText('Hey! I spring back.');
  });

  test('Gentle answers without marks or life of its own, Still without motion, and both keep the words', async ({ page }) => {
    await open(page);
    await sheet(page);
    const tap = async (mode) => {
      await atRest(page);
      await page.evaluate((next) => { document.querySelector('.phone').dataset.motion = next; window.__alive.pause(true); }, mode);
      await page.locator('.alive-card').focus();
      await page.keyboard.press('Enter');
      const seen = await page.evaluate(() => { let moved = false; for (let n = 0; n < 60; n += 1) { window.__alive.advance(1 / 120); moved ||= document.querySelector('.alive-card').style.transform !== ''; } return { moved, marks: document.querySelectorAll('.alive-layer').length, alone: window.__alive.once() }; });
      await page.evaluate(() => window.__alive.pause(false));
      return seen;
    };
    expect(await tap('gentle')).toEqual({ moved: true, marks: 0, alone: false });
    await expect(line(page)).not.toHaveText(/Tap me/);
    await page.waitForTimeout(200);
    expect(await tap('still')).toEqual({ moved: false, marks: 0, alone: false });
    await expect(line(page)).toHaveText('Thank you for being near. It is so much calmer this way.');
  });

  test('the home page rests, nothing in it loops, and now and then one thing lives for a moment', async ({ page }) => {
    await open(page);
    await expect.poll(() => page.evaluate(() => window.__alive.atRest())).toBe(true);
    await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.effect.getComputedTiming().iterations === Infinity).length)).toBe(0);
    await page.evaluate(() => { window.moving = () => [...document.querySelectorAll('.world > span, .sun, .alive-face')].filter((el) => el.style.translate || el.style.scale || ['shut'].includes(el.dataset.mood)).length; });
    const moving = () => page.evaluate(() => window.moving());
    // Asked in the moment it rests with nothing out of its place. The page also lives by itself, first after 3.2 s, and then there
    // is nothing to ask for; and the sun's eyes open in the page a moment after the clock has stopped, because React draws them.
    const sign = await page.waitForFunction(() => window.__alive.atRest() && window.moving() === 0 && { lived: window.__alive.once() });
    expect(await sign.jsonValue()).toEqual({ lived: true });
    await expect.poll(moving).toBeLessThanOrEqual(1);
    await expect.poll(() => page.evaluate(() => window.__alive.atRest())).toBe(true);
    await expect.poll(moving).toBe(0);
  });

  test('a find is kept after the first time, can be played again, and is not promised before', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00')); // at night the sun sleeps, and five taps are another find
    await open(page);
    await expect(page.locator('.ritual-teaser')).toBeVisible();
    await expect(page.locator('.finds')).toHaveCount(0);
    for (let i = 0; i < 5; i += 1) await page.locator('.sun').click();
    await expect(page.locator('.find')).toHaveText(['The sun turned a somersault']);
    await expect(page.locator('.toast')).toContainText('Found: The sun turned a somersault');
    await page.reload();
    await page.locator('.find').click();
    await expect(page.locator('.find')).toHaveCount(1);
  });

  test('sound waits until it is asked for', async ({ page }) => {
    await page.addInitScript(() => { const Real = window.AudioContext; window.__audio = 0; window.AudioContext = class extends Real { constructor(...rest) { super(...rest); window.__audio += 1; } }; });
    await open(page);
    await page.locator('.sun').click();
    await page.locator('.ritual-teaser li').first().click();
    expect(await page.evaluate(() => window.__audio)).toBe(0);
    await page.locator('.dock-tab').last().click();
    await page.getByRole('checkbox', { name: /sound/i }).first().check();
    await page.locator('.dock-tab').first().click();
    await page.locator('.sun').click();
    expect(await page.evaluate(() => window.__audio)).toBe(1);
  });

  /** The picture on the stage as a few numbers, so that two looks can be told apart. */
  const portrait = (page) => page.locator('.alive-view').evaluate(async (canvas) => {
    while (canvas.dataset.settled !== 'true') await new Promise(requestAnimationFrame); // at rest it is drawn finer and finer, and then it is done
    const small = document.createElement('canvas'); small.width = 24; small.height = 20; const g = small.getContext('2d'); g.drawImage(canvas, 0, 0, 24, 20); return [...g.getImageData(0, 0, 24, 20).data]; });
  const apart = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;

  test('in the editor the character changes at once into what is chosen, undo brings it back, and it is saved for the card', async ({ page }) => {
    const broken = []; // a body whose shader does not compile is simply not there, and nothing else says so
    page.on('console', (message) => { if (/WebGLProgram|shader/i.test(message.text())) broken.push(message.text()); });
    await open(page);
    await studio(page);
    await expect(page.locator('.alive-view[data-drawn="true"]')).toBeVisible({ timeout: 40_000 });
    await atRest(page);
    const first = await portrait(page);
    await page.getByRole('button', { name: 'Shuffle' }).click();
    await atRest(page);
    expect(apart(first, await portrait(page)), 'another character').toBeGreaterThan(4);
    await page.getByRole('button', { name: 'Undo' }).click();
    await atRest(page);
    expect(apart(first, await portrait(page)), 'the same as before').toBeLessThan(1.5);
    await page.getByRole('tab', { name: 'Things' }).click();
    await page.getByRole('button', { name: 'Crown' }).click();
    await page.getByRole('tab', { name: 'Character' }).click();
    await expect(page.locator('.try img')).toHaveCount(13, { timeout: 60_000 });
    await page.getByRole('button', { name: 'Brave' }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    const world = await page.evaluate(() => JSON.parse(localStorage.getItem('ifs.parts')).find((part) => part.id === 'seed-planner').traits.world);
    expect(world).toMatchObject({ kind: 'planet', head: 'crown', mood: 'brave', extras: ['ring', 'glasses'] });
    expect(broken).toEqual([]);
  });

  test('the character stays in view while the last of its things is chosen, on a phone and on a wide screen', async ({ page }) => {
    for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page);
      await page.setViewportSize(size);
      await studio(page);
      await page.getByRole('tab', { name: 'Things' }).click();
      const last = page.locator('.try').last();
      await last.scrollIntoViewIfNeeded();
      await last.click();
      await expect(last).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.studio-stage .alive-card'), `${size.width} px`).toBeInViewport({ ratio: 0.95 });
      const [stage, choice] = [await page.locator('.studio-stage').boundingBox(), await last.boundingBox()];
      expect(choice.y >= stage.y + stage.height || choice.x >= stage.x + stage.width, `${size.width} px: the choice is not under the character`).toBe(true);
      await page.getByRole('tab', { name: 'Colour' }).click();
      await expect(page.locator('.swatch').first(), `${size.width} px: another group starts from its beginning`).toBeInViewport({ ratio: 0.95 });
      await expect(page.getByRole('tab', { name: 'Colour' })).toBeInViewport({ ratio: 0.95 });
    }
  });

  test('nothing jumps when the pictures come: a card that waits for one is as tall as a card that has it', async ({ page }) => {
    await open(page);
    await studio(page);
    await expect(page.locator('.try img').first()).toBeVisible({ timeout: 40_000 });
    const [filled, waiting] = await page.locator('.try', { has: page.locator('img') }).first().evaluate((card) => {
      const img = card.querySelector('img'); const tall = () => card.getBoundingClientRect().height; const before = tall();
      img.replaceWith(Object.assign(document.createElement('span'), { className: 'character-wait' }));
      return [before, tall()];
    });
    expect(waiting).toBeCloseTo(filled, 1);
  });

  test('the one a part protects goes round it like a moon, and the part says who that is', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ifs.links', JSON.stringify([{ id: 'one', from: 'seed-critic', to: 'seed-hidden', kind: 'protects', note: '', source: 'user', createdAt: new Date().toISOString() }])));
    await open(page);
    await sheet(page);
    await expect(puppet(page)).toHaveAttribute('data-keeps', 'seed-hidden');
    await page.getByText('Why does it look like this?').click();
    await expect(page.locator('.why-looks')).toContainText('“The Hidden Kid”');
    await expect(page.locator('.why-looks')).toContainText('Its light is its energy: 81% now.');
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

test('on the 3D map everybody is there, and a tap opens the one that was touched', async ({ page }) => {
  await open(page);
  await page.goto('/?go=universe');
  const map = page.locator('canvas[data-characters]');
  await page.locator('.overlay, .ov').filter({ hasText: 'How this sky works' }).getByRole('button', { name: 'Close' }).first().click(); // it opens by itself on a first visit, with a cross above and a button below
  await expect(page.getByText('How this sky works')).toHaveCount(0);
  await expect(map).toHaveAttribute('data-characters', '15', { timeout: 60_000 });
  const box = await map.boundingBox();
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.433); // the sun
  await expect(page.locator('.sheet')).toContainText('Self-Energy');
  await expect(page.locator('.sheet .alive')).toBeVisible();
});

test('with a graphics chip every shader of the full fur compiles, and the pictures are made from it', async ({ page }) => {
  const broken = [];
  page.on('console', (message) => { if (/WebGLProgram|shader/i.test(message.text())) broken.push(message.text()); });
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype; const { getParameter, linkProgram } = gl; window.linked = 0; window.hairs = 0;
    gl.getParameter = function (name) { return name === 37446 ? 'A graphics chip' : getParameter.call(this, name); };
    gl.linkProgram = function (program) { window.linked += 1; return linkProgram.call(this, program); };
    // There is no chip here, and software would take minutes over the hairs. They are counted, not coloured in.
    gl.drawElementsInstanced = function (mode, count, type, offset, instances) { window.hairs = Math.max(window.hairs, instances); };
    gl.drawElements = () => {}; gl.drawArrays = () => {};
  });
  await open(page);
  await cabinet(page);
  await expect(page.locator('.part-card img')).toHaveCount(15, { timeout: 60_000 });
  expect(await page.evaluate(() => window.hairs), 'separate hairs, by the thousand').toBeGreaterThan(5000);
  expect(await page.evaluate(() => window.linked)).toBeGreaterThanOrEqual(6); // body, hair, things, what grows on them, exposing, printing
  expect(broken).toEqual([]);
});

test('the cards\' pictures are made once, and are there at once on the next visit', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext; window.surfaces = 0;
    HTMLCanvasElement.prototype.getContext = function getContext(type, ...rest) { if (/webgl/.test(type)) window.surfaces += 1; return real.call(this, type, ...rest); };
  });
  await open(page);
  await cabinet(page);
  const pictures = page.locator('.part-card img');
  await expect(pictures).toHaveCount(15, { timeout: 60_000 });
  const before = await pictures.evaluateAll((images) => images.map((image) => image.src));
  expect(await page.evaluate(() => window.surfaces)).toBeGreaterThan(0);
  await page.reload();
  await cabinet(page);
  await expect(pictures).toHaveCount(15);
  expect(await pictures.evaluateAll((images) => images.map((image) => image.src))).toEqual(before);
  expect(await page.evaluate(() => window.surfaces), 'nothing was drawn again').toBe(0);
});

test('when the phone takes the 3D surface away, the cards still get their characters', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext; window.surfaces = [];
    HTMLCanvasElement.prototype.getContext = function getContext(type, ...rest) { const context = real.call(this, type, ...rest); if (context && /webgl/.test(type) && !window.surfaces.includes(context)) window.surfaces.push(context); return context; };
  });
  await open(page);
  await page.locator('.hero .btn.primary').click();
  const pictures = page.locator('.part-card img');
  await expect.poll(() => pictures.count(), { timeout: 60_000 }).toBeGreaterThan(1);
  await page.evaluate(() => window.surfaces.at(-1).getExtension('WEBGL_lose_context').loseContext());
  await expect(pictures).toHaveCount(15, { timeout: 60_000 });
  const empty = await pictures.evaluateAll((images) => images.filter((image) => { const g = Object.assign(document.createElement('canvas'), { width: 30, height: 30 }).getContext('2d'); g.drawImage(image, 0, 0, 30, 30); return !g.getImageData(0, 0, 30, 30).data.some(Boolean); }).length);
  expect(empty).toBe(0);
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

test('with reduced motion a part still answers in words, nothing is drawn, and the settings say why nothing moves', async ({ page }) => {
  await open(page);
  await cabinet(page);
  await page.locator('.part-card', { hasText: 'The Planner' }).click();
  await page.locator('.alive-card').click();
  await expect(page.locator('.alive-line')).toHaveText('Ticked off. What is next in the plan?');
  await expect(page.locator('.alive-layer')).toHaveCount(0);
  expect(await page.locator('.alive-card').evaluate((el) => el.style.transform)).toBe('');
  await page.goto('/');
  await page.locator('.dock-tab').last().click();
  await expect(page.getByText('Your device asks apps to reduce motion')).toBeVisible();
});
