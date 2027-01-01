/**
 * What was come across by chance is kept and can be played again. Nothing is counted against a total, nothing is missing,
 * and the tile does not exist until the first find.
 */
import { store } from '../core/local-store';
import { CAST, type Kind } from './cast';
import type { Emblem } from './marks';
import { motif, sfx } from './sound';

export const FINDS_KEY = 'INNERVERSE_FINDS_V1';
/** A find is a kind of moment, and for some of them which character it was with: 'hug:critic', 'sun'. */
const MOMENTS: Record<string, { emblem: Emblem; replay: (who: Kind) => void }> = {
  hug: { emblem: 'heart', replay: (who) => { motif(who); sfx.heart(3); } },
  thought: { emblem: 'swirl', replay: (who) => motif(who, { soft: true }) },
  guest: { emblem: 'star', replay: (who) => { motif(who); sfx.star(3); } },
  purr: { emblem: 'leaf', replay: (who) => { sfx.purr(); motif(who, { soft: true, at: 0.3 }); } },
  sun: { emblem: 'star', replay: () => { sfx.boing(); sfx.confetti(10); } },
  night: { emblem: 'moon', replay: () => sfx.moon() },
  ritual: { emblem: 'check', replay: () => [1, 2, 3].forEach((i) => setTimeout(() => sfx.step(i * 2), i * 140)) },
  worlds: { emblem: 'blossom', replay: () => sfx.chord() },
};
export interface Find { id: string; moment: string; who: Kind | null; emblem: Emblem }
const parse = (id: unknown): Find | null => {
  if (typeof id !== 'string') return null;
  const [moment, who] = id.split(':');
  const known = Object.hasOwn(MOMENTS, moment) ? MOMENTS[moment] : null;
  if (!known || (who !== undefined && !Object.hasOwn(CAST, who))) return null;
  return { id, moment, who: (who as Kind) ?? null, emblem: known.emblem };
};
const listeners = new Set<() => void>();
/** What has been found, oldest first. Read fresh, so that erased data stays erased. Stored data that is not a find is ignored. */
export function finds(): Find[] {
  const raw = store.load<unknown>(FINDS_KEY, []);
  return (Array.isArray(raw) ? raw : []).map(parse).filter((find): find is Find => find !== null);
}
export function onFinds(listener: () => void): () => void { listeners.add(listener); return () => { listeners.delete(listener); }; }
/** Keeps a find. True only the first time. */
export function found(id: string): boolean {
  const find = parse(id);
  const kept = finds();
  if (!find || kept.some((other) => other.id === id)) return false;
  store.save(FINDS_KEY, [...kept, find].map((other) => other.id));
  for (const listener of [...listeners]) listener();
  return true;
}
export const replay = (find: Find): void => MOMENTS[find.moment].replay(find.who ?? 'soother');
