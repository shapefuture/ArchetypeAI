/**
 * The coat. Hairs are not simulated: they follow a coarse net of little springs laid round the body, read from a small
 * picture on the graphics card. So tufts swing each in their own time, and a stroke stays combed for a moment.
 */
import * as THREE from 'three';
import type { Coat, Mood } from './world';
import type { Pose } from '../alive/cast';

/** long: length; curl, turns: how wide and how often a hair winds; tuft: how much neighbours lean together. */
export const COATS: Record<Coat, { long: number; curl: number; turns: number; tuft: number }> = {
  plush: { long: 0.14, curl: 0.09, turns: 3.4, tuft: 1.15 },
  fluffy: { long: 0.215, curl: 0.15, turns: 4.2, tuft: 1.55 },
  mohair: { long: 0.205, curl: 0.42, turns: 8.2, tuft: 0.25 },
  velvet: { long: 0.07, curl: 0.03, turns: 2, tuft: 0.5 },
};
/** A feeling shows in the fur too. lift: away from the body, comb: along it. */
interface Style { lift: number; comb: number }
const EASY: Style = { lift: 0.66, comb: 0.78 };
const MOODS: Partial<Record<Mood, Style>> = { angry: { lift: 0.86, comb: 0.5 }, grumpy: { lift: 0.76, comb: 0.64 }, scared: { lift: 0.92, comb: 0.3 }, sad: { lift: 0.48, comb: 1.02 }, sleepy: { lift: 0.52, comb: 0.96 }, numb: { lift: 0.54, comb: 0.9 }, happy: { lift: 0.72, comb: 0.7 } };
const POSES: Partial<Record<Pose, Style>> = { startled: { lift: 1.2, comb: 0.06 }, bashful: { lift: 0.5, comb: 1 }, happy: { lift: 0.5, comb: 1.02 }, bright: { lift: 0.84, comb: 0.56 } };
export const styleOf = (mood: Mood, pose: Pose = 'idle'): Style => POSES[pose] ?? MOODS[mood] ?? EASY;

const WIDE = 24; const TALL = 12; const COUNT = WIDE * TALL;
export class Net {
  private at = new Float32Array(COUNT * 3); private v = new Float32Array(COUNT * 3); private lain = new Float32Array(COUNT * 3); private way: [number, number, number][] = [];
  private data = new Uint16Array(COUNT * 4);
  readonly picture = new THREE.DataTexture(this.data, WIDE, TALL, THREE.RGBAFormat, THREE.HalfFloatType);
  constructor() {
    for (let j = 0; j < TALL; j += 1) for (let i = 0; i < WIDE; i += 1) { const t = ((i + 0.5) / WIDE - 0.5) * Math.PI * 2; const p = (1 - (j + 0.5) / TALL) * Math.PI; this.way.push([Math.sin(p) * Math.sin(t), Math.cos(p), Math.sin(p) * Math.cos(t)]); }
    this.picture.magFilter = this.picture.minFilter = THREE.LinearFilter; this.picture.wrapS = THREE.RepeatWrapping; this.picture.needsUpdate = true;
  }
  /** The body was moved: every tuft is left behind, the loose ones more. */
  push(x: number, y: number, z = 0): void { for (let n = 0; n < COUNT; n += 1) { const loose = 0.75 + 0.5 * ((n * 7919) % 13) / 13; this.v[n * 3] += x * loose; this.v[n * 3 + 1] += y * loose; this.v[n * 3 + 2] += z * loose; } }
  /** A hand went this way over this place, and the fur stays combed for a while. */
  comb(px: number, py: number, pz: number, x: number, y: number): void {
    const l = Math.hypot(px, py, pz) || 1;
    for (let n = 0; n < COUNT; n += 1) { const [a, b, c] = this.way[n]; const near = Math.max(0, 1 - Math.hypot(a - px / l, b - py / l, c - pz / l) / 0.62); if (!near) continue; const k = near * near * (3 - 2 * near); for (const [axis, by] of [[0, x], [1, y]] as const) this.lain[n * 3 + axis] = Math.max(-1.5, Math.min(1.5, this.lain[n * 3 + axis] + by * k)); }
  }
  /** Returns whether anything still moves. */
  step(dt: number): boolean {
    let most = 0; const fade = Math.exp(-dt / 0.9);
    for (let n = 0; n < COUNT; n += 1) { const k = 150 * (0.75 + 0.5 * ((n * 104729) % 17) / 17); for (let a = 0; a < 3; a += 1) { const i = n * 3 + a; this.lain[i] *= fade; for (let s = 0; s < 2; s += 1) { this.v[i] += (-k * (this.at[i] - this.lain[i]) - 8.5 * this.v[i]) * dt * 0.5; this.at[i] += this.v[i] * dt * 0.5; } most = Math.max(most, Math.abs(this.at[i]), Math.abs(this.v[i]) * 0.1); } }
    if (most < 0.012) this.rest(); else this.write(); return most >= 0.012;
  }
  rest(): void { this.at.fill(0); this.v.fill(0); this.lain.fill(0); this.write(); }
  private write(): void { for (let n = 0; n < COUNT; n += 1) for (let a = 0; a < 3; a += 1) this.data[n * 4 + a] = THREE.DataUtils.toHalfFloat(Math.max(-1.6, Math.min(1.6, this.at[n * 3 + a]))); this.picture.needsUpdate = true; }
}
