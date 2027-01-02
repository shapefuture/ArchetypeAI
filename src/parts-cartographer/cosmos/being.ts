/**
 * One plush world as a three.js group. It is all formula and no model, so any look can become any other. It lights itself,
 * so it is the same on a card, on its own page and among the others on the 3D map.
 */
import * as THREE from 'three';
import { bodyAt, BOW_FACE, footOf, type V3 } from './bodies';
import { FACE_KEYS, type Face } from './faces';
import { ball, pileOf, strandsOf, thing, type Thing } from './sewing';
import { BADGES, HEADS, type Badge, type Coat, type Pattern, type WorldKind } from './world';
import { COATS, Net } from './coat';
import { BODY_FRAGMENT, BODY_VERTEX, HAIR_FRAGMENT, HAIR_VERTEX, PILE_FRAGMENT, PILE_VERTEX, THING_FRAGMENT, THING_VERTEX } from './wool';

export type Colour = [number, number, number];
/** A look with every choice as a share from 0 to 1, so that it can be halfway between two. */
export interface Look {
  kinds: Record<WorldKind, number>; patterns: Record<Pattern, number>; badge: Badge; face: Face;
  wool: Colour; shade: Colour; size: number; glow: number; open: number; things: Partial<Record<Thing, number>>; style?: { lift: number; comb: number }; coat?: Coat;
}
/** How it is held at this moment. */
export interface Bearing { squash?: number; sway?: number; roll?: number; turn?: number; nod?: number; hop?: number; blink?: number; orbit?: number }

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const rgb = (hex: string): Colour => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Colour;
export const blend = (a: Colour, b: Colour, t: number): Colour => a.map((v, i) => mix(v, b[i], t)) as Colour;

/** How finely it is made: close up, on a card, or light, for a device without a graphics chip while it moves. */
const DETAIL = { close: { body: 40, cloth: 32, wool: 5, nap: 9, things: 7, hairs: 30000 }, card: { body: 26, cloth: 24, wool: 4, nap: 3, things: 5, hairs: 14000 }, map: { body: 18, cloth: 16, wool: 3, nap: 2, things: 3, hairs: 3600 } };
export type Detail = keyof typeof DETAIL;
const balls = new Map<number, THREE.BufferGeometry>();
const sphere = (n: number) => { let g = balls.get(n); if (!g) balls.set(n, g = ball(n)); return g; };
const KIND_UNIFORM: Record<WorldKind, string> = { planet: 'kPlanet', moon: 'kMoon', crescent: 'kCrescent', star: 'kStar', sun: 'kSun', comet: 'kComet', cloud: 'kCloud', rock: 'kRock' };
/** A hair is a ribbon of a few pieces. The roots are spread evenly and mixed, so that fewer of them are still everywhere. */
const coats = new Map<number, THREE.InstancedBufferGeometry>();
function coat(count: number, PIECES: number): THREE.InstancedBufferGeometry {
  let g = coats.get(count); if (g) return g; g = new THREE.InstancedBufferGeometry();
  const at: number[] = []; const index: number[] = []; for (let i = 0; i <= PIECES; i += 1) { at.push(-1, i / PIECES, 0, 1, i / PIECES, 0); if (i < PIECES) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  let seed = 7; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const roots: number[][] = []; const all = Math.round(count / 0.76);
  for (let i = 0; i < all; i += 1) { const y = 1 - (2 * (i + 0.5)) / all; const r = Math.sqrt(1 - y * y); const t = i * 2.399963; const d = [Math.cos(t) * r, y, Math.sin(t) * r].map((v) => v + (random() - 0.5) * 0.03); const l = Math.hypot(...d); if (d[2] / l > -0.52) roots.push([...d.map((v) => v / l), random()]); }
  for (let i = roots.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [roots[i], roots[j]] = [roots[j], roots[i]]; }
  g.setIndex(index); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('root', new THREE.InstancedBufferAttribute(new Float32Array(roots.flat()), 4)); g.instanceCount = roots.length; coats.set(count, g); return g;
}
type Layers = THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

/** The light every character stands in. studio.ts turns it. */
export const LAMPS = { shadowMap: { value: null as THREE.Texture | null }, shadowAt: { value: new THREE.Matrix4() }, beam: { value: new THREE.Vector3(-0.465, 0.67, 0.578).normalize() }, exposing: { value: 0 }, turnNo: { value: 0 } };
/** For pictures: nothing moves. */
const calm = new Net();
export class Being {
  readonly group = new THREE.Group();
  /** Leans and hops, while the cloud it sits on stays where it is. */
  private tip = new THREE.Group();
  private uniforms: Record<string, THREE.IUniform>;
  private cloths: Layers[];
  private things = new Map<Thing, Layers>();
  private hair: Layers;
  /** What its own movement and a hand do to its fur. */
  readonly fur = { touch: new THREE.Vector4(0, 0, 2, 0) };
  /** `furry`: with separate hairs. Without a graphics chip they take seconds to prepare, and layers of wool stand in for them. */
  constructor(private detail: Detail, private furry = true) {
    const u: Record<string, THREE.IUniform> = this.uniforms = { ...LAMPS, pose: { value: new THREE.Vector2(1, 0) } };
    for (const name of [...Object.values(KIND_UNIFORM), ...FACE_KEYS.map((k) => `f_${k}`), 'glow', 'open', 'blink', 'badge', 'foot', 'pWaves', 'pCraters', 'pStripes']) u[name] = { value: 0 };
    for (const name of ['wool', 'shade', 'tipA', 'tipB', 'yarn']) u[name] = { value: new THREE.Vector3() };
    const d = DETAIL[detail];
    this.cloths = [this.layers(sphere(d.body), furry ? d.wool : d.wool * 2 + 1, BODY_VERTEX, BODY_FRAGMENT, 0), this.layers(sphere(d.cloth), d.nap, BODY_VERTEX, BODY_FRAGMENT, 1), this.layers(sphere(d.cloth), d.nap, BODY_VERTEX, BODY_FRAGMENT, 2)];
    const own = coat(d.hairs, detail === 'close' ? 5 : detail === 'card' ? 4 : 3); const g = new THREE.InstancedBufferGeometry(); g.index = own.index; g.setAttribute('position', own.getAttribute('position')); g.setAttribute('root', own.getAttribute('root')); g.instanceCount = own.instanceCount;
    Object.assign(u, { net: { value: calm.picture }, touch: { value: this.fur.touch }, furLong: { value: 0.14 }, curlWide: { value: 0 }, curlTurns: { value: 0 }, tufts: { value: 0 }, lift: { value: 0.66 }, comb: { value: 0.78 }, furWide: { value: 0 }, scarfOn: { value: 0 }, woolly: { value: 0 }, hat: { value: new THREE.Vector4(0, 9, 0, 0.1) } });
    u.woolly.value = furry ? 0 : 1;
    this.hair = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: HAIR_VERTEX, fragmentShader: HAIR_FRAGMENT, side: THREE.DoubleSide, uniforms: { ...u, cloth: { value: 0 }, layers: { value: 1 } } })) as unknown as Layers; this.hair.frustumCulled = false; this.hair.visible = furry; this.hair.userData = { shared: true, hairs: own.instanceCount };
    this.wear('plush'); this.tip.add(...this.cloths, this.hair); this.group.add(this.tip);
  }
  private layers(shape: THREE.BufferGeometry, count: number, vertexShader: string, fragmentShader: string, cloth?: number): Layers {
    const g = new THREE.InstancedBufferGeometry(); g.index = shape.index; for (const [name, attribute] of Object.entries(shape.attributes)) g.setAttribute(name, attribute as THREE.BufferAttribute);
    g.instanceCount = count;
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...this.uniforms, layers: { value: count }, ...(cloth === undefined ? {} : { cloth: { value: cloth } }) } }));
    mesh.frustumCulled = false; mesh.userData = { count, shared: true }; return mesh as unknown as Layers;
  }
  /** Which wool it has, and how long, as a share of the usual length. */
  wear(coatName: Coat, length = 1): void { const c = COATS[coatName]; this.uniforms.furLong.value = c.long * length; this.uniforms.curlWide.value = c.curl; this.uniforms.curlTurns.value = c.turns; this.uniforms.tufts.value = c.tuft; }
  /** Glasses throw no shadow: it would fall on the eyes. */
  private seen = new Map<Layers, boolean>();
  shading(on: boolean): void { for (const name of ['glasses', 'shades', 'monocle'] as const) { const mesh = this.things.get(name); if (!mesh) continue; if (on) { this.seen.set(mesh, mesh.visible); mesh.visible = false; } else mesh.visible = this.seen.get(mesh) ?? mesh.visible; } }
  /** The springs its fur follows. */
  set net(net: Net) { this.uniforms.net.value = net.picture; }
  /** Real hairs on a hat, a star or a cloud. */
  private grow(name: Thing, on: Layers): void {
    const all = this.detail === 'map' || !this.furry ? null : strandsOf(name); if (!all) return; const from = coat(DETAIL[this.detail].hairs, this.detail === 'close' ? 5 : 4); const g = new THREE.InstancedBufferGeometry(); g.index = from.index; g.setAttribute('position', from.getAttribute('position'));
    g.setAttribute('root', new THREE.InstancedBufferAttribute(all.roots, 4)); g.setAttribute('way', new THREE.InstancedBufferAttribute(all.ways, 3)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(all.tints, 4));
    const pile = pileOf(name)!; const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: PILE_VERTEX, fragmentShader: PILE_FRAGMENT, side: THREE.DoubleSide, uniforms: { ...this.uniforms, cotton: { value: pile.cotton ?? 0 }, pileLong: { value: pile.long }, pileWide: { value: 0.01 } } })); mesh.frustumCulled = false; mesh.userData = { shared: true };
    on.material.uniforms.under.value = 1; on.add(mesh); this.piles.set(mesh as unknown as Layers, all);
  }
  private piles = new Map<Layers, { count: number; dense: number }>();
  private get meshes(): Layers[] { return [...this.cloths, ...this.things.values()]; }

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
    this.wear(look.coat ?? 'plush');
    if (look.style) { u.lift.value = look.style.lift; u.comb.value = look.style.comb; }
    u.scarfOn.value = has('scarf'); const grown = Math.round(this.hair.userData.hairs * mix(0.3, 1, quality)); this.hair.geometry.instanceCount = grown; u.furWide.value = 1.24 / Math.sqrt(grown); // fewer hairs are thicker ones, so it is never bald
    this.cloths[1].visible = look.open < 0.985; this.cloths[2].visible = has('scarf') > 0.5;
    for (const mesh of this.meshes) { const n = Math.max(2, Math.round(mesh.userData.count * (this.cloths.includes(mesh) ? quality : mix(0.6, 1, quality)))); mesh.geometry.instanceCount = n; mesh.material.uniforms.layers.value = n; }

    for (const [mesh, all] of this.piles) { const part = (this.detail === 'card' ? 0.6 : 1) * mix(0.3, 1, quality); mesh.geometry.instanceCount = Math.round(all.count * part); mesh.material.uniforms.pileWide.value = 0.43 / Math.sqrt(all.dense * part); }
    // Where the trinkets are sewn on: on the surface, whatever it is now, and squashed with it.
    const on = (direction: V3): V3 => { const [x, y, z] = bodyAt(direction, k); const wide = 1 + (1 - squash) * 0.55; return [x * wide + (y + foot) * sway, (y + foot) * squash - foot, z * wide]; };
    const put = (name: Thing, at: V3, rotation: V3 = [0, 0, 0], scale = 1, tall = 1) => {
      const share = has(name); let mesh = this.things.get(name);
      if (share < 0.02) { if (mesh) mesh.visible = false; return; }
      if (!mesh) { mesh = this.layers(thing(name), DETAIL[this.detail].things, THING_VERTEX, THING_FRAGMENT); Object.assign(mesh.material.uniforms, { under: { value: 0 }, cotton: { value: pileOf(name)?.cotton ?? 0 } }); this.grow(name, mesh); this.things.set(name, mesh); (name === 'pillow' ? this.group : this.tip).add(mesh); }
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
    const on_ = HEADS.find((name) => name !== 'none' && name !== 'raincloud' && name !== 'sprout' && name !== 'starlet' && has(name as Thing) > 0.05); const under = on_ === 'flower' ? temple : on_ === 'crescent' ? head : crown;
    u.hat.value.set(under[0], under[1], under[2] + 0.1, on_ ? 0.1 + (on_ === 'flower' ? 0.26 : 0.4) * has(on_ as Thing) * mix(1, 0.7, narrow) : 0.01);
    const front = on([0, 0.07, 1]); const near = mix(1, BOW_FACE.size, k.crescent); const eyes = 0.067 * near + BOW_FACE.y * k.crescent + (squash - 1) * 0.5;
    for (const name of ['glasses', 'shades', 'monocle'] as const) put(name, [front[0] + 0.05 * k.crescent, eyes, front[2] + (name === 'shades' ? 0.085 : 0.055) + 0.03 * k.crescent], [0, 0, 0], near);
    const chin = on([0, -0.72, 1]); put('bow', [chin[0], chin[1], chin[2] + 0.1], [0.3, 0, 0], 1.3);
    const knot = on([-0.42, -0.5 + 0.02 * k.crescent, 0.78]); put('scarf', [knot[0], knot[1], knot[2] + 0.12], [0.16, -0.3, 0.1]);
    const ear = Math.max(0.6, on([1, 0.05, 0])[0]); put('headphones', [-0.3 * k.crescent, 0.04, 0], [0, 0, 0], ear * 1.1, (on([0, 1, 0])[1] + 0.13) / (1.08 * ear * 1.1)); // outside the fur
    put('ring', [0, -0.05, 0], [0.34, 0, -0.2]);
    put('moonlet', [-Math.cos(orbit) * 1.3, 0.62 + Math.sin(orbit) * 0.16, Math.sin(orbit) * 0.9], [0, 0.3, 0.2], 1.25);
    put('pillow', [0, -foot - 0.1, 0.05], [0, 0, 0], 1.08);

    const { size } = look; this.group.scale.setScalar(size); this.group.rotation.set(nod, turn, 0);
    this.tip.rotation.z = roll; this.tip.position.y = hop + foot + has('pillow') * 0.22;
    const pillow = this.things.get('pillow'); if (pillow) pillow.position.y = 0.12;
  }
  /** Shapes are shared with every other character and stay; only its own paint goes. */
  dispose(): void { for (const mesh of [...this.meshes, ...this.piles.keys(), this.hair]) mesh.material.dispose(); this.group.removeFromParent(); }
}
