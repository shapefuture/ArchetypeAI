import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../app.jsx', () => ({ useApp: () => ({ t: (key: string) => key }) }));
import { BreathGuide, breathAt } from './breath-guide.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const PACED = [['in', 4], ['out', 6]] as const;

describe('breathing along', () => {
  it('names the phase, counts it down and starts again', () => {
    const at = (second: number) => { const { name, left } = breathAt(second, PACED); return `${name} ${left}`; };
    expect([0, 3, 4, 9, 10, 23].map(at)).toEqual(['in 4', 'in 1', 'out 6', 'out 1', 'in 4', 'in 1']);
    expect(breathAt(5, [['in', 4], ['hold', 4], ['out', 6]])).toMatchObject({ name: 'hold', left: 3 });
  });

  let root: Root; let host: HTMLDivElement;
  beforeEach(() => { vi.useFakeTimers(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host); act(() => root.render(React.createElement(BreathGuide, { phases: PACED }))); });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

  it('waits to be started, says only each new phase to a screen reader, and stops', () => {
    const status = () => host.querySelector('[role=status]')!.textContent;
    const ball = () => host.querySelector<HTMLElement>('.breath-ball')!;
    const press = () => act(() => { host.querySelector('button')!.click(); });
    act(() => { vi.advanceTimersByTime(5000); });
    expect(status()).toBe(''); expect(ball().textContent).toContain('breathReady');
    press();
    expect(status()).toBe('breathIn'); expect(ball().style.transitionDuration).toBe('4s');
    const grown = ball().style.transform;
    act(() => { vi.advanceTimersByTime(4000); });
    expect(status()).toBe('breathOut'); expect(ball().style.transitionDuration).toBe('6s');
    expect(ball().style.transform).not.toBe(grown);
    expect(ball().getAttribute('aria-hidden')).toBe('true');
    press();
    expect(status()).toBe('');
  });
});
