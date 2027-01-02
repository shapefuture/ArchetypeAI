/**
 * Never dead, never busy. After a pause, one thing that can be seen does one small thing, and then everything rests. An
 * open dialog is the whole stage. Only Lively has this.
 */
import { atRest } from './clock';
import { motionNow } from './motion';

interface Actor { el: Element; act: () => boolean; think?: () => boolean }
const actors = new Set<Actor>();
/** Puts something on the stage. `think` is a thing it does once, and before anything else. */
export function enrol(actor: Actor): () => void { actors.add(actor); return () => { actors.delete(actor); }; }

const QUIET = 2500;
const inView = (el: Element): boolean => { const box = el.getBoundingClientRect(); return box.width > 0 && box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth; };
/** Lets one thing live for a moment. Returns whether anything did, so that a check can ask for one. */
export function liveOnce(): boolean {
  if (motionNow() !== 'lively' || document.hidden || !atRest()) return false;
  const dialogs = document.querySelectorAll('[role="dialog"]');
  const top = dialogs[dialogs.length - 1];
  const able = [...actors].filter(({ el }) => el.isConnected && inView(el) && (!top || top.contains(el)) && !el.closest('[inert]'));
  if (able.some((actor) => actor.think?.())) return true;
  for (let i = able.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [able[i], able[j]] = [able[j], able[i]]; }
  return able.some((actor) => actor.act());
}
/** Runs the page's small life: a first sign soon after it opens, then one every 5 to 11 seconds of quiet. */
export function startDirector(): () => void {
  let touched = Date.now();
  let timer = 0;
  const touch = () => { touched = Date.now(); };
  const signs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'];
  for (const sign of signs) window.addEventListener(sign, touch, { passive: true, capture: true });
  const plan = (ms: number) => { timer = window.setTimeout(() => { if (Date.now() - touched > QUIET) liveOnce(); plan(5000 + Math.random() * 6000); }, ms); };
  plan(3200);
  return () => { clearTimeout(timer); for (const sign of signs) window.removeEventListener(sign, touch, { capture: true }); };
}
