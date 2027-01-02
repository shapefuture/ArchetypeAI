// Every choice in the part editor has a name in the reader's language: it is read out, and shown under its picture.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t as words } from '../i18n/strings.ts';

const appMock = vi.hoisted(() => ({ current: null as null | Record<string, any> }));
vi.mock('../app.jsx', () => ({ useApp: () => appMock.current }));
import { WorldChoices } from './editor-kit.jsx';
import { worldOf } from '../cosmos/who';
import { SEED_PARTS } from '../pal/traits';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null; let host: HTMLDivElement | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; host?.remove(); });
const show = (lang: 'ru' | 'en', tab: string, onChange = vi.fn()) => {
  act(() => root?.unmount()); host?.remove();
  appMock.current = { t: (key: string) => words(key, lang), lang }; host = document.body.appendChild(document.createElement('div')); root = createRoot(host);
  act(() => root!.render(React.createElement(WorldChoices, { part: SEED_PARTS[1], world: worldOf(SEED_PARTS[1]), onChange, tab }))); return onChange;
};
const names = () => [...host!.querySelectorAll('button')].map((button) => button.getAttribute('aria-label') ?? button.textContent ?? '');

describe('the choices of the part editor', () => {
  it('are all named in Russian and in English, each differently', () => {
    for (const tab of ['who', 'mood', 'wear', 'colour']) {
      show('ru', tab); const ru = names(); expect(ru.length).toBeGreaterThan(7);
      for (const name of ru) expect(name, tab).toMatch(/^[А-ЯЁ][а-яё -]+$/);
      show('en', tab); for (const name of names()) expect(name, tab).toMatch(/^[A-Z][a-z -]+$/);
      if (tab !== 'colour') expect(new Set(ru).size).toBe(ru.length);
    }
  });
  it('say what is chosen now, and change only that', () => {
    const onChange = show('en', 'wear'); const own = worldOf(SEED_PARTS[1]);
    expect([...host!.querySelectorAll('[aria-pressed=true]')].map((button) => button.textContent)).toEqual(['Moon hat', 'Monocle']);
    act(() => { [...host!.querySelectorAll('button')].find((button) => button.textContent === 'Shades')!.click(); });
    expect(onChange).toHaveBeenCalledWith({ ...own, extras: ['shades'] });
  });
});
