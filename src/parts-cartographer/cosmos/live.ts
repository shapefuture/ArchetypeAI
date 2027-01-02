/**
 * A character that is here now: it turns to you, changes its face, puts things on and hides under its blanket, all on
 * springs of the one clock (alive/clock.ts). At rest it is a picture and costs nothing.
 */
import type { Pose } from '../alive/cast';
import { each, Spring } from '../alive/clock';
import { motionNow } from '../alive/motion';
import { Being, blend, clamp, type Colour, type Look } from './being';
import { Net } from './coat';
import { FACE_KEYS, type Face } from './faces';
import type { Thing } from './sewing';
import { drawing, FLAT, isWeak, lookOf, paint, tiltOf, type Frame } from './studio';
import { EXTRAS, HEADS, KINDS, PATTERNS, type World } from './world';

/** What the canvas shows. It is larger than the body, so that a ring, a flame or a hat has room (ui/ink.css, .alive-view). */
export const LIVE_FRAME: Frame = { height: 3.1, bottom: -0.25 };
const THINGS = [...HEADS.slice(1), ...EXTRAS] as Thing[];
type Bends = 'lift' | 'comb' | 'hand' | 'size' | 'glow' | 'open' | 'roll' | 'turn' | 'nod' | 'blink' | 'orbit' | 'gx' | 'gy' | 'dye' | 'ward';

export class LiveWorld {
  private being = isWeak() ? new Being('card', false) : new Being('close');
  /** Without a graphics chip: a lighter body, only for the time it moves. */
  private quick: Being | null = null;
  private net = new Net();
  private hand: { x: number; y: number; t: number } | null = null;
  private small: Being | null = null;
  private ward: World | null = null;
  private springs = new Map<string, Spring>();
  private from: [Colour, Colour];
  private to: [Colour, Colour];
  private pose: Pose = 'idle';
  private warm = false;
  private moving = false;
  private gone = false;
  private queued = 0;
  private best = 1;
  private slow = 0;
  private last = 0;

  constructor(private canvas: HTMLCanvasElement, private world: World, private glow: number) {
    const look = lookOf(world, glow); this.from = this.to = [look.wool, look.shade];
    this.eachTarget(look, (name, value, k, d) => this.springs.set(name, new Spring(value, k, d)));
    const bends: Record<Bends, [number, number, number]> = { size: [look.size, 160, 13], glow: [look.glow, 110, 12], open: [look.open, 90, 14], roll: [tiltOf(world), 90, 9], turn: [-0.1, 60, 11], nod: [0, 80, 13], blink: [0, 1400, 75], orbit: [0.7, 14, 6], gx: [0, 160, 24], gy: [0, 160, 24], dye: [1, 60, 16], ward: [0, 120, 13], lift: [look.style!.lift, 320, 11], comb: [look.style!.comb, 200, 14], hand: [0, 90, 15] };
    this.being.net = this.net;
    for (const [name, [x, k, d]] of Object.entries(bends)) this.springs.set(name, new Spring(x, k, d));
    if (isWeak()) { this.best = 0.4; this.quick = new Being('map', false); this.quick.net = this.net; }
    this.draw();
  }
  private eachTarget(look: Look, run: (name: string, value: number, k: number, d: number) => void): void {
    for (const k of KINDS) run(`kind:${k}`, look.kinds[k], 120, 16); for (const p of PATTERNS) run(`pattern:${p}`, look.patterns[p], 120, 22);
    for (const f of FACE_KEYS) run(`face:${f}`, look.face[f], 260, 24); for (const t of THINGS) run(`thing:${t}`, look.things[t] ?? 0, 240, 15);
  }
  private spring(name: Bends): Spring { return this.springs.get(name)!; }

  /** Other looks for the same character. It changes into them; it is not replaced. */
  dress(world: World, glow: number): void { this.world = world; this.glow = glow; this.aim(); }
  show(pose: Pose): void { if (pose === 'blink' && this.pose !== 'blink') this.spring('orbit').v += 0.2; this.pose = pose; this.aim(); }
  /** Held close, it lets its blanket down a little and shines. */
  hold(on: boolean): void { this.warm = on; this.aim(); }
  /** Turns to where the hand is: -1 to 1 each way. */
  face(x: number, y = 0): void { this.spring('turn').to = -0.1 + x * 0.42; this.spring('nod').to = -y * 0.12; this.spring('gx').to = clamp(x, -1, 1) * 0.7; this.spring('gy').to = clamp(y, -1, 1) * 0.5; this.wake(); }
  /** The little one it looks after, going round it like a moon. */
  keep(world: World | null): void { if (world) this.ward = world; this.spring('ward').to = world ? 1 : 0; if (world && !this.small) this.small = new Being('card', !isWeak()); this.aim(); }
  /** Its fur is left behind when it is moved, and swings back. */
  push(x: number, y: number): void { this.net.push(x, y); this.wake(); }
  /** A hand in its fur, at this place of the page, or nowhere. */
  touch(clientX?: number, clientY = 0): void {
    const box = this.canvas.getBoundingClientRect(); const at = clientX === undefined || !box.width ? null : { x: (clientX - box.left) / box.width, y: (clientY - box.top) / box.height };
    this.spring('hand').to = at ? 1 : 0;
    if (at) { const size = this.spring('size').x; const x = ((at.x - 0.5) * LIVE_FRAME.height * this.canvas.clientWidth) / this.canvas.clientHeight / size; const y = (LIVE_FRAME.bottom + LIVE_FRAME.height * (1 - at.y)) / size - 0.84 - (this.world.extras.includes('pillow') ? 0.22 : 0); const z = Math.sqrt(Math.max(0.05, 0.9 - x * x - y * y)); this.being.fur.touch.set(x, y, z, 0); this.quick?.fur.touch.set(x, y, z, 0); if (this.hand) this.net.comb(x, y, z, (x - this.hand.x) * 5, (y - this.hand.y) * 5); this.hand = { x, y, t: 0 }; } else this.hand = null;
    this.wake();
  }
  /** One turn of whatever goes round it. */
  swing(): void { if (motionNow() === 'still') return; this.spring('orbit').to += Math.PI * 2; this.wake(); }

  private aim(): void {
    const look = lookOf(this.world, this.glow, this.pose); this.eachTarget(look, (name, value) => { this.springs.get(name)!.to = value; });
    if (this.spring('ward').to) this.springs.get('thing:moonlet')!.to = 0; // the little one takes the moon's place
    const hides = look.open < 0.985; const shy = this.pose === 'startled' || this.pose === 'bashful';
    this.spring('lift').to = look.style!.lift; this.spring('comb').to = look.style!.comb; this.spring('size').to = look.size; this.spring('glow').to = look.glow + (this.warm ? 0.3 : 0); this.spring('roll').to = tiltOf(this.world) + (this.pose === 'aim' ? 0.08 : 0); this.spring('blink').to = this.pose === 'blink' ? 1 : 0;
    this.spring('open').to = !hides ? 1 : this.warm ? Math.min(0.9, look.open + 0.34) : shy ? Math.max(0, look.open - 0.16) : this.pose === 'bright' || this.pose === 'happy' ? Math.min(0.9, look.open + 0.2) : look.open;
    if (String(look.wool) !== String(this.to[0])) { const m = clamp(this.spring('dye').x); this.from = [blend(this.from[0], this.to[0], m), blend(this.from[1], this.to[1], m)]; this.to = [look.wool, look.shade]; const dye = this.spring('dye'); dye.x = 0; dye.to = 1; }
    this.wake();
  }
  private wake(): void {
    if (this.moving || this.gone) return;
    this.moving = true; this.last = 0;
    each((dt) => {
      if (this.gone || !this.canvas.isConnected) { this.moving = false; return false; }
      const still = motionNow() === 'still'; let busy = false; if (still) this.net.rest(); else { this.net.push(-this.spring('turn').v * dt * 34, 0, 0); if (this.net.step(dt)) busy = true; }
      for (const spring of this.springs.values()) { if (still) spring.rest(); else { spring.step(dt); if (!spring.resting(0.0015, 0.01)) busy = true; } }
      if (!busy) for (const spring of this.springs.values()) spring.rest();
      this.moving = busy; this.soon(); return busy;
    });
  }
  /** At most one drawing a frame, however many steps the clock took. */
  private soon(): void { if (!this.queued) this.queued = requestAnimationFrame(() => { this.queued = 0; if (!this.gone) this.draw(); }); }
  private sitting = 0;
  /** At rest the picture is exposed again and again, each time from a hair's breadth elsewhere, until it is as soft as a photograph. Any movement ends the sitting. */
  private settle(beings: Being[]): void {
    const mine = ++this.sitting; let whole = 64; let turn = 0; const from = performance.now();
    const next = () => {
      if (mine !== this.sitting || this.moving || this.gone || !this.canvas.isConnected) return;
      try { for (let i = 0; i < 2; i += 1) { turn += 1; paint(this.canvas, beings, LIVE_FRAME, turn, turn >= 8 && i === 1); } } catch { return; }
      if (turn === 8 && (performance.now() - from) / turn > 60) whole = 16; // a slow device is done sooner
      if (turn < whole) requestAnimationFrame(next); else this.canvas.dataset.settled = 'true';
    };
    requestAnimationFrame(next);
  }
  private draw(): void {
    this.sitting += 1; delete this.canvas.dataset.settled;
    // A slow device gets less wool while it moves, and all of it again as soon as it rests.
    const at = performance.now(); if (this.moving && this.last) { this.slow = at - this.last > 30 ? this.slow + 1 : Math.max(0, this.slow - 0.5); if (this.slow > 5) { this.best = Math.max(0.3, this.best - 0.25); this.slow = 0; } } this.last = at;
    const quality = this.moving ? this.best : 1; const ratio = Math.min(2, window.devicePixelRatio || 1) * (quality < 1 ? 0.5 + quality / 2 : 1);
    const w = Math.round(this.canvas.clientWidth * ratio); const h = Math.round(this.canvas.clientHeight * ratio); if (!w || !h) return;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const x = (name: string) => this.springs.get(name)!.x; const shares = <K extends string>(list: readonly K[], kind: string, whole: boolean) => { const raw = list.map((k) => Math.max(0, x(`${kind}:${k}`))); const sum = whole ? raw.reduce((a, b) => a + b, 0) || 1 : 1; return Object.fromEntries(list.map((k, i) => [k, raw[i] / sum])) as Record<K, number>; };
    const face = Object.fromEntries(FACE_KEYS.map((k) => [k, x(`face:${k}`)])) as Face;
    Object.assign(face, { gx: clamp(face.gx + x('gx'), -1, 1), gy: clamp(face.gy + x('gy'), -1, 1), ch: clamp(face.ch), hug: clamp(face.hug), tear: clamp(face.tear), low: Math.max(0, face.low), mO: Math.max(0, face.mO), mU: Math.max(0, face.mU) });
    const m = clamp(x('dye')); const size = x('size'); const being = (this.moving && this.quick) || this.being;
    being.set({ kinds: shares(KINDS, 'kind', true), patterns: shares(PATTERNS, 'pattern', false), badge: this.world.badge, face, wool: blend(this.from[0], this.to[0], m), shade: blend(this.from[1], this.to[1], m), size, glow: clamp(x('glow'), 0, 1.4), open: x('open'), style: { lift: x('lift'), comb: x('comb') }, coat: this.world.coat, things: shares(THINGS, 'thing', false) }, { turn: x('turn'), nod: x('nod'), roll: x('roll'), blink: x('blink'), orbit: x('orbit') }, quality);
    being.fur.touch.w = Math.max(0, x('hand'));
    const beings = [being]; const near = x('ward');
    if (this.small && this.ward && near > 0.02) {
      const o = x('orbit'); const look = lookOf(this.ward, 0.5, this.warm ? 'happy' : 'idle'); look.size *= 0.5 * near;
      this.small.set(look, { turn: 0.25, blink: x('blink') }, quality); this.small.group.position.set(-Math.cos(o) * 1.34, 1.02 * size + 0.1 + Math.sin(o) * 0.14, Math.sin(o) * 0.9); beings.push(this.small);
    }
    const still = !this.moving; const whole = () => { paint(this.canvas, beings, LIVE_FRAME); this.canvas.dataset.drawn = 'true'; };
    try { try { whole(); } catch { whole(); } } catch { this.flat(w, h); return; } // a lost surface is asked for again, once
    if (still) { if (isWeak()) this.canvas.dataset.settled = 'true'; else this.settle(beings); }
  }
  /** Without 3D: the flat drawing, as tall as the character would be and on the same ground. It changes its face with the pose. */
  private flat(w: number, h: number): void {
    const img = new Image(); const pose = this.pose; const scale = (1.7 / FLAT.body) * (h / LIVE_FRAME.height); const ground = h * (1 + LIVE_FRAME.bottom / LIVE_FRAME.height);
    img.onload = () => { if (this.gone || pose !== this.pose) return; const g = this.canvas.getContext('2d'); g?.clearRect(0, 0, w, h); g?.drawImage(img, (w - FLAT.width * scale) / 2, ground - FLAT.ground * scale, FLAT.width * scale, FLAT.height * scale); this.canvas.dataset.drawn = 'flat'; };
    img.src = drawing(this.world, pose);
  }
  /** For a canvas that got another size. */
  redraw(): void { this.soon(); }
  dispose(): void { this.gone = true; cancelAnimationFrame(this.queued); this.being.dispose(); this.quick?.dispose(); this.small?.dispose(); }
}
