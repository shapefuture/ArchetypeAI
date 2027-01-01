/** The one way screens ask for a drawn comic reaction. They are off unless chosen, and then draw and load nothing. */
import type { MotionMode } from '../core/sensory-preferences';
import type { Box, Reaction } from './sakuga-fx';

export function motionNow(): MotionMode {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'still';
  const mode = document.querySelector<HTMLElement>('.phone')?.dataset.motion;
  return mode === 'gentle' || mode === 'lively' ? mode : 'still';
}

/** The mode of the drawn comic effects: still unless the person turned them on. Everything else moves without them. */
export function comicNow(): MotionMode {
  return document.querySelector<HTMLElement>('.phone')?.dataset.comic === 'on' ? motionNow() : 'still';
}

type Effects = typeof import('./sakuga-fx');
let loaded: Effects | null = null;
/** Loads the effects ahead of the first touch, so that the first reaction is on time. */
export function warmEffects(): Promise<Effects> {
  return import('./sakuga-fx').then((fx) => (loaded = fx));
}
/** Runs at once when the effects are loaded: a squash that waits for a promise would miss the press. */
export function withEffects(run: (fx: Effects) => void): void {
  if (loaded) run(loaded); else warmEffects().then(run).catch(() => { /* decoration only */ });
}

/**
 * Runs a change that repaints the page, such as a new theme, as a circle opening from the control that was pressed.
 * Without motion, or where the browser cannot do it, the change simply happens.
 */
export function revealFromFocus(change: () => void): void {
  const doc = document as Document & { startViewTransition?: (update: () => void) => unknown };
  if (motionNow() === 'still' || !doc.startViewTransition) { change(); return; }
  const box = document.activeElement && document.activeElement !== document.body ? document.activeElement.getBoundingClientRect() : null;
  const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
  const y = box ? box.top + box.height / 2 : 0;
  const root = document.documentElement.style;
  root.setProperty('--reveal-x', `${x}px`);
  root.setProperty('--reveal-y', `${y}px`);
  root.setProperty('--reveal-r', `${Math.ceil(Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)))}px`);
  doc.startViewTransition(change);
}

type Placed = Pick<Element, 'getBoundingClientRect'>;
export const boxOf = (element: Placed): Box => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left, y: top, w: width, h: height };
};

let asked = 0;
let askedAt = -Infinity;
/** How many reactions screens have asked for. A control that got its own reaction does not also play the common one. */
export const reactionsAsked = (): number => asked;

/** Plays a reaction in a place that was measured earlier. */
export function reactAt(box: Box, reaction: Reaction, from?: Box): void {
  const mode = comicNow();
  if (mode === 'still' || !box.w || !box.h) return;
  withEffects((fx) => fx.perform(reaction, box, mode, from));
}

/** Plays `reaction` around an element. The place is read now, because the element may be gone once the effects load. */
export function react(element: Placed | null | undefined, reaction: Reaction): void {
  asked += 1;
  // What follows from a press, such as a dialog landing or a message, stays quiet next to the press's own big reaction.
  const follows = reaction === 'slam' || reaction === 'toast';
  const now = performance.now();
  if (follows && now - askedAt < 800) return;
  if (!follows) askedAt = now;
  if (element && comicNow() !== 'still') reactAt(boxOf(element), reaction);
}
