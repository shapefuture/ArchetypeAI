import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Reaction } from './sakuga-fx';

/* jsdom has no canvas or Path2D: every drawing call is a stub, so this covers which effects run, when they end and what
   they leave behind. How they look is checked in a browser. */
const REACTIONS: Reaction[] = ['pin', 'arrive', 'saved', 'meet', 'gather', 'gone', 'step', 'dive'];
const BOX = { x: 100, y: 100, w: 120, h: 48 };
let frames: FrameRequestCallback[] = [];
let clock = 0;
const context = new Proxy({}, { get: () => () => undefined, set: () => true });
const layer = () => document.querySelector('canvas.fx-layer');
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 60 && frames.length; i++) {
    clock += 1000 / 60;
    const due = frames; frames = [];
    for (const callback of due) callback(clock);
  }
};
const setMotion = (motion: string, reduced = false) => {
  document.body.innerHTML = `<div class="phone" data-motion="${motion}"><button>x</button></div>`;
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  const button = document.querySelector('button')!;
  button.getBoundingClientRect = () => ({ left: 100, top: 100, width: 120, height: 48 }) as DOMRect;
  return button;
};

beforeEach(() => {
  vi.resetModules();
  frames = []; clock = 0;
  vi.stubGlobal('Path2D', class { constructor() { return new Proxy({}, { get: () => () => undefined }) as never; } });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.innerHTML = ''; });

describe('drawn reactions', () => {
  it.each(REACTIONS)('%s: stays small when gentle, adds effects when lively, and removes its layer when done', async (reaction) => {
    const fx = await import('./sakuga-fx');
    fx.perform(reaction, BOX, 'gentle');
    const gentle = fx.liveEffects();
    expect(gentle).toBeGreaterThan(0);
    expect(gentle).toBeLessThanOrEqual(3);
    expect(layer()?.getAttribute('aria-hidden')).toBe('true');
    run(3);
    expect(fx.liveEffects()).toBe(0);
    expect(layer()).toBeNull();
    expect(frames, 'no loop is left running').toHaveLength(0);

    fx.perform(reaction, BOX, 'lively');
    expect(fx.liveEffects()).toBeGreaterThan(gentle);
    run(3);
    expect(layer()).toBeNull();
  });

  it('draws nothing where a canvas has no context', async () => {
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);
    const fx = await import('./sakuga-fx');
    fx.perform('pin', BOX, 'lively');
    expect(fx.liveEffects()).toBe(0);
    expect(frames).toHaveLength(0);
  });
});

describe('asking for a reaction', () => {
  it.each([['still', false], ['gentle', true], ['lively', true]])('draws nothing in %s mode with reduced motion %s', async (motion, reduced) => {
    const button = setMotion(motion, reduced);
    const { react } = await import('./react-fx');
    react(button, 'pin');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(layer()).toBeNull();
  });

  it('plays around the element even if the element is gone once the effects have loaded', async () => {
    const button = setMotion('gentle');
    const { react } = await import('./react-fx');
    react(button, 'saved');
    button.remove();
    await vi.waitFor(() => expect(layer()).not.toBeNull());
  });

  it('ignores a missing element and one that has no size', async () => {
    const button = setMotion('lively');
    button.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 }) as DOMRect;
    const { react } = await import('./react-fx');
    react(null, 'pin'); react(button, 'pin');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(layer()).toBeNull();
  });
});
