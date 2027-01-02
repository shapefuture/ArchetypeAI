/**
 * Where the worlds are drawn. There is one drawing surface for the whole app, and every card and page gets a copy of what
 * it drew: a phone allows only a few surfaces, and a wardrobe can have sixty characters.
 */
import * as THREE from 'three';
import type { Pose } from '../alive/cast';
import { Being, clamp, mix, rgb, type Bearing, type Look, LAMPS } from './being';
import { styleOf } from './coat';
import { faceOf } from './faces';
import type { Thing } from './sewing';
import { hashStr } from '../core/ports';
import { BODY_FRAGMENT, HAIR_FRAGMENT, HAIR_VERTEX, PILE_FRAGMENT } from './wool';
import { DYES, EXTRAS, HEADS, KINDS, PATTERNS, type World } from './world';

const only = <T extends string>(list: readonly T[], name: T) => Object.fromEntries(list.map((k) => [k, k === name ? 1 : 0])) as Record<T, number>;
/** A character as numbers, ready to be drawn. */
export function lookOf(world: World, glow: number, pose: Pose = 'idle'): Look {
  const things: Partial<Record<Thing, number>> = {};
  for (const head of HEADS) if (head !== 'none') things[head] = world.head === head ? 1 : 0;
  for (const extra of EXTRAS) things[extra] = world.extras.includes(extra) ? 1 : 0;
  const [wool, shade] = DYES[world.dye] ?? DYES[0];
  return { kinds: only(KINDS, world.kind), patterns: only(PATTERNS, world.pattern), badge: world.badge, face: faceOf(world.mood, pose), wool: rgb(wool), shade: rgb(shade), size: mix(0.64, 0.94, world.big), glow, open: world.open, things, style: styleOf(world.mood, pose), coat: world.coat };
}
/** A little to the side, each in its own way, so that a row of them is a company and not a grid. */
export const tiltOf = (world: World): number => ({ grumpy: 0.05, sly: 0.1, dreamy: -0.1, shy: -0.08, eager: -0.05, sleepy: 0.08, scared: -0.04 } as Partial<Record<World['mood'], number>>)[world.mood] ?? 0;

/** What the picture shows, in the characters' own measure: they stand at 0, and a middle one is about 1.7 tall. */
export interface Frame { height: number; bottom: number }
interface Studio { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; weak: boolean }
let studio: Studio | null = null;
/** This device cannot draw in 3D at all. Asked once: each refusal takes time. */
let never: unknown = null;
/** Whether this device has no graphics chip and draws in software. It gets less wool while something moves. */
export function isWeak(): boolean { try { return open().weak; } catch { return true; } }
function open(): Studio {
  if (studio) return studio;
  if (never) throw never;
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); } catch (error) { never = error; throw error; }
  renderer.setPixelRatio(1); renderer.setClearColor(0, 0); renderer.setSize(8, 8, false);
  renderer.domElement.addEventListener('webglcontextlost', () => { if (studio?.renderer === renderer) forget(); });
  const gl = renderer.getContext(); const info = gl.getExtension('WEBGL_debug_renderer_info');
  const weak = /swiftshader|llvmpipe|software|basic render/i.test(String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''));
  return studio = { renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(15, 1, 0.5, 60), weak };
}
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const full = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const adding = new THREE.ShaderMaterial({ vertexShader: full, fragmentShader: 'uniform sampler2D one; varying vec2 at; void main() { gl_FragColor = texture2D(one, at); }', uniforms: { one: { value: null } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.ConstantAlphaFactor, blendDstAlpha: THREE.OneMinusConstantAlphaFactor });
/** From light to a picture: a soft shoulder, so that nothing bright goes flat. */
const printing = new THREE.ShaderMaterial({ vertexShader: full, fragmentShader: 'uniform sampler2D one; varying vec2 at; void main() { vec4 c = texture2D(one, at); vec3 v = c.rgb / max(c.a, .001); v = v * (1. + v * .12) / (1. + v * .42); v = max(mix(vec3(dot(v, vec3(.3, .6, .1))), v, 1.14), 0.); gl_FragColor = vec4(pow(clamp(v, 0., 1.), vec3(1. / 2.2)) * c.a, c.a); }', uniforms: { one: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
const clear = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); clear.needsUpdate = true;
interface Dark { one: THREE.WebGLRenderTarget; sum: THREE.WebGLRenderTarget; shade: THREE.WebGLRenderTarget; lamp: THREE.OrthographicCamera }
/** One for each size of picture, so that a card can be exposed while the character on the page is settling. */
const darkrooms = new Map<string, Dark>(); let shade: THREE.WebGLRenderTarget | null = null; let lamp: THREE.OrthographicCamera | null = null;
function darkroom(w: number, h: number, samples: number): Dark {
  const key = `${w}x${h}x${samples}`; const kept = darkrooms.get(key); if (kept) return kept;
  if (darkrooms.size > 3) { const [oldest, room] = darkrooms.entries().next().value!; room.one.dispose(); room.sum.dispose(); darkrooms.delete(oldest); }
  const fine = isWeak() ? 512 : 1024; shade ??= new THREE.WebGLRenderTarget(fine, fine, { depthTexture: new THREE.DepthTexture(fine, fine, THREE.UnsignedIntType) }); lamp ??= new THREE.OrthographicCamera(-1.85, 1.85, 1.85, -1.85, 1, 9);
  const own = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const room = { shade, lamp, one: new THREE.WebGLRenderTarget(w, h, { ...own, samples }), sum: new THREE.WebGLRenderTarget(w, h, { ...own, depthBuffer: false }) }; darkrooms.set(key, room); return room;
}
/** The drawing surface is gone, and everything on it. */
function forget(): void { studio = null; darkrooms.clear(); shade = null; }
const LAMP = new THREE.Vector3(-0.465, 0.67, 0.578).normalize();
const halton = (i: number, b: number) => { let f = 1; let r = 0; for (let n = i; n > 0; n = Math.floor(n / b)) { f /= b; r += f * (n % b); } return r; };
/** Draws some characters onto a canvas. `turn` 0 is a picture in one go; from 1 on each turn is one more exposure of the same still picture. `still`: one go, but with all its shadows, for a device without a graphics chip. */
export function paint(canvas: HTMLCanvasElement, beings: Being[], frame: Frame, turn = 0, show = true, still = false): void {
  const g = canvas.getContext('2d'); const { width: w, height: h } = canvas;
  if (!g || !w || !h) return;
  const { renderer, scene, camera } = open(); const sheet = renderer.domElement; const d = darkroom(w, h, 4);
  if (sheet.width < w || sheet.height < h) renderer.setSize(Math.max(sheet.width, w), Math.max(sheet.height, h), false);
  const middle = frame.bottom + frame.height / 2; const away = frame.height / 2 / Math.tan((camera.fov * Math.PI) / 360);
  camera.aspect = w / h; camera.position.set(0, middle + away * 0.085, away); camera.lookAt(0, middle, 0);
  if (turn) camera.setViewOffset(w, h, halton(turn, 2) - 0.5, halton(turn, 3) - 0.5, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const beam = LAMPS.beam.value.copy(LAMP); const lampTurn = turn % 2 === 1; const k = turn >> 1;
  if (turn && lampTurn) beam.add(new THREE.Vector3(halton(k + 1, 2) - 0.5, halton(k + 1, 3) - 0.5, halton(k + 1, 5) - 0.5).multiplyScalar(0.3)).normalize();
  if (turn && !lampTurn) { const z = halton(k, 2); const r = Math.sqrt(1 - z * z); const a = halton(k, 3) * Math.PI * 2; beam.set(Math.cos(a) * r, Math.sin(a) * r, z).applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.55); }
  LAMPS.exposing.value = !turn ? 0 : lampTurn ? 1 : 2; LAMPS.turnNo.value = turn;
  for (const being of beings) scene.add(being.group);
  const from = beam.clone().transformDirection(camera.matrixWorld); d.lamp.position.copy(from).multiplyScalar(5).add(new THREE.Vector3(0, middle, 0)); d.lamp.lookAt(0, middle, 0); d.lamp.updateMatrixWorld(); d.lamp.updateProjectionMatrix();
  const plain = !turn && !still && isWeak(); // without a graphics chip, no shadows while it moves
  renderer.setScissorTest(false); LAMPS.shadowMap.value = clear;
  if (!plain) { renderer.setRenderTarget(d.shade); renderer.clear(); for (const being of beings) being.shading(true); renderer.render(scene, d.lamp); for (const being of beings) being.shading(false); LAMPS.shadowMap.value = d.shade.depthTexture; }
  LAMPS.shadowAt.value.multiplyMatrices(d.lamp.projectionMatrix, d.lamp.matrixWorldInverse).multiply(camera.matrixWorld);
  renderer.setRenderTarget(d.one); renderer.clear(); renderer.render(scene, camera); LAMPS.shadowMap.value = clear;
  for (const being of beings) scene.remove(being.group);
  const auto = renderer.autoClear; renderer.autoClear = false; let out = d.one.texture;
  if (turn) { quad.material = adding; adding.uniforms.one.value = d.one.texture; adding.blendAlpha = 1 / turn; renderer.setRenderTarget(d.sum); renderer.render(quad, flatCam); out = d.sum.texture; }
  renderer.setRenderTarget(null);
  if (show) {
    renderer.setViewport(0, 0, w, h); quad.material = printing; printing.uniforms.one.value = out; renderer.render(quad, flatCam);
    if (renderer.getContext().isContextLost()) { forget(); throw new Error('The drawing surface was lost'); }
    g.clearRect(0, 0, w, h); g.drawImage(sheet, 0, sheet.height - h, w, h, 0, 0, w, h);
  }
  renderer.autoClear = auto;
}

/* ---------- pictures for cards ---------- */
export const CARD = { width: 360, height: 368 };
export const WHOLE: Frame = { height: 2.68, bottom: -0.24 };
/** Closer, for choosing a face. */
const PORTRAIT: Frame = { height: 1.96, bottom: -0.1 };
const pictures = new Map<string, Promise<string>>();
let sitter: Being | null = null; let canvas: HTMLCanvasElement | null = null;
let line: Promise<unknown> = Promise.resolve();
const idle = () => new Promise<void>((resolve) => { if ('requestIdleCallback' in window) window.requestIdleCallback(() => resolve(), { timeout: 400 }); else setTimeout(resolve, 0); });
/** How many times a card's picture is exposed. A slow device gets fewer. */
let exposures = 20;
const frameLater = () => new Promise<void>((resolve) => { if (document.hidden) setTimeout(resolve, 0); else requestAnimationFrame(() => resolve()); });
async function take(world: World, glow: number, pose: Pose, close: boolean, again = true): Promise<string> {
  try {
    canvas ??= Object.assign(document.createElement('canvas'), CARD); sitter ??= new Being('card'); const [paper, model] = [canvas, sitter];
    const weak = isWeak(); const frame = close ? PORTRAIT : WHOLE;
    model.set(lookOf(world, glow, pose), { turn: -0.1, roll: tiltOf(world), blink: pose === 'blink' ? 1 : 0 } satisfies Bearing, weak ? 0 : 1);
    if (weak) paint(paper, [model], frame, 0, true, true);
    else {
      const from = performance.now(); const all = exposures;
      for (let turn = 1; turn <= all; turn += 1) { paint(paper, [model], frame, turn, turn === all); if (turn % 2 === 0 && turn < all) await frameLater(); } // two in a frame, so the page stays quick
      if ((performance.now() - from) / all > 20) exposures = Math.max(6, all - 6);
    }
    return paper.toDataURL('image/webp', 0.92);
  } catch {
    // A phone short of memory takes the surface away without a word. Another one is asked for, once.
    forget(); sitter = null; return again && !never ? take(world, glow, pose, close, false) : drawing(world, pose);
  }
}
/* Finished pictures are kept on the device between visits. They hold a look and nothing about the person. */
/** Changes with the drawing itself, so that old pictures are not shown after it has changed. */
const edition = `innerverse-pictures-${(hashStr(HAIR_VERTEX + HAIR_FRAGMENT + BODY_FRAGMENT + PILE_FRAGMENT + JSON.stringify(DYES)) >>> 0).toString(36)}-1`;
let shelf: Promise<Cache | null> | null = null;
const openShelf = () => shelf ??= (async () => {
  try { for (const name of await caches.keys()) if (name.startsWith('innerverse-pictures-') && name !== edition) await caches.delete(name); return await caches.open(edition); } catch { return null; }
})();
const label = (key: string) => `/pictures/${encodeURIComponent(key)}`;
async function remembered(key: string): Promise<string | null> { try { return (await (await (await openShelf())?.match(label(key)))?.text()) || null; } catch { return null; } }
function remember(key: string, src: string): void { if (src.startsWith('data:image/webp')) void openShelf().then((kept) => kept?.put(label(key), new Response(src))).catch(() => { /* it is made again next time */ }); }

/** A still picture of a character. Each is made once, when the page has a moment, and kept. */
export function pictureOf(world: World, glow: number, { pose = 'idle', close = false }: { pose?: Pose; close?: boolean } = {}): Promise<string> {
  const light = Math.round(clamp(glow) * 20) / 20; // a shade of light nobody could tell apart is one picture
  const key = `${JSON.stringify(world)}|${light}|${pose}|${close}`; let picture = pictures.get(key);
  if (!picture) {
    picture = remembered(key).then((kept) => { if (kept) return kept; const made = line.then(idle).then(() => take(world, light, pose, close)); line = made; return made.then((src) => { remember(key, src); return src; }); });
    pictures.set(key, picture); if (pictures.size > 240) pictures.delete(pictures.keys().next().value!);
  }
  return picture;
}
/** The flat drawing is this wide and tall, and stands on `ground`. Its body is as tall as a middle character. */
export const FLAT = { width: 320, height: 368, ground: 318, body: 212 };
/** The same character drawn flat, for a device without 3D: its colour, and the whole of its face, so that its mood can still be read. */
export function drawing(world: World, pose: Pose = 'idle'): string {
  const [wool, shade] = DYES[world.dye] ?? DYES[0]; const face = faceOf(world.mood, pose); const ink = '#1C1729'; const u = 112; const y = 206; const r = 22;
  const n = (value: number) => Number(value.toFixed(1));
  const spikes = (count: number, far: number, near: number) => Array.from({ length: count * 2 }, (_, i) => { const a = (i * Math.PI) / count - Math.PI / 2; const at = i % 2 ? near : far; return `${n(160 + Math.cos(a) * at)},${n(212 + Math.sin(a) * at)}`; }).join(' ');
  const body = world.kind === 'star' ? `<polygon points="${spikes(5, 142, 84)}" fill="${wool}" stroke-width="34" stroke="${wool}" stroke-linejoin="round"/>` : `${world.kind === 'sun' ? `<polygon points="${spikes(11, 146, 108)}" fill="${shade}"/>` : ''}<ellipse cx="160" cy="212" rx="112" ry="106" fill="${wool}"/>`;
  const line = `fill="none" stroke="${ink}" stroke-linecap="round"`;
  const eye = (side: -1 | 1) => {
    const x = 160 + side * 37; const edge = (q: number) => n(y - (r * 1.1 * (1 - 1.95 * clamp(face.lid - face.asym * side)) + face.tilt * q)); // the upper lid, q away from the nose
    const brow = (q: number) => n(y - (r * 1.1 + (face.by + face.ba * (side > 0 ? 1 : 0)) * u + 5) - face.bt * q);
    const brows = `<path d="M${x - side * 14} ${brow(-14)}L${x + side * 14} ${brow(14)}" ${line} stroke-width="6"/>`;
    if (face.hug > 0.5 || face.lid > 0.8) return `${brows}<path d="M${x - 17} ${y}q17 ${face.hug > 0.5 ? -18 : 14} 34 0" ${line} stroke-width="5"/>`;
    const px = n(x + face.gx * 7); const py = n(y - face.gy * 7); const a = x - side * 27; const b = x + side * 27;
    return `${brows}<clipPath id="e${side}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><g clip-path="url(#e${side})"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${px}" cy="${py}" r="${n(face.pup * 19)}" fill="${ink}"/><circle cx="${px - 4}" cy="${py - 5}" r="4" fill="#fff"/><path d="M${a} ${edge(-27)}L${b} ${edge(27)}V${y - 40}H${a}Z" fill="${wool}" stroke="${ink}" stroke-width="5"/></g><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${ink}" stroke-width="4"/>`;
  };
  const w = face.mW * u; const my = n(y + 36 - (face.my + 0.235) * u); const bend = face.mK * 24; const mx = 160 + face.mx * u;
  const mouth = face.mO + face.mU > 0.03 ? `<path d="M${n(mx - w)} ${my}Q${n(mx)} ${n(my + bend - face.mU * 230)} ${n(mx + w)} ${my}Q${n(mx)} ${n(my + bend + face.mO * 230)} ${n(mx - w)} ${my}Z" fill="#7A2740" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>` : `<path d="M${n(mx - w)} ${n(my - bend / 4)}Q${n(mx)} ${n(my + bend)} ${n(mx + w)} ${n(my - bend / 4)}" ${line} stroke-width="5"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FLAT.width} ${FLAT.height}" width="${FLAT.width}" height="${FLAT.height}">${body}<g fill="#FF7D8E" opacity="${n(0.3 + face.ch * 0.45)}"><ellipse cx="92" cy="242" rx="14" ry="9"/><ellipse cx="228" cy="242" rx="14" ry="9"/></g>${eye(-1)}${eye(1)}${mouth}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
