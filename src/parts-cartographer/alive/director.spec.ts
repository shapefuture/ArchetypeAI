import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enrol, liveOnce } from './director';

const box = () => ({ left: 10, top: 10, right: 60, bottom: 60, width: 50, height: 50, x: 10, y: 10 }) as DOMRect;
const actor = (parent: Element) => { const el = document.createElement('i'); el.getBoundingClientRect = box; parent.append(el); const act = vi.fn(() => true); return { act, leave: enrol({ el, act }) }; };
beforeEach(() => { vi.stubGlobal('matchMedia', () => ({ matches: false })); document.body.innerHTML = '<div class="phone" data-motion="lively"></div>'; });
afterEach(() => vi.unstubAllGlobals());

describe('the director', () => {
  it('lets exactly one thing live at a time, and only in Lively', () => {
    const phone = document.querySelector<HTMLElement>('.phone')!;
    const cast = [actor(phone), actor(phone), actor(phone)];
    const acted = () => cast.reduce((sum, { act }) => sum + act.mock.calls.length, 0);
    expect(liveOnce()).toBe(true);
    expect(acted()).toBe(1);
    phone.dataset.motion = 'gentle';
    expect(liveOnce()).toBe(false);
    expect(acted()).toBe(1);
    for (const { leave } of cast) leave();
    phone.dataset.motion = 'lively';
    expect(liveOnce()).toBe(false);
  });
  it('keeps to an open dialog', () => {
    const phone = document.querySelector('.phone')!;
    const behind = actor(phone);
    const dialog = document.createElement('div'); dialog.setAttribute('role', 'dialog'); phone.append(dialog);
    const inside = actor(dialog);
    for (let i = 0; i < 5; i += 1) liveOnce();
    expect(behind.act).not.toHaveBeenCalled();
    expect(inside.act).toHaveBeenCalledTimes(5);
    behind.leave(); inside.leave();
  });
});
