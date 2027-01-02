import { describe, expect, it } from 'vitest';
import { EYES, FACES, HEADS as OLD_HEADS, MOUTHS, SHAPES, randomTraits, type Family, type Traits } from '../pal/traits';
import { COATS } from './coat';
import { BADGES, COAT_NAMES, DYES, EXTRAS, EYEWEAR, HEADS, KINDS, MOODS, PATTERNS, fromFelt, isWorld, randomWorld, usualPattern, wear, type World } from './world';

const world: World = { kind: 'moon', dye: 0, pattern: 'craters', badge: 'star', mood: 'grumpy', head: 'crescent', extras: ['monocle'], big: 0.8, open: 1 };
/** The same numbers every time. */
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

describe('a look', () => {
  it('is accepted only when all of it can be drawn', () => {
    expect(isWorld(world)).toBe(true);
    for (const broken of [null, 'moon', { ...world, kind: 'hand' }, { ...world, dye: DYES.length }, { ...world, dye: 1.5 }, { ...world, mood: 'constructor' }, { ...world, big: 2 }, { ...world, open: NaN }, { ...world, extras: ['glasses', 'legs'] }, { ...world, extras: 'bow' }]) expect(isWorld(broken), JSON.stringify(broken)).toBe(false);
  });
  it('may say which fur it has, and is as good without a word about it', () => {
    for (const coat of COAT_NAMES) { expect(isWorld({ ...world, coat })).toBe(true); expect(COATS[coat].long).toBeGreaterThan(0); }
    expect(isWorld({ ...world, coat: 'hedgehog' })).toBe(false);
  });
  it('has one hat and one thing on its eyes, and a second tap takes a thing off', () => {
    expect(wear(world, 'nightcap').head).toBe('nightcap');
    expect(wear(world, 'crescent').head).toBe('none');
    expect(wear(world, 'shades').extras).toEqual(['shades']);
    expect(wear(wear(world, 'bow'), 'bow')).toEqual(world);
    expect(world.extras, 'the look it was made from is not touched').toEqual(['monocle']);
  });
  it('gives a moon its craters', () => { expect(usualPattern('moon', 'stripes')).toBe('craters'); expect(usualPattern('planet', 'stripes')).toBe('stripes'); expect(usualPattern('star', 'waves')).toBe('plain'); });
  it('can be thrown by dice and is always finished', () => {
    const families: (Family | undefined)[] = ['manager', 'firefighter', 'exile', 'resource', undefined]; const random = dice(7); const seen = new Set<string>();
    for (let i = 0; i < 400; i += 1) {
      const thrown = randomWorld(families[i % 5], random); seen.add(thrown.kind);
      expect(isWorld(thrown)).toBe(true);
      expect(thrown.extras.filter((extra) => EYEWEAR.includes(extra)).length).toBeLessThanOrEqual(1);
      if (thrown.open < 1) expect(thrown.extras.filter((extra) => !EYEWEAR.includes(extra)), 'nothing is put over a blanket').toEqual([]);
      if (['sun', 'comet'].includes(thrown.kind)) expect(thrown.head, 'rays and flames are hat enough').toBe('none');
    }
    expect(seen.size).toBe(KINDS.length);
    expect(isWorld(randomTraits('exile').world)).toBe(true);
  });
  it('turns every look of the old characters into a world that wears the same things', () => {
    for (const shape of SHAPES) for (const eyes of EYES) for (const mouth of MOUTHS) expect(isWorld(fromFelt({ shape, eyes, mouth, color: '#3B9BFF', head: 'none', face: 'none', bow: false, cheeks: false }))).toBe(true);
    const old: Traits = { shape: 'egg', color: '#f00', eyes: 'wink', mouth: 'smile', head: 'beret', face: 'glasses', bow: true, cheeks: false };
    expect(fromFelt(old)).toMatchObject({ kind: 'moon', dye: 7, mood: 'sly', head: 'crescent', extras: ['glasses', 'bow'], open: 1 });
    expect(OLD_HEADS.length * FACES.length).toBeGreaterThan(0);
  });
  it('has something to choose in every list, without repeats', () => { for (const list of [KINDS, PATTERNS, BADGES, HEADS, EXTRAS, MOODS]) expect(new Set(list).size).toBe(list.length); });
});
