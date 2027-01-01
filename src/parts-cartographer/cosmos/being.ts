/**
 * One plush world as a three.js group. It is all formula and no model, so any look can become any other. It lights itself,
 * so it is the same on a card, on its own page and among the others on the 3D map.
 */
import * as THREE from 'three';
import { bodyAt, BOW_FACE, footOf, type V3 } from './bodies';
import { FACE_KEYS, type Face } from './faces';
import { ball, thing, type Thing } from './sewing';
import { BADGES, type Badge, type Pattern, type WorldKind } from './world';
import { BODY_FRAGMENT, BODY_VERTEX, THING_FRAGMENT, THING_VERTEX } from './wool';

export type Colour = [number, number, number];
/** A look with every choice as a share from 0 to 1, so that it can be halfway between two. */
export interface Look {
  kinds: Record<WorldKind, number>; patterns: Record<Pattern, number>; badge: Badge; face: Face;
  wool: Colour; shade: Colour; size: number; glow: number; open: number; things: Partial<Record<Thing, number>>;
}
/** How it is held at this moment. */
export interface Bearing { squash?: number; sway?: number; roll?: number; turn?: number; nod?: number; hop?: number; blink?: number; orbit?: number }

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const rgb = (hex: string): Colour => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Colour;
export const blend = (a: Colour, b: Colour, t: number): Colour => a.map((v, i) => mix(v, b[i], t)) as Colour;

/** How finely it is made: close up, on a card, or one of many on the map. */
const DETAIL = { close: { body: 40, cloth: 32, wool: 12, nap: 5, things: 7 }, card: { body: 26, cloth: 24, wool: 9, nap: 3, things: 5 }, map: { body: 18, cloth: 16, wool: 5, nap: 2, things: 3 } };
export type Detail = keyof typeof DETAIL;
const balls = new Map<number, THREE.BufferGeometry>();
const sphere = (n: number) => { let g = balls.get(n); if (!g) balls.set(n, g = ball(n)); return g; };
const KIND_UNIFORM: Record<WorldKind, string> = { planet: 'kPlanet', moon: 'kMoon', crescent: 'kCrescent', star: 'kStar', sun: 'kSun', comet: 'kComet', cloud: 'kCloud', rock: 'kRock' };
type Layers = THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

export class Being {
  readonly group = new THREE.Group();
  /** Leans and hops, while the cloud it sits on stays where it is. */
  private tip = new THREE.Group();
  private uniforms: Record<string, THREE.IUniform>;
  private cloths: Layers[];
  private things = new Map<Thing, Layers>();
  constructor(private detail: Detail) {
    const u: Record<string, THREE.IUniform> = this.uniforms = { pose: { value: new THREE.Vector2(1, 0) }, haze: { value: new THREE.Color(0, 0, 0) }, fade: { value: 1 } };
    for (const name of [...Object.values(KIND_UNIFORM), ...FACE_KEYS.map((k) => `f_${k}`), 'glow', 'open', 'blink', 'badge', 'foot', 'pWaves', 'pCraters', 'pStripes']) u[name] = { value: 0 };
    for (const name of ['wool', 'shade', 'tipA', 'tipB', 'yarn']) u[name] = { value: new THREE.Vector3() };
    const d = DETAIL[detail];
    this.cloths = [this.layers(sphere(d.body), d.wool, BODY_VERTEX, BODY_FRAGMENT, 0), this.layers(sphere(d.cloth), d.nap, BODY_VERTEX, BODY_FRAGMENT, 1), this.layers(sphere(d.cloth), d.nap, BODY_VERTEX, BODY_FRAGMENT, 2)];
    this.tip.add(...this.cloths); this.group.add(this.tip);
  }
  private layers(shape: THREE.BufferGeometry, count: number, vertexShader: string, fragmentShader: string, cloth?: number): Layers {
    const g = new THREE.InstancedBufferGeometry(); g.index = shape.index; for (const [name, attribute] of Object.entries(shape.attributes)) g.setAttribute(name, attribute as THREE.BufferAttribute);
    g.instanceCount = count;
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...this.uniforms, layers: { value: count }, ...(cloth === undefined ? {} : { cloth: { value: cloth } }) } }));
    mesh.frustumCulled = false; mesh.userData = { count, shared: true }; return mesh as unknown as Layers;
  }
  private get meshes(): Layers[] { return [...this.cloths, ...this.things.values()]; }

  /** Fades into the space around it, for what is far away or not known. */
  distance(haze: THREE.ColorRepresentation, fade: number): void { (this.uniforms.haze.value as THREE.Color).set(haze).convertLinearToSRGB(); this.uniforms.fade.value = fade; }

  set(look: Look, bearing: Bearing = {}, quality = 1): void {
    const u = this.uniforms; const { kinds: k } = look; const { squash = 1, sway = 0, roll = 0, turn = 0, nod = 0, hop = 0, blink = 0, orbit = 0.7 } = bearing;
    for (const [kind, name] of Object.entries(KIND_UNIFORM)) u[name].value = k[kind as WorldKind];
    for (const key of FACE_KEYS) u[`f_${key}`].value = look.face[key];
    const foot = footOf(k); u.foot.value = foot; u.glow.value = look.glow; u.open.value = clamp(look.open); u.blink.value = clamp(blink); u.badge.value = BADGES.indexOf(look.badge); u.pose.value.set(squash, sway);
    u.pWaves.value = look.patterns.waves; u.pCraters.value = look.patterns.craters; u.pStripes.value = look.patterns.stripes;
    u.wool.value.set(...look.wool); u.shade.value.set(...look.shade);
    const fire = k.comet > k.sun; u.tipA.value.set(...blend(look.shade, rgb('#FF9B3D'), fire ? 0.45 : 0.55)); u.tipB.value.set(...(fire ? rgb('#FFE07A') : blend(rgb('#FFB547'), look.wool, 0.3)));
    u.yarn.value.set(...rgb(look.wool[0] > look.wool[2] + 0.08 ? '#4FB9C4' : '#FF8F7C')); // a scarf that stands out from the wool
    const has = (name: Thing) => look.things[name] ?? 0;
    this.cloths[1].visible = look.open < 0.985; this.cloths[2].visible = has('scarf') > 0.5;
    for (const mesh of this.meshes) { const n = Math.max(2, Math.round(mesh.userData.count * quality)); mesh.geometry.instanceCount = n; mesh.material.uniforms.layers.value = n; }

    // Where the trinkets are sewn on: on the surface, whatever it is now, and squashed with it.
    const on = (direction: V3): V3 => { const [x, y, z] = bodyAt(direction, k); const wide = 1 + (1 - squash) * 0.55; return [x * wide + (y + foot) * sway, (y + foot) * squash - foot, z * wide]; };
    const put = (name: Thing, at: V3, rotation: V3 = [0, 0, 0], scale = 1, tall = 1) => {
      const share = has(name); let mesh = this.things.get(name);
      if (share < 0.02) { if (mesh) mesh.visible = false; return; }
      if (!mesh) { mesh = this.layers(thing(name), DETAIL[this.detail].things, THING_VERTEX, THING_FRAGMENT); this.things.set(name, mesh); (name === 'pillow' ? this.group : this.tip).add(mesh); }
      mesh.visible = true; mesh.position.set(...at); mesh.rotation.set(...rotation); mesh.scale.set(share * scale, share * scale * tall, share * scale);
    };
    const aside = mix(0.3, 0, clamp(k.star + k.crescent)) - 0.62 * k.comet; const hood = look.open < 0.55 ? 0.06 : 0; const tipped = -0.75 * k.crescent; // a crescent wears things on its brow
    const head = on([aside + tipped, 1, 0.12 * (1 - k.star)]); const crown = on([mix(0.14, 0, k.star) - 0.3 * k.comet + tipped, 1, 0.05]);
    put('crescent', [head[0], head[1] + 0.08 + hood, head[2]], [0, 0, -aside], mix(1.3, 0.9, k.crescent));
    for (const name of ['sprout', 'starlet'] as const) put(name, [head[0], head[1] - 0.05 + hood, head[2]], [0, 0, -aside * 0.8]);
    const narrow = clamp(k.star + k.crescent * 0.8);
    put('nightcap', [crown[0], crown[1] - mix(0.2, 0.34, narrow) + 0.22 * k.crescent + 0.2 * k.star + hood, crown[2]], [-0.1, 0, -aside * 0.45 + 0.22 * k.crescent], mix(1.16, 0.62, narrow));
    put('crown', [crown[0], crown[1] - mix(0.06, 0.12, narrow) + 0.17 * k.crescent + 0.08 * k.star + hood, crown[2]], [0.12, 0, -aside * 0.5 + 0.2 * k.crescent], mix(1.12, 0.6, narrow));
    const temple = on([mix(0.62, 0.3, narrow) - 0.75 * k.crescent, 0.86, 0.5]); put('flower', [temple[0], temple[1] + hood + 0.05 * k.crescent, temple[2] + 0.1 * k.crescent], [-0.45, 0.35, -0.5], 1.15);
    put('raincloud', [head[0] * 0.4, head[1] + 0.06 + hood, head[2] + 0.1], [0, 0, 0], 1.3);
    const front = on([0, 0.07, 1]); const near = mix(1, BOW_FACE.size, k.crescent); const eyes = 0.067 * near + BOW_FACE.y * k.crescent + (squash - 1) * 0.5;
    for (const name of ['glasses', 'shades', 'monocle'] as const) put(name, [front[0] + 0.05 * k.crescent, eyes, front[2] + (name === 'shades' ? 0.085 : 0.055) + 0.03 * k.crescent], [0, 0, 0], near);
    const chin = on([0, -0.72, 1]); put('bow', [chin[0], chin[1], chin[2] + 0.1], [0.3, 0, 0], 1.3);
    const knot = on([-0.42, -0.5 + 0.02 * k.crescent, 0.78]); put('scarf', [knot[0], knot[1], knot[2] + 0.12], [0.16, -0.3, 0.1]);
    const ear = Math.max(0.6, on([1, 0.05, 0])[0]); put('headphones', [-0.3 * k.crescent, 0.04, 0], [0, 0, 0], ear, (on([0, 1, 0])[1] + 0.06) / (1.08 * ear));
    put('ring', [0, -0.05, 0], [0.34, 0, -0.2]);
    put('moonlet', [-Math.cos(orbit) * 1.3, 0.62 + Math.sin(orbit) * 0.16, Math.sin(orbit) * 0.9], [0, 0.3, 0.2], 1.25);
    put('pillow', [0, -foot - 0.1, 0.05], [0, 0, 0], 1.08);

    const { size } = look; this.group.scale.setScalar(size); this.group.rotation.set(nod, turn, 0);
    this.tip.rotation.z = roll; this.tip.position.y = hop + foot + has('pillow') * 0.22;
    const pillow = this.things.get('pillow'); if (pillow) pillow.position.y = 0.12;
  }
  /** Shapes are shared with every other character and stay; only its own paint goes. */
  dispose(): void { for (const mesh of this.meshes) mesh.material.dispose(); this.group.removeFromParent(); }
}
