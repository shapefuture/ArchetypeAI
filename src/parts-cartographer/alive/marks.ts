/**
 * The marks: the owner's own hand-drawn set, one function each. A mark has a finite life, grows in and shrinks away (it
 * never fades), holds no state, and brings its own small sound. Places are in page pixels.
 */
import { add, type Layer } from './clock';
import { bareLine, C, CONFETTI, LINE } from './pack';
import { sfx } from './sound';

type G = CanvasRenderingContext2D;
interface Options { n?: number; size?: number; life?: number; col?: string; layer?: Layer; spread?: number; rise?: number; gap?: number; dir?: number; arc?: number; far?: number; fall?: number; r0?: number; r?: number; rot?: number; from?: number; to?: number; width?: number; lift?: number }
const TAU = Math.PI * 2;
const UP = -Math.PI / 2;
const SMALLEST = 1.2;
const edge = (size: number, most = LINE) => Math.min(most, size * 0.3);
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const unit = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (k: number) => 1 - (1 - k) * (1 - k);
const overshoot = (k: number) => { const x = k - 1; return 1 + 2.9 * x * x * x + 1.9 * x * x; };
/** Size over a life: springs in during the first part, shrinks away in the last. */
const grow = (k: number, a = 0.22, b = 0.35) => (k < a ? overshoot(k / a) : k > 1 - b ? 1 - ((k - (1 - b)) / b) ** 2 : 1);
const drift = (far: number, t: number, drag = 4) => far * (1 - Math.exp(-drag * t));

function paint(g: G, col: string, line = LINE): void {
  g.fillStyle = col; g.fill();
  if (line > 0) { g.lineWidth = line; g.strokeStyle = C.ink; g.stroke(); }
}
/** A coloured stroke with an ink edge. */
function rope(g: G, width: number, col: string, rim = 2.2): void {
  g.lineWidth = width + rim; g.strokeStyle = C.ink; g.stroke();
  g.lineWidth = width; g.strokeStyle = col; g.stroke();
}
const polygon = (g: G, points: readonly (readonly number[])[], s: number) => { g.beginPath(); for (const [x, y] of points) g.lineTo(x * s, y * s); g.closePath(); };

const BOLT = [[0.2, -1], [-0.55, 0.12], [-0.08, 0.12], [-0.3, 1], [0.6, -0.22], [0.1, -0.22], [0.5, -1]];
const CROWN = [[-1, 0.55], [-1, -0.4], [-0.5, 0.08], [0, -0.75], [0.5, 0.08], [1, -0.4], [1, 0.55]];
const CLOUD = [[-0.62, 0.16, 0.42], [0.02, -0.14, 0.58], [0.64, 0.18, 0.4], [0, 0.3, 0.46]];
const PETALS = [0, 1, 2, 3, 4].map((i) => [Math.cos(i * TAU / 5 + UP) * 0.58, Math.sin(i * TAU / 5 + UP) * 0.58, 0.44]);
function lumps(g: G, circles: number[][], s: number, col: string): void {
  for (const [rim, fill] of [[edge(s), C.ink], [0, col]] as const) {
    g.fillStyle = fill;
    for (const [x, y, r] of circles) { g.beginPath(); g.arc(x * s, y * s, r * s + rim, 0, TAU); g.fill(); }
  }
}
function heartPath(g: G, s: number): void {
  g.beginPath(); g.moveTo(0, s * 0.92);
  g.bezierCurveTo(-s * 1.3, s * 0.1, -s * 0.92, -s, 0, -s * 0.36);
  g.bezierCurveTo(s * 0.92, -s, s * 1.3, s * 0.1, 0, s * 0.92); g.closePath();
}

/** The emblems: what a mark, a thought or a find is made of. */
export type Emblem = 'heart' | 'star' | 'drop' | 'bolt' | 'leaf' | 'moon' | 'blossom' | 'swirl' | 'check' | 'bulb' | 'crown' | 'cloud';
const COLOUR: Record<Emblem, string> = { heart: C.coral, star: C.yellow, bolt: C.yellow, drop: C.sky, check: C.green, leaf: C.green, moon: C.yellow, blossom: C.paper, swirl: C.sky, bulb: C.yellow, crown: C.yellow, cloud: C.paper };
/** Draws an emblem of size `s` at the origin. `part` of 1 draws a line emblem only so far. */
export function emblem(g: G, name: Emblem, s: number, col = COLOUR[name], part = 1): void {
  const line = edge(s);
  switch (name) {
    case 'heart': heartPath(g, s); paint(g, col, line); break;
    case 'star':
      g.beginPath();
      for (let i = 0; i < 10; i += 1) { const r = i % 2 ? s * 0.5 : s; g.lineTo(Math.cos(UP + (i * TAU) / 10) * r, Math.sin(UP + (i * TAU) / 10) * r); }
      g.closePath(); paint(g, col, line); break;
    case 'drop':
      g.beginPath(); g.moveTo(0, -s * 1.15); g.bezierCurveTo(s * 0.95, s * 0.05, s * 0.8, s, 0, s);
      g.bezierCurveTo(-s * 0.8, s, -s * 0.95, s * 0.05, 0, -s * 1.15); g.closePath(); paint(g, col, line); break;
    case 'bolt': polygon(g, BOLT, s); paint(g, col, line); break;
    case 'crown': polygon(g, CROWN, s); paint(g, col, line); g.beginPath(); g.arc(0, s * 0.16, s * 0.17, 0, TAU); paint(g, C.coral, edge(s, 1.3)); break;
    case 'cloud': lumps(g, CLOUD, s, col); break;
    case 'blossom': lumps(g, PETALS, s, col); g.beginPath(); g.arc(0, 0, s * 0.34, 0, TAU); paint(g, C.yellow, edge(s, 1.4)); break;
    case 'leaf':
      g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.95, 0, 0, s); g.quadraticCurveTo(-s * 0.95, 0, 0, -s); g.closePath(); paint(g, col, line);
      g.beginPath(); g.moveTo(0, -s * 0.55); g.lineTo(0, s * 0.6); g.lineWidth = edge(s, 1.2); g.strokeStyle = C.ink; g.stroke(); break;
    case 'moon':
      g.beginPath(); g.moveTo(s * 0.35, -s * 0.94); g.bezierCurveTo(-s * 1.3, -s * 0.78, -s * 1.3, s * 0.78, s * 0.35, s * 0.94);
      g.bezierCurveTo(-s * 0.5, s * 0.46, -s * 0.5, -s * 0.46, s * 0.35, -s * 0.94); g.closePath(); paint(g, col, line); break;
    case 'swirl':
      g.beginPath();
      for (let i = 0; i <= Math.round(22 * part); i += 1) { const r = s * (0.12 + 0.04 * i); g.lineTo(Math.cos((i / 22) * 10.4) * r, Math.sin((i / 22) * 10.4) * r); }
      rope(g, s * 0.3, col); break;
    case 'check': {
      const first = unit(part / 0.38); const second = unit((part - 0.38) / 0.62);
      g.beginPath(); g.moveTo(-0.62 * s, 0.02 * s); g.lineTo((-0.62 + 0.44 * first) * s, (0.02 + 0.48 * first) * s);
      if (second > 0) g.lineTo((-0.18 + 0.84 * second) * s, (0.5 - 1.02 * second) * s);
      rope(g, s * 0.3, col, LINE * 2); break;
    }
    case 'bulb':
      g.beginPath(); g.roundRect(-s * 0.26, s * 0.42, s * 0.52, s * 0.46, s * 0.1); paint(g, C.paper, edge(s * 0.6));
      g.beginPath(); g.arc(0, -s * 0.18, s * 0.62, Math.PI * 0.68, Math.PI * 0.32); g.lineTo(s * 0.26, s * 0.48); g.lineTo(-s * 0.26, s * 0.48); g.closePath(); paint(g, col, edge(s * 0.6)); break;
  }
}

/** A few of one emblem, each with its own moment, size and way to go. */
function many(n: number, life: number, gap: number, layer: Layer | undefined, one: (i: number) => (g: G, k: number, t: number) => void): void {
  const each = Array.from({ length: n }, (_, i) => one(i));
  add(life + (n - 1) * gap, (g, _k, t) => each.forEach((draw, i) => {
    const own = t - i * gap;
    if (own < 0 || own >= life) return;
    g.save(); draw(g, own / life, own); g.restore();
  }), layer);
}
/** One emblem that appears, holds and goes. */
function single(name: Emblem, x: number, y: number, { size = 10, life = 0.8, col, layer, rot = 0 }: Options, motion: (g: G, k: number, t: number) => void = () => undefined): void {
  add(life, (g, k, t) => { const s = size * grow(k); if (s < SMALLEST) return; g.translate(x, y); g.rotate(rot); motion(g, k, t); emblem(g, name, s, col); }, layer);
}

export function hearts(x: number, y: number, { n = 4, size = 10, life = 0.9, col = C.coral, layer, spread = 30, rise = 46, gap = 0.07 }: Options = {}): void {
  sfx.heart(n);
  many(n, life, gap, layer, (i) => {
    const side = n === 1 ? 0 : ((i / (n - 1)) * 2 - 1) * spread * rand(0.75, 1) * (i % 2 ? 1 : 0.8);
    const far = rise * (i % 2 ? rand(0.45, 0.7) : rand(0.9, 1.25)); const big = size * (i % 2 ? rand(0.7, 0.85) : rand(0.95, 1.1)); const turn = rand(-0.35, 0.35); const phase = rand(0, TAU);
    return (g, k, t) => {
      const s = big * grow(k, 0.2, 0.4);
      if (s < SMALLEST) return;
      g.translate(x + side + Math.sin(t * 6 + phase) * 5 * k, y - drift(far, t, 2.6)); g.rotate(turn + Math.sin(t * 6 + phase) * 0.12); emblem(g, 'heart', s, col);
      if (s > 6) { g.beginPath(); g.arc(-s * 0.42, -s * 0.3, s * 0.2, Math.PI * 1.05, Math.PI * 1.6); g.lineWidth = Math.max(1.2, s * 0.14); g.strokeStyle = C.paper; g.stroke(); }
    };
  });
}
export function stars(x: number, y: number, { n = 5, size = 9, life = 0.75, col = C.yellow, layer, dir = UP, arc = Math.PI * 1.1, far = 60, fall = 70, r0 = 0 }: Options = {}): void {
  sfx.star(n);
  many(n, life, 0.012, layer, (i) => {
    const a = dir + (n === 1 ? 0 : (i / (n - 1) - 0.5) * arc) + rand(-0.12, 0.12); const go = far * rand(0.7, 1.15); const big = size * rand(0.7, 1.15); const turn = rand(0, TAU); const spin = rand(-5, 5);
    return (g, k, t) => { const s = big * grow(k, 0.18, 0.45); const d = r0 + drift(go, t, 5); if (s < SMALLEST) return; g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d + fall * t * t); g.rotate(turn + spin * t); emblem(g, 'star', s, col); };
  });
}
export function confetti(x: number, y: number, { n = 14, size = 8, life = 1, layer, dir = UP, arc = Math.PI * 0.95, far = 95, fall = 210 }: Options = {}): void {
  sfx.confetti(n);
  many(n, life, 0, layer, (i) => {
    const a = dir + (i / Math.max(1, n - 1) - 0.5) * arc + rand(-0.1, 0.1); const go = far * rand(0.55, 1.2); const big = size * rand(0.75, 1.15); const turn = rand(0, TAU); const spin = rand(-7, 7); const flip = rand(5, 11);
    return (g, k, t) => {
      const s = big * grow(k, 0.12, 0.3); const d = drift(go, t, 4.5);
      if (s < SMALLEST) return;
      const w = s * Math.max(0.28, Math.abs(Math.cos(turn + flip * t))); const h = s * 0.5;
      g.translate(x + Math.cos(a) * d + Math.sin(turn + t * 5) * 6 * k, y + Math.sin(a) * d + fall * t * t); g.rotate(turn + spin * t);
      g.beginPath(); g.roundRect(-w, -h, w * 2, h * 2, Math.min(w, h) * 0.5); paint(g, CONFETTI[i % CONFETTI.length], edge(s, 1.5));
    };
  });
}
export function drops(x: number, y: number, { n = 3, size = 6, life = 0.6, layer, spread = 20, fall = 46, gap = 0.1 }: Options = {}): void {
  sfx.drop(n);
  many(n, life, gap, layer, (i) => { const side = n === 1 ? 0 : (i / (n - 1) - 0.5) * spread + rand(-3, 3); const big = size * rand(0.8, 1.1); return (g, k) => { const s = big * grow(k, 0.25, 0.3); if (s < SMALLEST) return; g.translate(x + side, y + fall * k * k); emblem(g, 'drop', s); }; });
}
export function clouds(x: number, y: number, { n = 2, size = 11, life = 0.55, col = C.rose, layer, dir = 1, far = 26, rise = 8 }: Options = {}): void {
  sfx.cloud();
  many(n, life, 0.04, layer, (i) => { const go = far * (1 - i * 0.42); const big = size * (1 - i * 0.28); return (g, k, t) => { const s = big * grow(k, 0.25, 0.45); if (s < SMALLEST) return; g.translate(x + dir * drift(go, t, 6), y - drift(rise * (i ? 1.8 : 0.6), t, 3)); g.scale(dir, 1); emblem(g, 'cloud', s, col); }; });
}
export function bubbles(x: number, y: number, { n = 3, size = 5, life = 0.55, col = C.mist, layer, rise = 26 }: Options = {}): void {
  sfx.bubbles();
  many(n, life, 0.05, layer, (i) => { const side = (i - (n - 1) / 2) * size * 2.1 + rand(-2, 2); const go = rise * rand(0.7, 1.2); const big = size * rand(0.7, 1.15); return (g, k, t) => { const s = big * grow(k, 0.25, 0.4); if (s < SMALLEST) return; g.beginPath(); g.arc(x + side, y - drift(go, t, 3.5), s, 0, TAU); paint(g, col, edge(s, 1.5)); }; });
}
/** Short lines that say "up!" or "down!" under a jump. */
export function streaks(x: number, y: number, { n = 5, size = 26, life = 0.34, layer, dir = Math.PI / 2, spread = 50, far = 18 }: Options = {}): void {
  sfx.streaks();
  const cx = Math.cos(dir); const cy = Math.sin(dir);
  many(n, life, 0.02, layer, (i) => { const o = (i / Math.max(1, n - 1) - 0.5) * spread + rand(-3, 3); const long = size * rand(0.55, 1.1); return (g, k) => { const len = long * (1 - k); const d = far * easeOut(k); if (len < 1) return; g.strokeStyle = bareLine(); g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - cy * o + cx * d, y + cx * o + cy * d); g.lineTo(x - cy * o + cx * (d + len), y + cx * o + cy * (d + len)); g.stroke(); }; });
}
export const twinkle = (x: number, y: number, o: Options = {}) => { sfx.twinkle(); single('star', x, y, { life: 0.55, ...o }, (g, k) => g.rotate(k * 1.2)); };
export const bolt = (x: number, y: number, o: Options = {}) => { sfx.bolt(); single('bolt', x, y, { size: 26, life: 0.42, rot: 0.2, ...o }, (g, k, t) => g.translate(k < 0.55 ? (Math.floor(t / 0.045) % 2 ? 1.6 : -1.6) : 0, 0)); };
export const blossom = (x: number, y: number, o: Options = {}) => { sfx.blossom(); single('blossom', x, y, { rot: rand(-0.6, 0.6), ...o }, (g, k) => g.rotate(k * 0.9)); };
export const leaf = (x: number, y: number, o: Options = {}) => { sfx.leaf(); const { far = 16, dir = -1 } = o; single('leaf', x, y, { size: 7, life: 0.9, ...o }, (g, _k, t) => { g.translate(Math.cos(dir) * drift(far, t, 2.4) + Math.sin(t * 5) * 3, Math.sin(dir) * drift(far, t, 2.4)); g.rotate(0.7 + Math.sin(t * 5) * 0.35); }); };
export const moon = (x: number, y: number, o: Options = {}) => { sfx.moon(); single('moon', x, y, { size: 8, life: 0.9, rot: -0.5, ...o }, (g, k) => g.rotate(Math.sin(k * TAU) * 0.22)); };
export const bulb = (x: number, y: number, o: Options = {}) => { sfx.bulb(); single('bulb', x, y, { size: 13, life: 1.1, rot: 0.18, ...o }, (g, k) => g.rotate(Math.sin(k * 16) * 0.06 * (1 - k))); };
export const crown = (x: number, y: number, o: Options = {}) => { sfx.crown(); const { size = 12 } = o; single('crown', x, y, { size, life: 1.3, rot: -0.1, ...o }, (g, k) => g.translate(0, k < 0.16 ? (1 - k / 0.16) ** 2 * -size * 1.4 : 0)); };
export function swirl(x: number, y: number, { size = 9, life = 0.9, col, layer }: Options = {}): void {
  sfx.swirl();
  const turn = rand(-0.5, 0.5);
  add(life, (g, k) => { const s = size * (k > 0.6 ? 1 - ((k - 0.6) / 0.4) ** 2 : 1); if (s < SMALLEST) return; g.translate(x, y); g.rotate(turn + k * 1.4); emblem(g, 'swirl', s, col, unit(k / 0.35)); }, layer);
}
export function check(x: number, y: number, { size = 26, life = 0.95, col, layer, rot = -0.08 }: Options = {}): void {
  sfx.check();
  add(life, (g, k) => { const s = size * (k > 0.65 ? 1 - ((k - 0.65) / 0.35) ** 2 : k > 0.2 ? 1 + 0.12 * Math.sin(unit((k - 0.2) / 0.15) * Math.PI) : 1); if (s < SMALLEST) return; g.translate(x, y); g.rotate(rot); emblem(g, 'check', s, col, unit(k / 0.2)); }, layer);
}
export function bang(x: number, y: number, { size = 22, life = 0.7, col = C.coral, layer, rot = -0.22 }: Options = {}): void {
  sfx.bang();
  add(life, (g, k) => { const s = size * grow(k, 0.2, 0.35); if (s < SMALLEST) return; g.translate(x, y); g.rotate(rot + Math.sin(k * 14) * 0.05 * (1 - k)); polygon(g, [[-0.36, -1], [0.36, -1], [0.15, 0.26], [-0.15, 0.26]], s); paint(g, col, edge(s * 0.5)); g.beginPath(); g.arc(0, s * 0.76, s * 0.25, 0, TAU); paint(g, col, edge(s * 0.5)); }, layer);
}
export function plane(x: number, y: number, { size = 13, life = 0.85, layer, dir = -2.5, far = 90, lift = 16 }: Options = {}): void {
  sfx.plane();
  const flip = Math.cos(dir) < 0 ? -1 : 1;
  add(life, (g, k) => {
    const s = size * grow(k, 0.15, 0.3); if (s < SMALLEST) return;
    const d = far * easeOut(k); const bow = Math.sin(k * Math.PI) * lift * flip;
    g.translate(x + Math.cos(dir) * d - Math.sin(dir) * bow, y + Math.sin(dir) * d + Math.cos(dir) * bow); g.rotate(dir + Math.cos(k * Math.PI) * 0.3 * flip); g.scale(1, flip);
    polygon(g, [[1, 0], [-0.45, 0], [-0.3, 0.62]], s); paint(g, C.sky, edge(s, 1.5)); polygon(g, [[1, 0], [-0.95, -0.62], [-0.45, 0]], s); paint(g, C.paper, edge(s, 1.5));
  }, layer);
}
/** A sun behind someone who has just arrived. */
export function rays(x: number, y: number, { n = 12, size = 34, life = 0.9, col = C.yellow, layer, r = 80 }: Options = {}): void {
  sfx.rays();
  const half = (TAU / n) * 0.27;
  add(life, (g, k, t) => {
    const out = grow(k, 0.2, 0.4); if (out <= 0.03) return;
    const R = r * (0.5 + 0.5 * out); g.translate(x, y); g.rotate(t * 0.5);
    for (let i = 0; i < n; i += 1) { const a = (i * TAU) / n; const len = size * out * (i % 2 ? 0.62 : 1); g.beginPath(); g.moveTo(Math.cos(a - half) * R * 0.9, Math.sin(a - half) * R * 0.9); g.lineTo(Math.cos(a) * (R + len), Math.sin(a) * (R + len)); g.lineTo(Math.cos(a + half) * R * 0.9, Math.sin(a + half) * R * 0.9); g.closePath(); paint(g, col); }
    g.beginPath(); g.arc(0, 0, R * 0.95, 0, TAU); paint(g, col);
  }, layer);
}
export function heartPulse(x: number, y: number, { life = 0.6, col = C.pink, layer, from = 50, to = 110, width = 8 }: Options = {}): void {
  sfx.pulse();
  add(life, (g, k) => { const w = width * (1 - k); if (w < 0.4) return; g.translate(x, y); heartPath(g, from + (to - from) * easeOut(k)); rope(g, w, col, LINE * 2); }, layer);
}
/** Air going out of a circle, and air being drawn into it. */
export function ripple(x: number, y: number, { life = 1.4, col = C.sky, layer, from = 86, to = 116, width = 6 }: Options = {}): void {
  add(life, (g, k) => { const w = width * (1 - k); if (w < 0.4) return; g.beginPath(); g.arc(x, y, from + (to - from) * easeOut(k), 0, TAU); rope(g, w, col, Math.min(1.3, w * 0.3) * 2); }, layer);
}
export function gather(x: number, y: number, { n = 10, size = 4.5, life = 1.4, col = C.sky, layer, from = 116, to = 92 }: Options = {}): void {
  many(n, life, 0.02, layer, (i) => { const a = (i / n) * TAU + rand(-0.12, 0.12); const big = size * rand(0.75, 1.15); return (g, k) => { const s = big * grow(k, 0.2, 0.35); const r = from + (to - from) * k * k; if (s < SMALLEST) return; g.beginPath(); g.arc(x + Math.cos(a + k * 0.35) * r, y + Math.sin(a + k * 0.35) * r, s, 0, TAU); paint(g, col, edge(s, 1.5)); }; });
}
/** A thought without words: two or three emblems in a bubble, kept inside `within`. */
export function thought(x: number, y: number, icons: Emblem[], { size = 11, life = 3, side = -1, within, here = () => true }: Options & { side?: number; within?: { left: number; right: number; top: number }; /** Whether the one who thinks it is still on the page. */ here?: () => boolean } = {}): void {
  const pitch = size * 2.5; const w = pitch * icons.length + size * 1.1; const h = size * 3.1;
  let cx = x + side * (w / 2 + size * 0.9); let cy = y - h / 2 - size * 1.5;
  if (within) { cx = Math.max(within.left + w / 2 + 5, Math.min(within.right - w / 2 - 5, cx)); cy = Math.max(within.top + h / 2 + 5, cy); }
  add(life, (g, k, t) => {
    if (!here()) return;
    const s = grow(k, 0.1, 0.14); if (s < 0.05) return;
    [0.3, 0.48].forEach((r, i) => { const q = unit((t - i * 0.07) / 0.12) * s; if (q < 0.05) return; g.beginPath(); g.arc(x + side * size * (0.2 + i * 0.75), y - size * (0.35 + i * 0.85), size * r * q, 0, TAU); paint(g, C.paper); });
    const open = unit((t - 0.14) / 0.16) * s; if (open < 0.05) return;
    g.translate(cx, cy); g.scale(open, open); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); paint(g, C.paper);
    icons.forEach((name, i) => { const q = unit((t - 0.42 - i * 0.42) / 0.2); if (q <= 0) return; g.save(); g.translate((i - (icons.length - 1) / 2) * pitch, 0); g.scale(q < 1 ? overshoot(q) : 1, q < 1 ? overshoot(q) : 1); emblem(g, name, size * 0.86); g.restore(); });
  });
}
