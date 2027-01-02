/**
 * Half of every answer, and it cannot be played wrong: one pentatonic scale, so any overlap is consonant, and a wordless
 * voice for each kind of character. Everything is synthesised. Off until the person asks for it.
 */
import type { Kind } from './cast';

let enabled = false;
let context: AudioContext | null = null;
let bus: GainNode | null = null;
let live = 0;
let breeze: AudioBuffer | null = null;

export function setSound(on: boolean): void { enabled = on; if (!on && context?.state === 'running') void context.suspend(); }
function audio(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  if (!context) {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return null;
    context = new Context();
    bus = context.createGain();
    bus.gain.value = 0.7;
    const guard = context.createDynamicsCompressor();
    guard.threshold.value = -14;
    bus.connect(guard).connect(context.destination);
  }
  if (context.state === 'suspended') void context.resume();
  return live < 16 ? context : null;
}
const SCALE = [0, 2, 4, 7, 9];
/** The pitch of a step on the scale; 0 is the C below middle C. */
export const pitch = (step: number): number => 261.63 * 2 ** (Math.floor(step / 5) - 1 + SCALE[((Math.round(step) % 5) + 5) % 5] / 12);
const between = (a: number, b: number) => a + Math.random() * (b - a);
const human = () => 1 + between(-0.006, 0.006);

interface Note { at?: number; dur?: number; gain?: number; bright?: number }
/** An envelope on the bus: a quick start, then a fall to silence. */
function shaped(c: AudioContext, at: number, peak: number, attack: number, decay: number): GainNode {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  g.connect(bus!);
  return g;
}
function run(node: AudioScheduledSourceNode, from: number, to: number): void {
  live += 1;
  node.onended = () => { live -= 1; };
  node.start(from);
  node.stop(to);
}
export function pluck(step: number, { at = 0, dur = 0.3, gain = 0.2, bright = 0.5 }: Note = {}): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + at + between(0, 0.012);
  const f = pitch(step) * human();
  const body = c.createOscillator(); body.type = 'triangle'; body.frequency.value = f;
  body.connect(shaped(c, t, gain, 0.005, dur)); run(body, t, t + dur + 0.05);
  const top = c.createOscillator(); top.type = 'sine'; top.frequency.value = f * 2;
  top.connect(shaped(c, t, Math.max(0.0002, gain * 0.5 * bright), 0.003, dur * 0.5)); run(top, t, t + dur * 0.5 + 0.05);
}
function slide(from: number, to: number, { at = 0, dur = 0.3, gain = 0.15 }: Note = {}): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(from * human(), t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(shaped(c, t, gain, Math.min(0.02, dur * 0.2), dur)); run(o, t, t + dur + 0.06);
}
const pop = (step: number, note: Note = {}) => slide(pitch(step) * 0.7, pitch(step) * 1.3, { dur: 0.09, gain: 0.16, ...note });
function hiss({ at = 0, dur = 0.2, gain = 0.06, from = 900, to = 2400 }: Note & { from?: number; to?: number } = {}): void {
  const c = audio();
  if (!c) return;
  if (!breeze) {
    breeze = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = breeze.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + at;
  const source = c.createBufferSource(); source.buffer = breeze;
  const band = c.createBiquadFilter(); band.type = 'bandpass'; band.Q.value = 1.6;
  band.frequency.setValueAtTime(from, t); band.frequency.exponentialRampToValueAtTime(to, t + dur);
  source.connect(band).connect(shaped(c, t, gain, dur * 0.25, dur * 0.75)); run(source, t, t + dur + 0.05);
}
const MOUTH: Record<string, [number, number]> = { a: [730, 1090], o: [570, 840], u: [300, 870], e: [530, 1840], i: [270, 2290] };
function vowel(f: number, sound: string, { at = 0, dur = 0.1, gain = 0.15, size = 1.2, rough = 0, bend = 1 }: Note & { size?: number; rough?: number; bend?: number } = {}): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + at;
  const out = shaped(c, t, gain, 0.012, dur);
  const sources = (rough ? [1, 1 - 0.02 * rough] : [1]).map((part) => {
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * part * human(), t); o.frequency.exponentialRampToValueAtTime(f * part * bend, t + dur);
    return o;
  });
  MOUTH[sound].forEach((formant, i) => {
    const band = c.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = formant * size; band.Q.value = i ? 8 : 5;
    const level = c.createGain(); level.gain.value = i ? 0.6 : 1;
    for (const source of sources) source.connect(band);
    band.connect(level).connect(out);
  });
  for (const source of sources) run(source, t, t + dur + 0.06);
}

interface Voice { step: number; vowels: string; rate: number; size: number; rough: number; shape: number[] }
export const VOICES: Record<Kind, Voice> = {
  critic: { step: -5, vowels: 'ouo', rate: 0.125, size: 0.95, rough: 1, shape: [0, 0, -1, 0] },
  soother: { step: -2, vowels: 'uou', rate: 0.14, size: 1.1, rough: 0, shape: [2, 1, 0, 0] },
  planner: { step: 0, vowels: 'eae', rate: 0.09, size: 1.2, rough: 0, shape: [0, 0, 0, 1] },
  freespirit: { step: 1, vowels: 'aeo', rate: 0.085, size: 1.3, rough: 0, shape: [0, 3, 1, 4] },
  explorer: { step: 2, vowels: 'eai', rate: 0.1, size: 1.25, rough: 0, shape: [0, 1, 2, 3] },
  pleaser: { step: 3, vowels: 'uei', rate: 0.12, size: 1.3, rough: 0, shape: [1, 2, 1, 0] },
};
/** How a line sounds without its words: a syllable for about two vowels, up at the end of a question. */
export function syllables(text: string): { count: number; rise: number } {
  const vowels = (text.match(/[аеёиоуыэюяaeiouy]/gi) ?? []).length;
  return { count: Math.max(2, Math.min(8, Math.round(vowels / 1.7))), rise: /\?[»"]?\s*$/.test(text) ? 2 : /![»"]?\s*$/.test(text) ? 1 : 0 };
}
export function speak(kind: Kind, text: string, { soft = false, at = 0 } = {}): void {
  if (!enabled) return;
  const voice = VOICES[kind];
  const { count, rise } = syllables(text);
  let t = at;
  for (let i = 0; i < count; i += 1) {
    const end = i === count - 1;
    vowel(pitch(voice.step + voice.shape[i % voice.shape.length] + (end ? rise : 0)), voice.vowels[i % voice.vowels.length],
      { at: t, dur: voice.rate * (end ? 1.5 : 0.85) * (soft ? 1.25 : 1), gain: soft ? 0.09 : 0.15, size: voice.size, rough: voice.rough, bend: end ? (rise === 2 ? 1.12 : 0.94) : 1 });
    t += voice.rate * (soft ? 1.3 : 1);
  }
}
/** Three notes that belong to one kind of character. */
export function motif(kind: Kind, { soft = false, at = 0 } = {}): void {
  const voice = VOICES[kind];
  voice.shape.slice(0, 3).forEach((s, i) => pluck(voice.step + 5 + s, { at: at + i * voice.rate * 1.1, dur: soft ? 0.5 : 0.32, gain: soft ? 0.09 : 0.15, bright: soft ? 0.15 : 0.5 }));
}

const played: Record<string, number> = {};
let turn = 0;
/** At most one of a name in `gap` ms, and a repeat is never quite the same note. */
function once(name: string, play: (turn: number) => void, gap = 60): void {
  if (!enabled || performance.now() - (played[name] ?? -1e9) < gap) return;
  played[name] = performance.now();
  play(turn++);
}
export const sfx = {
  heart: (n = 1) => once('heart', (v) => { for (let i = 0; i < Math.min(3, n); i += 1) pop([4, 2, 5, 3][(v + i) % 4] + 5, { at: i * 0.09 }); }),
  star: (n = 1) => once('star', (v) => { for (let i = 0; i < Math.min(3, n); i += 1) pluck([7, 9, 8][(v + i) % 3] + 3, { at: i * 0.06, dur: 0.22, gain: 0.12, bright: 1 }); }),
  twinkle: () => once('twinkle', (v) => pluck([12, 14, 13][v % 3], { dur: 0.35, gain: 0.1, bright: 1 })),
  confetti: (n = 8) => once('confetti', () => { hiss({ dur: 0.28, gain: 0.04, from: 1800, to: 5200 }); for (let i = 0; i < Math.min(7, Math.ceil(n / 2)); i += 1) pluck(8 + Math.floor(between(0, 7)), { at: 0.03 + i * 0.045, dur: 0.16, gain: 0.07, bright: 1 }); }, 120),
  drop: (n = 1) => once('drop', () => { for (let i = 0; i < Math.min(3, n); i += 1) slide(pitch(7 - i) * 1.5, pitch(7 - i), { at: i * 0.1, dur: 0.12, gain: 0.12 }); }),
  bolt: () => once('bolt', () => slide(1400, 160, { dur: 0.14, gain: 0.06 })),
  bang: () => once('bang', () => pluck(9, { dur: 0.12, gain: 0.14, bright: 1 })),
  rays: () => once('rays', () => [0, 2, 3, 4, 5].forEach((s, i) => pluck(s + 5, { at: i * 0.08, dur: 0.9, gain: 0.13 })), 300),
  pulse: () => once('pulse', () => pop(4)),
  check: () => once('check', () => { pluck(5, { gain: 0.14, dur: 0.16 }); pluck(7, { at: 0.09, gain: 0.16 }); }),
  plane: () => once('plane', () => hiss({ dur: 0.45, gain: 0.05, from: 700, to: 3200 })),
  cloud: () => once('cloud', () => hiss({ dur: 0.2, from: 500, to: 260 })),
  blossom: () => once('blossom', (v) => pluck([9, 7, 10][v % 3], { dur: 0.4, gain: 0.1, bright: 0.3 }), 40),
  streaks: () => once('streaks', () => hiss({ dur: 0.18, from: 400, to: 2600 })),
  bubbles: () => once('bubbles', () => [5, 7, 8].forEach((s, i) => pop(s, { at: i * 0.05, gain: 0.09 }))),
  leaf: () => once('leaf', () => hiss({ dur: 0.3, gain: 0.04, from: 2600, to: 1500 })),
  moon: () => once('moon', () => { pluck(7, { dur: 0.6, gain: 0.09, bright: 0.1 }); pluck(5, { at: 0.2, dur: 0.8, gain: 0.08, bright: 0.1 }); }),
  swirl: () => once('swirl', () => { vowel(pitch(3), 'u', { gain: 0.1, size: 1.3 }); vowel(pitch(5), 'i', { at: 0.11, dur: 0.16, gain: 0.1, size: 1.3, bend: 1.1 }); }),
  bulb: () => once('bulb', () => { pluck(10, { gain: 0.13, bright: 1 }); pluck(15, { at: 0.07, dur: 0.5, gain: 0.08, bright: 1 }); }),
  crown: () => once('crown', () => [5, 7, 9].forEach((s, i) => pluck(s, { at: i * 0.08, gain: 0.14 }))),
  purr: () => once('purr', () => vowel(pitch(-5), 'u', { dur: 0.16, gain: 0.06, size: 0.9, rough: 2 }), 200),
  beat: (second = false) => slide(second ? 92 : 108, 46, { dur: 0.13, gain: second ? 0.16 : 0.22 }),
  boing: () => once('boing', () => slide(pitch(3), pitch(6), { dur: 0.16, gain: 0.12 })),
  tick: () => once('tick', () => pluck(8, { dur: 0.06, gain: 0.06, bright: 1 })),
  pop: () => once('pop', () => pop(6)),
  /** A rising note for each step of something with a beginning and an end. */
  step: (i: number) => pluck(5 + Math.max(0, Math.min(9, i)), { dur: 0.25, gain: 0.13, bright: 0.7 }),
  breath: (phase: 'in' | 'out') => (phase === 'in' ? slide(pitch(-2), pitch(0), { dur: 3.6, gain: 0.06 }) : slide(pitch(0), pitch(-2), { dur: 5.4, gain: 0.05 })),
  chord: () => Object.values(VOICES).map((voice) => voice.step).sort((a, b) => a - b).forEach((s, i) => pluck(s + 5, { at: i * 0.07, dur: 1.4, gain: 0.15, bright: 0.6 })),
};
/** What a feeling sounds like. Hard ones are low and short. */
export const FEELING_SOUNDS = {
  calm: () => { pluck(5, { dur: 1, gain: 0.1, bright: 0.1 }); pluck(7, { at: 0.18, dur: 1.1, gain: 0.08, bright: 0.1 }); },
  anxiety: () => { for (let i = 0; i < 5; i += 1) pluck(8 + (i % 2), { at: i * 0.055, dur: 0.08, gain: 0.05, bright: 0.8 }); },
  tired: () => slide(pitch(4), pitch(0), { dur: 0.6, gain: 0.08 }),
  numb: () => pluck(0, { dur: 0.9, gain: 0.07, bright: 0 }),
  anger: () => { slide(140, 60, { dur: 0.16, gain: 0.12 }); hiss({ at: 0.03, dur: 0.14, gain: 0.03, from: 700, to: 300 }); },
};
