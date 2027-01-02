import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { advance, atRest, lab } from '../alive/clock';
import { paint } from './studio';
import { LiveWorld } from './live';
import { worldOf } from './who';

vi.mock('./studio', async (original) => ({ ...(await original<typeof import('./studio')>()), paint: vi.fn(), isWeak: () => false }));
const run = (seconds: number) => { for (let i = 0; i < seconds * 60; i += 1) advance(1 / 60); };
const frame = () => new Promise((resolve) => { requestAnimationFrame(() => resolve(null)); });
let live: LiveWorld; let canvas: HTMLCanvasElement;
/** What was last drawn: the numbers the character was given. */
const drawn = () => { const being = vi.mocked(paint).mock.calls.at(-1)![1][0] as unknown as { uniforms: Record<string, { value: number }> }; return (name: string) => being.uniforms[name].value; };
const make = (id: string, motion = 'lively') => {
  document.body.innerHTML = `<div class="phone" data-motion="${motion}"><canvas></canvas></div>`; canvas = document.querySelector('canvas')!;
  Object.defineProperties(canvas, { clientWidth: { value: 300 }, clientHeight: { value: 240 } }); live = new LiveWorld(canvas, worldOf({ id }), 0.5);
};
beforeEach(() => { vi.stubGlobal('matchMedia', () => ({ matches: false })); lab.pause(true); vi.mocked(paint).mockClear(); });
afterEach(async () => { live.dispose(); run(1); await frame(); vi.unstubAllGlobals(); });

describe('a character that is here now', () => {
  it('goes from one face to another and comes to rest', async () => {
    make('inner_critic');
    const before = drawn()('f_mK');
    live.show('happy'); run(0.05); await frame();
    const between = drawn()('f_mK');
    expect(between).toBeGreaterThan(before); expect(between).toBeLessThan(0.78);
    run(4); await frame();
    expect(drawn()('f_mK')).toBeCloseTo(0.78); expect(drawn()('f_hug')).toBe(1);
    expect(atRest()).toBe(true);
  });
  it('changes at once, without moving, when nothing may move', async () => {
    make('inner_critic', 'still');
    live.show('happy'); run(0.02); await frame();
    expect(drawn()('f_hug')).toBe(1);
    expect(atRest()).toBe(true);
  });
  it('lets its blanket down when it is held, and hides deeper when it is startled', async () => {
    make('ashamed'); const own = worldOf({ id: 'ashamed' }).open;
    live.hold(true); run(4); await frame(); expect(drawn()('open')).toBeCloseTo(own + 0.34);
    live.hold(false); live.show('startled'); run(4); await frame(); expect(drawn()('open')).toBeLessThan(own);
  });
  it('is joined by the one it protects', async () => {
    make('inner_critic'); live.keep(worldOf({ id: 'ashamed' })); run(4); await frame();
    expect(vi.mocked(paint).mock.calls.at(-1)![1]).toHaveLength(2);
    live.keep(null); run(4); await frame();
    expect(vi.mocked(paint).mock.calls.at(-1)![1]).toHaveLength(1);
  });
  it('draws once a frame, however often the clock steps', async () => {
    make('inner_critic'); await frame(); vi.mocked(paint).mockClear();
    live.show('bright'); run(1); await frame();
    expect(vi.mocked(paint).mock.calls.filter((call) => !call[3])).toHaveLength(1);
  });
  it('is exposed again and again once it rests, and any movement ends that', async () => {
    const turns = () => vi.mocked(paint).mock.calls.filter((call) => call[3]).length;
    make('inner_critic'); for (let i = 0; i < 40; i += 1) await frame();
    expect(turns()).toBe(64); expect(canvas.dataset.settled).toBe('true');
    live.show('happy'); expect(canvas.dataset.settled, 'the old picture stays until the first new one').toBe('true');
    run(0.05); await frame(); expect(canvas.dataset.settled).toBeUndefined();
    vi.mocked(paint).mockClear(); await frame(); await frame(); expect(turns(), 'not while it moves').toBe(0);
  });
  it('stops when it has left the page', async () => { make('rebel'); live.show('bright'); canvas.remove(); run(0.1); expect(atRest()).toBe(true); });
});
