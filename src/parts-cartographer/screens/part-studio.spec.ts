import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const appMock = vi.hoisted(() => ({ current: null as null | Record<string, any> }));
vi.mock('../app.jsx', () => ({ useApp: () => appMock.current }));

import { PartEditor } from './cabinet.jsx';
import { worldOf } from '../cosmos/who';
import { isWorld } from '../cosmos/world';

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
  it('shows one group of choices at a time, and a change in each group is saved with the old looks left as they were', () => {
    expect(named('world_star')).toBeTruthy();
    expect(named('dye_7'), 'colours wait on their own tab').toBeUndefined();
    click('world_star');
    click('stMood'); click('mood_brave'); click('stWear'); click('wear_crown'); click('stColour'); click('dye_7'); click('badge_heart');
    expect(saved().traits).toEqual({ ...PART.traits, world: { ...worldOf(PART as never), kind: 'star', pattern: 'plain', mood: 'brave', head: 'crown', dye: 7, badge: 'heart' } });
  });

  it('saves a new name without fixing the looks', () => {
    act(() => { const field = host.querySelector('input')!; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, 'Judge'); field.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(saved()).toEqual({ ...PART, name: 'Judge' });
  });

  it('moves between tabs with the arrow keys and wraps at the ends', () => {
    const list = host.querySelector('[role=tablist]')!;
    const press = (key: string) => act(() => { list.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); });
    press('ArrowLeft');
    expect(document.activeElement!.textContent).toBe('stNow');
    expect(document.activeElement!.getAttribute('aria-selected')).toBe('true');
    press('ArrowRight');
    expect(document.activeElement!.textContent).toBe('stWho');
  });

  it('shuffles the whole character, and undo returns each earlier one', () => {
    expect(named('stUndo')).toBeUndefined();
    click('stShuffle'); const first = saved().traits.world;
    expect(isWorld(first)).toBe(true);
    click('stShuffle'); click('stUndo');
    expect(saved().traits.world).toEqual(first);
    click('stUndo');
    expect(named('stUndo')).toBeUndefined();
    expect(saved().traits).toEqual(PART.traits);
  });
});
