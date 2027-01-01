/** What everything is made of: fluffy wool, patches and stitches, a starry blanket, a knitted scarf, and the faces. */
import { BODY_GLSL, BOW_FACE } from './bodies';
import { FACE_KEYS } from './faces';

const NOISE = `
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
/** 1 where v is below zero, with a soft edge one pixel wide. */
float cover(float v) { float w = max(fwidth(v), 1e-5); return 1. - smoothstep(-w * .7, w * .7, v); }
float star(vec2 p, float r) {
  const vec2 a = vec2(.809017, -.587785), b = vec2(-a.x, a.y);
  p.x = abs(p.x); p -= 2. * max(dot(a, p), 0.) * a; p -= 2. * max(dot(b, p), 0.) * b; p.x = abs(p.x); p.y -= r;
  vec2 ba = .5 * vec2(-a.y, a.x) - vec2(0., 1.); float h = clamp(dot(p, ba) / dot(ba, ba), 0., r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}
float heart(vec2 p) {
  p.x = abs(p.x); if (p.y + p.x > 1.) return length(p - vec2(.25, .75)) - .35355;
  vec2 a = p - vec2(0., 1.), b = p - .5 * max(p.x + p.y, 0.); return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
}
float stick(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
float slab(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
/** Fibres, which melt into an even pile where they would be finer than a pixel. */
float fibres(vec3 p, float fine) { float f = noise(p * vec3(56., 42., 56.)) * .68 + noise(p * 108.) * .32; return mix(f, .5, smoothstep(1., 2.6, fine)); }
`;
/** Light for everything: a warm lamp from the upper left, and the lilac of space on the far edge. */
const LIGHT = `
uniform vec3 haze; uniform float fade;
const vec3 LAMP = vec3(-.465, .67, .578);
vec3 plush(vec3 base, vec3 deep, vec3 n, float s, float mat, float fluffy) {
  float w = clamp(dot(n, LAMP) * .5 + .53, 0., 1.);
  vec3 c = mix(deep * .82, base, smoothstep(.12, .76, w));
  c = mix(c, base + (1. - base) * .28, smoothstep(.74, 1.02, w) * .5);
  c += base * vec3(1., .72, .6) * smoothstep(-.1, -.9, n.y) * .1; // what the floor gives back
  c *= mix(.9, 1.09, mat) * mix(.82, 1.09, mix(1., s, fluffy));
  return c + vec3(.42, .36, .78) * pow(1. - clamp(n.z, 0., 1.), 2.6) * .34 * (.45 + .55 * s);
}`;
const PASS = 'varying vec3 vD, vN, vP; varying float vS, vRay; uniform float layers, foot; uniform vec2 pose;';
const STAND = `
  p.y = (p.y + foot) * pose.x - foot; p.xz *= 1. + (1. - pose.x) * .55; p.x += (p.y + foot) * pose.y;
  vN = normalize(normalMatrix * n); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);`;

/** How far a place is from the middle of the scarf. Round a bent body it would lie across the mouth, so there it is laid lower and level. */
const SCARF = '(d.y + .5 + (.42 * d.x + .16) * kCrescent)';
/** `cloth`: 0 the body itself, 1 its blanket, 2 its scarf. The last two lie on the body, whatever shape it has. */
/** Places on a crescent's face, which is laid on flat (bodies.ts, BOW_FACE). */
const FLAT_FACE = 'varying vec2 vF;';
export const BODY_VERTEX = `${BODY_GLSL} ${PASS} ${FLAT_FACE} uniform float cloth;
void main() {
  vec3 d = normalize(position), a = normalize(cross(d, abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(d, a);
  vec3 p = body(d); vRay = ray; vF = (p.xy - vec2(${BOW_FACE.x.toFixed(3)}, ${BOW_FACE.y.toFixed(3)})) / ${BOW_FACE.size.toFixed(3)};
  vec3 pa = body(normalize(d + a * .014)), pb = body(normalize(d + b * .014));
  vec3 n = normalize(cross(pa - p, pb - p)); if (dot(n, d) < 0.) n = -n;
  vS = float(gl_InstanceID) / max(layers - 1., 1.);
  float hair = mix(.092, .125, kCloud), th = atan(d.x, d.z);
  if (cloth > 1.5) { float q = ${SCARF} / .15; p += n * (.04 + .1 * sqrt(max(0., 1. - q * q)) + .012 * sin(th * 30.)); hair = .035; }
  else if (cloth > .5) { p += n * (.075 + .022 * (sin(th * 9. + d.y * 3.) * .5 + sin(th * 17. - d.y * 5.) * .3) * smoothstep(.6, -.6, d.y)); hair = .03; }
  p += normalize(n + vec3(0., -.22, 0.) * vS) * vS * hair;
  vD = d; vP = p;${STAND}
}`;

const CRATERS = [[-0.78, 0.42, 0.2], [-0.62, 0.78, 0.1], [0.82, 0.36, 0.13], [0.5, 0.86, 0.17], [0.84, -0.5, 0.2], [-0.8, -0.52, 0.15], [0.12, 1.02, 0.07], [-0.98, -0.05, 0.08]];
const FACE = `
  // ---- the face ----
  float face = 0., halo = 0.; vec3 fc = vec3(0.);
  if (d.z > 0.) {
    float side = sf.x < 0. ? -1. : 1., lit = clamp(dot(n, LAMP) * .5 + .62, .55, 1.);
    vec2 ck = (vec2(abs(sf.x), sf.y) - vec2(.6, -.17)) / vec2(.135, .092);
    c = mix(c, mix(vec3(1., .47, .54), base, .15) * lit, cover((length(ck) - 1.) * .09) * f_ch * .9);

    // Eyes. Both lids are curves that cut a round eye; shut, only a line is left.
    float R = f_R; vec2 q = vec2(sf.x - side * .345, sf.y - .07); float qo = q.x * side;
    float lid = clamp(f_lid - f_asym * side + (1. - f_lid) * blink, 0., 1.);
    float ball = length(q / vec2(1., 1.1)) - R;
    float top = q.y - (R * 1.1 * (1. - 1.95 * lid) + f_tilt * qo - mix(.5, .1, smoothstep(.05, .4, lid)) * q.x * q.x / R);
    float low = -(q.y + R * 1.1 * (1. - 1.7 * f_low) + 1.3 * f_low * q.x * q.x / R);
    float see = max(ball, max(top, low)), awake = 1. - smoothstep(.72, .86, max(lid, f_hug));
    if (awake > .01) {
      float rim = cover(see - .021) * awake; fc = mix(fc, INK, rim); face = max(face, rim); halo = max(halo, cover(see - .05) * awake);
      vec3 white = vec3(1., .985, .95) * lit * mix(.8, 1., smoothstep(0., .5 * R, -top)); fc = mix(fc, white, cover(see));
      vec2 o = q - vec2(f_gx, f_gy) * R * .36; float pr = R * f_pup, far = length(o / vec2(1., 1.08));
      vec3 iris = mix(mix(shade, INK, .42), wool + .12, smoothstep(.35, -1., o.y / pr) * .8);
      fc = mix(fc, INK, cover(max(far - pr, see))); fc = mix(fc, iris, cover(max(far - pr * .88, see)));
      fc = mix(fc, INK, cover(max(far - pr * .62, see)));
      fc = mix(fc, vec3(1.), cover(max(length(o - vec2(-.32, .4) * pr) - pr * .31, see))); fc = mix(fc, vec3(1.), cover(max(length(o - vec2(.36, -.4) * pr) - pr * .14, see)));
      float lash = cover(max(abs(top + .004) - .019, ball - .03)) * smoothstep(.1, .2, lid) * awake; fc = mix(fc, INK, lash); face = max(face, lash);
    }
    if (awake < .99) { // asleep the line curves down, in a hug it curves up
      float up = mix(-1., 1., smoothstep(.4, .6, f_hug)), y = q.y + .03 * up;
      float arc = max(abs(y - up * (.055 - 3.1 * q.x * q.x)) / sqrt(1. + 38. * q.x * q.x) - .02, abs(q.x) - .135), on = cover(arc) * (1. - awake);
      fc = mix(fc, INK, on); face = max(face, on); halo = max(halo, cover(arc - .022) * (1. - awake));
    }
    { vec2 b = vec2(qo, q.y - (R * 1.1 + f_by + f_ba * step(0., side)) - f_bt * qo); // brows
      float l = max(abs(b.y + 2.4 * b.x * b.x) / sqrt(1. + f_bt * f_bt) - mix(.024, .012, abs(b.x) / .12), abs(b.x) - .115), on = cover(l);
      fc = mix(fc, INK, on); face = max(face, on); halo = max(halo, cover(l - .022)); }
    { vec2 p = sf - vec2(f_mx, f_my); p.y -= f_sk * p.x; // mouth: a line that opens into two
      float w = f_mW, x = clamp(p.x / w, -1., 1.), k = 1. - x * x, line = f_mK * w * (x * x - .5), hi = line + f_mU * k, lo = line - f_mO * k;
      float in_ = cover(max(max(p.y - hi, lo - p.y), abs(p.x) - w)) * smoothstep(.01, .03, f_mO + f_mU);
      float tongue = length((p - vec2(0., -f_mO * .92 - f_mK * w * .5)) / vec2(w * .6, max(f_mO * .55, .02))) - 1.;
      fc = mix(fc, mix(vec3(.42, .1, .2), vec3(.98, .5, .52), cover(tongue * .05)), in_);
      float lip = length(vec2(min(abs(p.y - hi), abs(p.y - lo)) / sqrt(1. + 4. * f_mK * f_mK * x * x), max(abs(p.x) - w, 0.))) - .017, on = cover(lip);
      fc = mix(fc, INK, on); face = max(face, max(on, in_)); halo = max(halo, max(cover(lip - .022), in_)); }
    if (f_tear > .02) { vec2 p = sf - vec2(-.44, -.17 - .03 * f_tear); float on = cover(length(vec2(p.x * (1. + 1.6 * smoothstep(-.02, .09, p.y)), p.y)) - .066 * f_tear);
      fc = mix(fc, mix(vec3(.62, .86, 1.), vec3(1.), cover(length(p - vec2(-.014, .012)) - .014)), on); face = max(face, on); }
  }`;
export const BODY_FRAGMENT = `precision highp float; ${NOISE} ${LIGHT} ${BODY_GLSL} ${PASS} ${FLAT_FACE}
uniform float cloth, pWaves, pCraters, pStripes, badge, open, blink, ${FACE_KEYS.filter((k) => !['ch', 'hug', 'low'].includes(k)).map((k) => `f_${k}`).join(', ')};
uniform vec3 wool, shade, tipA, tipB, yarn;
const vec3 INK = vec3(.11, .09, .16), THREAD = vec3(1., .95, .84), GOLD = vec3(1., .79, .36);
void finish(vec3 c) { gl_FragColor = vec4(mix(haze, c, fade), 1.); }
void main() {
  vec3 d = normalize(vD), n = normalize(vN); vec2 st = d.xy * 2. / (1. + max(d.z, -.8)), sf = mix(st, vF, kCrescent); // st: a place on the body, sf: on its face
  float front = smoothstep(-.1, .05, d.z), th = atan(d.x, d.z);
  float fib = fibres(d, length(fwidth(d)) * 56.), mat = noise(d * 6.) * .55 + noise(d * 23.) * .45, flat0 = 0.; // flat0: combed down, where something is sewn on
  vec3 base = wool, deep = shade;

  if (cloth > 1.5) { // a knitted scarf
    if (abs(${SCARF}) > .15 || vS > 0. && fib < .36 + vS * .5) discard;
    float stripe = step(.62, fract(th * 2.2)); base = mix(yarn, vec3(1., .96, .88), stripe);
    float knit = .86 + .14 * smoothstep(-.4, .5, sin(th * 58. + abs(fract(d.y * 17.) - .5) * 5.));
    finish(plush(base, base * vec3(.66, .55, .72), n, vS, mat, .5) * knit); return;
  }
  if (cloth > .5) { // a blanket of night sky: a hood round the face, then only a nest, as it slides down
    float close = 1. - smoothstep(0., .5, open), fall = smoothstep(.5, 1., open);
    vec2 w = (sf - vec2(0., mix(-.02, .17, close))) / vec2(mix(mix(.86, .72, close), mix(.67, .62, close), kCrescent), mix(.74, .36, close));
    float edge = d.z < -.05 ? 1. : (length(w) - 1.) * .5, e = min(edge, mix(1.25, -1.05, fall) + .05 * sin(th * 5.) - d.y);
    if (e < 0. || open > .985) discard;
    base = vec3(.47, .49, .87); deep = vec3(.27, .26, .62);
    vec2 g = vec2(th * 2.6, d.y * 3.1), id = floor(g), q = fract(g) - .5; float h = hash(vec3(id, 3.)); q -= (vec2(h, hash(vec3(id, 7.))) - .5) * .45;
    float on = cover(h > .45 ? star(q, .13 + .07 * h) : length(q) - .035); base = mix(base, vec3(1., .93, .66), on); deep = mix(deep, vec3(.85, .68, .5), on);
    float hem = 1. - smoothstep(.055, .06, e); base = mix(base, vec3(.98, .94, .86), hem); deep = mix(deep, vec3(.72, .64, .78), hem);
    base = mix(base, vec3(.47, .49, .87), step(.5, fract((atan(sf.y - .05, sf.x) + d.y) * 7.)) * (1. - smoothstep(.006, .012, abs(e - .032))));
    if (vS > 0. && fib < .36 + vS * .5) discard;
    finish(plush(base, deep, n, vS, mat, .5) * mix(.8, 1., smoothstep(0., .05, e))); return;
  }

  // Rays and flames are cut from other wool.
  base = mix(base, mix(tipA, tipB, vRay), smoothstep(0., .35, vRay)); deep = mix(deep, tipA * .8, smoothstep(0., .35, vRay));
  // ---- the pattern, which leaves the face clear ----
  float away = smoothstep(.52, .84, length((sf - vec2(0., -.05)) / vec2(1.04, .84)));
  float wave = sin(d.y * 5.2 + 1.5 * sin(d.x * 3.1 + 1.) + 1.2 * sin(d.z * 2.3 + d.x * 1.7)) + .35 * sin(d.x * 7. + d.y * 4.);
  base = mix(base, mix(base, deep, .42), pWaves * smoothstep(.5, .6, wave) * away);
  base = mix(base, deep * .82, pWaves * away * (1. - smoothstep(1.6, 2.8, abs(wave - .55) / max(fwidth(wave), 1e-5))));
  base = mix(base, mix(base, vec3(1., .97, .9), .42), pStripes * smoothstep(-.1, .1, sin(d.y * 8.5 + .25 * sin(d.x * 4.))) * mix(.25, 1., away));
  if (pCraters > .01) {
    ${CRATERS.map(([x, y, r]) => `{ float c = length(st - vec2(${x.toFixed(3)}, ${y.toFixed(3)})) - ${r.toFixed(3)}; base = mix(base, mix(base, deep, .5), pCraters * front * cover(c)); base = mix(base, deep * .8, pCraters * front * cover(abs(c) - .012)); }`).join('\n    ')}
  }
  // ---- a patch, sewn on by hand ----
  if (badge > .5 && badge < 5.5) {
    vec2 q = (st - vec2(-.56, -.5)) / 1.22; q = mat2(.96, -.2, .2, .96) * q; float sd; vec3 pc = vec3(1., .94, .81);
    if (badge < 1.5) sd = star(q, .2) - .012;
    else if (badge < 2.5) sd = max(length(q) - .17, .145 - length(q - vec2(.085, .05)));
    else if (badge < 3.5) sd = length(q) - .125;
    else if (badge < 4.5) { sd = heart(q / .27 + vec2(0., .55)) * .27 - .01; pc = vec3(.98, .5, .55); }
    else { vec2 a = mat2(.707, .707, -.707, .707) * q; sd = min(slab(a, vec2(.19, .062), .05), slab(a.yx, vec2(.19, .062), .05)); pc = vec3(1., .8, .66); }
    float on = cover(sd) * front; base = mix(base, pc, on); deep = mix(deep, pc * .72, on);
    base = mix(base, pc * .58, on * step(.45, fract(atan(q.y, q.x) * 3.3)) * (1. - smoothstep(.006, .012, abs(sd + .028))));
    base = mix(base, deep * .7, front * (1. - on) * (1. - smoothstep(0., .03, sd)) * .5); flat0 = max(flat0, cover(sd - .03) * front);
    if (badge > 2.5 && badge < 3.5) { vec2 e = mat2(.94, -.34, .34, .94) * q; float ring = abs(length(e / vec2(.24, .07)) - 1.) * .07 - .014; ring = max(ring, step(0., e.y) * cover(sd + .004) - .5); on = cover(ring) * front; base = mix(base, vec3(1., .78, .42), on); flat0 = max(flat0, on); }
  } else if (badge > 5.5) { // a constellation in knots and running stitch
    vec2 P[5]; P[0] = vec2(-.5, .66); P[1] = vec2(-.3, .86); P[2] = vec2(-.02, .74); P[3] = vec2(.24, .9); P[4] = vec2(.46, .7);
    for (int i = 0; i < 5; i++) {
      if (i < 4) { float on = cover(stick(st, P[i], P[i + 1]) - .013) * step(.4, fract(length(st - P[i]) * 17.)) * front; base = mix(base, THREAD, on); flat0 = max(flat0, on); }
      float on = cover(length(st - P[i]) - .052) * front; base = mix(base, vec3(1., .9, .55), on); flat0 = max(flat0, on);
    }
  }
  // ---- blanket stitch round the seam ----
  float tick = abs(fract(atan(d.x, d.y) * 46. / 6.2831853) - .5), seam = d.z - .16;
  float sew = max(step(tick, .07) * step(abs(seam), .05), 1. - smoothstep(.006, .011, abs(seam + .05))) * (1. - smoothstep(.02, .1, vRay)) * (1. - kComet * smoothstep(0., .3, d.y));
  base = mix(base, mix(deep * .7, THREAD, .62), sew * .8); flat0 = max(flat0, sew * .5);

  vec3 c = plush(base, deep, n, vS, mat, 1. - flat0);
  c *= mix(.9, 1.05, glow); c += wool * .1 * glow * smoothstep(.2, 1., n.z); // a little light of its own
  ${FACE}
  if (vS > 0. && (face > .12 || halo > .5 && vS > .2 || fib < .32 + vS * .52 + flat0 * .6)) discard;
  finish(mix(c, fc, face) * mix(.62, 1., smoothstep(-foot - .02, -foot + .38, vP.y)));
}`;

/** Trinkets: shapes sewn in sewing.ts and covered with the same wool. `tint.a`: 0 smooth, up to 1 fluffy, -1 dark glass, over 1.5 dyed like the scarf. */
export const THING_VERTEX = `attribute vec4 tint; varying vec4 vT; ${PASS}
void main() {
  float fur = tint.a > 1.5 ? tint.a - 1. : max(tint.a, 0.); vS = float(gl_InstanceID) / max(layers - 1., 1.);
  vec3 p = position + normal * vS * .05 * fur; vD = position; vT = tint; vRay = 0.; vP = p;
  vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;
export const THING_FRAGMENT = `precision highp float; ${NOISE} ${LIGHT} varying vec4 vT; ${PASS} uniform vec3 yarn;
void main() {
  float fur = vT.a > 1.5 ? vT.a - 1. : vT.a; vec3 tint = vT.a > 1.5 ? yarn * vT.rgb : vT.rgb, n = normalize(vN);
  if (vS > 0. && (fur < .05 || fibres(vD * .92, length(fwidth(vD)) * 52.) < .34 + vS * .5)) discard;
  vec3 c = plush(tint, tint * vec3(.68, .58, .78), n, vS, noise(vD * 14.), step(.05, fur));
  if (vT.a < -.5) c = mix(tint, vec3(.55, .58, .95), smoothstep(0., .06, sin((vD.x + vD.y * .55) * 11.) - .72) * .55) + pow(1. - clamp(n.z, 0., 1.), 3.) * .25;
  gl_FragColor = vec4(mix(haze, c, fade), 1.);
}`;
