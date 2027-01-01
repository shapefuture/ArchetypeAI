/**
 * The cast. Any part of a person becomes one of six kinds of character: a recipe of poses, one physical verb and what it
 * thinks about, not a rig. Poses are the part's own looks with another face, sewn from the same seed, so the body acts and
 * the face barely changes.
 */
import { withCharacterSeed, type Family, type Part, type Traits } from '../pal/traits';
import type { Emblem } from './marks';

export type Kind = 'critic' | 'soother' | 'explorer' | 'planner' | 'pleaser' | 'freespirit';
export type Pose = 'idle' | 'blink' | 'startled' | 'bashful' | 'happy' | 'bright' | 'ready' | 'aim';

const FACES: Record<Exclude<Pose, 'idle'>, Partial<Traits>> = {
  blink: { eyes: 'closed' },
  startled: { eyes: 'googly', mouth: 'o' },
  bashful: { eyes: 'tiny', mouth: 'flat', cheeks: true },
  happy: { eyes: 'closed', mouth: 'smile', cheeks: true },
  bright: { eyes: 'ovals', mouth: 'grin', cheeks: true },
  ready: { eyes: 'closed', mouth: 'o' },
  aim: { eyes: 'wink', mouth: 'flat' },
};
/** The traits to sew for a pose. The seed is fixed first, so nothing but the face is different. */
export function poseTraits(traits: Traits, pose: Pose): Traits {
  const own = withCharacterSeed(traits);
  return pose === 'idle' ? own : { ...own, rest: { eyes: own.eyes, mouth: own.mouth }, ...FACES[pose] };
}

/** The faces each kind's act needs, and the emblems of its thought. */
export const CAST: Record<Kind, { poses: Pose[]; thinks: Emblem[]; friend: Kind }> = {
  critic: { poses: ['startled', 'bashful', 'happy'], thinks: ['bolt', 'drop', 'heart'], friend: 'soother' },
  soother: { poses: ['bright', 'happy'], thinks: ['moon', 'heart'], friend: 'pleaser' },
  explorer: { poses: ['ready', 'bright', 'happy'], thinks: ['swirl', 'star'], friend: 'freespirit' },
  planner: { poses: ['aim', 'bright', 'happy'], thinks: ['check', 'star'], friend: 'critic' },
  pleaser: { poses: ['bright', 'happy'], thinks: ['blossom', 'heart'], friend: 'soother' },
  freespirit: { poses: ['ready', 'bright', 'happy'], thinks: ['leaf', 'star'], friend: 'explorer' },
};

const OWN_KIND: Record<string, Kind> = {
  'seed-planner': 'planner', 'seed-critic': 'critic', 'seed-pleaser': 'pleaser', 'seed-guardian': 'critic',
  'seed-scroller': 'explorer', 'seed-sweet': 'soother', 'seed-rage': 'critic', 'seed-binge': 'freespirit',
  'seed-little': 'pleaser', 'seed-hidden': 'critic', 'seed-grief': 'soother', 'seed-first': 'pleaser',
  'seed-self': 'soother', 'seed-witness': 'explorer', 'seed-coach': 'explorer',
};
const BY_FAMILY: Record<Family, Kind[]> = { manager: ['planner', 'critic', 'pleaser'], firefighter: ['freespirit', 'explorer', 'critic'], exile: ['pleaser', 'critic', 'soother'], resource: ['soother', 'explorer', 'freespirit'] };
/** Which kind a part is. Always the same one for the same part, and close to its family's character. */
export function kindOf(part: Pick<Part, 'id' | 'family'>): Kind {
  const own = OWN_KIND[part.id];
  if (own) return own;
  const kinds = BY_FAMILY[part.family] ?? BY_FAMILY.resource;
  return kinds[[...part.id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7) % kinds.length];
}

/** What a character says at each moment of its act. The person is always «вы». */
export type Moment = 'start' | 'top' | 'warm' | 'hug' | 'stroke' | 'pull';
type Lines = Record<'start' | 'top' | 'hug', [en: string, ru: string]> & { warm?: [en: string, ru: string] };
const SAY: Record<Kind, Lines> = {
  critic: { start: ['Oh! You… noticed me?', 'Ой! Меня… заметили?'], top: ['I mean no harm. I am just very afraid for you.', 'Я ведь не со зла. Я просто очень за вас боюсь.'], warm: ['Thank you for being near. It is so much calmer this way.', 'Спасибо, что вы рядом. Так мне гораздо спокойнее.'], hug: ['May I stay like this? It… really helps.', 'Можно я так постою? Мне… правда легче.'] },
  soother: { start: ['Come here!', 'Идите сюда!'], top: ['A big, big hug.', 'Обнимаю крепко-крепко.'], hug: ['There. Now someone is hugging me.', 'Вот так. Теперь обнимают меня.'] },
  explorer: { start: ['Three, two, one…', 'Три, два, один…'], top: ['Got it! Look what I found!', 'Поймал! Смотрите, что нашлось!'], hug: ['Oh! A hug is a discovery too.', 'Ого! Обниматься — тоже открытие.'] },
  planner: { start: ['Let me check once more…', 'Так, сверим ещё раз…'], top: ['Ticked off. What is next in the plan?', 'Галочка стоит. Что дальше по плану?'], hug: ['This was not in the plan… I will add it for every day.', 'Этого не было в плане… Внесу на каждый день.'] },
  pleaser: { start: ['This is for you. Will you take it?', 'Это вам. Возьмёте?'], top: ['How good that we are close.', 'Как хорошо, что мы рядом.'], hug: ['Thank you. I have wanted this for so long.', 'Спасибо. Мне так давно этого хотелось.'] },
  freespirit: { start: ['And-and-and…', 'И-и-и…'], top: ['Let us dance! Just because.', 'Танцуем! Просто так, без повода.'], hug: ['Hold on tight, and off we fly!', 'Держите крепче — и полетели вместе!'] },
};
const ANY: Record<'stroke' | 'pull', [en: string, ru: string]> = { stroke: ['Mmm… a little more.', 'Мр-р… ещё чуть-чуть.'], pull: ['Hey! I spring back.', 'Эй! Я пружиню.'] };
export function lineFor(kind: Kind, moment: Moment, lang: string): string {
  const say = moment === 'stroke' || moment === 'pull' ? ANY[moment] : SAY[kind][moment] ?? SAY[kind].top;
  return say[lang === 'en' ? 0 : 1];
}
