import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { add, advance, atRest, clearMarks, clockNow, each, lab, later, Spring } from './clock';

const page = (motion: string) => { document.body.innerHTML = `<div class="phone" data-motion="${motion}"></div>`; };
const run = (seconds: number) => { for (let i = 0; i < seconds * 60; i += 1) advance(1 / 60); };
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); vi.stubGlobal('matchMedia', () => ({ matches: false })); lab.pause(true); page('lively'); });
afterEach(() => { run(5); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('the clock', () => {
  it('runs what is due once, in order, and not what was cancelled', () => {
    const seen: string[] = [];
    later(200, () => seen.push('second'));
    later(100, () => seen.push('first'));
    later(150, () => seen.push('cancelled'))();
    run(0.5);
    expect(seen).toEqual(['first', 'second']);
    expect(atRest()).toBe(true);
  });
  it('counts the time that went by at rest, so that an old touch is not taken for a recent one', async () => {
    await new Promise((resolve) => { setTimeout(resolve, 60); }); // the last frame of the test before
    lab.pause(false);
    const wall = vi.spyOn(performance, 'now').mockReturnValue(performance.now());
    const touched = clockNow();
    wall.mockReturnValue(performance.now() + 60_000);
    expect(clockNow() - touched).toBeCloseTo(60);
    lab.pause(true);
  });
  it('ends every step that says it has ended', () => {
    let left = 3;
    each(() => (left -= 1) > 0);
    expect(atRest()).toBe(false);
    run(0.2);
    expect(left).toBe(0);
    expect(atRest()).toBe(true);
  });
  it('draws marks only in Lively, never when the device asks for less motion', () => {
    for (const mode of ['still', 'gentle']) { page(mode); add(1, () => undefined); expect(document.querySelector('.alive-layer')).toBeNull(); }
    page('lively');
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    add(1, () => undefined);
    expect(atRest()).toBe(true);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    add(1, () => undefined);
    expect(document.querySelector('.alive-layer')).not.toBeNull();
  });
});
it('takes the marks away when the page turns', () => {
  add(30, () => undefined);
  clearMarks();
  run(0.1);
  expect(document.querySelector('.alive-layer')).toBeNull();
  expect(atRest()).toBe(true);
});
describe('a spring', () => {
  it('reaches its target and rests there, at any frame rate', () => {
    for (const rate of [30, 60, 120]) {
      const spring = new Spring(1, 520, 15); spring.to = 0.92;
      for (let i = 0; i < rate * 2; i += 1) spring.step(1 / rate);
      expect(spring.resting()).toBe(true);
      expect(spring.x).toBeCloseTo(0.92, 2);
    }
  });
  it('keeps its speed when the target changes in the middle', () => {
    const spring = new Spring(0, 300, 14); spring.to = 1;
    for (let i = 0; i < 5; i += 1) spring.step(1 / 60);
    const speed = spring.v;
    spring.to = -1;
    expect(spring.v).toBe(speed);
  });
});
