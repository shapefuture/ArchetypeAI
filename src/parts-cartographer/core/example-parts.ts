// The built-in example cast gives a first look at the map. Once a person has a map of their own, the examples step aside,
// so an invented part is never read as theirs.
import { SEED_PARTS, type Part } from '../pal/traits';
import { storedParts } from '../pal/seed-copy';
import { readUserLinks } from './part-links';

const FIELDS = ['name', 'family', 'role', 'blurb', 'burden', 'need', 'voice'] as const;
const originals = new Map(SEED_PARTS.map((part) => [part.id, part]));

/** An example nobody has changed or connected. Pinning one does not make it theirs. */
export function isUntouchedExample(part: Part, linked: ReadonlySet<string> = new Set()): boolean {
  const original = originals.get(part.id);
  if (!original || linked.has(part.id)) return false;
  const [stored] = storedParts([part]);
  // A seed is added when an editor opens a part; it changes nothing the person sees.
  const look = ({ characterSeed: _seed, ...traits }: Part['traits']) => JSON.stringify(Object.entries(traits).sort());
  return FIELDS.every((field) => stored[field] === original[field]) && look(stored.traits) === look(original.traits);
}

/** The person's own parts: everything except examples they have not touched. */
export function withoutExamples(parts: ReadonlyArray<Part>): Part[] {
  const linked = new Set(readUserLinks().flatMap((link) => [link.from, link.to]));
  return parts.filter((part) => !isUntouchedExample(part, linked));
}
