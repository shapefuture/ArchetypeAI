/**
 * Who lives in this cosmos. Every part the app can name has a character of its own, made from what the part does: the one
 * who minimises is tiny, the one who numbs wears headphones, and the small ones who hurt hide under a blanket of night sky.
 * A part the person made, or dressed themselves, looks the way they left it.
 */
import { hashStr } from '../core/ports';
import { energyKnown, normalizedEnergy } from '../core/universe-controls';
import { SEED_PARTS, type Family, type Part, type Traits } from '../pal/traits';
import { DYES, fromFelt, isWorld, randomWorld, type Badge, type Extra, type Head, type Mood, type Pattern, type World, type WorldKind } from './world';

const DYE = { slate: 0, indigo: 1, sky: 2, teal: 3, green: 4, yellow: 5, orange: 6, red: 7, pink: 8, lilac: 9, moon: 10, peach: 11 };
type Design = [kind: WorldKind, dye: keyof typeof DYE, pattern: Pattern, badge: Badge, mood: Mood, head: Head, extras: Extra[], big: number, open?: number];
const made = ([kind, dye, pattern, badge, mood, head, extras, big, open = 1]: Design): World => ({ kind, dye: DYE[dye], pattern, badge, mood, head, extras, big, open });

const CRITIC: Design = ['moon', 'slate', 'craters', 'star', 'grumpy', 'crescent', ['monocle'], 0.8];
const PLEASER: Design = ['star', 'pink', 'plain', 'none', 'eager', 'none', ['bow'], 0.55];
const PLAYER: Design = ['star', 'green', 'plain', 'planet', 'happy', 'sprout', ['moonlet'], 0.55];
const SAGE: Design = ['crescent', 'moon', 'plain', 'sky', 'calm', 'nightcap', ['glasses', 'pillow'], 0.7];
const WARRIOR: Design = ['sun', 'red', 'plain', 'star', 'brave', 'none', [], 0.8];
const CAREGIVER: Design = ['sun', 'pink', 'plain', 'heart', 'calm', 'flower', ['pillow'], 0.7];

/** The example cast. What they wear is what their felt selves wore. */
const EXAMPLES: Record<string, Design> = {
  'seed-planner': ['planet', 'sky', 'stripes', 'none', 'calm', 'none', ['ring', 'glasses'], 0.62],
  'seed-critic': CRITIC,
  'seed-pleaser': PLEASER,
  'seed-guardian': ['planet', 'indigo', 'waves', 'none', 'brave', 'none', ['ring'], 0.85],
  'seed-scroller': ['planet', 'orange', 'waves', 'planet', 'sly', 'none', ['shades', 'moonlet'], 0.6],
  'seed-sweet': ['cloud', 'peach', 'plain', 'star', 'happy', 'starlet', [], 0.6],
  'seed-rage': ['comet', 'red', 'plain', 'none', 'angry', 'none', [], 0.75],
  'seed-binge': ['comet', 'orange', 'plain', 'moon', 'scared', 'none', [], 0.45],
  'seed-little': ['moon', 'peach', 'craters', 'none', 'shy', 'flower', [], 0.12, 0.44],
  'seed-hidden': ['moon', 'moon', 'craters', 'none', 'shy', 'sprout', [], 0.12, 0.16],
  'seed-grief': ['cloud', 'indigo', 'plain', 'heart', 'sad', 'none', [], 0.6],
  'seed-first': ['star', 'lilac', 'plain', 'plaster', 'sad', 'none', [], 0.25, 0.47],
  'seed-self': ['sun', 'yellow', 'plain', 'none', 'happy', 'none', ['pillow'], 0.7],
  'seed-witness': ['crescent', 'moon', 'plain', 'sky', 'dreamy', 'none', ['pillow'], 0.6],
  'seed-coach': ['planet', 'green', 'waves', 'star', 'happy', 'none', ['glasses', 'bow'], 0.6],
};
/** The parts the assessments name: protectors, the ones they protect, and the strengths. */
const NAMED: Record<string, Design> = {
  taskmaster: ['planet', 'yellow', 'stripes', 'none', 'brave', 'none', ['ring'], 0.75],
  perfectionist: ['star', 'moon', 'plain', 'star', 'calm', 'crown', ['monocle', 'bow'], 0.55],
  controller: ['planet', 'indigo', 'stripes', 'none', 'grumpy', 'none', ['ring', 'glasses'], 0.8],
  worrier: ['cloud', 'slate', 'plain', 'none', 'scared', 'raincloud', [], 0.45],
  scanner: ['moon', 'teal', 'craters', 'none', 'sly', 'none', ['glasses', 'moonlet'], 0.5],
  inner_critic: CRITIC,
  rebel: ['comet', 'red', 'plain', 'star', 'sly', 'none', ['shades'], 0.7],
  superior: ['planet', 'lilac', 'waves', 'none', 'sly', 'crown', ['monocle'], 0.85],
  blamer: ['comet', 'orange', 'plain', 'none', 'angry', 'none', [], 0.65],
  underminer: ['rock', 'green', 'craters', 'planet', 'sly', 'nightcap', [], 0.45],
  pleaser: PLEASER,
  caretaker: ['planet', 'pink', 'waves', 'heart', 'calm', 'flower', ['scarf'], 0.72],
  chameleon: ['planet', 'teal', 'waves', 'sky', 'eager', 'sprout', ['bow'], 0.5],
  martyr: ['cloud', 'lilac', 'plain', 'plaster', 'sad', 'none', ['scarf'], 0.65],
  charmer: ['star', 'yellow', 'plain', 'heart', 'happy', 'crown', ['bow'], 0.6],
  clinger: ['moon', 'pink', 'craters', 'heart', 'eager', 'none', ['scarf', 'moonlet'], 0.4],
  helpless: ['cloud', 'sky', 'plain', 'plaster', 'sad', 'nightcap', [], 0.3],
  hermit: ['moon', 'indigo', 'craters', 'none', 'sleepy', 'nightcap', [], 0.55, 0.5],
  analyst: ['planet', 'sky', 'waves', 'sky', 'numb', 'none', ['glasses', 'moonlet'], 0.6],
  avoider: ['moon', 'lilac', 'craters', 'moon', 'sly', 'none', ['headphones'], 0.45],
  numb: ['rock', 'slate', 'craters', 'none', 'numb', 'none', ['headphones'], 0.6],
  soother: ['cloud', 'peach', 'plain', 'moon', 'sleepy', 'none', ['pillow'], 0.55],
  thrill_seeker: ['comet', 'yellow', 'plain', 'star', 'happy', 'none', ['shades'], 0.65],
  bypasser: ['star', 'peach', 'plain', 'none', 'happy', 'flower', ['glasses'], 0.55],
  rationaliser: ['planet', 'teal', 'stripes', 'none', 'calm', 'none', ['glasses', 'bow'], 0.6],
  minimiser: ['planet', 'peach', 'waves', 'none', 'calm', 'sprout', [], 0],
  funster: ['star', 'teal', 'plain', 'planet', 'happy', 'starlet', ['bow'], 0.5],
  dreamer: ['crescent', 'lilac', 'plain', 'sky', 'dreamy', 'starlet', ['pillow'], 0.5],

  frightened: ['moon', 'moon', 'craters', 'none', 'scared', 'none', [], 0.1, 0.2],
  betrayed: ['moon', 'red', 'craters', 'plaster', 'grumpy', 'none', [], 0.15, 0.4],
  abandoned: ['moon', 'sky', 'craters', 'plaster', 'sad', 'none', [], 0.12, 0.42],
  outsider: ['rock', 'teal', 'craters', 'none', 'shy', 'starlet', [], 0.16, 0.42],
  unseen: ['cloud', 'moon', 'plain', 'none', 'shy', 'none', [], 0.1, 0.24],
  ashamed: ['moon', 'pink', 'craters', 'none', 'shy', 'none', [], 0.12, 0.1],
  powerless: ['cloud', 'indigo', 'plain', 'plaster', 'sad', 'none', [], 0.12, 0.42],
  stifled: ['star', 'orange', 'plain', 'none', 'numb', 'sprout', [], 0.15, 0.3],

  guardian: ['planet', 'indigo', 'waves', 'none', 'brave', 'crown', ['ring'], 0.9],
  companion: ['moon', 'moon', 'craters', 'heart', 'calm', 'none', ['scarf', 'moonlet'], 0.7],
  mirror: ['planet', 'sky', 'waves', 'heart', 'happy', 'none', ['bow'], 0.7],
  blesser: ['sun', 'peach', 'plain', 'none', 'calm', 'flower', ['pillow'], 0.75],
  mentor: ['planet', 'green', 'stripes', 'star', 'calm', 'none', ['glasses', 'scarf'], 0.75],
  playmate: ['star', 'yellow', 'plain', 'moon', 'happy', 'sprout', ['bow'], 0.6],

  maker: ['planet', 'yellow', 'waves', 'star', 'happy', 'starlet', [], 0.65],
  steward: ['planet', 'green', 'waves', 'none', 'calm', 'none', ['ring'], 0.75],
  warrior: WARRIOR,
  caregiver: CAREGIVER,
  reacher: ['star', 'sky', 'plain', 'heart', 'eager', 'starlet', [], 0.5],
  sage: SAGE,
  player: PLAYER,
  explorer: PLAYER,
  meaningMaker: ['sun', 'lilac', 'plain', 'sky', 'dreamy', 'none', ['pillow'], 0.68],
};
/** Characters a part without a name of its own may borrow, by family. */
const BORROW: Record<Family, string[]> = {
  manager: ['controller', 'taskmaster', 'perfectionist', 'analyst', 'rationaliser', 'caretaker', 'scanner', 'superior', 'hermit', 'worrier'],
  firefighter: ['rebel', 'blamer', 'numb', 'thrill_seeker', 'funster', 'soother', 'charmer', 'avoider'],
  exile: ['frightened', 'abandoned', 'ashamed', 'unseen', 'outsider', 'powerless', 'betrayed', 'stifled'],
  resource: ['guardian', 'companion', 'mirror', 'mentor', 'playmate', 'steward', 'maker', 'meaningMaker'],
};

/** The name inside an id: `parts2_member_rebel`, `parts2_exile_ashamed` and the older map's plain `rebel`. */
export const nameIn = (id: string): string => id.replace(/^parts2_(?:member|exile|provider|capacity)_/, '');
const ownedExamples = new Map(SEED_PARTS.map((part) => [part.id, part.traits]));
/** Whether an example still has the looks it came with. A seed added by an editor changes nothing a person sees. */
function asItCame(id: string, traits: Traits): boolean {
  const first = ownedExamples.get(id);
  return !first || (Object.keys(first) as (keyof Traits)[]).every((key) => key === 'characterSeed' || traits[key] === first[key]);
}
type Who = { id: string; family?: Family; traits?: Traits };
const known = new Map<string, World>();
/** The character of a part. */
export function worldOf(part: Who): World {
  const { id, traits, family } = part;
  if (isWorld(traits?.world)) return traits!.world!;
  const design = EXAMPLES[id] ?? NAMED[nameIn(id)];
  if (design && (!traits || asItCame(id, traits))) { let world = known.get(id); if (!world) known.set(id, world = made(design)); return world; }
  if (id.startsWith('legacy64_') && family) { const list = BORROW[family]; const seed = hashStr(id); return { ...made(NAMED[list[seed % list.length]]), dye: (seed >>> 8) % DYES.length }; }
  if (traits?.shape) return fromFelt(traits);
  const seed = hashStr(id); let n = seed; return randomWorld(family, () => ((n = Math.imul(n ^ (n >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296);
}
/** For checks: everyone who has a character of their own. */
export const CAST_IDS = [...Object.keys(EXAMPLES), ...Object.keys(NAMED)];

/** How much a part shines: as much as it has energy. Energy nobody measured is drawn as a steady middle light. */
export function glowOf(part: { energy?: number; archetype?: Part['archetype'] }): number {
  if (typeof part.energy !== 'number' || !Number.isFinite(part.energy) || !energyKnown(part)) return 0.5;
  return normalizedEnergy(part as Part) / 100;
}
