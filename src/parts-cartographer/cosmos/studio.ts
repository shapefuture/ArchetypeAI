/**
 * Where the worlds are drawn. There is one drawing surface for the whole app, and every card and page gets a copy of what
 * it drew: a phone allows only a few surfaces, and a wardrobe can have sixty characters.
 */
import * as THREE from 'three';
import type { Pose } from '../alive/cast';
import { Being, clamp, mix, rgb, type Bearing, type Look } from './being';
import { faceOf } from './faces';
import type { Thing } from './sewing';
import { DYES, EXTRAS, HEADS, KINDS, PATTERNS, type World } from './world';

const only = <T extends string>(list: readonly T[], name: T) => Object.fromEntries(list.map((k) => [k, k === name ? 1 : 0])) as Record<T, number>;
/** A character as numbers, ready to be drawn. */
export function lookOf(world: World, glow: number, pose: Pose = 'idle'): Look {
  const things: Partial<Record<Thing, number>> = {};
  for (const head of HEADS) if (head !== 'none') things[head] = world.head === head ? 1 : 0;
  for (const extra of EXTRAS) things[extra] = world.extras.includes(extra) ? 1 : 0;
  const [wool, shade] = DYES[world.dye] ?? DYES[0];
  return { kinds: only(KINDS, world.kind), patterns: only(PATTERNS, world.pattern), badge: world.badge, face: faceOf(world.mood, pose), wool: rgb(wool), shade: rgb(shade), size: mix(0.64, 0.94, world.big), glow, open: world.open, things };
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
  renderer.domElement.addEventListener('webglcontextlost', () => { studio = null; });
  const gl = renderer.getContext(); const info = gl.getExtension('WEBGL_debug_renderer_info');
  const weak = /swiftshader|llvmpipe|software|basic render/i.test(String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''));
  return studio = { renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(15, 1, 0.5, 60), weak };
}
/** Draws some characters onto a canvas, whose own size in pixels is the size of the picture. Throws where there is no 3D. */
export function paint(canvas: HTMLCanvasElement, beings: Being[], frame: Frame, again = true): void {
  const g = canvas.getContext('2d'); const { width: w, height: h } = canvas;
  if (!g || !w || !h) return;
  const { renderer, scene, camera } = open(); const sheet = renderer.domElement;
  if (sheet.width < w || sheet.height < h) renderer.setSize(Math.max(sheet.width, w), Math.max(sheet.height, h), false);
  renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true);
  const middle = frame.bottom + frame.height / 2; const away = frame.height / 2 / Math.tan((camera.fov * Math.PI) / 360);
  camera.aspect = w / h; camera.position.set(0, middle + away * 0.085, away); camera.lookAt(0, middle, 0); camera.updateProjectionMatrix();
  for (const being of beings) scene.add(being.group);
  renderer.clear(); renderer.render(scene, camera);
  for (const being of beings) scene.remove(being.group);
  // A phone short of memory takes the surface away without a word, and what was drawn is empty. Another one is asked for, once.
  if (renderer.getContext().isContextLost()) { studio = null; if (again) { paint(canvas, beings, frame, false); return; } throw new Error('The drawing surface was lost'); }
  g.clearRect(0, 0, w, h); g.drawImage(sheet, 0, sheet.height - h, w, h, 0, 0, w, h);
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
function take(world: World, glow: number, pose: Pose, close: boolean): string {
  try {
    canvas ??= Object.assign(document.createElement('canvas'), CARD); sitter ??= new Being('card');
    const bearing: Bearing = { turn: -0.1, roll: tiltOf(world), blink: pose === 'blink' ? 1 : 0 };
    sitter.set(lookOf(world, glow, pose), bearing, isWeak() ? 0.6 : 1); paint(canvas, [sitter], close ? PORTRAIT : WHOLE);
    return canvas.toDataURL('image/webp', 0.92);
  } catch { studio = null; sitter = null; return drawing(world, pose); }
}
/** A still picture of a character. Each is made once, when the page has a moment, and kept. */
export function pictureOf(world: World, glow: number, { pose = 'idle', close = false }: { pose?: Pose; close?: boolean } = {}): Promise<string> {
  const light = Math.round(clamp(glow) * 20) / 20; // a shade of light nobody could tell apart is one picture
  const key = `${JSON.stringify(world)}|${light}|${pose}|${close}`; let picture = pictures.get(key);
  if (!picture) {
    picture = line.then(idle).then(() => take(world, light, pose, close)); line = picture;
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
