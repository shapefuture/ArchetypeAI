/**
 * The engine under everything that answers (the owner's "alive world" skill). One clock: `advance` is the only place time
 * moves. Whatever starts also ends, and when nothing is live the clock stops and its layer leaves the page, so a page at
 * rest costs nothing.
 */
import { motionNow } from './motion';

export type Draw = (g: CanvasRenderingContext2D, k: number, t: number) => void;
interface Particle { t: number; life: number; draw: Draw }
/** A canvas behind a component. Marks on it use page positions, like those on the front layer. */
export interface Layer { canvas: HTMLCanvasElement; live: Particle[]; dirty: boolean }

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
let now = 0;
let last = 0;
let frame = 0;
let paused = false;
let timers: { at: number; run: () => void }[] = [];
const steps = new Set<(dt: number) => boolean>();
const layers = new Set<Layer>();
let front: Layer | null = null;

const busy = () => timers.length > 0 || steps.size > 0 || [...layers].some((layer) => layer.live.length > 0 || layer.dirty);
/** The clock does not run at rest. Whatever asks for it next first gets the time that went by. */
function catchUp(): void {
  if (frame || paused || busy()) return;
  const at = performance.now();
  now += Math.max(0, at - last) / 1000;
  last = at;
}
/** The clock in seconds. */
export function clockNow(): number { catchUp(); return now; }

function frontLayer(): Layer {
  if (!front) {
    const canvas = document.createElement('canvas');
    canvas.className = 'alive-layer';
    canvas.setAttribute('aria-hidden', 'true');
    front = { canvas, live: [], dirty: false };
    layers.add(front);
  }
  if (!front.canvas.isConnected) document.body.append(front.canvas);
  return front;
}
export function backLayer(canvas: HTMLCanvasElement): Layer {
  const layer = { canvas, live: [], dirty: false };
  layers.add(layer);
  return layer;
}
export function dropLayer(layer: Layer): void { layer.live = []; layers.delete(layer); }

/** A mark: it lives for `life` seconds and draws itself. Only Lively has marks; Gentle and Still do without. */
export function add(life: number, draw: Draw, layer?: Layer): void {
  if (motionNow() !== 'lively' || document.hidden) return;
  catchUp();
  const on = layer ?? frontLayer();
  on.live.push({ t: 0, life, draw });
  on.dirty = true;
  start();
}
/** Takes every mark off the page at once: it has turned to another. */
export function clearMarks(): void { for (const layer of layers) layer.live = []; }
/** Runs once after `ms` on the clock. Returns a way to cancel it. */
export function later(ms: number, run: () => void): () => void {
  catchUp();
  const timer = { at: now + ms / 1000, run };
  timers.push(timer);
  start();
  return () => { timers = timers.filter((other) => other !== timer); };
}
/** Runs on every frame until it returns false. */
export function each(step: (dt: number) => boolean): void { catchUp(); steps.add(step); start(); }

/** A damped spring. Its velocity survives a change of target, so a new input blends into the old motion. */
export class Spring {
  v = 0;
  to: number;
  constructor(public x = 0, public k = 300, public d = 14) { this.to = x; }
  step(dt: number): number {
    for (let n = Math.ceil(dt / 0.008), h = n ? dt / n : 0; n > 0; n -= 1) {
      this.v += (-this.k * (this.x - this.to) - this.d * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  /** At rest means at its own target and slow. A lean that is being held is a pose, not motion. */
  resting(near = 0.001, slow = 0.01): boolean { return Math.abs(this.x - this.to) < near && Math.abs(this.v) < slow; }
  rest(at = this.to): void { this.x = this.to = at; this.v = 0; }
}

function paint(layer: Layer, dt: number): void {
  if (!layer.live.length && !layer.dirty) return;
  const { canvas } = layer;
  const g = canvas.getContext('2d');
  const box = layer === front ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight } : canvas.getBoundingClientRect();
  if (!g || !canvas.isConnected || !box.width) { layer.live = []; layer.dirty = false; if (layer === front) canvas.remove(); return; }
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(box.width * ratio);
  const height = Math.round(box.height * ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, box.width, box.height);
  g.translate(-box.left, -box.top);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  layer.live = layer.live.filter((mark) => (mark.t += dt) < mark.life);
  for (const mark of layer.live) { g.save(); mark.draw(g, mark.t / mark.life, mark.t); g.restore(); }
  layer.dirty = layer.live.length > 0;
  if (layer === front && !layer.dirty) canvas.remove();
}

/** Moves time on. Everything else only asks for it. */
export function advance(dt: number): void {
  now += dt;
  const due = timers.filter((timer) => timer.at <= now).sort((a, b) => a.at - b.at);
  if (due.length) timers = timers.filter((timer) => timer.at > now);
  for (const timer of due) timer.run();
  for (const step of [...steps]) if (!step(dt)) steps.delete(step);
  for (const layer of [...layers]) paint(layer, dt);
}
function loop(at: number): void {
  frame = 0;
  const dt = clamp((at - last) / 1000, 0, 0.034);
  last = at;
  if (!paused) advance(dt);
  if (busy() && !document.hidden) frame = requestAnimationFrame(loop);
}
function start(): void {
  if (frame || typeof document === 'undefined' || document.hidden) return;
  last = performance.now();
  frame = requestAnimationFrame(loop);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && busy()) start(); });

/** True when nothing is moving, drawn or waiting. */
export const atRest = (): boolean => !busy();
/** For checks: stop the clock and step it by hand. */
export const lab = { pause(on: boolean) { paused = on; }, advance, atRest };
