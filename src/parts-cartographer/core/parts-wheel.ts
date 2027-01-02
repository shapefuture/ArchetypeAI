// The "my world" wheel: every part is a sector around the Self. Pure geometry; drawn by ui/parts-wheel.jsx.
// A sector's length is the part's energy now. Unknown energy is drawn at the shortest length, dashed, and said in words:
// it is never shown as a low value.
import type { Part } from '../pal/traits';
import { energyKnown } from './universe-controls';

export const WHEEL = { centre: 180, self: 34, inner: 76, outer: 146 } as const;
const FAMILY_ORDER = ['manager', 'firefighter', 'exile', 'resource'];
/** With more sectors than this the names no longer fit around the rim; the sector still opens the part. */
export const RIM_LABEL_LIMIT = 8;
/** The square of the drawing that is shown, as [start, side]: with no names around the rim the wheel fills the card. */
export const wheelView = (sectorCount: number): [number, number] => (sectorCount > RIM_LABEL_LIMIT ? [26, 308] : [0, 360]);
/** Below this width a face is a smudge, so it is left out. */
const SMALLEST_FACE = 18;

export type WheelPart = Pick<Part, 'id' | 'family' | 'energy' | 'archetype'>;
export interface WheelSector {
  id: string;
  family: string;
  known: boolean;
  path: string;
  radius: number;
  /** Centre and width of the character, in wheel units. Null when the sector is too narrow for one. */
  face: { x: number; y: number; size: number } | null;
  label: { x: number; y: number } | null;
}

const point = (radius: number, degrees: number) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return { x: WHEEL.centre + radius * Math.cos(a), y: WHEEL.centre + radius * Math.sin(a) };
};
const round = (n: number) => Math.round(n * 100) / 100;

function sectorPath(radius: number, from: number, to: number): string {
  const c = WHEEL.centre;
  // One part is a whole disc: an arc whose ends meet draws nothing.
  if (to - from >= 360) return `M ${c} ${c - radius} A ${radius} ${radius} 0 1 1 ${c} ${c + radius} A ${radius} ${radius} 0 1 1 ${c} ${c - radius} Z`;
  const a = point(radius, from);
  const b = point(radius, to);
  return `M ${c} ${c} L ${round(a.x)} ${round(a.y)} A ${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${round(b.x)} ${round(b.y)} Z`;
}

/** Sectors in family order, so a family reads as one coloured arc; parts keep their own order inside it. */
export function wheelSectors(parts: ReadonlyArray<WheelPart>): WheelSector[] {
  const rank = (family: string) => { const i = FAMILY_ORDER.indexOf(family); return i < 0 ? FAMILY_ORDER.length : i; };
  const ordered = parts.map((part, index) => ({ part, index })).sort((a, b) => rank(a.part.family) - rank(b.part.family) || a.index - b.index);
  const span = 360 / Math.max(1, ordered.length);
  return ordered.map(({ part }, i) => {
    const known = energyKnown(part);
    const energy = Math.max(0, Math.min(100, known ? part.energy : 0));
    const radius = round(WHEEL.inner + (WHEEL.outer - WHEEL.inner) * (energy / 100));
    const middle = span * (i + 0.5);
    const seat = (WHEEL.self + radius) / 2 + 8;
    // The character fits both the sector's width where it sits and the ring between the Self and the edge.
    const chord = span >= 180 ? Infinity : 2 * seat * Math.sin((span * Math.PI) / 360);
    // A felt character fills about three quarters of its own picture, so the picture may be a little larger than the seat.
    const size = round(Math.min(74, chord * 1.25, (radius - WHEEL.self) * 1.2));
    return {
      id: part.id, family: part.family, known, radius,
      path: sectorPath(radius, span * i, span * (i + 1)),
      face: size < SMALLEST_FACE ? null : { x: round(point(seat, middle).x), y: round(point(seat, middle).y), size },
      label: ordered.length > RIM_LABEL_LIMIT ? null : { x: round(point(WHEEL.outer + 17, middle).x), y: round(point(WHEEL.outer + 17, middle).y) },
    };
  });
}
