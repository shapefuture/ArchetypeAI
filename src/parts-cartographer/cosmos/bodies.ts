/** The bodies, as one formula: how far the wool is from the middle in every direction. Once for the graphics card, once here. */
import type { WorldKind } from './world';

export type V3 = [number, number, number];
type Kinds = Record<WorldKind, number>;
const TAU = 6.2831853;
/** Puffs of a cloud: centre and radius. */
const PUFFS = [[0, -0.05, 0.05, 0.8], [-0.72, -0.22, 0, 0.44], [0.74, -0.2, 0, 0.42], [-0.44, 0.34, -0.08, 0.44], [0.16, 0.5, -0.08, 0.5], [0.62, 0.2, -0.08, 0.38]];
/** Flames of a comet: where they point, how long and how wide they are. */
const FLAMES = [[-0.62, 0.78, 0.3, 0.34], [-0.25, 0.97, 0.62, 0.38], [0.2, 0.98, 0.9, 0.4], [0.6, 0.8, 0.66, 0.38], [0.88, 0.46, 0.36, 0.34]];
/** How far below its middle a body sits down. */
export const footOf = (k: Kinds): number => 0.8 + 0.08 * k.crescent;
/** A crescent is a body bent along an arc: how round the arc is, how far it curls, and how thick it is. */
const BOW = { round: 0.84, curl: 1.2, thick: 0.56, deep: 0.6, aside: 0.3 };
/** A crescent's face is not bent with it: it lies flat, as seen from the front, this big and with its middle here. */
export const BOW_FACE = { size: 0.73, x: -BOW.aside + 0.05, y: 0.02 };
const f = (...v: number[]) => v.map((n) => n.toFixed(4)).join(', ');

export const BODY_GLSL = `
uniform float kPlanet, kMoon, kCrescent, kStar, kSun, kComet, kCloud, kRock, glow, f_ch, f_hug, f_low;
float ray; // how far out on a ray or a flame a place is
float wob(vec3 d) { return sin(d.x * 5.1 + 1.3) * sin(d.y * 4.3 + .4) * sin(d.z * 4.7 + 2.) + .5 * sin(d.x * 9.7 + d.y * 7.1) * sin(d.z * 8.9 + 1.); }
float radius(vec3 d) {
  float th = atan(d.x, d.y), m = length(d.xy), r = 0.;
  ray = 0.;
  r += kPlanet * .96 + kMoon * .95 + kCrescent * .84;
  if (kRock > .001) r += kRock * (.93 + .08 * sin(d.x * 3.3 + 1.) * sin(d.y * 2.9 + 2.2) + .05 * sin(d.z * 4.1 + d.x * 3.7));
  if (kStar > .001) r += kStar * mix(.9, .8 + .52 * pow(.5 + .5 * cos(5. * th), 1.15), smoothstep(.3, .92, m));
  if (kSun > .001) {
    float t = 1. - abs(fract(th * 11. / ${TAU}) * 2. - 1.);
    float s = exp(-pow((d.z + .05) / .2, 2.)) * (.05 + .42 * t) * mix(.75, 1.2, glow);
    ray += kSun * smoothstep(.05, .16, s); r += kSun * (.84 + s);
  }
  if (kComet > .001) {
    float s = 0.;
    ${FLAMES.map(([x, y, l, w]) => `{ float a = acos(clamp(dot(d, normalize(vec3(${f(x, y, -0.22)}))), -1., 1.)); s = max(s, ${f(l)} * pow(clamp(1. - a / ${f(w)}, 0., 1.), 1.15)); }`).join('\n    ')}
    s *= mix(.72, 1.25, glow); ray += kComet * smoothstep(.03, .5, s); r += kComet * (.88 + s);
  }
  if (kCloud > .001) {
    float s = 0.;
    ${PUFFS.map(([x, y, z, R]) => `{ vec3 c = vec3(${f(x, y, z)}); float b = dot(d, c), q = b * b - dot(c, c) + ${f(R * R)}; if (q > 0.) s += exp(26. * (b + sqrt(q))); }`).join('\n    ')}
    r += kCloud * log(s) / 26. * .98;
  }
  // Cheeks are round, and rounder in a smile.
  vec2 st = d.xy * 2. / (1. + max(d.z, -.8)), ck = vec2(abs(st.x) - mix(.58, 1., kCrescent), st.y + .2);
  r += step(0., d.z) * (.022 * f_ch + .05 * f_hug + .12 * f_low) * exp(-dot(ck, ck) / .028);
  return r + .012 * wob(d);
}
/** Pudgy: a little wider below, and flat where it sits. */
vec3 body(vec3 d) {
  vec3 p = d * radius(d);
  p.z *= mix(1., .74, kStar);
  p.y *= .95;
  p.xz *= 1. + .07 * smoothstep(.1, -.9, d.y);
  p.x += kComet * .3 * smoothstep(.5, 1.7, p.y) * p.y * .6;
  if (kCrescent > .001) {
    float a = asin(clamp(d.y, -1., 1.)) * ${f(BOW.curl)}; vec2 in_ = vec2(cos(a), -sin(a));
    p = mix(p, vec3(vec2(${f(BOW.round)} * (1. - cos(a)) - ${f(BOW.aside)}, ${f(BOW.round)} * sin(a)) + in_ * p.x * ${f(BOW.thick * 1.2)}, p.z * ${f(BOW.deep * 1.2)}), kCrescent);
  }
  float h = -(.8 + .08 * kCrescent), q = max(.2 - abs(p.y - h), 0.) / .2;
  p.y = max(p.y, h) + q * q * .05;
  return p;
}
`;

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The same surface on this side, without rays and flames: where the trinkets are sewn on. */
export function bodyAt(direction: V3, k: Kinds): V3 {
  const l = Math.hypot(...direction);
  const [x, y, z] = direction.map((n) => n / l);
  let r = k.planet * 0.96 + k.moon * 0.95 + k.crescent * 0.8 + k.sun * 0.84 + k.comet * 0.88;
  r += k.rock * (0.93 + 0.08 * Math.sin(x * 3.3 + 1) * Math.sin(y * 2.9 + 2.2) + 0.05 * Math.sin(z * 4.1 + x * 3.7));
  if (k.star > 0.001) r += k.star * (0.9 + (0.8 + 0.52 * (0.5 + 0.5 * Math.cos(5 * Math.atan2(x, y))) ** 1.15 - 0.9) * smooth(0.3, 0.92, Math.hypot(x, y)));
  if (k.cloud > 0.001) {
    let s = 0;
    for (const [a, b, c, R] of PUFFS) { const dot = x * a + y * b + z * c; const q = dot * dot - (a * a + b * b + c * c) + R * R; if (q > 0) s += Math.exp(26 * (dot + Math.sqrt(q))); }
    r += k.cloud * (Math.log(s) / 26) * 0.98;
  }
  const wide = 1 + 0.07 * smooth(0.1, -0.9, y);
  const p: V3 = [x * r * wide, y * r * 0.95, z * r * wide * (1 - 0.26 * k.star)];
  if (k.crescent > 0.001) {
    const a = Math.asin(Math.min(1, Math.max(-1, y))) * BOW.curl; const across = p[0] * BOW.thick * 1.2;
    const bent = [BOW.round * (1 - Math.cos(a)) - BOW.aside + Math.cos(a) * across, BOW.round * Math.sin(a) - Math.sin(a) * across, p[2] * BOW.deep * 1.2];
    for (let i = 0; i < 3; i += 1) p[i] += (bent[i] - p[i]) * k.crescent;
  }
  return [p[0], Math.max(-footOf(k), p[1]), p[2]];
}
