import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const played: unknown[][] = [];
const squashed: unknown[][] = [];
let asked = 0;
let mode = 'lively';
vi.mock('./react-fx', () => ({
  boxOf: (el: Element) => ({ id: el.id }),
  motionNow: () => mode,
  reactAt: (...call: unknown[]) => { played.push(call); },
  reactionsAsked: () => asked,
  withEffects: (run: (fx: object) => void) => run({ squash: (...call: unknown[]) => { squashed.push(call); } }),
}));
import { installPressEffects, reactionFor } from './press-fx';

let remove: () => void;
const html = (content: string) => { document.body.innerHTML = content; return document.getElementById('x')!; };
beforeEach(() => {
  played.length = 0; squashed.length = 0; asked = 0; mode = 'lively';
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => { queueMicrotask(run); return 1; });
  remove = installPressEffects();
});
afterEach(() => { remove(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });

describe('which reaction a control gets', () => {
  it.each([
    ['<button id="x" class="btn primary">', 'press'], ['<button id="x" class="btn ghost">', 'tap'], ['<button id="x" class="opt">', 'choose'],
    ['<button id="x" role="radio">', 'choose'], ['<input id="x" type="checkbox" checked>', 'check'], ['<input id="x" type="checkbox">', 'uncheck'],
    ['<button id="x" role="switch" aria-checked="false">', 'check'], ['<details><summary id="x">a</summary></details>', 'fold'],
    ['<details open><summary id="x">a</summary></details>', 'tap'], ['<button id="x" class="btn primary" data-fx="dive">', 'dive'],
    ['<div data-quiet><button id="x" class="btn primary">a</button></div>', 'quiet'],
  ])('%s → %s', (markup, reaction) => { expect(reactionFor(html(markup)).reaction).toBe(reaction); });

  it('a moving selection dashes from the one it leaves; pressing the selected one again is only a tap', () => {
    const next = html('<div class="seg"><button id="a" class="on">a</button><button id="x">b</button></div>');
    expect(reactionFor(next)).toEqual({ reaction: 'dash', from: document.getElementById('a') });
    expect(reactionFor(document.getElementById('a')!).reaction).toBe('tap');
  });
});

describe('every control, from one place', () => {
  it('squashes and plays once per click, from a pointer or the keyboard', async () => {
    html('<button id="x" class="btn primary"><span>Go</span></button>').querySelector('span')!.click();
    await Promise.resolve();
    expect(played).toEqual([[{ id: 'x' }, 'press', undefined]]);
    expect(squashed.at(-1)?.slice(1)).toEqual(['hit', 'lively']);
  });

  it('leaves the common reaction out when the screen asked for its own', async () => {
    const button = html('<button id="x" class="btn primary">Save</button>');
    button.addEventListener('click', () => { asked += 1; });
    button.click();
    await Promise.resolve();
    expect(played).toEqual([]);
    expect(squashed).toHaveLength(1);
  });

  it('does nothing for a disabled control, text, an inert page or Still', async () => {
    html('<p id="x">text</p>').click();
    html('<button id="x" aria-disabled="true">a</button>').click();
    html('<div inert><button id="x">a</button></div>').click();
    mode = 'still';
    html('<button id="x">a</button>').click();
    await Promise.resolve();
    expect(played).toEqual([]); expect(squashed).toEqual([]);
  });

  it('a slider answers where it is let go', () => {
    const slider = html('<input id="x" type="range" min="0" max="100" value="50">');
    slider.dispatchEvent(new Event('change', { bubbles: true }));
    expect(played).toHaveLength(1);
    expect(played[0][1]).toBe('tap');
  });
});
