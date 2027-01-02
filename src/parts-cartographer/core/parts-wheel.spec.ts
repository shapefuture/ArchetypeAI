import { describe, expect, it } from 'vitest';
import { RIM_LABEL_LIMIT, WHEEL, wheelSectors, wheelView, type WheelPart } from './parts-wheel';

const part = (id: string, family: string, energy: number, levelKnown?: boolean): WheelPart =>
  ({ id, family, energy, ...(levelKnown === undefined ? {} : { archetype: { levelKnown } }) }) as WheelPart;
const many = (n: number) => Array.from({ length: n }, (_, i) => part(`p${i}`, 'manager', 50));

describe('wheel of parts', () => {
  it('groups sectors by family and keeps the given order inside a family', () => {
    const sectors = wheelSectors([part('r', 'resource', 1), part('m2', 'manager', 1), part('e', 'exile', 1), part('m1', 'manager', 1), part('f', 'firefighter', 1)]);
    expect(sectors.map((sector) => sector.id)).toEqual(['m2', 'm1', 'f', 'e', 'r']);
  });

  it('makes a sector as long as its energy, from the inner ring at 0 to the rim at 100', () => {
    const [none, half, full, over] = wheelSectors([0, 50, 100, 140].map((energy, i) => part(`p${i}`, 'manager', energy)));
    expect(none.radius).toBe(WHEEL.inner);
    expect(half.radius).toBe((WHEEL.inner + WHEEL.outer) / 2);
    expect(full.radius).toBe(WHEEL.outer);
    expect(over.radius).toBe(WHEEL.outer);
  });

  it('marks unknown energy and does not use the stored layout default as a length (G39)', () => {
    const [unknown] = wheelSectors([part('u', 'exile', 90, false)]);
    expect(unknown.known).toBe(false);
    expect(unknown.radius).toBe(WHEEL.inner);
  });

  it('draws one part as a whole disc, because an arc that ends where it starts draws nothing', () => {
    const [only] = wheelSectors([part('one', 'manager', 100)]);
    expect(only.path.match(/A /g)).toHaveLength(2);
    expect(only.path).not.toContain('NaN');
  });

  it('uses the large arc only for a sector wider than half the wheel', () => {
    expect(wheelSectors(many(2))[0].path).toMatch(/A \S+ \S+ 0 0 1/);
    expect(wheelSectors(many(3))[0].path).toMatch(/A \S+ \S+ 0 0 1/);
  });

  it('names sectors on the rim up to the limit, and shows a closer view without names above it', () => {
    expect(wheelSectors(many(RIM_LABEL_LIMIT)).every((sector) => sector.label)).toBe(true);
    expect(wheelSectors(many(RIM_LABEL_LIMIT + 1)).some((sector) => sector.label)).toBe(false);
    expect(wheelView(RIM_LABEL_LIMIT)).toEqual([0, 360]);
    const [start, side] = wheelView(RIM_LABEL_LIMIT + 1);
    expect(start).toBeLessThanOrEqual(WHEEL.centre - WHEEL.outer);
    expect(start + side).toBeGreaterThanOrEqual(WHEEL.centre + WHEEL.outer);
  });

  it('leaves out characters that would be too small to read, and never draws one over the Self', () => {
    expect(wheelSectors(many(60)).some((sector) => sector.face)).toBe(false);
    for (const { face } of wheelSectors(many(12))) {
      expect(Math.hypot(face!.x - WHEEL.centre, face!.y - WHEEL.centre)).toBeGreaterThan(WHEEL.self);
    }
  });

  it('is empty without parts', () => expect(wheelSectors([])).toEqual([]));
});
