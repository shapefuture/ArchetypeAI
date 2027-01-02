import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { advance, atRest, lab } from './clock';
import type { Kind } from './cast';
import { finds } from './finds';
import { Puppet } from './puppet';

const run = (seconds: number) => { for (let i = 0; i < seconds * 60; i += 1) advance(1 / 60); };
let puppet: Puppet;
const tell = vi.fn();
const actor = { show: vi.fn(), hold: vi.fn(), face: vi.fn(), swing: vi.fn(), touch: vi.fn(), push: vi.fn() };
const part = <T extends HTMLElement>(name: string) => document.querySelector<T>(`.${name}`)!;
const make = (kind: Kind, motion = 'gentle') => {
  document.body.innerHTML = `<div class="phone" data-motion="${motion}"><div class="root" data-act="rest"><canvas class="back"></canvas><div class="rig"><i class="ground"></i><button class="card"></button></div></div></div>`;
  puppet = new Puppet({ root: part('root'), rig: part('rig'), card: part('card'), ground: part('ground'), back: part('back'), guest: null, actor }, kind, tell, 'soother');
};
const said = () => tell.mock.calls.map(([moment]) => moment);
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); vi.stubGlobal('matchMedia', () => ({ matches: false })); lab.pause(true); localStorage.clear(); tell.mockClear(); });
afterEach(() => { puppet.dispose(); run(5); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('a puppet', () => {
  it('finishes its answer when its picture comes only after the touch, also without motion', () => {
    for (const motion of ['still', 'lively']) {
      tell.mockClear();
      make('planner', motion);
      part('card').click();
      run(0.1);
      puppet.arrive();
      run(3);
      expect(said()).toEqual(['start', 'top']);
      expect(part('root').dataset.act).toBe('rest');
      expect(atRest()).toBe(true);
      puppet.dispose();
    }
  });
  it('lets a hug cut in, says nothing more of what was cut, and lets go when the hand is lost', () => {
    for (const loss of ['pointercancel', 'lostpointercapture', 'blur']) {
      tell.mockClear();
      make('planner');
      part('card').click();
      part('card').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      run(0.6);
      expect(part('root').dataset.act).toBe('hug');
      expect(actor.hold).toHaveBeenLastCalledWith(true);
      expect(said()).toEqual(['start', 'top', 'hug']);
      part('card').dispatchEvent(new Event(loss));
      run(4);
      expect(part('root').dataset).toMatchObject({ act: 'rest', pose: 'idle' });
      expect(actor.hold, 'nobody is left held').toHaveBeenLastCalledWith(false);
      expect(actor.show).toHaveBeenLastCalledWith('idle');
      expect(atRest()).toBe(true);
      puppet.dispose();
    }
    expect(finds().map((find) => find.id)).toEqual(['hug:planner']);
  });
  it('is warm for good once the guarded one has been hugged', () => {
    make('critic');
    part('card').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    run(0.6);
    part('card').dispatchEvent(new Event('pointerup'));
    run(4);
    expect(part('root').dataset.pose).toBe('happy');
    part('card').click();
    expect(said()).toEqual(['hug', 'warm']);
  });
  it('jumps also when the first step of the clock takes no time, as in a frame that has already begun', () => {
    make('critic');
    part('card').click(); advance(0); run(1);
    expect(part('root').dataset.landed).toBe('1');
  });

  it('stops at once when it leaves the page', () => {
    make('explorer');
    part('card').click();
    puppet.dispose();
    run(3);
    expect(said()).toEqual(['start']);
    expect(atRest()).toBe(true);
  });
});
