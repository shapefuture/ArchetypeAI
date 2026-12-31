/** The one way screens ask for a drawn reaction. Still mode and system reduced motion draw nothing and load nothing. */
import type { MotionMode } from '../core/sensory-preferences';
import type { Reaction } from './sakuga-fx';

export function motionNow(): MotionMode {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'still';
  const mode = document.querySelector<HTMLElement>('.phone')?.dataset.motion;
  return mode === 'gentle' || mode === 'lively' ? mode : 'still';
}

/** Plays `reaction` around an element. The place is read now, because the element may be gone once the effects load. */
export function react(element: Element | null | undefined, reaction: Reaction): void {
  const mode = motionNow();
  if (mode === 'still' || !element) return;
  const { left, top, width, height } = element.getBoundingClientRect();
  if (!width || !height) return;
  import('./sakuga-fx').then((fx) => fx.perform(reaction, { x: left, y: top, w: width, h: height }, mode)).catch(() => { /* decoration only */ });
}
