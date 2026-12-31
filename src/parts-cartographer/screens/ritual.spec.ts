import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const appMock = vi.hoisted(() => ({ current: null as null | Record<string, any> }));
vi.mock('../app.jsx', () => ({ useApp: () => appMock.current }));
vi.mock('../pal/Character.tsx', () => ({ Character: () => null }));

import { STRINGS } from '../i18n/strings';
import { readJournal } from '../core/journal';
import { Ritual } from './ritual.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root; let host: HTMLDivElement;
const t = (key: string) => (STRINGS as any)[key]?.en ?? key;
const parts = ['Planner', 'Critic', 'Little One', 'Rebel', 'Self', 'Witness'].map((name, i) => ({ id: `p${i}`, name, family: 'manager', traits: {} }));
const button = (name: string) => [...host.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name)!;
const click = (name: string) => act(() => { button(name).click(); });

beforeEach(() => {
  appMock.current = { t, lang: 'en', parts, setOverlay: vi.fn(), toast: vi.fn() };
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root.render(React.createElement(Ritual)));
});
afterEach(() => { act(() => root.unmount()); host.remove(); localStorage.clear(); vi.restoreAllMocks(); });

describe('five-minute ritual', () => {
  it('can be walked through with nothing filled in, and stores nothing unless asked', () => {
    click('Next'); click('Next');
    expect(host.querySelector('h2')!.textContent).toBe('Thank it for its care');
    click('Done');
    expect(host.querySelector('h2')!.textContent).toBe('There is room inside for all your parts');
    click('Finish without saving');
    expect(readJournal()).toEqual([]);
    expect(appMock.current!.setOverlay).toHaveBeenCalledWith(null);
  });

  it('keeps the feeling and the chosen part in the journal when asked', () => {
    const field = host.querySelector('textarea')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, ' a knot ');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    click('Next'); click('Critic');
    expect(button('Critic').getAttribute('aria-pressed')).toBe('true');
    click('Next');
    expect(host.querySelector('h2')!.textContent).toBe('Thank this part: Critic');
    click('Done'); click('Keep it in the journal');
    expect(readJournal()[0]).toMatchObject({ kind: 'jSensation', what: 'a knot', part: 'Critic' });
    expect(appMock.current!.setOverlay).toHaveBeenCalledWith(null);
  });

  it('moves focus to each new heading, and Back keeps the choice', () => {
    click('Next');
    expect(document.activeElement).toBe(host.querySelector('h2'));
    click('Rebel'); click('Next'); click('Back');
    expect(button('Rebel').getAttribute('aria-pressed')).toBe('true');
  });

  it('stays open when the browser refuses the write', () => {
    click('Next'); click('Next'); click('Done');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    click('Keep it in the journal');
    expect(appMock.current!.setOverlay).not.toHaveBeenCalled();
    expect(appMock.current!.toast).not.toHaveBeenCalled();
  });
});
