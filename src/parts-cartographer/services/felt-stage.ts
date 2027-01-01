/**
 * The part studio's live stage: the sewn character on a turntable, in the manner of the character creators the owner
 * supplied. Drag to turn it (0.48° a pixel, as there), let it turn by itself, move the camera, change the light. It
 * breathes and sways while idle, leans after the pointer, and blinks with a second pair of sewn, closed eyes.
 *
 * With motion off nothing moves by itself and nothing is drawn until the person turns the character or changes it.
 */
import * as THREE from 'three';
import { makeGroup } from '../../../felt-atelier/src/assemble.js';
import { sewFelt } from './felt-engine';
import type { Traits } from '../pal/traits';

export type StageView = 'whole' | 'portrait' | 'face';
export type StageLight = 'studio' | 'golden' | 'neon';
export interface FeltStage {
  setTraits(traits: Traits): Promise<void>;
  setView(view: StageView): void;
  setLight(light: StageLight): void;
  setMotion(on: boolean): void;
  setSpinning(on: boolean): void;
  /** Turns by degrees, for the arrow keys. */
  turn(degrees: number): void;
  /** Where the pointer is over the stage, from -1 to 1 on each axis. */
  lean(x: number, y: number): void;
  dispose(): void;
}

const RAD = Math.PI / 180;
/** How far the camera stands, and how far it looks from the middle of the stage (0) towards the face (1). */
const VIEWS: Record<StageView, [number, number]> = { whole: [4.15, 0], portrait: [3.1, 0.7], face: [2.1, 1] };
/** Where every character stands, whatever its height, and the height the whole view looks at. */
const FLOOR = -0.5;
const MIDDLE = 0.1;
/** Key, fill and rim light: colour and strength. The names and moods are those of the supplied creator. */
const LIGHTS: Record<StageLight, [string, number, string, number, string, number]> = {
  studio: ['#fff4e6', 2.3, '#e8efff', 0.6, '#dff1ff', 0.9],
  golden: ['#ffcf94', 2.7, '#ffe3c4', 0.55, '#ff8a4c', 2],
  neon: ['#41c4ff', 2.5, '#ff4fa3', 1.9, '#ff3fd0', 2.2],
};
/** Same turn, always between 0 and 360. */
export const wrapAngle = (angle: number): number => ((angle % 360) + 360) % 360;
/** An eased value that closes the same share of its gap each second, whatever the frame rate. */
const ease = (from: number, to: number, speed: number, dt: number) => from + (to - from) * (1 - Math.exp(-speed * dt));

export function createFeltStage(canvas: HTMLCanvasElement, onAngle: (angle: number) => void = () => {}): FeltStage | null {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); } catch { return null; }
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(); key.position.set(-4.5, 6, 2.6);
  const fill = new THREE.DirectionalLight(); fill.position.set(4, 1, 4);
  const rim = new THREE.DirectionalLight(); rim.position.set(3.2, 2.4, -4);
  const sky = new THREE.HemisphereLight('#ffffff', '#cfc8bd', 0.7);
  scene.add(key, fill, rim, sky);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const table = new THREE.Group();
  scene.add(table);

  let figure: THREE.Group | null = null;
  let asleep: THREE.Group | null = null; // the same character with its eyes closed
  let wanted = 0;
  let disposed = false;
  let moving = false;
  let spinning = false;
  let angle = 0;
  let momentum = 0;
  let drag: { x: number; angle: number; last: number; at: number } | null = null;
  let touched = false;
  let view: StageView = 'whole';
  let light: StageLight = 'studio';
  const eye: number[] = [...VIEWS.whole];
  let face = MIDDLE; // the height of this character's face
  let homing = false; // turning back to the front
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let appear = 1;
  let time = 0;
  let frame = 0;
  let last = 0;
  let pace = 1 / 60; // how long a frame takes, averaged
  let pause = 0;
  const colours = { key: new THREE.Color(), fill: new THREE.Color(), rim: new THREE.Color() };

  const stand = (group: THREE.Group) => {
    const box = new THREE.Box3().setFromObject(group);
    group.position.y = FLOOR - box.min.y;
    return box.max.y - box.min.y;
  };
  /** The same way up as now, seen from the front: the nearest whole turn. */
  const front = () => Math.round(angle / 360) * 360;
  const free = (group: THREE.Group | null) => {
    if (!group) return;
    table.remove(group);
    group.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
  };
  const relight = (dt: number) => {
    const [kc, ki, fc, fi, rc, ri] = LIGHTS[light];
    const share = dt > 0 ? 1 - Math.exp(-5 * dt) : 1;
    key.color.lerp(colours.key.set(kc), share); key.intensity += (ki - key.intensity) * share;
    fill.color.lerp(colours.fill.set(fc), share); fill.intensity += (fi - fill.intensity) * share;
    rim.color.lerp(colours.rim.set(rc), share); rim.intensity += (ri - rim.intensity) * share;
    sky.intensity += ((light === 'neon' ? 0.35 : 0.7) - sky.intensity) * share;
    return Math.abs(ki - key.intensity) > 0.01;
  };
  const size = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return false;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
    }
    return true;
  };

  const draw = (now: number) => {
    frame = 0;
    if (disposed) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    if (dt) pace += (dt - pace) * 0.1;
    last = now;
    if (!size()) return;
    if (moving) time += dt;
    if (spinning && !drag) angle += 31 * dt; // 1.4° every 45 ms, the creator's pace
    if (homing && !drag) {
      angle = moving ? ease(angle, front(), 7, dt) : front();
      if (Math.abs(angle - front()) < 0.4) { angle = front(); homing = false; }
    }
    if (!drag && Math.abs(momentum) > 2) { angle += momentum * dt; momentum *= Math.exp(-3.2 * dt); } else if (!drag) momentum = 0;

    const target = VIEWS[view];
    let settling = false;
    target.forEach((to, i) => { eye[i] = moving ? ease(eye[i], to, 7, dt) : to; settling ||= Math.abs(eye[i] - to) > 0.002; });
    pointer.x = moving ? ease(pointer.x, pointer.tx, 6, dt) : 0;
    pointer.y = moving ? ease(pointer.y, pointer.ty, 6, dt) : 0;
    appear = moving ? ease(appear, 1, 9, dt) : 1;
    settling = relight(moving ? dt : 0) || settling;

    // Idle life: a slow sway to either side, smaller once the person has chosen an angle, and a breath every 4.2 s.
    const sway = moving && !spinning && !drag ? Math.sin((time / 12) * Math.PI * 2) * (touched ? 4 : 14) : 0;
    const breath = moving ? Math.sin((time / 4.2) * Math.PI * 2) : 0;
    table.rotation.set(-0.12 + pointer.y * 0.1, -0.18 + (angle + sway) * RAD + pointer.x * 0.16, -0.025 + (moving ? Math.sin((time / 7) * Math.PI * 2) * 0.012 : 0));
    table.scale.set(1 - breath * 0.006, 1 + breath * 0.014, 1 - breath * 0.006).multiplyScalar(0.86 + appear * 0.14);
    table.position.y = (moving ? breath * 0.008 : 0) + (1 - appear) * 0.14;
    if (figure && asleep) { // 5.4 s apart, shut for an eighth of a second
      const shut = moving && time % 5.4 > 5.27;
      figure.visible = !shut; asleep.visible = shut;
    }
    const narrow = camera.aspect < 1.15 ? 1.15 / camera.aspect : 1;
    const aim = MIDDLE + (face - MIDDLE) * eye[1];
    // The view buttons cover the foot of a small stage, so the feet meet the drawn floor just above them.
    const { clientWidth: w, clientHeight: h } = canvas;
    camera.setViewOffset(w, h, 0, h < 400 ? 11 : -12, w, h);
    camera.position.set(pointer.x * -0.1, aim + 0.08 + pointer.y * 0.05, eye[0] * narrow);
    camera.lookAt(0, aim, 0);
    renderer.render(scene, camera);
    onAngle(wrapAngle(Math.round(angle)));
    if (!(moving || spinning || settling || momentum || homing)) return;
    // On a slow device the stage rests between frames, so the small pictures beside it get their turn to be drawn.
    if (pace > 0.034 && !drag) pause = window.setTimeout(ask, 50); else ask();
  };
  const ask = () => { clearTimeout(pause); if (!frame && !disposed && !document.hidden) frame = requestAnimationFrame(draw); };
  const wake = () => { last = 0; ask(); };

  const down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    drag = { x: event.clientX, angle, last: event.clientX, at: event.timeStamp };
    momentum = 0; touched = true; homing = false;
    canvas.setPointerCapture?.(event.pointerId);
    canvas.dataset.dragging = '';
  };
  const move = (event: PointerEvent) => {
    if (!drag) return;
    angle = drag.angle + (event.clientX - drag.x) * 0.48;
    const gap = Math.max(1, event.timeStamp - drag.at);
    if (gap > 12) { momentum = ((event.clientX - drag.last) * 0.48 * 1000) / gap; drag.last = event.clientX; drag.at = event.timeStamp; }
    ask();
  };
  const up = (event: PointerEvent) => {
    if (!drag) return;
    if (!moving || event.timeStamp - drag.at > 80) momentum = 0;
    drag = null;
    delete canvas.dataset.dragging;
    ask();
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  document.addEventListener('visibilitychange', wake);
  const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(wake);
  watch?.observe(canvas);
  relight(0);

  return {
    async setTraits(traits) {
      const turnNumber = ++wanted;
      const result = await sewFelt(traits);
      if (disposed || turnNumber !== wanted) return;
      const next = makeGroup(result.parts, result.size) as THREE.Group;
      const first = !figure;
      free(figure); free(asleep); asleep = null;
      face = FLOOR + Math.min(stand(next), 1.1) * 0.5;
      figure = next;
      table.add(next);
      if (!first && !spinning && Math.abs(angle - front()) > 50) homing = true; // a new face is shown from the front
      appear = first ? 1 : 0;
      wake();
      if (traits.eyes === 'closed') return;
      const shut = await sewFelt({ ...traits, eyes: 'closed' }).catch(() => null);
      if (!shut || disposed || turnNumber !== wanted) return;
      asleep = makeGroup(shut.parts, shut.size) as THREE.Group;
      asleep.visible = false;
      asleep.position.y = next.position.y;
      table.add(asleep);
    },
    setView(next) { view = next; if (next === 'face' && !spinning) homing = true; ask(); },
    setLight(next) { light = next; ask(); },
    setMotion(on) { moving = on; if (!on) spinning = false; wake(); },
    setSpinning(on) { spinning = on; touched ||= on; momentum = 0; if (on) homing = false; wake(); },
    turn(degrees) { touched = true; spinning = false; homing = false; angle += degrees; ask(); },
    lean(x, y) { pointer.tx = x; pointer.ty = y; if (moving) ask(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(pause);
      watch?.disconnect();
      document.removeEventListener('visibilitychange', wake);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      free(figure); free(asleep);
      renderer.dispose();
    },
  };
}
