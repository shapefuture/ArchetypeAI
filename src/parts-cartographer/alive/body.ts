/**
 * Moving things that are not characters. An element's place, turn and size are written as the separate `translate`,
 * `rotate` and `scale` properties, so its own transform in the style sheet is left alone, and are cleared at rest.
 */
import { each, Spring } from './clock';
import { motionNow } from './motion';

interface Body { x: Spring; y: Spring; r: Spring; w: Spring; h: Spring; press: Spring; wide: number; live: boolean }
const bodies = new WeakMap<HTMLElement | SVGElement, Body>();
type Moved = HTMLElement | SVGElement;

function bodyOf(el: Moved): Body {
  let body = bodies.get(el);
  if (!body) bodies.set(el, body = { x: new Spring(0), y: new Spring(0), r: new Spring(0), w: new Spring(1), h: new Spring(1), press: new Spring(1, 520, 15), wide: 0.5, live: false });
  return body;
}
function clear(el: Moved): void { for (const name of ['translate', 'rotate', 'scale', 'transform-origin']) el.style.removeProperty(name); }
function run(el: Moved, body: Body): void {
  if (body.live) return;
  body.live = true;
  const { x, y, r, w, h, press } = body;
  each((dt) => {
    for (const spring of [x, y, r, w, h, press]) spring.step(dt);
    const still = x.resting(0.2, 2) && y.resting(0.2, 2) && r.resting(0.1, 1) && w.resting(0.002, 0.02) && h.resting(0.002, 0.02) && press.to === 1 && press.resting();
    if (still || !el.isConnected) { body.live = false; for (const spring of [x, y, r, w, h, press]) spring.rest(); clear(el); return false; }
    el.style.translate = `${x.x.toFixed(2)}px ${y.x.toFixed(2)}px`;
    el.style.rotate = `${r.x.toFixed(2)}deg`;
    el.style.scale = `${(w.x * (1 + (1 - press.x) * body.wide)).toFixed(4)} ${(h.x * press.x).toFixed(4)}`;
    return true;
  });
}
/** Gives an element a kick: set positions, speeds or stiffness in `kick`; it always comes back to rest. */
export function move(el: Moved | null | undefined, kick: (body: Omit<Body, 'press' | 'wide' | 'live'>) => void, origin = '50% 100%'): void {
  if (!el || motionNow() === 'still') return;
  const body = bodyOf(el);
  for (const spring of [body.x, body.y, body.r, body.w, body.h]) { spring.k = 300; spring.d = 14; }
  kick(body);
  el.style.transformOrigin = origin;
  run(el, body);
}
/** Comes up to its full size, as something that has just arrived. */
export const arrive = (el: Moved | null | undefined, from = 0.6, origin = '50% 100%'): void => move(el, (m) => { m.w.x = m.h.x = from; m.w.k = m.h.k = 420; m.w.d = m.h.d = 20; }, origin);
/** Every button sinks a little while it is held, by six pixels at most, and springs back. One listener for the page. */
export function installPress(root: Document = document): () => void {
  let held: HTMLElement | null = null;
  const control = (event: Event) => { const el = event.target instanceof Element ? event.target.closest<HTMLElement>('button, summary, a.btn') : null; return el && !el.matches(':disabled') && !el.closest('[inert], [data-puppet]') ? el : null; };
  const sink = (el: HTMLElement) => {
    const body = bodyOf(el); const { offsetWidth: w, offsetHeight: h } = el;
    const deep = Math.min(0.15, 6 / Math.max(24, h)); body.wide = Math.min(0.55, 7 / Math.max(1, w * deep));
    return { body, low: 1 - deep };
  };
  const down = (event: PointerEvent) => { const el = motionNow() === 'still' || event.button > 0 ? null : control(event); if (!el) return; held = el; const { body, low } = sink(el); body.press.to = low; run(el, body); };
  const up = () => { if (held) bodyOf(held).press.to = 1; held = null; };
  // A press from the keyboard has no pointer, so the click itself is the press.
  const click = (event: MouseEvent) => { const el = event.detail === 0 && motionNow() !== 'still' ? control(event) : null; if (!el) return; const { body, low } = sink(el); body.press.x = low; body.press.to = 1; run(el, body); };
  const hidden = () => { if (document.hidden) up(); };
  root.addEventListener('pointerdown', down, { passive: true });
  for (const type of ['pointerup', 'pointercancel', 'dragend'] as const) root.addEventListener(type, up, { passive: true });
  root.addEventListener('click', click, { capture: true });
  root.addEventListener('visibilitychange', hidden);
  return () => {
    root.removeEventListener('pointerdown', down);
    for (const type of ['pointerup', 'pointercancel', 'dragend'] as const) root.removeEventListener(type, up);
    root.removeEventListener('click', click, { capture: true });
    root.removeEventListener('visibilitychange', hidden);
  };
}
