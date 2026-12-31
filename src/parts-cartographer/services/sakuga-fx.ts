/**
 * Drawn reactions for controls: small ink-and-paper effects on one canvas over the page.
 *
 * Adapted from the Sakuga VFX core the owner supplied (github.com/finktheartist/sakuga-vfx). Only the quiet effects are
 * kept, retyped and recoloured for this app; the impact lettering and large effects are left out. The rules kept from it:
 * two flat tones and an outline, no blur; effects leave by shrinking or thinning, never by fading; nothing a person needs
 * to read depends on an effect. Load it through react-fx.ts, which honours the still / gentle / lively setting.
 */
const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const between = (a: number, b: number) => a + Math.random() * (b - a);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t * t * t;
const overshoot = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

export const PALETTE = { paper: '#FFFFFF', shade: '#CDBFFB', ink: '#1A1A1A', yolk: '#FBE047', coral: '#F7826E' };

export interface Box { x: number; y: number; w: number; h: number }
export type Reaction = 'pin' | 'arrive' | 'saved' | 'meet' | 'gather' | 'gone' | 'step' | 'dive';
type Mode = 'gentle' | 'lively';
type Context = CanvasRenderingContext2D;
/** Draws one effect: `k` runs 0 to 1 over its life, `t` is seconds since it started. */
type Draw = (g: Context, k: number, t: number) => void;
interface Effect { age: number; life: number; draw: Draw }

let canvas: HTMLCanvasElement | null = null;
let context: Context | null = null;
let ratio = 1;
let effects: Effect[] = [];
let frame = 0;
let last = 0;

function fit(): void {
  if (!canvas) return;
  ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
}

function ensureCanvas(): boolean {
  if (canvas?.isConnected) return context !== null;
  if (!canvas) window.addEventListener('resize', fit);
  canvas = document.createElement('canvas');
  canvas.className = 'fx-layer';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  context = canvas.getContext('2d');
  fit();
  return context !== null;
}

function step(now: number): void {
  const g = context;
  if (!g || !canvas) { frame = 0; return; }
  const dt = clamp((now - last) / 1000, 0, 0.034);
  last = now;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, canvas.width / ratio, canvas.height / ratio);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  effects = effects.filter((effect) => (effect.age += dt) < effect.life);
  for (const effect of effects) {
    if (effect.age < 0) continue; // still waiting for its beat
    g.save();
    effect.draw(g, effect.age / effect.life, effect.age);
    g.restore();
  }
  if (effects.length) { frame = requestAnimationFrame(step); return; }
  // Nothing left to draw: the layer goes away, so an idle page has no canvas and no loop.
  frame = 0;
  canvas.remove();
}

function add(life: number, draw: Draw, delay = 0): void {
  if (!ensureCanvas()) return;
  effects.push({ age: -delay, life, draw });
  if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
}

/** How many effects are waiting or on screen. */
export const liveEffects = (): number => effects.length;

/** A flat shape: ink outline, shadow tone, and a paper tone shifted towards the light. */
function cel(g: Context, path: Path2D, line = 1.5, shift = 3, fill = PALETTE.paper): void {
  g.lineWidth = line * 2;
  g.strokeStyle = PALETTE.ink;
  g.stroke(path);
  g.save();
  g.clip(path);
  g.fillStyle = PALETTE.shade;
  g.fill(path);
  g.translate(-shift * 0.6, -shift);
  g.fillStyle = fill;
  g.fill(path);
  g.restore();
}

/** A drawn puff of smoke that swells, drifts and shrinks away. */
function puff(x: number, y: number, o: { size?: number; vx?: number; vy?: number; life?: number; delay?: number } = {}): void {
  const { size = 11, vx = 0, vy = -14, life = 0.75, delay = 0 } = o;
  const lobes = Array.from({ length: 5 }, (_, i) => ({ a: (i / 5) * TAU + between(0, 0.6), d: between(0.3, 0.9) * size, r: between(0.55, 1) * size }));
  lobes.push({ a: 0, d: 0, r: size });
  add(life, (g, k, t) => {
    const scale = overshoot(clamp(t / 0.22)) * (1 - easeIn(clamp((k - 0.5) / 0.5)));
    if (scale < 0.05) return;
    const cx = x + vx * easeOut(k);
    const cy = y + vy * easeOut(k);
    const cloud = new Path2D();
    for (const lobe of lobes) {
      const spread = lobe.d * (0.5 + easeOut(k) * 0.9);
      const px = cx + Math.cos(lobe.a + t * 0.8) * spread;
      const py = cy + Math.sin(lobe.a + t * 0.8) * spread;
      cloud.moveTo(px + lobe.r * scale, py);
      cloud.arc(px, py, lobe.r * scale, 0, TAU);
    }
    cel(g, cloud, 1.4, size * 0.3);
  }, delay);
}

/** Short wedges that shoot out from a point and pull their tails in after them. */
function ticks(x: number, y: number, o: { n?: number; r?: number; len?: number; dir?: number; fan?: number; life?: number; delay?: number; col?: string } = {}): void {
  const { n = 3, r = 18, len = 10, dir = -Math.PI / 2, fan = 0.5, life = 0.42, delay = 0, col = PALETTE.coral } = o;
  add(life, (g, k) => {
    const head = r + len * easeOut(clamp(k / 0.5)) * 1.25;
    const tail = r + len * easeIn(clamp((k - 0.4) / 0.6)) * 1.25;
    if (head - tail < 0.6) return;
    const half = 0.07 + 2.2 / (head + 8);
    const wedges = new Path2D();
    for (let i = 0; i < n; i++) {
      const a = dir + (i - (n - 1) / 2) * fan;
      wedges.moveTo(x + Math.cos(a) * tail, y + Math.sin(a) * tail);
      wedges.lineTo(x + Math.cos(a - half) * head, y + Math.sin(a - half) * head);
      wedges.lineTo(x + Math.cos(a + half) * head, y + Math.sin(a + half) * head);
      wedges.closePath();
    }
    g.lineWidth = 2;
    g.strokeStyle = PALETTE.ink;
    g.stroke(wedges);
    g.fillStyle = col;
    g.fill(wedges);
  }, delay);
}

/** A four-point glint. */
function glint(x: number, y: number, o: { r?: number; life?: number; delay?: number; col?: string } = {}): void {
  const { r = 9, life = 0.6, delay = 0, col = PALETTE.yolk } = o;
  add(life, (g, k, t) => {
    const s = r * Math.sin(k * Math.PI) ** 0.6;
    if (!(s >= 0.6)) return;
    const q = s * 0.18;
    const star = new Path2D();
    star.moveTo(0, -s);
    star.quadraticCurveTo(q, -q, s * 0.78, 0);
    star.quadraticCurveTo(q, q, 0, s);
    star.quadraticCurveTo(-q, q, -s * 0.78, 0);
    star.quadraticCurveTo(-q, -q, 0, -s);
    g.translate(x, y);
    g.rotate(Math.sin(t * 3) * 0.18);
    g.lineWidth = 2.6;
    g.strokeStyle = PALETTE.ink;
    g.stroke(star);
    g.fillStyle = col;
    g.fill(star);
  }, delay);
}

/** A flat ring that widens while its line thins out. */
function ring(x: number, y: number, o: { rx?: number; ry?: number; w?: number; life?: number; delay?: number; col?: string } = {}): void {
  const { rx = 40, ry = 40, w = 5, life = 0.5, delay = 0, col = PALETTE.yolk } = o;
  add(life, (g, k) => {
    const line = w * (1 - easeIn(clamp((k - 0.2) / 0.8)));
    if (line < 0.3) return;
    const grow = 0.35 + easeOut(k) * 0.9;
    g.beginPath();
    g.ellipse(x, y, rx * grow, ry * grow, 0, 0, TAU);
    g.strokeStyle = PALETTE.ink;
    g.lineWidth = line + 2.6;
    g.stroke();
    g.strokeStyle = col;
    g.lineWidth = line;
    g.stroke();
  }, delay);
}

/** An impact star, hollowing out as it leaves. Lively mode only. */
function burst(x: number, y: number, o: { r?: number; spikes?: number; life?: number; delay?: number } = {}): void {
  const { r = 34, spikes = 11, life = 0.34, delay = 0 } = o;
  const reach = Array.from({ length: spikes * 2 }, (_, i) => (i % 2 ? between(0.36, 0.5) : between(0.78, 1.15)));
  const turn = Math.random() * TAU;
  add(life, (g, k) => {
    const size = r * easeOut(clamp(k / 0.3));
    const hollow = 1 + easeIn(clamp((k - 0.35) / 0.65)) * 1.3;
    const star = new Path2D();
    reach.forEach((m, i) => {
      const a = turn + (i / reach.length) * TAU;
      const d = size * (i % 2 ? m * hollow : m);
      if (i) star.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); else star.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    });
    star.closePath();
    cel(g, star, 1.4 * (2 - hollow / 1.3), 3, PALETTE.yolk);
  }, delay);
}

/** Tapered lines closing in on a clear middle, redrawn a few times a second as if by hand. */
function focusLines(x: number, y: number, o: { inner: number; outer: number; n?: number; life?: number }): void {
  const { inner, outer, n = 40, life = 0.5 } = o;
  const draw = () => Array.from({ length: n }, (_, i) => ({ a: (i / n) * TAU + between(-0.05, 0.05), from: inner * between(0.9, 1.35), half: between(0.008, 0.024), soft: Math.random() < 0.4 }));
  let spokes = draw();
  let drawn = 0;
  add(life, (g, k, t) => {
    if (Math.floor(t * 12) !== drawn) { drawn = Math.floor(t * 12); spokes = draw(); }
    const enter = easeOut(clamp(k / 0.3));
    const leave = easeIn(clamp((k - 0.4) / 0.6));
    for (const spoke of spokes) {
      const start = outer + (spoke.from - outer) * enter * (1 - leave);
      if (outer - start < 6) continue;
      const half = spoke.half * (1 - leave * 0.7);
      g.beginPath();
      g.moveTo(x + Math.cos(spoke.a) * start, y + Math.sin(spoke.a) * start);
      g.lineTo(x + Math.cos(spoke.a - half) * outer, y + Math.sin(spoke.a - half) * outer);
      g.lineTo(x + Math.cos(spoke.a + half) * outer, y + Math.sin(spoke.a + half) * outer);
      g.closePath();
      g.fillStyle = spoke.soft ? PALETTE.shade : PALETTE.yolk;
      g.fill();
    }
  });
}

/** One reaction is one or two effects when gentle; lively adds the impact and the follow-through. */
export function perform(reaction: Reaction, box: Box, mode: Mode): void {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const lively = mode === 'lively';
  switch (reaction) {
    case 'pin': // a star was pinned
      if (lively) burst(cx, cy, { r: 26 });
      ticks(cx, cy, { n: lively ? 7 : 5, r: 14, len: lively ? 13 : 9, fan: TAU / (lively ? 7 : 5), col: PALETTE.yolk, delay: lively ? 0.05 : 0 });
      if (lively) glint(cx - 20, cy - 16, { delay: 0.16 });
      return;
    case 'arrive': // a character appeared or changed
      for (const side of [-1, 1]) {
        // At the feet, to either side, so the smoke never covers what stands in front of the character.
        puff(cx + side * box.w * 0.62, box.y + box.h * 0.88, { vx: side * 20, vy: -10, size: lively ? 13 : 9 });
        if (lively) puff(cx + side * box.w * 0.52, box.y + box.h * 0.76, { vx: side * 12, vy: -20, size: 8, delay: 0.08 });
      }
      if (lively) ticks(cx, cy + box.h * 0.1, { n: 6, r: Math.min(box.w, box.h) * 0.44, len: 13, fan: 0.42, delay: 0.06 });
      return;
    case 'saved': // something the person wrote was kept
      ticks(cx, box.y, { n: lively ? 5 : 3, r: 12, len: lively ? 15 : 11, fan: 0.55 });
      if (lively) puff(cx + box.w * 0.34, box.y, { size: 8, vx: 14, delay: 0.1 });
      return;
    case 'meet': // two parts were brought together
      if (lively) burst(cx, cy, { r: Math.min(64, box.h) });
      ring(cx, cy, { rx: Math.min(box.w * 0.5, 150), ry: Math.max(26, box.h * 0.42), delay: lively ? 0.06 : 0 });
      if (lively) ticks(cx, cy, { n: 8, r: Math.min(box.w * 0.3, 96), len: 16, fan: TAU / 8, delay: 0.1 });
      return;
    case 'gone': // something was removed: a puff where it was
      puff(cx, cy, { size: lively ? 15 : 11, vy: -12 });
      if (lively) for (const side of [-1, 1]) puff(cx + side * 20, cy + 5, { size: 8, vx: side * 18, vy: -6, delay: 0.05 });
      return;
    case 'step': // a stage was finished: a glint at the end of the bar
      glint(cx, cy, { r: lively ? 15 : 11, life: 0.7 });
      if (lively) ticks(cx, cy, { n: 5, r: 12, len: 10, fan: 0.6, delay: 0.08 });
      return;
    case 'dive': // into the map: the view rushes towards the middle
      ring(cx, cy, { rx: box.w * 0.6, ry: box.w * 0.6, w: 7, life: 0.55 });
      if (lively) focusLines(window.innerWidth / 2, window.innerHeight / 2, { inner: Math.min(window.innerWidth, window.innerHeight) * 0.3, outer: Math.hypot(window.innerWidth, window.innerHeight) / 2 });
      return;
    case 'gather': // the whole group is together
      for (const [fx, fy, delay] of [[0.1, 0.26, 0.5], [0.9, 0.16, 0.66], [0.5, 0.02, 0.82]]) {
        glint(box.x + box.w * fx, box.y + box.h * fy, { r: lively ? 15 : 11, life: 0.8, delay });
      }
      if (lively) for (const side of [-1, 1]) puff(cx + side * box.w * 0.38, box.y + box.h * 0.94, { vx: side * 24, vy: -8, size: 11, delay: 0.34 });
      return;
  }
}
