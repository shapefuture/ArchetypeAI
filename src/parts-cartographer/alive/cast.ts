/**
 * The cast. Any part of a person acts in one of six ways: a recipe of poses, one physical verb and what it thinks about, not a
 * rig. Who it is and how it looks is in cosmos/who.ts, and what it says in voices.ts.
 */
import type { Part } from '../pal/traits';
import { nameIn, worldOf } from '../cosmos/who';
import type { Mood } from '../cosmos/world';
import type { Emblem } from './marks';
import { GREETINGS, KEEPS, VOICES } from './voices';

export type Kind = 'critic' | 'soother' | 'explorer' | 'planner' | 'pleaser' | 'freespirit';
export type Pose = 'idle' | 'blink' | 'startled' | 'bashful' | 'happy' | 'bright' | 'ready' | 'aim';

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
const BY_MOOD: Record<Mood, Kind> = { calm: 'soother', happy: 'freespirit', dreamy: 'soother', eager: 'pleaser', shy: 'pleaser', sly: 'explorer', brave: 'planner', sleepy: 'soother', numb: 'planner', grumpy: 'critic', scared: 'critic', sad: 'pleaser', angry: 'critic' };
type Who = Pick<Part, 'id'> & Partial<Pick<Part, 'family' | 'traits'>>;
/** How a part acts. It follows its character, so that a part made braver also behaves so. */
export const kindOf = (part: Who): Kind => (!part.traits?.world && OWN_KIND[part.id]) || BY_MOOD[worldOf(part).mood];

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
/** What this part says now. `keeps` is the name of the one it protects, when it is that one's turn to be shown. */
export function lineFor(part: Who, moment: Moment, lang: string, keeps?: string): string {
  const at = lang === 'en' ? 0 : 1; const kind = kindOf(part);
  if (moment === 'stroke' || moment === 'pull') return ANY[moment][at];
  if (moment === 'top' && keeps) return KEEPS[at].replace('{name}', keeps);
  const own = !part.traits?.world;
  if (moment === 'start') return own && OWN_KIND[part.id] ? SAY[kind].start[at] : GREETINGS[worldOf(part).mood][at];
  if (moment === 'top') return ((own && VOICES[nameIn(part.id)]) || SAY[kind].top)[at];
  return (SAY[kind][moment] ?? SAY[kind].top)[at];
}
