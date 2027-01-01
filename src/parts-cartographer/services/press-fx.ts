/**
 * With comic effects on, gives every control in the app its reaction from one place, so a new button has one without asking. The kind of control
 * decides which: `data-fx="…"` names one, `data-fx="none"` leaves only the squash, and anything inside `data-quiet` (how
 * someone feels, what hurts) gets a soft ring and no noise. A screen that calls react() itself replaces the common one.
 */
import type { Reaction } from './sakuga-fx';
import { boxOf, comicNow, reactAt, reactionsAsked, withEffects } from './react-fx';

const CONTROL = 'button, [role="button"], [role="radio"], [role="tab"], summary, a.btn, input[type="checkbox"], input[type="radio"]';
const GROUP = '.seg, .dock, .side-nav, [role="tablist"]';
const SELECTED = '[aria-selected="true"], [aria-pressed="true"], [aria-current="page"], .on';
const CHOICE = '.opt, .menu-item, .part-card, .card.tap, .ex-row, .plan, .dot, .likenum, .trait-btn, .swatch, [role="radio"], [aria-pressed], .p2-list button';

const off = (el: Element) => el.matches(':disabled, [aria-disabled="true"]') || Boolean(el.closest('[inert]'));

/** Which reaction a control gets, and where a moving selection comes from. */
export function reactionFor(el: Element): { reaction: Reaction | 'none'; from?: Element } {
  const named = el.closest<HTMLElement>('[data-fx]')?.dataset.fx as Reaction | 'none' | undefined;
  if (named) return { reaction: named };
  if (el.closest('[data-quiet]')) return { reaction: 'quiet' };
  if (el instanceof HTMLInputElement) return { reaction: el.checked ? 'check' : 'uncheck' };
  if (el.matches('[role="switch"], .toggle')) return { reaction: el.matches('[aria-checked="true"]') ? 'uncheck' : 'check' };
  if (el.tagName === 'SUMMARY') return { reaction: (el.parentElement as HTMLDetailsElement).open ? 'tap' : 'fold' };
  const group = el.closest(GROUP);
  if (group) {
    const from = group.querySelector(SELECTED);
    return from && from !== el && !from.contains(el) ? { reaction: 'dash', from } : { reaction: 'tap' };
  }
  if (el.matches('.btn.primary')) return { reaction: 'press' };
  return { reaction: el.matches(CHOICE) ? 'choose' : 'tap' };
}

export function installPressEffects(root: Document = document): () => void {
  let held: HTMLElement | null = null;
  const controlOf = (event: Event) => {
    const el = event.target instanceof Element ? event.target.closest<HTMLElement>(CONTROL) : null;
    return el && !off(el) ? el : null;
  };
  const down = (event: Event) => {
    const mode = comicNow();
    held = mode === 'still' ? null : controlOf(event);
    const el = held;
    if (el && mode !== 'still') withEffects((fx) => { if (held === el) fx.squash(el, 'down', mode); });
  };
  const up = () => { const el = held; held = null; if (el) withEffects((fx) => fx.squash(el, 'up', 'gentle')); };
  // Read in the capture phase, before the screen changes: afterwards the control may be gone or already selected.
  const click = (event: Event) => {
    const mode = comicNow();
    const el = mode === 'still' ? null : controlOf(event);
    if (!el || mode === 'still') return;
    const { reaction, from } = reactionFor(el);
    const box = boxOf(el);
    const start = from && boxOf(from);
    const before = reactionsAsked();
    withEffects((fx) => fx.squash(el, 'hit', mode));
    if (reaction !== 'none') requestAnimationFrame(() => { if (reactionsAsked() === before) reactAt(box, reaction, start); });
  };
  // A slider is quiet while it moves and answers where it is let go.
  const change = (event: Event) => {
    const el = event.target;
    if (!(el instanceof HTMLInputElement) || el.type !== 'range') return;
    const { x, y, w, h } = boxOf(el);
    const at = (Number(el.value) - Number(el.min || 0)) / ((Number(el.max || 100) - Number(el.min || 0)) || 1);
    reactAt({ x: x + 12 + (w - 24) * at - 12, y: y + h / 2 - 12, w: 24, h: 24 }, 'tap');
  };
  root.addEventListener('pointerdown', down, { passive: true });
  root.addEventListener('pointerup', up, { passive: true });
  root.addEventListener('pointercancel', up, { passive: true });
  root.addEventListener('click', click, { capture: true });
  root.addEventListener('change', change);
  return () => {
    root.removeEventListener('pointerdown', down);
    root.removeEventListener('pointerup', up);
    root.removeEventListener('pointercancel', up);
    root.removeEventListener('click', click, { capture: true });
    root.removeEventListener('change', change);
  };
}
