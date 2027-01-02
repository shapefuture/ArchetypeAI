import type { MotionMode } from '../core/sensory-preferences';

/**
 * How alive the page may be right now. Still (or the device's reduced motion): states change, nothing moves. Gentle, the
 * skill's "quieter": springs, but no marks and no life of its own. Lively: everything.
 */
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
