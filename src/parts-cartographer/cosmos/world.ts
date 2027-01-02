/**
 * The look of a part: a small plush world from the person's inner cosmos. It is never human-shaped: it has no hands and no
 * legs, only a body, a face and the things it wears. A look is plain data, so it can be saved, sent and undone.
 */
import type { Family, Traits } from '../pal/traits';

export const KINDS = ['planet', 'moon', 'crescent', 'star', 'sun', 'comet', 'cloud', 'rock'] as const;
export const PATTERNS = ['plain', 'waves', 'craters', 'stripes'] as const;
export const BADGES = ['none', 'star', 'moon', 'planet', 'heart', 'plaster', 'sky'] as const;
export const HEADS = ['none', 'crescent', 'sprout', 'starlet', 'nightcap', 'crown', 'flower', 'raincloud'] as const;
export const EXTRAS = ['ring', 'moonlet', 'glasses', 'shades', 'monocle', 'bow', 'scarf', 'headphones', 'pillow'] as const;
export const MOODS = ['calm', 'happy', 'dreamy', 'eager', 'shy', 'sly', 'brave', 'sleepy', 'numb', 'grumpy', 'scared', 'sad', 'angry'] as const;
export type WorldKind = (typeof KINDS)[number];
export type Pattern = (typeof PATTERNS)[number];
export type Badge = (typeof BADGES)[number];
export type Head = (typeof HEADS)[number];
export type Extra = (typeof EXTRAS)[number];
export type Mood = (typeof MOODS)[number];

/** Dyes: the wool, and its shadow. A saved look keeps the index, so new dyes go to the end. */
export const DYES: readonly (readonly [wool: string, shade: string])[] = [
  ['#8FA3C8', '#5D6DA3'], ['#7C86EA', '#5256BE'], ['#6DC0F5', '#4088D6'], ['#62D0BC', '#35999C'], ['#93D274', '#579F60'], ['#FFD84A', '#F09E2E'],
  ['#FF9C4E', '#DD6237'], ['#F56A5E', '#BE3A55'], ['#FA95BE', '#CF5E9E'], ['#BE9BF5', '#8862CC'], ['#F3E8D6', '#BDA9C6'], ['#FFC3A1', '#DB8A78'],
];

/** Which wool it has. Without a choice it is plush. */
export const COAT_NAMES = ['plush', 'fluffy', 'mohair', 'velvet'] as const;
export type Coat = (typeof COAT_NAMES)[number];
export interface World {
  kind: WorldKind;
  /** Index in DYES. */
  dye: number;
  pattern: Pattern;
  badge: Badge;
  mood: Mood;
  head: Head;
  extras: Extra[];
  coat?: Coat;
  /** 0 a little one, 1 the biggest. */
  big: number;
  /** 0 under its blanket up to the eyes, 1 no blanket at all. */
  open: number;
}
/** Only one pair of eyes, so only one thing on them. */
export const EYEWEAR: readonly Extra[] = ['glasses', 'shades', 'monocle'];

const one = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === 'string' && (list as readonly string[]).includes(value);
const share = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 1;
/** Whether stored data is a look that can be drawn. */
export function isWorld(value: unknown): value is World {
  if (!value || typeof value !== 'object') return false;
  const w = value as Record<string, unknown>;
  return one(KINDS, w.kind) && one(PATTERNS, w.pattern) && one(BADGES, w.badge) && one(MOODS, w.mood) && one(HEADS, w.head) && share(w.big) && share(w.open) && (w.coat === undefined || one(COAT_NAMES, w.coat))
    && Number.isInteger(w.dye) && (w.dye as number) >= 0 && (w.dye as number) < DYES.length && Array.isArray(w.extras) && w.extras.length <= EXTRAS.length && w.extras.every((extra) => one(EXTRAS, extra));
}
/** What a world is usually patterned with, so that a moon looks like a moon. */
export const usualPattern = (kind: WorldKind, pattern: Pattern): Pattern => (kind === 'moon' || kind === 'rock' ? 'craters' : kind === 'planet' ? (pattern === 'stripes' ? 'stripes' : 'waves') : 'plain');
/** Puts a trinket on or takes it off. */
export function wear(world: World, thing: Head | Extra): World {
  if (one(HEADS, thing)) return { ...world, head: world.head === thing ? 'none' : thing };
  const rest = world.extras.filter((extra) => extra !== thing && !(EYEWEAR.includes(thing) && EYEWEAR.includes(extra)));
  return { ...world, extras: world.extras.includes(thing) ? rest : [...rest, thing] };
}

const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const fullHex = (hex: string): string => (/^#[\da-f]{3,4}$/i.test(hex) ? `#${[...hex.slice(1, 4)].map((c) => c + c).join('')}` : hex);
function nearestDye(colour: string): number {
  const c = rgb(fullHex(colour));
  const far = DYES.map(([wool]) => rgb(wool).reduce((sum, v, i) => sum + (v - c[i]) ** 2, 0));
  return far.indexOf(Math.min(...far));
}
/** A look a person gave a part before the characters were worlds: the closest world, wearing the same things. */
export function fromFelt(traits: Traits): World {
  const kind = ({ cloud: 'cloud', flower: 'star', heart: 'star', triangle: 'star', crescent: 'crescent', drop: 'comet', egg: 'moon', mochi: 'moon', square: 'rock', pentagon: 'rock' } as Partial<Record<string, WorldKind>>)[traits.shape] ?? 'planet';
  const mood: Mood = traits.eyes === 'closed' ? (traits.mouth === 'flat' ? 'sad' : 'sleepy') : traits.eyes === 'wink' ? 'sly' : traits.mouth === 'flat' ? 'grumpy' : traits.mouth === 'o' ? 'scared' : traits.mouth === 'grin' ? 'happy' : traits.eyes === 'tiny' ? 'shy' : 'calm';
  const extras: Extra[] = [];
  if (traits.head === 'halo') extras.push('ring');
  if (traits.face === 'glasses' || traits.face === 'shades') extras.push(traits.face);
  if (traits.bow) extras.push('bow');
  const head = ({ beret: 'crescent', horns: 'sprout', party: 'starlet' } as Partial<Record<string, Head>>)[traits.head] ?? 'none';
  return { kind, dye: nearestDye(traits.color), pattern: usualPattern(kind, 'waves'), badge: 'none', mood, head, extras, big: 0.55, open: 1 };
}

const any = <T,>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)];
/** A new character that looks finished: things that fight each other are never put together. */
export function randomWorld(family: Family | undefined, random: () => number = Math.random): World {
  const kind = any<WorldKind>(family === 'resource' ? ['sun', 'star', 'planet', 'crescent', 'moon'] : family === 'exile' ? ['moon', 'moon', 'cloud', 'rock', 'star'] : family === 'firefighter' ? ['comet', 'comet', 'star', 'planet', 'rock'] : ['planet', 'planet', 'moon', 'cloud', 'rock', 'star'], random);
  const hides = family === 'exile' && random() < 0.7;
  const free = !['sun', 'comet'].includes(kind) && random() < 0.6;
  const extras: Extra[] = [];
  if (random() < 0.34) extras.push(any(EYEWEAR, random));
  if (!hides && random() < 0.5) extras.push(any<Extra>(['planet', 'moon', 'rock'].includes(kind) ? ['ring', 'moonlet', 'scarf', 'bow', 'headphones'] : ['bow', 'pillow', 'moonlet'], random));
  const moods: Record<Family, readonly Mood[]> = { manager: ['calm', 'grumpy', 'brave', 'sly', 'eager', 'numb'], firefighter: ['angry', 'sly', 'happy', 'scared', 'brave'], exile: ['shy', 'sad', 'scared', 'sleepy', 'dreamy'], resource: ['calm', 'happy', 'dreamy', 'brave'] };
  return {
    kind, dye: kind === 'sun' ? any([5, 6, 8, 11], random) : Math.floor(random() * DYES.length), pattern: kind === 'planet' ? any<Pattern>(['waves', 'stripes', 'craters'], random) : usualPattern(kind, 'plain'),
    badge: any<Badge>(['none', 'none', 'star', 'moon', 'planet', 'heart', 'sky', family === 'exile' ? 'plaster' : 'none'], random), mood: any(family ? moods[family] : MOODS, random),
    head: free ? any(HEADS.slice(1).filter((head) => head !== 'raincloud' || family !== 'resource'), random) : 'none', extras, big: family === 'exile' ? random() * 0.3 : 0.35 + random() * 0.6, open: hides ? 0.14 + random() * 0.28 : 1,
  };
}
