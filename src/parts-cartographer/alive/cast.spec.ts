import { describe, expect, it } from 'vitest';
import { feltDna } from '../pal/felt-dna';
import { SEED_PARTS } from '../pal/traits';
import { CAST, kindOf, lineFor, poseTraits, type Kind, type Moment } from './cast';

describe('the cast', () => {
  it('gives every part one kind, the same every time, also to a part the person made', () => {
    for (const part of SEED_PARTS) expect(CAST[kindOf(part)]).toBeDefined();
    const made = { id: 'p-1a2b', family: 'exile' as const };
    expect(kindOf(made)).toBe(kindOf({ ...made }));
    expect(['pleaser', 'critic', 'soother']).toContain(kindOf(made));
  });
  it('changes only the face in another pose: same seed, same body, and the patch stays where the own face put it', () => {
    for (const { traits } of SEED_PARTS) {
      const own = feltDna(poseTraits(traits, 'idle')); const other = feltDna(poseTraits(traits, 'happy'));
      expect(other.seed).toBe(own.seed);
      expect(other.body).toEqual(own.body);
      expect(other.topper).toEqual(own.topper);
      expect(other.patch).toEqual({ ...own.patch, rest: { eyes: own.eyes.style, mouth: own.mouth.style } });
      expect(other.eyes.style).toBe('arc');
    }
  });
  it('has a line for every moment in both languages, and never says «ты»', () => {
    for (const kind of Object.keys(CAST) as Kind[]) for (const moment of ['start', 'top', 'warm', 'hug', 'stroke', 'pull'] as Moment[]) {
      expect(lineFor(kind, moment, 'en')).toMatch(/[a-z]/);
      expect(lineFor(kind, moment, 'ru')).toMatch(/[а-я]/);
      expect(lineFor(kind, moment, 'ru')).not.toMatch(/(^|[^а-яё])(ты|тебя|тебе|тобой|твой|твоя)([^а-яё]|$)/i);
    }
  });
});
