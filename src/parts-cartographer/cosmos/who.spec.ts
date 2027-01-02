import { describe, expect, it } from 'vitest';
import { CAPACITIES, EXILES, MEMBERS, PROVIDER_ROLES } from '../../shared/core/data/assessment2/taxonomy';
import { RESOURCES, SHADOW_PARTS } from '../../shared/core/data/parts';
import { VOICES } from '../alive/voices';
import { SEED_PARTS } from '../pal/traits';
import { CAST_IDS, glowOf, nameIn, worldOf } from './who';
import { isWorld } from './world';

const NAMES = [...MEMBERS, ...EXILES, ...PROVIDER_ROLES, ...CAPACITIES, ...SHADOW_PARTS, ...RESOURCES];
describe('who lives in the cosmos', () => {
  it('has a character and a voice for every part any assessment can name, and for every example', () => {
    for (const id of [...NAMES, ...SEED_PARTS.map((part) => part.id)]) {
      expect(CAST_IDS, id).toContain(id);
      expect(isWorld(worldOf({ id })), id).toBe(true);
      expect(VOICES[id], id).toHaveLength(2);
    }
  });
  it('makes them different: no two strategies, and no two hurt ones, look the same', () => {
    for (const ids of [MEMBERS, EXILES, PROVIDER_ROLES, CAPACITIES, SEED_PARTS.map((part) => part.id)]) expect(new Set(ids.map((id) => JSON.stringify(worldOf({ id })))).size).toBe(ids.length);
  });
  it('finds the same character behind the id of a newer and an older map', () => {
    expect(nameIn('parts2_member_inner_critic')).toBe('inner_critic');
    expect(worldOf({ id: 'parts2_member_rebel' })).toEqual(worldOf({ id: 'rebel' }));
    expect(worldOf({ id: 'parts2_exile_ashamed', family: 'exile' }).open, 'the hurt ones hide').toBeLessThan(0.5);
  });
  it('keeps what the person chose, now and before the characters were worlds', () => {
    const [planner] = SEED_PARTS; const mine = { ...worldOf(planner), dye: 8 };
    expect(worldOf({ ...planner, traits: { ...planner.traits, world: mine } })).toBe(mine);
    expect(worldOf({ ...planner, traits: { ...planner.traits, characterSeed: 5 } }), 'a seed alone is not a choice').toBe(worldOf(planner));
    expect(worldOf({ ...planner, traits: { ...planner.traits, shape: 'cloud' } }).kind).toBe('cloud');
    expect(worldOf({ ...planner, traits: { ...planner.traits, world: { kind: 'hand' } as never } }), 'a broken look is not drawn').toBe(worldOf(planner));
  });
  it('gives a part without a name of its own a character that stays', () => {
    const part = { id: 'legacy64_healers_10_20_0_0_3', family: 'resource' as const };
    expect(worldOf(part)).toEqual(worldOf({ ...part }));
    expect(worldOf({ id: 'pabc1', family: 'exile' })).toEqual(worldOf({ id: 'pabc1', family: 'exile' }));
  });
  it('shines with the energy it has, and evenly when nobody measured it', () => {
    expect(glowOf({ energy: 81 })).toBeCloseTo(0.81);
    expect(glowOf({ energy: 45, archetype: { levelKnown: false } as never })).toBe(0.5);
    expect(glowOf({})).toBe(0.5);
  });
});
