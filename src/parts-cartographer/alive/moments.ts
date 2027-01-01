/**
 * What ordinary controls answer. The state has already changed; this only says so. Tone follows the moment: after a hard
 * feeling nothing cheers.
 */
import { later } from './clock';
import { arrive, move } from './body';
import * as mark from './marks';
import { C } from './pack';
import { FEELING_SOUNDS, sfx } from './sound';

type Target = Element | null | undefined;
export type Tone = 'soft' | 'bright';
const at = (el: Element, dx = 0.5, dy = 0.5) => { const { left, top, width, height } = el.getBoundingClientRect(); return { x: left + width * dx, y: top + height * dy, w: width, h: height }; };

/** Something the person made was kept. */
export function saved(el: Target, tone: Tone = 'bright'): void {
  if (!el) return;
  const c = at(el, 1, 0); const x = Math.min(c.x - 8, window.innerWidth - 30);
  mark.check(x, c.y - 12, { size: tone === 'soft' ? 18 : 23, life: 1 });
  if (tone === 'bright') mark.stars(c.x - c.w * 0.5, c.y - 4, { n: 3, size: 7, far: 30, arc: 1.4, fall: 50, life: 0.7 });
}
/** One more step of something with an end: a star hops off, a note higher each time. */
export function tick(el: Target, index = 0): void { if (!el) return; const c = at(el, 0.5, 0); mark.stars(c.x, c.y - 5, { n: 2, size: 9, far: 26, arc: 0.9, fall: 90, life: 0.65 }); sfx.step(index); }
/** Something was marked as a favourite. */
export function glint(el: Target): void {
  if (!el) return;
  const c = at(el); const rx = Math.min(c.w, 56) / 2; const ry = Math.min(c.h, 56) / 2;
  move(el as HTMLElement, (m) => { m.w.x = m.h.x = 1.3; m.r.v = 120; }, '50% 50%');
  mark.twinkle(c.x + rx * 0.95, c.y - ry * 0.95, { size: 9, life: 0.6 });
  later(110, () => mark.twinkle(c.x - rx * 1.05, c.y - ry * 0.5, { size: 6.5, life: 0.5 }));
}
/** Something was let go. */
export function puff(el: Target): void { if (!el) return; const c = at(el); mark.bubbles(c.x, c.y - 6, { n: 4, size: 5.5, rise: 26, life: 0.6 }); }
/** A practice or a ritual is finished. */
export function done(el: Target): void {
  if (!el) return;
  const c = at(el); const r = Math.min(c.w, c.h) / 2;
  mark.stars(c.x, c.y, { n: 6, size: 8, r0: r * 0.95, far: 26, arc: Math.PI * 1.05, fall: 16, life: 0.8 });
  mark.confetti(c.x, c.y - r * 0.9, { n: 12, size: 6.5, far: 52, arc: Math.PI * 1.1, fall: 150, life: 1 });
}
/** Everyone is here. */
export function together(el: Target): void {
  if (!el) return;
  const c = at(el, 0.5, 0.35); const u = Math.min(1.3, c.w / 320);
  sfx.chord();
  for (const side of [-1, 1]) later(side < 0 ? 0 : 110, () => mark.confetti(c.x + side * c.w * 0.24, c.y, { n: 13, size: 8 * u, far: 70 * u, arc: Math.PI * 1.4, dir: side < 0 ? -1.9 : -1.25, fall: 110 * u, life: 1.3 }));
  later(200, () => mark.stars(c.x, c.y - 10, { n: 5, size: 9 * u, far: 64 * u, arc: Math.PI * 1.3, fall: 40, life: 0.95 }));
}
/** Two parts were put side by side: warm together, or not easy. */
export function pair(el: Target, warm: boolean): void {
  if (!el) return;
  const c = at(el, 0.5, 0.2);
  move(el as HTMLElement, (m) => { if (warm) m.w.x = m.h.x = 0.86; else { m.x.k = 900; m.x.d = 10; m.x.v = 220; } }, '50% 50%');
  if (warm) mark.hearts(c.x, c.y, { n: 6, size: 12, spread: 64, rise: 44, life: 1.1, gap: 0.09 });
  else { mark.bolt(c.x, c.y - 4, { size: 17, rot: 0.2 }); later(300, () => mark.drops(c.x + 20, c.y, { n: 2, size: 6.5, spread: 16, fall: 26, life: 0.7 })); }
}
/** Something unfolds and a light comes on. */
function insight(el: Target): void { if (!el) return; move(el as HTMLElement, (m) => { m.h.x = 0.7; m.h.k = 300; m.h.d = 17; }, '50% 0%'); const c = at(el, 1, 0); mark.bulb(c.x - 26, c.y + 2, { size: 13 }); later(160, () => mark.twinkle(c.x - 52, c.y + 1, { size: 6, life: 0.5 })); }
/** Every "more about this" on the page answers so when a person opens it, and not when the page opens it by itself. */
export function installUnfolding(root: Document = document): () => void {
  const click = (event: MouseEvent) => {
    const box = event.target instanceof Element ? event.target.closest('summary')?.closest('details') : null;
    if (box && !box.open) requestAnimationFrame(() => { if (box.open) insight(box); });
  };
  root.addEventListener('click', click);
  return () => root.removeEventListener('click', click);
}
/** Air drawn in and let out around a circle. */
export function breath(el: Target, phase: string): void {
  if (!el) return;
  const c = at(el); const r = c.w / 2;
  if (phase === 'in') { sfx.breath('in'); mark.gather(c.x, c.y, { n: 11, size: 5, from: r + 46, to: r + 14, life: 1.8 }); } else if (phase === 'out') { sfx.breath('out'); mark.ripple(c.x, c.y, { from: r + 4, to: r + 34, width: 5, life: 2 }); }
}

export type Feeling = keyof typeof FEELING_SOUNDS;
/** A feeling was named: it is met in its own way, quietly, and nothing celebrates it. */
export function feeling(el: Target, id: Feeling): void {
  if (!el) return;
  const c = at(el, 1, 0); const x = Math.min(c.x - 22, window.innerWidth - 34); const y = c.y + 2; const body = el as HTMLElement;
  FEELING_SOUNDS[id]();
  switch (id) {
    case 'calm': move(body, (m) => { m.w.k = m.h.k = 46; m.w.d = m.h.d = 8; m.w.x = 1.03; m.h.x = 1.08; }, '50% 50%'); mark.leaf(x, y, { size: 8.5, far: 12, dir: -0.6, life: 1.1 }); break;
    case 'anxiety': move(body, (m) => { m.x.k = 1500; m.x.d = 11; m.x.v = 300; }, '50% 50%'); mark.bolt(x, y - 2, { size: 11, rot: 0.35, col: C.coral, life: 0.55 }); break;
    case 'tired': move(body, (m) => { m.h.k = 38; m.h.d = 7.5; m.h.x = 0.84; }); mark.moon(x, y - 2, { size: 9, life: 1.2 }); break;
    case 'numb': move(body, (m) => { m.h.k = 24; m.h.d = 8; m.h.x = 0.94; }); mark.drops(x, y - 6, { n: 1, size: 6.5, fall: 14, life: 1 }); break;
    case 'anger': move(body, (m) => { m.h.k = m.w.k = 760; m.h.d = m.w.d = 13; m.h.x = 0.8; m.x.k = 1300; m.x.d = 12; m.x.v = 170; }); mark.clouds(x, y, { n: 2, size: 8, far: 8, rise: 8, col: C.paper, life: 0.7 }); break;
  }
}
/** The three steps of the daily ritual, touched: each in its own way. Returns whether that was one, two, three. */
let order = 0;
let lastStep = 0;
export function ritualStep(el: Target, n: number): boolean {
  if (!el) return false;
  const c = at(el, 0.5, 0);
  move(el as HTMLElement, (m) => { m.r.k = 200; m.r.d = 9; m.r.v = n % 2 ? 90 : -90; m.y.v = -130; });
  sfx.step(n * 2);
  if (n === 1) mark.leaf(c.x, c.y + 6, { size: 8, far: 16, dir: -1.3 }); else if (n === 2) mark.hearts(c.x, c.y + 6, { n: 1, size: 9, rise: 16, col: C.pink }); else mark.bubbles(c.x - 8, c.y + 4, { n: 3, size: 5, rise: 18 });
  order = n === 1 ? 1 : n === order + 1 && Date.now() - lastStep < 4000 ? n : 0;
  lastStep = Date.now();
  if (order < 3) return false;
  order = 0;
  later(220, () => mark.stars(c.x, c.y, { n: 5, size: 8, far: 36, arc: 2, fall: 40 }));
  return true;
}
/** The worlds of the home picture, touched: each has its own temper. */
export function world(el: HTMLElement, id: string): void {
  const c = at(el, 0.5, 0.12); const u = Math.max(0.7, Math.min(1.5, c.w / 90));
  move(el, (m) => { m.y.k = 320; m.y.d = 11; m.y.v = -360; m.r.k = 160; m.r.d = 8; m.r.v = id === 'green' || id === 'fire' ? 220 : -220; m.h.x = 0.86; m.w.x = 1.1; });
  sfx.boing();
  if (id === 'sun') { const s = at(el, 0.5, 0.3); mark.hearts(s.x, s.y, { n: 5, size: 11, spread: c.w * 0.3, rise: 46 }); } else if (id === 'green') mark.moon(c.x + c.w * 0.4, c.y, { size: 11 * u, life: 1.2 }); else if (id === 'blue') { mark.bang(c.x + c.w * 0.5, c.y, { size: 15 * u }); mark.drops(c.x - c.w * 0.4, c.y, { n: 2, size: 6 * u, spread: 12, fall: 30 }); } else if (id === 'fire') mark.stars(c.x, c.y, { n: 6, size: 9 * u, far: 50 * u, arc: 2.2 }); else for (const [dx, dy, wait] of [[-0.5, 0.1, 0], [0.5, 0.2, 120], [0.1, -0.1, 240]]) later(wait, () => mark.blossom(c.x + c.w * dx, c.y + c.h * dy, { size: 9 * u }));
}
/** One small bob, for a thing that is only a picture. */
export function bob(el: HTMLElement): boolean { move(el, (m) => { m.y.k = 40; m.y.d = 6; m.y.v = -46; m.r.k = 40; m.r.d = 6; m.r.v = Math.random() < 0.5 ? 26 : -26; }); return true; }
export { arrive };
