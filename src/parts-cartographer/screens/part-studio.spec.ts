import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const appMock = vi.hoisted(() => ({ current: null as null | Record<string, any> }));
vi.mock('../app.jsx', () => ({ useApp: () => appMock.current }));

import { PartEditor } from './cabinet.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root; let host: HTMLDivElement; let setParts: ReturnType<typeof vi.fn>;
const PART = { id: 'p1', name: 'Critic', family: 'manager', role: '', blurb: '', energy: 50, burden: '', need: '', voice: '', star: false, since: '',
  traits: { shape: 'egg', eyes: 'ovals', mouth: 'smile', head: 'none', face: 'none', color: '#8B6CFF', bow: false, cheeks: false, characterSeed: 7 } };
const named = (name: string) => [...host.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name);
const click = (name: string) => act(() => { named(name)!.click(); });
const saved = () => { click('save'); return setParts.mock.calls.at(-1)![0][0]; };

beforeEach(() => {
  setParts = vi.fn();
  appMock.current = { t: (key: string) => key, lang: 'en', parts: [PART], setParts, setSheet: vi.fn(), toast: vi.fn() };
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root.render(React.createElement(PartEditor, { part: PART })));
});
afterEach(() => { act(() => root.unmount()); host.remove(); localStorage.clear(); });

describe('part studio', () => {
  it('shows one group of controls at a time, and a change in each group is saved', () => {
    expect(named('Heart')).toBeTruthy();
    expect(named('Azure'), 'colours wait on their own tab').toBeUndefined();
    click('Heart'); click('stColour'); click('Azure');
    const tab = host.querySelectorAll<HTMLButtonElement>('[role=tab]');
    act(() => tab[2].click());
    click('Wink'); click('stDetail'); click('Moon crest');
    expect(saved().traits).toEqual({ ...PART.traits, shape: 'heart', color: '#3B9BFF', eyes: 'wink', head: 'beret' });
  });

  it('moves between tabs with the arrow keys and wraps at the ends', () => {
    const list = host.querySelector('[role=tablist]')!;
    const press = (key: string) => act(() => { list.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); });
    press('ArrowLeft');
    expect(document.activeElement!.textContent).toBe('stDetail');
    expect(document.activeElement!.getAttribute('aria-selected')).toBe('true');
    press('ArrowRight');
    expect(document.activeElement!.textContent).toBe('stShape');
  });

  it('shuffles the look but keeps the colour, and undo returns each earlier look', () => {
    expect(named('stUndo')).toBeUndefined();
    click('stShuffle'); click('stShuffle');
    const shuffled = saved().traits;
    expect(shuffled.color).toBe(PART.traits.color);
    expect(shuffled.characterSeed).not.toBe(PART.traits.characterSeed);
    click('stUndo'); click('stUndo');
    expect(named('stUndo')).toBeUndefined();
    expect(saved().traits).toEqual(PART.traits);
  });
});
