/** The sewing box: the shapes of the trinkets. Each is made once and then shared by every character that wears it. */
import * as THREE from 'three';
import type { Extra, Head } from './world';

export type Thing = Exclude<Head, 'none'> | Extra;
type V3 = [number, number, number];
const TAU = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A sphere of even squares, so that a ray is as smooth as a cheek. */
export function ball(n: number): THREE.BufferGeometry {
  const pos: number[] = []; const index: number[] = [];
  for (let side = 0; side < 6; side += 1) {
    const at = pos.length / 3;
    for (let j = 0; j <= n; j += 1) for (let i = 0; i <= n; i += 1) {
      const u = Math.tan((i / n - 0.5) * Math.PI / 2); const v = Math.tan((j / n - 0.5) * Math.PI / 2);
      const p = [[1, v, -u], [-1, v, u], [u, 1, -v], [u, -1, v], [u, v, 1], [-u, v, -1]][side]; const l = Math.hypot(...p);
      pos.push(p[0] / l, p[1] / l, p[2] / l);
    }
    for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) { const a = at + j * (n + 1) + i; index.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index);
  return g;
}
function dyed(g: THREE.BufferGeometry, hex: string, fur: number): THREE.BufferGeometry {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); const n = g.attributes.position.count; const tint = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) tint.set([c[0], c[1], c[2], fur], i * 4);
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 4)); g.deleteAttribute('uv');
  return g;
}
function join(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const all: Record<string, number[]> = { position: [], normal: [], tint: [] }; const index: number[] = [];
  for (const g of list) {
    const at = all.position.length / 3; for (const name of Object.keys(all)) for (const v of g.attributes[name].array) all[name].push(v);
    for (const i of g.index!.array) index.push(i + at);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['tint', 4]] as const) out.setAttribute(name, new THREE.Float32BufferAttribute(all[name], size));
  out.setIndex(index); return out;
}
/** A stuffed tube along a path, thicker and thinner on the way. */
function tube(path: (t: number) => V3, thick: (t: number) => number, hex: string, fur = 1, steps = 48, round = 16, squash = 1): THREE.BufferGeometry {
  const pts = Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector3(...path(i / steps))); const pos: number[] = []; const normal: number[] = []; const index: number[] = [];
  let side = new THREE.Vector3(0, 0, 1);
  pts.forEach((p, i) => {
    const t = pts[Math.min(steps, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); const b = side.clone().addScaledVector(t, -side.dot(t)).normalize(); const n = b.clone().cross(t); side = b; const r = Math.max(0.0015, thick(i / steps));
    for (let j = 0; j <= round; j += 1) { const a = (j / round) * TAU; const c = Math.cos(a); const s = Math.sin(a); const q = p.clone().addScaledVector(n, c * r).addScaledVector(b, s * r * squash); const m = n.clone().multiplyScalar(c * squash).addScaledVector(b, s).normalize(); pos.push(q.x, q.y, q.z); normal.push(m.x, m.y, m.z); }
  });
  for (let i = 0; i < steps; i += 1) for (let j = 0; j < round; j += 1) { const a = i * (round + 1) + j; index.push(a, a + 1, a + round + 2, a, a + round + 2, a + round + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setIndex(index);
  return dyed(g, hex, fur);
}
const hoop = (r: number, thick: number, hex: string, fur = 1, squash = 1, steps = 96) => tube((t) => [Math.cos(t * TAU) * r, 0, Math.sin(t * TAU) * r], () => thick, hex, fur, steps, 12, squash);
const pom = (r: number, hex: string, at: V3 = [0, 0, 0], fur = 1, stretch: V3 = [1, 1, 1]) => dyed(new THREE.SphereGeometry(r, 24, 18).scale(...stretch).translate(...at), hex, fur);
function puffStar(r: number, hex: string, at: V3, roll: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 46, 32); const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) { const x = p.getX(i); const y = p.getY(i); const s = mix(0.72, 0.62 + 0.5 * (0.5 + 0.5 * Math.cos(5 * Math.atan2(x, y))) ** 1.2, smooth(0.2, 0.9, Math.hypot(x, y))) * r; p.setXYZ(i, x * s, y * s, p.getZ(i) * s * 0.62); }
  g.computeVertexNormals(); return dyed(g.rotateZ(roll).translate(...at), hex, 1);
}
const both = (make: (side: number) => THREE.BufferGeometry) => [make(-1), make(1)];

const GOLD = '#FFC94D'; const CREAM = '#FFF3D9'; const WIRE = '#2A2540'; const STEM = '#6C63B8'; const TINT = '#26224A'; const CLOUD = '#FFFFFF'; const FOG = '#ECE7FF';
const THINGS: Record<Thing, () => THREE.BufferGeometry[]> = {
  crescent: () => [tube((t) => { const a = mix(-1.43, 1.43, t); return [Math.sin(a) * 0.3, 0.34 - Math.cos(a) * 0.3, 0]; }, (t) => 0.125 * Math.sin(Math.PI * Math.min(0.996, Math.max(0.004, t))) ** 0.75, GOLD)],
  sprout: () => [tube((t) => [Math.sin(t * 2.6) * 0.07, t * 0.36, 0], () => 0.02, STEM, 0, 20, 10), pom(0.15, '#FF9E6B', [0.05, 0.48, 0]), tube((t) => { const x = Math.cos(t * TAU) * 0.27; const z = Math.sin(t * TAU) * 0.27; return [0.05 + x * 0.95, 0.48 + x * 0.3 - z * 0.25, z]; }, () => 0.03, CREAM, 0.5, 56, 10)],
  starlet: () => [tube((t) => [-Math.sin(t * 2.4) * 0.06, t * 0.34, 0], () => 0.02, STEM, 0, 20, 10), puffStar(0.24, GOLD, [-0.04, 0.5, 0], 0.2)],
  nightcap: () => [tube((t) => [0.62 * t ** 1.7, 0.02 + 0.62 * Math.sin(t * 2.25), 0.02], (t) => mix(0.47, 0.05, t ** 0.8), '#6F78E6', 0.6, 40, 24), hoop(0.46, 0.095, CREAM, 1, 1, 52), puffStar(0.17, GOLD, [0.66, 0.46, 0.05], 0.3)],
  crown: () => [hoop(0.33, 0.055, GOLD, 0.5, 1, 52), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + 0.26; const x = Math.cos(a) * 0.33; const z = Math.sin(a) * 0.33; return [tube((t) => [x * (1 + t * 0.16), t * 0.25, z * (1 + t * 0.16)], (t) => mix(0.1, 0.012, t), GOLD, 0.5, 10, 12), pom(0.045, '#FF8FA9', [x * 1.17, 0.28, z * 1.17], 0.4)]; }).flat()],
  flower: () => [...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU; return pom(0.105, '#FFFFFF', [Math.cos(a) * 0.165, 0.1 + Math.sin(a) * 0.165, 0.06], 0.8, [1, 1, 0.5]); }), pom(0.1, GOLD, [0, 0.1, 0.11], 0.8, [1, 1, 0.7]), tube((t) => [mix(-0.06, -0.24, t), mix(0.02, -0.1, t), 0.03], (t) => 0.07 * Math.sin(Math.PI * Math.min(0.98, t + 0.02)), '#7CC36B', 0.6, 14, 12, 0.45)],
  raincloud: () => [pom(0.2, '#A9B2D6', [0, 0.5, 0]), pom(0.15, '#9CA6CE', [-0.2, 0.46, 0]), pom(0.16, '#9CA6CE', [0.21, 0.47, 0]), pom(0.13, '#B9C1E0', [0.08, 0.62, 0]), ...[[-0.16, 0.19], [0.02, 0.1], [0.19, 0.2]].map(([x, y]) => tube((t) => [x, y + t * 0.13, 0.02], (t) => 0.042 * Math.sin(Math.PI * Math.min(0.99, 0.5 + t / 2)) + 0.004, '#8FD0FF', 0, 10, 10))],
  ring: () => [hoop(1.44, 0.1, '#FFD98C', 0.6, 0.34, 120), hoop(1.27, 0.055, '#F59B7C', 0.5, 0.4, 120)],
  moonlet: () => [pom(0.17, '#F4EBDD'), pom(0.045, '#CFC3D6', [-0.05, 0.05, 0.14], 0.2), pom(0.03, '#CFC3D6', [0.07, -0.05, 0.145], 0.2)],
  glasses: () => [...both((s) => tube((t) => { const x = s * 0.33 + Math.cos(t * TAU) * 0.255; return [x, Math.sin(t * TAU) * 0.255, -0.15 * x * x]; }, () => 0.021, WIRE, 0, 52, 10)), tube((t) => [mix(-0.085, 0.085, t), 0.05 + Math.sin(t * Math.PI) * 0.035, 0], () => 0.019, WIRE, 0, 12, 10)],
  monocle: () => [tube((t) => [0.33 + Math.cos(t * TAU) * 0.265, Math.sin(t * TAU) * 0.265, -0.03 - 0.1 * Math.cos(t * TAU)], () => 0.026, GOLD, 0, 52, 10), ...Array.from({ length: 9 }, (_, i) => pom(0.014, GOLD, [0.58 + Math.sin((i / 8) * 2.6) * 0.07, -0.1 - i * 0.062, -0.14 - i * 0.012], 0))],
  shades: () => [...both((s) => pom(0.27, TINT, [s * 0.335, 0, -0.035], -1, [1.06, 0.9, 0.34])), tube((t) => [mix(-0.13, 0.13, t), 0.09, 0.01], () => 0.026, TINT, 0, 10, 10), ...both((s) => tube((t) => [s * mix(0.56, 0.9, t), 0.08, mix(-0.08, -0.55, t)], () => 0.025, TINT, 0, 10, 10))],
  bow: () => [...both((s) => tube((t) => [s * mix(0.24, 0, t), 0, 0], (t) => mix(0.13, 0.035, t ** 0.8), '#3FC4BE', 0.7, 16, 16, 0.5)), ...both((s) => pom(0.13, '#3FC4BE', [s * 0.225, 0, 0], 0.7, [0.25, 1, 0.5])), pom(0.06, '#249C9F', [0, 0, 0.02], 0.5)],
  // The scarf itself lies on the body (wool.ts); this is the end of it that hangs in front.
  scarf: () => [tube((t) => [Math.sin(t * 2) * 0.04, -t * 0.34, 0.03 * Math.sin(t * 3)], (t) => mix(0.085, 0.115, t), '#FFFFFF', 1.6, 18, 14, 0.5), ...[-0.07, 0, 0.07].map((x) => tube((t) => [x + 0.04, -0.34 - t * 0.09, 0], () => 0.024, CREAM, 0.6, 6, 8))],
  headphones: () => [tube((t) => { const a = mix(-1.5, 1.5, t); return [Math.sin(a) * 1.06, Math.cos(a) * 1.08, 0]; }, () => 0.06, '#5B63D6', 0.4, 60, 12), ...both((s) => pom(0.26, '#FF9E6B', [s * 1.03, 0, 0], 1, [0.5, 1, 1])), ...both((s) => pom(0.19, CREAM, [s * 1.13, 0, 0], 0.6, [0.4, 1, 1]))],
  pillow: () => [pom(0.5, CLOUD, [0, 0, 0.1], 1, [1.25, 0.62, 1]), ...both((s) => pom(0.42, '#F5F1FF', [s * 0.67, -0.01, 0.05], 1, [1, 0.72, 1])), ...both((s) => pom(0.3, FOG, [s * 1.07, -0.055, 0], 1, [1, 0.72, 1])), ...both((s) => pom(0.4, CLOUD, [s * 0.36, -0.06, 0.42], 1, [1, 0.62, 0.9]))],
};
const made = new Map<Thing, THREE.BufferGeometry>();
export function thing(name: Thing): THREE.BufferGeometry { let g = made.get(name); if (!g) made.set(name, g = join(THINGS[name]())); return g; }
