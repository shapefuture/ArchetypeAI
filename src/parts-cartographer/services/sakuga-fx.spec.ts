import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Reaction } from './sakuga-fx';

/* jsdom has no canvas or Path2D: every drawing call is a stub, so this covers which effects run, when they end and what
   they leave behind. How they look is checked in a browser, frame by frame. */
const REACTIONS: Reaction[] = ['tap', 'press', 'choose', 'check', 'uncheck', 'dash', 'fold', 'slam', 'toast', 'quiet',
  'pin', 'arrive', 'saved', 'meet', 'gather', 'gone', 'step', 'dive', 'poke', 'pick'];
const EFFECTS = ['ticks', 'puff', 'ring', 'lines', 'shards', 'slash', 'kira', 'donut', 'burst', 'smearTrail', 'afterimageDash', 'brakeDust',
  'yutaponCubes', 'windSpear', 'capeVortex', 'groundSlamSmoke', 'windRibbon', 'impactRays', 'zSlash', 'starNova', 'smokeRingWisp', 'focusLines'];
const BOX = { x: 100, y: 100, w: 120, h: 48 };
type Pack = Record<string, any>;
const pack = () => (window as unknown as { SakugaFX: Pack }).SakugaFX;
let frames: FrameRequestCallback[] = [];
let clock = 0;
const context = new Proxy({}, { get: () => () => undefined, set: () => true });
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 60 && frames.length; i++) {
    clock += 1000 / 60;
    const due = frames; frames = [];
    for (const callback of due) callback(clock);
  }
};
const stage = (motion: string, reduced = false, comic = 'on') => {
  document.body.innerHTML = `<div class="phone" data-motion="${motion}" data-comic="${comic}" data-theme="light"><button>x</button></div>`;
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  const button = document.querySelector('button')!;
  button.getBoundingClientRect = () => ({ left: 100, top: 100, width: 120, height: 48 }) as DOMRect;
  Object.defineProperties(button, { offsetWidth: { value: 120 }, offsetHeight: { value: 48 } });
  return button;
};
/** Plays one reaction to its end and returns the names of the effects it used, drawn words included. */
const play = async (reaction: Reaction, mode: 'gentle' | 'lively', from?: typeof BOX) => {
  const fx = await import('./sakuga-fx');
  const used: string[] = [];
  for (const name of EFFECTS) vi.spyOn(pack(), name).mockImplementation(() => { used.push(name); });
  vi.spyOn(pack(), 'sfx').mockImplementation(() => { used.push('word'); });
  fx.perform(reaction, BOX, mode, from);
  run(3);
  return used;
};

beforeEach(() => {
  vi.resetModules();
  delete (window as unknown as { SakugaFX?: Pack }).SakugaFX;
  frames = []; clock = 0;
  vi.stubGlobal('Path2D', class { constructor() { return new Proxy({}, { get: () => () => undefined }) as never; } });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  stage('lively');
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.innerHTML = ''; });

describe('the choreography', () => {
  it.each(REACTIONS)('%s: plays in both modes, never draws more than one word, and draws none when gentle', async (reaction) => {
    const gentle = await play(reaction, 'gentle', { ...BOX, x: 10 });
    vi.mocked(pack().sfx).mockRestore();
    for (const name of EFFECTS) vi.mocked(pack()[name]).mockRestore();
    const lively = await play(reaction, 'lively', { ...BOX, x: 10 });
    expect(gentle.length).toBeGreaterThan(0);
    expect(gentle).not.toContain('word');
    expect(lively.length).toBeGreaterThanOrEqual(gentle.length);
    expect(lively.filter((name) => name === 'word').length).toBeLessThanOrEqual(1);
    expect(frames, 'no loop is left running').toHaveLength(0);
  });

  it.each(REACTIONS)('%s: the real effects draw and stop by themselves', async (reaction) => {
    const fx = await import('./sakuga-fx');
    fx.perform(reaction, BOX, 'lively', { ...BOX, y: 400 });
    run(4);
    expect(document.querySelector('canvas.sakuga-fx')?.getAttribute('aria-hidden')).toBe('true');
    expect(frames).toHaveLength(0);
  });

  it('answers about feelings get one soft ring and nothing else, whatever the mode', async () => {
    expect(await play('quiet', 'lively')).toEqual(['ring']);
  });

  it('large line fields are redrawn at most three times a second, so the screen never flashes', async () => {
    const fx = await import('./sakuga-fx');
    const lines = vi.spyOn(pack(), 'focusLines').mockImplementation(() => undefined);
    fx.perform('dive', BOX, 'lively'); fx.perform('gather', BOX, 'lively');
    expect(lines).toHaveBeenCalledTimes(2);
    for (const call of lines.mock.calls) expect((call[2] as { stepHz: number }).stepHz).toBeLessThanOrEqual(3);
  });

  it('a word stays inside the window, wherever the control is', async () => {
    const fx = await import('./sakuga-fx');
    const words = vi.spyOn(pack(), 'sfx').mockImplementation(() => undefined);
    for (const [x, y] of [[0, 0], [window.innerWidth - 120, 0], [0, window.innerHeight - 48], [window.innerWidth - 120, window.innerHeight - 48]]) fx.perform('saved', { ...BOX, x, y }, 'lively');
    for (const [, x, y, { size }] of words.mock.calls as [string, number, number, { size: number }][]) {
      expect(x - size / 2).toBeGreaterThanOrEqual(0); expect(x + size / 2).toBeLessThanOrEqual(window.innerWidth);
      expect(y - size * 0.3).toBeGreaterThanOrEqual(0); expect(y + size * 0.3).toBeLessThanOrEqual(window.innerHeight);
    }
  });
});

describe('squash and stretch', () => {
  it('sinks a little while held, bounces past its shape on release, and leaves no style behind', async () => {
    const button = stage('lively');
    const fx = await import('./sakuga-fx');
    const height = () => Number(button.style.scale.split(' ')[1] || 1);
    fx.squash(button, 'down', 'lively'); run(0.2);
    expect(height()).toBeLessThan(1);
    expect((1 - height()) * 48, 'pixels at each edge while held').toBeLessThan(8);
    fx.squash(button, 'hit', 'lively');
    let low = 1; let high = 1;
    for (let i = 0; i < 40; i++) { run(1 / 60); low = Math.min(low, height()); high = Math.max(high, height()); }
    expect(low).toBeLessThan(0.85); expect(high).toBeGreaterThan(1.04);
    run(4);
    expect(button.getAttribute('style') || '').toBe('');
    expect(frames).toHaveLength(0);
  });
});

describe('asking for a reaction', () => {
  it.each([['still', false, 'on'], ['gentle', true, 'on'], ['lively', true, 'on'], ['lively', false, 'off']])('loads and draws nothing in %s mode with reduced motion %s and comic effects %s', async (motion, reduced, comic) => {
    const button = stage(motion, reduced, comic);
    const { react } = await import('./react-fx');
    react(button, 'pin');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(pack()).toBeUndefined();
  });

  it('plays around the element even if the element is gone once the effects have loaded', async () => {
    const button = stage('gentle');
    const { react } = await import('./react-fx');
    react(button, 'saved');
    button.remove();
    await vi.waitFor(() => expect(document.querySelector('canvas.sakuga-fx')).not.toBeNull());
  });

  it('a dialog or message that follows a big reaction stays quiet', async () => {
    const button = stage('lively');
    const { react, warmEffects } = await import('./react-fx');
    const fx = await warmEffects();
    expect(fx).toBeDefined();
    const slam = vi.spyOn(pack(), 'groundSlamSmoke').mockImplementation(() => undefined);
    react(button, 'saved'); react(button, 'slam');
    expect(slam).not.toHaveBeenCalled();
    clock += 1000;
    react(button, 'slam');
    expect(slam).toHaveBeenCalled();
  });
});
