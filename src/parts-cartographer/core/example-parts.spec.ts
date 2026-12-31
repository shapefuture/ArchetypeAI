import { afterEach, describe, expect, it } from 'vitest';
import { SEED_PARTS } from '../pal/traits';
import { localizeParts } from '../pal/seed-copy';
import { withoutExamples } from './example-parts';
import { saveUserLinks } from './part-links';

const [planner, critic, pleaser, guardian] = SEED_PARTS;
const own = { ...planner, id: 'p1' };
const ids = (parts: Array<{ id: string }>) => parts.map((part) => part.id);

afterEach(() => localStorage.clear());

describe('examples step aside for a map of one\'s own', () => {
  it('removes untouched examples in either language, pinned or not, and keeps the person\'s parts', () => {
    expect(ids(withoutExamples([...SEED_PARTS, own]))).toEqual(['p1']);
    expect(ids(withoutExamples([...localizeParts(SEED_PARTS, 'ru'), own]))).toEqual(['p1']);
    expect(withoutExamples([{ ...planner, star: !planner.star }])).toEqual([]);
  });

  it('keeps an example the person renamed, rewrote or redrew', () => {
    const changed = [{ ...planner, name: 'My planner' }, { ...critic, role: 'Checks my emails' }, { ...pleaser, family: 'exile' as const }, { ...guardian, traits: { ...guardian.traits, color: '#000000' } }];
    expect(ids(withoutExamples(changed))).toEqual(ids(changed));
  });

  it('keeps both ends of a connection the person drew', () => {
    saveUserLinks([{ id: 'l', from: planner.id, to: 'p1', kind: 'allied', note: '', source: 'user' }]);
    expect(ids(withoutExamples([planner, critic, own]))).toEqual([planner.id, 'p1']);
  });

  it('does not count a drawing seed, added when the editor opens, as a change', () => {
    expect(withoutExamples([{ ...planner, traits: { ...planner.traits, characterSeed: 7 } }])).toEqual([]);
  });
});
