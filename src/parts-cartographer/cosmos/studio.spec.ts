import { describe, expect, it } from 'vitest';
import type { Pose } from '../alive/cast';
import { drawing, lookOf } from './studio';
import { DYES, KINDS, MOODS, type World } from './world';

const world: World = { kind: 'moon', dye: 0, pattern: 'craters', badge: 'star', mood: 'grumpy', head: 'crescent', extras: ['monocle'], big: 0.5, open: 1 };
describe('the flat drawing, for a device without 3D', () => {
  const poses: Pose[] = ['idle', 'blink', 'startled', 'bashful', 'happy', 'bright', 'ready', 'aim'];
  it('is a whole picture for every body, mood and pose', () => {
    for (const kind of KINDS) for (const mood of MOODS) for (const pose of poses) {
      const svg = decodeURIComponent(drawing({ ...world, kind, mood }, pose).split(',').slice(1).join(','));
      expect(svg, `${kind} ${mood} ${pose}`).not.toMatch(/NaN|undefined|Infinity/);
      expect(new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror'), `${kind} ${mood} ${pose}`).toBeNull();
    }
  });
  it('shows a different face for every mood, and changes it in a hug', () => {
    expect(new Set(MOODS.map((mood) => drawing({ ...world, mood }))).size).toBe(MOODS.length);
    expect(drawing(world, 'happy')).not.toBe(drawing(world));
  });
});
describe('a look as numbers', () => {
  it('wears what it was given and nothing else', () => {
    const look = lookOf(world, 0.8);
    expect(Object.entries(look.things).filter(([, on]) => on).map(([name]) => name)).toEqual(['crescent', 'monocle']);
    expect(Object.entries(look.kinds).filter(([, share]) => share).map(([name]) => name)).toEqual(['moon']);
    expect(look.glow).toBe(0.8);
    for (let dye = 0; dye < DYES.length; dye += 1) expect(lookOf({ ...world, dye }, 0.5).wool.every((value) => value >= 0 && value <= 1)).toBe(true);
  });
});
