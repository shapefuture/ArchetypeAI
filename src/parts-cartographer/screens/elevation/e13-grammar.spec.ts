import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const appMock = vi.hoisted(() => ({ current: null as null | Record<string, unknown> }));
vi.mock('../../app.jsx', () => ({ useApp: () => appMock.current }));

import { GrammarPanel } from './e13-grammar.jsx';
import { predict } from '../../elevation/e13-grammar.ts';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function render() {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(React.createElement(GrammarPanel)));
}

beforeEach(() => {
  appMock.current = { lang: 'en' };
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe('E13 grammar panel', () => {
  it('answers every action in every core area from the same registry the rules use', () => {
    render();
    const areas = ['assessment', 'map', 'coach', 'booking'];
    const actions = ['save', 'undo', 'pause', 'inspect', 'return'];
    expect(host!.querySelectorAll('thead th')).toHaveLength(areas.length);
    const rows = Array.from(host!.querySelectorAll('tbody tr'));
    expect(rows).toHaveLength(actions.length);
    rows.forEach((row, i) => {
      const cells = Array.from(row.querySelectorAll('td')).map((td) => td.textContent);
      expect(cells, actions[i]).toEqual(areas.map((area) => (predict(area as never, actions[i] as never).supported ? 'Yes' : 'No')));
    });
  });

  it('names no clinical claim and keeps the explanation in plain words', () => {
    render();
    expect(host?.textContent).toContain('What you can save or undo');
    expect(host?.textContent).not.toMatch(/validated|proven|clinically/i);
  });
});
