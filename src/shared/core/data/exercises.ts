/**
 * INNERVERSE — Exercise library & practice path (REVAMP §3B, §3C.9, §3D.3-5,
 * §3E.8, §3F.5). 22 types, safety-gated, expanded by the copy team to 56
 * exercises per §3B.2. Fixed template: why → steps (OODA-shaped) → stop rule
 * on YELLOW/RED.
 *
 * All bilingual copy now lives in src/i18n/strings.ts (EXERCISE_COPY).
 * This module imports from strings and preserves the original export shapes.
 *
 * HARD RULES (tested): RED is therapist-assign only and NEVER appears in solo
 * suggestions; Chapter 5 is unreachable solo; solo surfaces max 1 suggestion
 * per day by selector priority.
 */
import { pauseNonRegulation, selfServeGate, type CheckIn } from './state-v2';
import type { ScoredProfile } from './scoring-v2';
import { EXILES } from './parts';
import { EXERCISE_COPY, EXERCISE_TYPE_MAP } from '../../i18n/strings';

export type ExerciseTypeId =
  | 'regulation' | 'unblending' | 'part_dialogue' | 'polarization' | 'firefighter'
  | 'defusion' | 'experiment' | 'somatic' | 'self_energy' | 'resource'
  | 'relational' | 'exile_witness' | 'attribution' | 'horizon'
  | 'prediction_error' | 'polarity' | 'safe_place' | 'harmless_recording'
  | 'metaprocessing' | 'soft_gaze' | 'self_quality' | 'shadow_projection';

export type Gate = 'green' | 'yellow' | 'red';

export interface ExerciseTypeDef {
  id: ExerciseTypeId;
  gate: Gate;
  /** §3D.3 practice-path chapter 1..5. */
  chapter: 1 | 2 | 3 | 4 | 5;
}

export const EXERCISE_TYPES: Record<ExerciseTypeId, ExerciseTypeDef> = {
  regulation: { id: 'regulation', gate: 'green', chapter: 1 },
  self_energy: { id: 'self_energy', gate: 'green', chapter: 1 },
  resource: { id: 'resource', gate: 'green', chapter: 1 },
  safe_place: { id: 'safe_place', gate: 'green', chapter: 1 },
  soft_gaze: { id: 'soft_gaze', gate: 'green', chapter: 1 },
  self_quality: { id: 'self_quality', gate: 'green', chapter: 1 },
  unblending: { id: 'unblending', gate: 'green', chapter: 2 },
  attribution: { id: 'attribution', gate: 'green', chapter: 2 },
  harmless_recording: { id: 'harmless_recording', gate: 'green', chapter: 2 },
  part_dialogue: { id: 'part_dialogue', gate: 'yellow', chapter: 2 },
  metaprocessing: { id: 'metaprocessing', gate: 'green', chapter: 3 },
  polarization: { id: 'polarization', gate: 'yellow', chapter: 3 },
  firefighter: { id: 'firefighter', gate: 'yellow', chapter: 3 },
  defusion: { id: 'defusion', gate: 'yellow', chapter: 3 },
  experiment: { id: 'experiment', gate: 'yellow', chapter: 3 },
  somatic: { id: 'somatic', gate: 'yellow', chapter: 3 },
  polarity: { id: 'polarity', gate: 'yellow', chapter: 3 },
  horizon: { id: 'horizon', gate: 'green', chapter: 3 },
  relational: { id: 'relational', gate: 'yellow', chapter: 4 },
  prediction_error: { id: 'prediction_error', gate: 'yellow', chapter: 4 },
  shadow_projection: { id: 'shadow_projection', gate: 'yellow', chapter: 4 },
  exile_witness: { id: 'exile_witness', gate: 'red', chapter: 5 },
};

export interface Exercise {
  id: string;
  type: ExerciseTypeId;
  title: { en: string; ru: string };
  why: { en: string; ru: string };
  steps: { en: string[]; ru: string[] };
  stopRule?: { en: string; ru: string }; // mandatory on YELLOW/RED
}

// Build EXERCISES from the centralized copy in strings.ts
export const EXERCISES: Exercise[] = Object.entries(EXERCISE_COPY).map(([id, text]) => ({
  id,
  type: (EXERCISE_TYPE_MAP as Record<string, ExerciseTypeId>)[id] as ExerciseTypeId,
  title: { en: text.en.title, ru: text.ru.title },
  why: { en: text.en.desc, ru: text.ru.desc },
  steps: { en: text.en.steps, ru: text.ru.steps },
  stopRule: text.en.stopRule
    ? { en: text.en.stopRule, ru: text.ru.stopRule! }
    : undefined,
}));

// --- §3B.3 solo suggestion engine ---

/** Selector priority order (§3B.3). */
export const SELECTOR_PRIORITY: ExerciseTypeId[] = [
  'regulation', 'unblending', 'self_energy', 'resource', 'firefighter',
  'defusion', 'experiment', 'somatic', 'polarization', 'part_dialogue',
];

export interface SuggestInput {
  profile: ScoredProfile;
  checkIns: CheckIn[];
  now: Date;
  lastSuggestedAt?: Date | null;
  /** Somatic zones the person has recorded. Zero means the somatic exercise has nothing to work on. */
  somaticZones?: number;
}

export interface Suggestion { exercise: Exercise; type: ExerciseTypeDef; reasonKey: string; }

/** Auto-target selectors: which construct makes each type "for you" (§3B.2). */
export function selectorMatches(type: ExerciseTypeId, profile: ScoredProfile, checkIns: CheckIn[], now: Date = new Date(), somaticZones = 0): boolean {
  const last7 = checkIns.filter(c =>
    (now.getTime() - new Date(c.date).getTime()) / 86400000 <= 7);
  const outOfWindow = last7.filter(c => Math.abs(c.arousal) >= 1);
  const dominant = Object.values(profile.parts).some(p => p.tier === 'dominant');
  const ffHot = ['numb', 'rebel', 'charmer'].some(p => profile.parts[p].T >= 60);
  const weakestResource = (Object.values(profile.resources)).sort((a, b) => a.T - b.T)[0];
  switch (type) {
    case 'regulation': return outOfWindow.length >= 3;
    case 'unblending': return dominant;
    case 'self_energy': return profile.selfEnergy < 50;
    case 'resource': return weakestResource.T < 45;
    case 'firefighter': return ffHot;
    case 'defusion':
    case 'experiment': return profile.activeComplexes.length > 0;
    case 'somatic': return somaticZones > 0; // needs a recorded somatic zone
    case 'polarization': return profile.polarizations.length > 0;
    case 'polarity': return profile.resourceLeaks.length > 0;
    case 'part_dialogue': return true; // top of coping stack always relevant
    default: return false;
  }
}

export function suggestExercise(input: SuggestInput): Suggestion | null {
  const { profile, lastSuggestedAt } = input;
  if (lastSuggestedAt && input.now.getTime() - lastSuggestedAt.getTime() < 24 * 60 * 60 * 1000) {
    return null; // max 1 suggestion per 24h
  }
  // §3B.3 pause rule: shutdown 3 days running, or a gripping complex with 2+ exiles at 60T or more.
  // While paused only regulation is offered, and nothing else.
  const exilesHigh = EXILES.filter(e => profile.parts[e].T >= 60).length;
  const gripping = Object.values(profile.complexes).some(c => c.tier === 'gripping');
  const paused = pauseNonRegulation(input.checkIns) || (gripping && exilesHigh >= 2);
  for (const type of SELECTOR_PRIORITY) {
    if (paused && type !== 'regulation') continue;
    const def = EXERCISE_TYPES[type];
    if (def.gate === 'red') continue; // never auto-suggested, ever
    if (def.gate === 'yellow' && selfServeGate('yellow', profile) !== 'ok') continue;
    if (!selectorMatches(type, profile, input.checkIns, input.now, input.somaticZones ?? 0)) continue;
    const exercise = EXERCISES.find(e => e.type === type);
    if (exercise) return { exercise, type: def, reasonKey: type };
  }
  return null;
}

/** The gentle types a person can start with, in the order they are offered. All are green and belong to chapter 1. */
export const STARTING_TYPES: ExerciseTypeId[] = ['self_energy', 'resource', 'safe_place', 'soft_gaze', 'self_quality', 'regulation'];

export interface StartingInput {
  checkIns: CheckIn[];
  now: Date;
  lastSuggestedAt?: Date | null;
  /** The person's own Parts map 2.0 answers point to steadying first. */
  needsSteadying: boolean;
  completed: ReadonlyArray<string>;
}

/**
 * Today's practice for a person who has Parts map 2.0 but no 147-item scores. It reads no score, because 2.0 has none to
 * read: it offers steadying when the answers or the check-ins ask for it, else the next gentle practice not done yet.
 */
export function startingSuggestion({ checkIns, now, lastSuggestedAt, needsSteadying, completed }: StartingInput): Suggestion | null {
  if (lastSuggestedAt && now.getTime() - lastSuggestedAt.getTime() < 24 * 60 * 60 * 1000) return null; // max 1 per 24h
  const week = checkIns.filter((entry) => (now.getTime() - new Date(entry.date).getTime()) / 86400000 <= 7);
  const steadying = needsSteadying || pauseNonRegulation(checkIns) || week.filter((entry) => Math.abs(entry.arousal) >= 1).length >= 3;
  const done = new Set(completed);
  const next = (type: ExerciseTypeId) => EXERCISES.find((exercise) => exercise.type === type && !done.has(exercise.id));
  const offer = (type: ExerciseTypeId, exercise: Exercise | undefined) => (exercise ? { exercise, type: EXERCISE_TYPES[type], reasonKey: type } : null);
  // Steadying can be repeated, so a finished one is offered again rather than nothing.
  if (steadying) return offer('regulation', next('regulation') ?? EXERCISES.find((exercise) => exercise.type === 'regulation'));
  for (const type of STARTING_TYPES) {
    const found = offer(type, next(type));
    if (found) return found;
  }
  return null;
}

export type ExerciseAccess = 'open' | 'needs-full-map' | 'needs-safety-check';

/**
 * Whether a person may open a practice whose chapter is open. Green is open to anyone with a map. Yellow rests on the
 * Self-energy score and the complexes, which only the 147-item map measures, so without that map it asks for it instead
 * of guessing. Red is for work with a therapist.
 */
export function exerciseAccess(
  type: ExerciseTypeId, hasMap: boolean, score: ScoredProfile | null, container: ContainerState, assigned: boolean,
): ExerciseAccess {
  const { gate } = EXERCISE_TYPES[type];
  if (gate === 'green') return hasMap || score ? 'open' : 'needs-full-map';
  if (!score) return gate === 'yellow' ? 'needs-full-map' : 'needs-safety-check';
  const allowed = gate === 'yellow' ? selfServeGate('yellow', score) === 'ok' : redAllowed(score, container, assigned);
  return allowed ? 'open' : 'needs-safety-check';
}

// --- §3D.3 Practice path chapters ---

export interface ChapterState {
  /** The person has a map: Parts map 2.0 or the full 147-item map (owner decision, 2026-12-31). */
  mapComplete: boolean;
  daysOfCheckIns: number;
  partDialogueCompleted: boolean;
  synastryRun: boolean;
  therapistLinked: boolean;
}

export const CHAPTERS = [
  { n: 1, key: 'grounding' }, { n: 2, key: 'meeting' }, { n: 3, key: 'tending' },
  { n: 4, key: 'relating' }, { n: 5, key: 'integrating' },
] as const;

export function chapterUnlocked(chapter: 1 | 2 | 3 | 4 | 5, s: ChapterState): boolean {
  switch (chapter) {
    case 1: return s.mapComplete;
    case 2: return s.mapComplete && s.daysOfCheckIns >= 7;
    case 3: return s.partDialogueCompleted;
    case 4: return s.synastryRun || s.therapistLinked;
    case 5: return s.therapistLinked; // Ch.5 solo is UNREACHABLE by design
  }
}

/** What the user sees they may practice right now (solo). */
export function unlockedTypes(s: ChapterState): ExerciseTypeId[] {
  return (Object.values(EXERCISE_TYPES) as ExerciseTypeDef[])
    .filter(d => d.chapter <= 4 || s.therapistLinked)
    .filter(d => chapterUnlocked(d.chapter, s))
    .map(d => d.id);
}

/** §3C.8 hard rule: no card is pure narrative — every exercise ends in a step. */
export function hasBehavioralHook(e: Exercise): boolean {
  return e.steps.en.length >= 3;
}

// --- §3E.2 depth gate: never deeper into a wound than the resource online ---

/**
 * Max wound-depth beat (1..3) an exercise may reach: capped by the weaker of
 * Self energy and the strongest resource. Resource < need depth → the app
 * inserts a resource beat or closes with grounding instead.
 */
export function depthCap(profile: ScoredProfile): 1 | 2 | 3 {
  const strongestResource = Math.max(...Object.values(profile.resources).map(r => r.T));
  const weakest = Math.min(profile.selfEnergy, strongestResource);
  if (weakest < 40) return 1;
  if (weakest < 60) return 2;
  return 3;
}

/** A need-beat never exceeds the cap: the exercise stops at the allowed depth. */
export function allowedDepth(requested: 1 | 2 | 3, profile: ScoredProfile): 1 | 2 | 3 {
  return Math.min(requested, depthCap(profile)) as 1 | 2 | 3;
}

export interface ContainerState {
  safePlaceBuilt: boolean;
  /** ≥1 resource mobilized at T ≥ 50 (§3E.3). */
  resourcesMobilized: boolean;
}

/**
 * §3E.3 HARD PREREQUISITE: no exile contact (RED) without the container —
 * Safe Place built AND ≥1 resource ≥ 50T mobilized.
 */
export function containerReady(profile: ScoredProfile, s: ContainerState): boolean {
  const mobilized = Object.values(profile.resources).some(r => r.T >= 50);
  return s.safePlaceBuilt && (s.resourcesMobilized || mobilized);
}

/** RED exercises require the container AND a therapist assignment (§3B.1). */
export function redAllowed(
  profile: ScoredProfile, s: ContainerState, therapistAssigned: boolean,
): boolean {
  return therapistAssigned && containerReady(profile, s);
}

// --- §3C.5 Proceduralization Ladder ---
// 1 name the principle · 2 write the if-then plan · 3 mental rehearsal ·
// 4 live rep logged · 5 verified under load.
// HARD RULE: only rung 5 marks a skill "integrated" — insight from
// reading/reflection alone NEVER integrates (rungs 1–3 max without a live rep).

export interface LadderState {
  principleNamed?: boolean;
  ifThen?: string;
  rehearsed?: boolean;
  liveRep?: boolean;       // rung 4 — therapist-toggled in linked mode
  verifiedUnderLoad?: boolean; // rung 5 — therapist only
}

export function ladderRung(s: LadderState): 0 | 1 | 2 | 3 | 4 | 5 {
  if (s.verifiedUnderLoad) return 5;
  if (s.liveRep) return 4;
  if (s.rehearsed) return 3;
  // Backups can carry any shape here, so only a real string counts as a plan.
  if (typeof s.ifThen === 'string' && s.ifThen.trim().length > 5) return 2;
  if (s.principleNamed) return 1;
  return 0;
}

export function integrated(s: LadderState): boolean {
  return ladderRung(s) === 5;
}
