import { describe, expect, it } from 'vitest';
import { MOODS } from '../cosmos/world';
import { CAST_IDS, worldOf } from '../cosmos/who';
import { SEED_PARTS } from '../pal/traits';
import { CAST, kindOf, lineFor, type Moment } from './cast';

const MOMENTS: Moment[] = ['start', 'top', 'warm', 'hug', 'stroke', 'pull'];
describe('the cast', () => {
  it('gives every part a way to act, and lets it follow a mood the person chose', () => {
    for (const part of SEED_PARTS) expect(CAST[kindOf(part)]).toBeDefined();
    const critic = SEED_PARTS.find((part) => part.id === 'seed-critic')!;
    expect(kindOf(critic)).toBe('critic');
    expect(kindOf({ ...critic, traits: { ...critic.traits, world: { ...worldOf(critic), mood: 'happy' } } })).toBe('freespirit');
  });
  it('has a line for everybody at every moment in both languages, and never says «ты»', () => {
    const everyone = [...CAST_IDS.map((id) => ({ id })), ...MOODS.map((mood) => ({ id: 'p1', traits: { ...SEED_PARTS[0].traits, world: { ...worldOf(SEED_PARTS[0]), mood } } }))];
    for (const part of everyone) for (const moment of MOMENTS) {
      expect(lineFor(part, moment, 'en'), part.id).toMatch(/[a-z]/i);
      const line = lineFor(part, moment, 'ru');
      expect(line, part.id).toMatch(/[а-я]/i);
      expect(line, part.id).not.toMatch(/(^|[^а-яё])(ты|тебя|тебе|тобой|твой|твоя|твоё|твои)([^а-яё]|$)/i);
      expect(line.length, `${part.id}: short enough to be said`).toBeLessThan(80);
    }
  });
  it('lets a protector show the one it protects', () => {
    expect(lineFor({ id: 'inner_critic' }, 'top', 'ru', 'Стыдящийся')).toBe('А это мой маленький спутник: «Стыдящийся». Я берегу его покой.');
    expect(lineFor({ id: 'inner_critic' }, 'hug', 'en', 'The Ashamed One')).not.toContain('Ashamed');
  });
});
