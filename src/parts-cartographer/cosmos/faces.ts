/** Every part of a face as a number, so that one mood can become another and anything can interrupt it. */
import type { Pose } from '../alive/cast';
import type { Mood } from './world';

/**
 * R eye size, lid and low the upper and lower lid, tilt of the lids, asym one lid lower, pup pupil, gx gy the gaze, by bt ba the
 * brows' height, tilt and one raised, mx my mW mK the mouth's place, width and curve, mO mU how open it is below and above,
 * sk its slant, ch cheeks, tear, hug eyes shut with joy.
 */
const NEUTRAL = { R: 0.2, lid: 0.06, low: 0, tilt: 0, asym: 0, pup: 0.64, gx: 0, gy: 0, by: 0.07, bt: 0, ba: 0, mx: 0, my: -0.235, mW: 0.1, mK: 0.5, mO: 0, mU: 0, sk: 0, ch: 0.55, tear: 0, hug: 0 };
export type Face = typeof NEUTRAL;
export const FACE_KEYS = Object.keys(NEUTRAL) as (keyof Face)[];
const face = (own: Partial<Face>): Face => ({ ...NEUTRAL, ...own });
export const MOOD_FACE: Record<Mood, Face> = {
  calm: face({ lid: 0.16, low: 0.06, mW: 0.13, mK: 0.66, by: 0.06, ch: 0.85 }),
  happy: face({ R: 0.205, lid: 0.03, low: 0.17, mW: 0.17, mK: 0.5, mO: 0.17, by: 0.1, ch: 1, pup: 0.7, gy: 0.1 }),
  dreamy: face({ R: 0.205, lid: 0.2, gx: -0.35, gy: 0.6, by: 0.11, ba: 0.02, mW: 0.085, mK: 0.7, mx: 0.02, ch: 1, pup: 0.7 }),
  eager: face({ R: 0.215, lid: 0, gy: 0.28, gx: 0.15, bt: -0.42, by: 0.09, mW: 0.16, mK: 0.7, mO: 0.09, ch: 1, pup: 0.74 }),
  shy: face({ R: 0.2, lid: 0.12, gx: -0.55, gy: -0.5, bt: -0.34, by: 0.075, mW: 0.055, mK: 0.75, mx: -0.03, ch: 1, pup: 0.72 }),
  sly: face({ R: 0.195, lid: 0.43, low: 0.1, asym: 0.07, gx: 0.6, gy: -0.05, by: 0.05, ba: 0.07, bt: 0.1, mx: 0.06, mW: 0.12, mK: 0.5, sk: 0.32, ch: 0.35 }),
  brave: face({ R: 0.198, lid: 0.2, low: 0.12, tilt: 0.16, by: 0.025, bt: 0.34, gy: 0.14, mW: 0.13, mK: 0.55, sk: 0.1, ch: 0.5 }),
  sleepy: face({ lid: 1, by: 0.02, bt: -0.12, mW: 0.05, mK: 0.55, my: -0.2, ch: 0.9 }),
  numb: face({ R: 0.19, lid: 0.48, pup: 0.5, by: 0.045, mW: 0.085, mK: 0, ch: 0.12 }),
  grumpy: face({ R: 0.19, lid: 0.34, tilt: 0.52, by: -0.005, bt: 0.55, ba: 0.045, mW: 0.11, mK: -0.62, my: -0.25, ch: 0.3, gx: 0.3, gy: -0.1, pup: 0.6 }),
  scared: face({ R: 0.235, lid: 0, pup: 0.42, gx: 0.45, gy: 0.05, by: 0.1, bt: -0.5, mW: 0.052, mK: 0, mO: 0.07, mU: 0.07, my: -0.28, ch: 0.3 }),
  sad: face({ R: 0.208, lid: 0.22, tilt: -0.5, gy: -0.42, by: 0.06, bt: -0.62, mW: 0.08, mK: -0.7, my: -0.245, ch: 0.65, tear: 1, pup: 0.76 }),
  angry: face({ R: 0.2, lid: 0.3, tilt: 0.66, by: -0.01, bt: 0.72, mW: 0.13, mK: -0.5, mO: 0.012, mU: 0.13, my: -0.3, ch: 1, pup: 0.48, gy: 0.05 }),
};
/** What the face does in each pose of an act. `blink` shuts the eyes and nothing else. */
export const POSE_FACE: Record<Exclude<Pose, 'idle' | 'blink'>, Partial<Face>> = {
  startled: { R: 0.25, lid: 0, tilt: 0, pup: 0.38, by: 0.13, bt: -0.25, mW: 0.055, mK: 0, mO: 0.085, mU: 0.085, sk: 0, tear: 0 },
  bashful: { lid: 0.2, tilt: -0.2, gx: 0.55, gy: -0.55, bt: -0.4, by: 0.08, mW: 0.05, mK: 0.5, mO: 0, mU: 0, sk: 0, ch: 1 },
  happy: { hug: 1, lid: 0.5, tilt: 0, asym: 0, by: 0.1, bt: -0.1, ba: 0, mW: 0.135, mK: 0.78, mO: 0.02, mU: 0, sk: 0, ch: 1, tear: 0 },
  bright: { R: 0.22, lid: 0, low: 0.14, tilt: 0, asym: 0, by: 0.12, bt: 0, mW: 0.17, mK: 0.5, mO: 0.19, mU: 0, sk: 0, ch: 1, pup: 0.72, tear: 0 },
  ready: { lid: 0.72, tilt: 0, by: 0.03, mW: 0.05, mK: 0, mO: 0.035, mU: 0.035, sk: 0 },
  aim: { lid: 0.42, asym: 0.5, gx: 0.2, by: 0.04, ba: 0.1, mW: 0.11, mK: 0.45, sk: 0.25 },
};
export const faceOf = (mood: Mood, pose: Pose = 'idle'): Face => (pose === 'idle' || pose === 'blink' ? MOOD_FACE[mood] : { ...MOOD_FACE[mood], ...POSE_FACE[pose] });
