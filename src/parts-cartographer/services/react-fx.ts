/** The one way screens ask for a drawn reaction. Still mode and system reduced motion draw nothing and load nothing. */
import type { MotionMode } from '../core/sensory-preferences';
import type { Reaction } from './sakuga-fx';

export function motionNow(): MotionMode {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'still';
  const mode = document.querySelector<HTMLElement>('.phone')?.dataset.motion;
  return mode === 'gentle' || mode === 'lively' ? mode : 'still';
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

/** Plays `reaction` around an element. The place is read now, because the element may be gone once the effects load. */
export function react(element: Pick<Element, 'getBoundingClientRect'> | null | undefined, reaction: Reaction): void {
  const mode = motionNow();
  if (mode === 'still' || !element) return;
  const { left, top, width, height } = element.getBoundingClientRect();
  if (!width || !height) return;
  import('./sakuga-fx').then((fx) => fx.perform(reaction, { x: left, y: top, w: width, h: height }, mode)).catch(() => { /* decoration only */ });
}
