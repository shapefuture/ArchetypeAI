/**
 * What every control and every big moment looks like when it happens: the owner's Sakuga VFX pack, in this app's colours.
 *
 * The pack (vendor/sakuga-core.js, MIT, Justin Finkelman) is kept as supplied. This file holds only the choreography, and
 * follows the pack's own timing for the same control: tabs dash and brake, folds crack open, dialogs slam, stars are cut
 * and gleam. Its rules apply here too: at most one drawn word per reaction, effects leave by shrinking, and nothing a
 * person needs to read depends on an effect. Gentle is the same reaction, smaller, with fewer effects and no word.
 * Load it through react-fx.ts, which honours the still / gentle / lively setting.
 */
import '../vendor/sakuga-core.js';

export interface Box { x: number; y: number; w: number; h: number }
export type Reaction =
  | 'tap' | 'press' | 'choose' | 'check' | 'uncheck' | 'dash' | 'fold' | 'slam' | 'toast' | 'quiet'
  | 'pin' | 'arrive' | 'saved' | 'meet' | 'gather' | 'gone' | 'step' | 'dive' | 'poke' | 'pick';
type Mode = 'gentle' | 'lively';
interface Spring { x: number; v: number; to: number; step(dt: number): number }
interface Held { dead?: boolean }
type Effect = (...args: any[]) => void;
type Core = Record<string, Effect> & {
  Spring: new (x?: number, stiffness?: number, damping?: number) => Spring;
  P: Record<'fill' | 'shade' | 'shadeDeep' | 'line' | 'accent' | 'ink', string> & { sfx: [string, string] };
  tune: { fxScale: number; sfxSize: number };
  later(ms: number, run: () => void): void;
  add(life: number, draw: (k: number, t: number, dt: number) => void): Held;
};
const core = (): Core => (window as unknown as { SakugaFX: Core }).SakugaFX;
const TAU = Math.PI * 2;
const UP = -Math.PI / 2;
/** Large line fields are redrawn at most three times a second, so a big part of the screen never flashes. */
const CALM_REDRAW = 3;
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(low, high), Math.max(low, value));

/** Ink and paper by day; by night the needles and words turn yellow, because ink would not show on navy. */
function paint(fx: Core): void {
  const night = document.querySelector<HTMLElement>('.phone')?.dataset.theme === 'dark';
  Object.assign(fx.P, { fill: '#FFFFFF', shade: '#CDBFFB', shadeDeep: '#A589F9', accent: '#FF6B57', line: night ? '#0D0E26' : '#1A1A1A', ink: night ? '#FBE047' : '#1A1A1A' });
  fx.P.sfx = night ? ['#FBE047', '#12132B'] : ['#1A1A1A', '#FFFFFF'];
}

/** Plays `reaction` around a box. `from` is the place a selection left, for the reactions that travel. */
export function perform(reaction: Reaction, place: Box, mode: Mode, from?: Box): void {
  const fx = core();
  paint(fx);
  const lively = mode === 'lively';
  const box = { ...place, x: place.x + window.scrollX, y: place.y + window.scrollY };
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const right = box.x + box.w;
  const foot = box.y + box.h;
  const wide = window.innerWidth;
  const s = clamp(wide / 1000, 0.66, 1); // a phone has less room around a control
  fx.tune.fxScale = lively ? 1 : 0.72;

  /** A drawn word, kept on the screen: above the control, or below it where there is no room. */
  const word = (name: string, x: number, size: number, options: object = {}) => {
    if (!lively) return;
    const width = size * s;
    const half = width * 0.32;
    const above = box.y - half * 0.8;
    const y = clamp(above > half + 6 ? above : foot + half, half + 6, window.innerHeight - half - 6);
    fx.sfx(name, clamp(x, width / 2 + 8, wide - width / 2 - 8), y, { size: width, rot: -0.1, life: 0.62, ...options });
  };
  const corners = (size: number, push = 46) => {
    for (const [dx, dy] of [[-1, -0.5], [1, -1], [-1, 0.9], [1, 1]]) fx.puff(cx + dx * (box.w / 2 + 4), cy + dy * box.h * 0.5, { size, n: 5, vx: dx * push, vy: dy * 30 - 6, life: 0.8 });
  };

  switch (reaction) {
    case 'quiet': // an answer about how someone feels: it is heard, and nothing more
      fx.ring(cx, cy, { rx: Math.min(box.w * 0.5, 120), ry: box.h * 0.5, w: 3, life: 0.45, col: '#FBE047' });
      return;
    case 'tap':
      fx.ticks(right - 7, box.y - 2, { dir: -1.05, n: 3, r: 5, len: 17, fan: 0.36, life: 0.5 });
      if (lively) fx.puff(box.x - 2, foot - 4, { size: 8, n: 3, vx: -18, vy: -6, life: 0.55 });
      return;
    case 'press':
      fx.ticks(right - 10, box.y - 4, { dir: -1.05, n: 3, r: 6, len: 20, fan: 0.36, life: 0.5 });
      fx.ticks(box.x + 10, box.y - 4, { dir: -2.1, n: 3, r: 6, len: 20, fan: 0.36, life: 0.5 });
      if (!lively) return;
      corners(13 * s + 2);
      fx.shards(box.x + 12, cy, { n: 4, speed: 230, size: 7, dir: -2.5, arc: 1.5, grav: 340 });
      fx.shards(right - 12, cy, { n: 4, speed: 230, size: 7, dir: -0.64, arc: 1.5, grav: 340 });
      return;
    case 'choose':
      fx.ticks(right - 14, box.y, { dir: -1, n: 4, r: 8, len: 18, fan: 0.36, life: 0.5 });
      if (!lively) return;
      fx.lines(box.x - 2, cy, { n: 5, dir: Math.PI, len: 34, spread: box.h * 0.4 });
      fx.lines(right + 2, cy, { n: 5, dir: 0, len: 34, spread: box.h * 0.4 });
      fx.puff(box.x + 10, foot, { size: 9, n: 4, vx: -20, vy: 2, life: 0.6 });
      fx.puff(right - 10, foot, { size: 10, n: 4, vx: 22, vy: 2, life: 0.65 });
      fx.shards(right - 20, box.y + 4, { n: 3, speed: 190, size: 6, dir: -1, arc: 1.2, grav: 360 });
      return;
    case 'check':
      fx.slash(cx + 8, cy + 2, { len: 120 * s + 20, ang: -0.42, thick: 13, life: 0.5, col: '#FBE047' });
      if (!lively) return;
      fx.slash(cx - 6, cy + 12, { len: 110, ang: 2.72, thick: 7, life: 0.55 });
      fx.shards(cx, cy, { n: 6, speed: 190, size: 6, arc: TAU, grav: 260 });
      fx.later(380, () => fx.kira(cx + 24, cy - 22, { r: 10 }));
      word('kachi', cx + 20, 124);
      return;
    case 'uncheck':
      fx.puff(cx, cy, { size: 8, n: 3, life: 0.45 });
      return;
    case 'dash': {
      if (!from) { perform('tap', place, mode); return; }
      const fromX = from.x + window.scrollX + from.w / 2;
      const fromY = from.y + window.scrollY + from.h / 2;
      if (Math.abs(cy - fromY) > Math.abs(cx - fromX)) { // the side menu: a smear down or up the column
        const dir = cy > fromY ? 1 : -1;
        fx.smearTrail(cx, cy - dir * Math.min(60, Math.abs(cy - fromY) * 0.5), box.w * 0.8, box.h, { dir, vertical: true, tail: clamp(Math.abs(cy - fromY), 60, 190), travel: 46, life: 0.4 });
        fx.later(110, () => {
          fx.ticks(right - 8, cy, { dir: 0, n: 3, r: 10, len: 18, fan: 0.4, life: 0.45 });
          if (!lively) return;
          fx.puff(box.x + 8, cy + dir * box.h * 0.5, { size: 11, vx: -14, vy: dir * 14, life: 0.6 });
          fx.puff(right - 14, cy + dir * box.h * 0.5, { size: 13, vx: 18, vy: dir * 14, life: 0.65 });
          fx.shards(right - 16, cy, { n: 4, speed: 190, size: 6.5, dir: 0, arc: 1.5, grav: 320 });
        });
        return;
      }
      const dir = cx > fromX ? 1 : -1;
      const size = Math.min(box.w, 92);
      fx.puff(fromX - dir * size * 0.4, cy, { size: 9, n: 4, vx: -dir * 34, vy: -8, life: 0.45 });
      fx.afterimageDash(fromX, cx, cy, { w: size, h: Math.min(box.h, 38), r: 17, steps: 0, life: 0.26 });
      fx.later(130, () => {
        if (lively) {
          fx.brakeDust(cx - dir * size * 0.42, foot - 4, { dir, scale: s, life: 0.42 });
          fx.yutaponCubes(cx + dir * size * 0.4, cy, { n: 3, speed: 165, size: 10, life: 0.5, grav: 260, spread: 18, dir: dir > 0 ? -0.5 : Math.PI + 0.5, arc: 1.2, focal: 155 });
        }
        fx.ticks(cx + dir * size * 0.4, box.y, { dir: UP + dir * 0.6, n: 3, r: 6, len: 15, fan: 0.4, life: 0.45 });
      });
      if (lively) fx.later(300, () => fx.kira(cx + dir * size * 0.42, box.y - 2, { r: 11, life: 0.6 }));
      return;
    }
    case 'fold':
      fx.windSpear(cx - 16, foot, { dir: -1, len: Math.min(box.w * 0.4, 150), thick: 9, life: 0.2 });
      fx.windSpear(cx + 16, foot, { dir: 1, len: Math.min(box.w * 0.4, 150), thick: 9, life: 0.2 });
      if (!lively) return;
      fx.shards(cx, foot, { n: 4, speed: 130, size: 6, dir: Math.PI / 2, arc: 1.6, grav: 240, life: 0.5 });
      fx.later(110, () => {
        for (const dir of [-1, 1]) fx.capeVortex(cx + dir * Math.min(box.w * 0.36, 150), foot + 46, { dir, scale: 0.9 * s, life: 0.38 });
        word('basa', cx, 140, { life: 0.4 });
      });
      return;
    case 'slam': {
      const sheet = foot >= window.innerHeight + window.scrollY - 4; // rises from the bottom edge, so it lands at its top
      if (sheet) {
        for (const dir of [-1, 1]) {
          const x = cx + dir * (box.w / 2 - 26);
          fx.puff(x, box.y, { size: 15, vx: dir * 20, vy: -16, life: 0.75 });
          if (!lively) continue;
          fx.puff(x - dir * 34, box.y - 2, { size: 11, vx: dir * 8, vy: -24, life: 0.65 });
          fx.shards(x, box.y, { n: 4, speed: 210, size: 7, dir: UP + dir * 0.4, arc: 1.1, grav: 380 });
        }
        if (lively) fx.lines(cx, box.y - 6, { n: 9, dir: UP, len: 56, spread: box.w * 0.4 });
        return;
      }
      if (!lively) { corners(12); return; }
      // One plume at each lower corner. A single plume stretched to a wide dialog falls apart into loose balls.
      for (const dir of [-1, 1]) {
        const x = cx + dir * box.w * 0.5;
        fx.groundSlamSmoke(x, foot + 6, { halfW: 92, height: 128, life: 0.62, bolts: false });
        fx.yutaponCubes(x, foot - 50, { n: 4, speed: 265, size: 15, life: 0.7, grav: 260, spread: 30, dir: UP + dir * 0.5, arc: 1, focal: 175 });
        fx.lines(x, box.y + 30, { n: 5, dir: UP, len: 60, spread: 20 });
      }
      word('zudon', right + 40, 190, { life: 0.5 });
      return;
    }
    case 'toast':
      fx.lines(box.x - 4, cy, { n: 9, dir: Math.PI, len: 64, spread: 18, life: 0.4 });
      if (!lively) return;
      for (const u of [-0.5, -0.3, -0.1]) fx.puff(cx + box.w * u, foot + 2, { size: 10, n: 4, vx: -22, vy: -6, life: 0.8 });
      fx.puff(right + 6, cy + 8, { size: 8, n: 3, vx: 20, life: 0.6 });
      fx.ticks(right - 10, box.y - 2, { dir: -0.9, n: 3, r: 5, len: 17, life: 0.5 });
      return;
    case 'pin': // cut, then gleam
      fx.zSlash(cx, cy, 74, 44, { life: 0.26 });
      fx.later(150, () => {
        fx.starNova(cx, cy, { r: lively ? 62 : 40, life: 0.42 });
        if (!lively) return;
        fx.puff(cx - 26, cy + 20, { size: 11, vx: -24, vy: 8, life: 0.5 });
        fx.puff(cx + 26, cy - 20, { size: 11, vx: 22, vy: -12, life: 0.5 });
        fx.shards(cx, cy, { n: 6, speed: 180, size: 6.5, arc: TAU, grav: 220 });
        word('kiraan', cx, 142, { life: 0.55 });
      });
      fx.later(420, () => fx.kira(cx + 15, cy - 15, { r: 14, life: 0.8 }));
      return;
    case 'poke': // one of the drawn characters was touched
      fx.ring(cx, cy, { rx: box.w * 0.6, ry: box.h * 0.6, w: 6, col: '#FBE047' });
      fx.ticks(cx, cy, { n: 9, r: Math.max(box.w, box.h) * 0.56, len: 20, fan: TAU / 9, life: 0.5 });
      if (!lively) return;
      fx.puff(cx - box.w * 0.4, foot, { size: 12, vx: -26, vy: 2 });
      fx.puff(cx + box.w * 0.4, foot, { size: 12, vx: 26, vy: 2 });
      fx.shards(cx, cy, { n: 8, speed: 270, size: 7.5, arc: TAU, grav: 320 });
      word('pon', cx + box.w * 0.3, 120, { life: 0.7 });
      return;
    case 'pick': // a part on the 3D map was chosen
      fx.ring(cx, cy, { rx: 54, ry: 54, w: 6, col: '#FBE047' });
      fx.ticks(cx, cy, { n: 8, r: 42, len: 20, fan: TAU / 8, life: 0.5 });
      if (lively) { fx.starNova(cx, cy, { r: 70, life: 0.4 }); fx.shards(cx, cy, { n: 7, speed: 230, size: 7, arc: TAU, grav: 260 }); }
      return;
    case 'arrive': // a character lands in a cloud of smoke
      for (const dir of [-1, 1]) fx.puff(cx + dir * box.w * 0.5, foot - 8, { size: lively ? 18 : 12, vx: dir * 30, vy: -10, life: 0.85 });
      if (!lively) return;
      fx.groundSlamSmoke(cx, foot, { halfW: box.w * 0.62, height: box.h * 0.5, life: 0.6, bolts: false });
      for (const dir of [-1, 1]) fx.windRibbon(cx + dir * box.w * 0.6, cy, { len: 120 * s, ang: dir > 0 ? -0.9 : Math.PI + 0.9, curl: dir, thick: 9 });
      fx.shards(cx, foot - 10, { n: 9, speed: 280, size: 7.5, arc: 2.6, grav: 420 });
      word('bon', cx + box.w * 0.3, 150);
      return;
    case 'saved': // something the person made was kept: the pack's big button
      fx.burst(cx, cy, { r: lively ? 98 * s : 46, spikes: 17, life: 0.44 });
      if (!lively) { fx.ticks(cx, box.y, { dir: UP, n: 5, r: 12, len: 16, fan: 0.5 }); return; }
      fx.shards(cx, cy, { n: 11, speed: 270, size: 9, life: 0.95, arc: TAU, grav: 300 });
      corners(15);
      word('don', cx, 176, { life: 0.8 });
      fx.later(200, () => {
        fx.donut(cx + 6, cy - 40, { r: 28 * s, vx: 22, vy: -52, life: 1.25 });
        fx.later(90, () => fx.donut(cx + 50, cy - 46, { r: 17 * s, vx: 34, vy: -40, life: 1.1 }));
        fx.later(170, () => fx.donut(cx + 80, cy - 42, { r: 10 * s, vx: 40, vy: -30, life: 0.95 }));
      });
      return;
    case 'meet': // two parts were brought together
      fx.slash(cx, cy, { len: 210 * s, ang: -0.5, thick: 18, life: 0.46, col: '#FBE047' });
      fx.slash(cx, cy, { len: 210 * s, ang: 2.5, thick: 18, life: 0.46, flip: -1 });
      fx.later(130, () => {
        fx.ring(cx, cy, { rx: Math.min(box.w * 0.5, 170), ry: Math.max(30, box.h * 0.46), w: 7, col: '#FBE047' });
        if (!lively) return;
        fx.impactRays(cx, cy, { innerR: 74 * s, outerR: 230 * s, life: 0.5 });
        fx.yutaponCubes(cx, cy, { n: 12, speed: 300, size: 16 * s + 2, life: 0.95 });
        word('dogon', cx, 196, { life: 0.8 });
      });
      return;
    case 'gone': // something was removed: smoke where it was
      fx.puff(cx, cy, { size: lively ? 20 : 13, n: 6, vy: -14, life: 0.8 });
      if (!lively) return;
      for (const dir of [-1, 1]) fx.puff(cx + dir * 24, cy + 6, { size: 12, vx: dir * 30, vy: -4, life: 0.7 });
      fx.smokeRingWisp(cx, cy - 10, { r: 24, life: 0.95 });
      fx.shards(cx, cy, { n: 7, speed: 210, size: 6, arc: TAU, grav: 360 });
      word('bon', cx - 20, 132, { life: 0.5 });
      return;
    case 'step': // a stage was finished: a gleam at the end of the bar
      fx.starNova(cx, cy, { r: lively ? 52 : 34, life: 0.46 });
      fx.later(160, () => fx.kira(cx - 14, cy - 12, { r: 12, life: 0.7 }));
      if (lively) fx.shards(cx, cy, { n: 6, speed: 170, size: 6, arc: TAU, grav: 240 });
      return;
    case 'dive': { // into the map: the view rushes to the middle
      const mx = wide / 2 + window.scrollX;
      const my = window.innerHeight / 2 + window.scrollY;
      const reach = Math.hypot(wide, window.innerHeight) / 2;
      fx.ring(cx, cy, { rx: box.w * 0.6, ry: box.w * 0.6, w: 8, life: 0.55, col: '#FBE047' });
      if (!lively) return;
      fx.focusLines(mx, my, { rx: wide * 0.3, ry: window.innerHeight * 0.24, outer: reach * 1.05, n: 64, life: 0.8, stepHz: CALM_REDRAW });
      fx.impactRays(mx, my, { innerR: 90 * s, outerR: reach * 0.8, life: 0.6 });
      fx.later(160, () => fx.yutaponCubes(mx, my, { n: 16, speed: 420, size: 22 * s, life: 0.9, grav: 60 }));
      word('shubaba', cx, 230, { life: 0.7 });
      return;
    }
    case 'gather': // the whole group is together: the biggest moment in the app
      if (lively) fx.focusLines(cx, cy, { rx: box.w * 0.6, ry: box.h * 0.62, outer: Math.max(box.w, 420), n: 52, life: 0.7, stepHz: CALM_REDRAW });
      fx.later(420, () => { // as the last one lands
        for (const dir of [-1, 1]) fx.puff(cx + dir * box.w * 0.42, foot - 4, { size: lively ? 17 : 12, vx: dir * 32, vy: -8, life: 0.9 });
        if (!lively) return;
        fx.groundSlamSmoke(cx, foot, { halfW: Math.min(box.w * 0.46, 122), height: box.h * 0.55, life: 0.66, bolts: false });
        fx.yutaponCubes(cx, foot - 30, { n: 14, speed: 360, size: 17, life: 1.05, dir: UP, arc: 2.6, grav: 420 });
        word('doon', cx, 210, { life: 0.9 });
      });
      for (const [x, y, wait] of [[0.1, 0.26, 760], [0.9, 0.16, 900], [0.5, 0.02, 1040]]) fx.later(wait, () => fx.kira(box.x + box.w * x, box.y + box.h * y, { r: lively ? 18 : 12, life: 0.85 }));
  }
}

/* ---------- squash and stretch ---------- */
interface Body { y: Spring; tilt: Spring; deep: number; spread: number; held: Held }
const bodies = new Map<HTMLElement, Body>();

/**
 * Gives a control weight. It sinks a little while held and bounces past its own shape on release, keeping its volume.
 * While held it moves by three pixels at most, so letting go near the edge still presses it. Uses the separate `scale`
 * and `rotate` properties, so the control's own transform is untouched.
 */
export function squash(el: HTMLElement, phase: 'down' | 'up' | 'hit', mode: Mode): void {
  const fx = core();
  let body = bodies.get(el);
  if (!body) {
    if (phase === 'up') return;
    const { offsetWidth: w, offsetHeight: h } = el;
    if (!w || !h) return;
    const deep = Math.min(mode === 'lively' ? 0.3 : 0.14, (mode === 'lively' ? 20 : 9) / h);
    const made: Body = { y: new fx.Spring(1, 520, 13), tilt: new fx.Spring(0, 260, 10), deep, spread: Math.min(0.55, 16 / (w * deep)), held: {} };
    made.held = fx.add(Infinity, (_k, _t, dt) => {
      const y = made.y.step(dt);
      const tilt = made.tilt.step(dt);
      const resting = made.y.to === 1 && Math.abs(y - 1) < 0.002 && Math.abs(made.y.v) < 0.03 && Math.abs(tilt) < 0.03;
      if (resting || !el.isConnected) { made.held.dead = true; bodies.delete(el); el.style.removeProperty('scale'); el.style.removeProperty('rotate'); return; }
      el.style.scale = `${(1 + (1 - y) * made.spread).toFixed(4)} ${y.toFixed(4)}`;
      el.style.rotate = `${tilt.toFixed(2)}deg`;
    });
    bodies.set(el, body = made);
  }
  if (phase === 'down') body.y.to = 1 - Math.min(0.1, 6 / el.offsetHeight);
  else body.y.to = 1;
  if (phase === 'hit') {
    body.y.x = 1 - body.deep;
    if (mode === 'lively') body.tilt.x = -Math.min(5, 420 / el.offsetWidth);
  }
}
