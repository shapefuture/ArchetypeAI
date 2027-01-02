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
const vec3 LAMP = vec3(-.465, .67, .578);
varying vec3 vM; uniform sampler2D shadowMap; uniform mat4 shadowAt; uniform vec3 beam; uniform float exposing, turnNo;
vec3 lin(vec3 c) { return pow(max(c, 0.), vec3(2.2)); }
/** How much light gets here through whatever is in its way: hair lets some through, and less the deeper it is. */
float reach(float soft) {
  vec3 q = (shadowAt * vec4(vM, 1.)).xyz * .5 + .5; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 1.;
  return exp(-max(0., (q.z - texture2D(shadowMap, q.xy).r) * 8. - .014) * soft);
}
const vec3 SUN = vec3(1.5, 1.33, 1.1);
vec3 sky(float y) { return mix(vec3(.3, .2, .26), vec3(.56, .6, .92), y * .5 + .5); }
/** All light on a place. A moving picture has the lamp with its shadow and an even sky; a still one is exposed many times, in turn to the lamp and to one piece of sky, each with true shadows. */
vec3 light(vec3 n, float around, float open_) {
  float t = dot(n, beam), sh = reach(13.);
  vec3 lamp = SUN * clamp((t + around) / (1. + around), 0., 1.) * sh;
  if (exposing < .5) return lamp + sky(n.y) * open_;
  return exposing < 1.5 ? lamp * 2. : sky(beam.y) * 4. * clamp((t + around * .6) / (1. + around * .6), 0., 1.) * sh;
}
vec3 plush(vec3 base, vec3 deep, vec3 n, float s, float mat, float fluffy) {
  vec3 c = lin(mix(base, base * base * 1.05, fluffy * (1. - s) * .6)) * mix(.84, 1.12, mat);
  return c * light(n, .3, mix(.8, mix(.45, 1., s), fluffy)) + lin(base) * vec3(.5, .45, .8) * pow(1. - clamp(n.z, 0., 1.), 3.) * .2;
}`;
const PASS = 'varying vec3 vD, vN, vP; varying float vS, vRay; uniform float layers, foot; uniform vec2 pose;';
const STAND = `
  p.y = (p.y + foot) * pose.x - foot; p.xz *= 1. + (1. - pose.x) * .55; p.x += (p.y + foot) * pose.y;
  vN = normalize(normalMatrix * n); vM = (modelViewMatrix * vec4(p, 1.)).xyz; gl_Position = projectionMatrix * vec4(vM, 1.);`;

/** How far a place is from the middle of the scarf. Round a bent body it would lie across the mouth, so there it is laid lower and level. */
const SCARF = '(d.y + .5 + (.42 * d.x + .16) * kCrescent)';
/** `cloth`: 0 the body itself, 1 its blanket, 2 its scarf. The last two lie on the body, whatever shape it has. */
/** Places on a crescent's face, which is laid on flat (bodies.ts, BOW_FACE). */
const FLAT_FACE = 'varying vec2 vF;';
export const BODY_VERTEX = `varying vec3 vM; uniform float exposing, turnNo, woolly; ${BODY_GLSL} ${PASS} ${FLAT_FACE} uniform float cloth;
void main() {
  vec3 d = normalize(position), a = normalize(cross(d, abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(d, a);
  vec3 p = body(d); vRay = ray; vF = (p.xy - vec2(${BOW_FACE.x.toFixed(3)}, ${BOW_FACE.y.toFixed(3)})) / ${BOW_FACE.size.toFixed(3)};
  vec3 pa = body(normalize(d + a * .014)), pb = body(normalize(d + b * .014));
  vec3 n = normalize(cross(pa - p, pb - p)); if (dot(n, d) < 0.) n = -n;
  vS = exposing > .5 && gl_InstanceID > 0 ? (float(gl_InstanceID) - fract(turnNo * .618034)) / max(layers - 1., 1.) : float(gl_InstanceID) / max(layers - 1., 1.);
  float hair = mix(mix(.045, .06, kCloud), mix(.1, .13, kCloud), woolly), th = atan(d.x, d.z);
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
    c = mix(c, mix(vec3(1., .3, .36), base, .15) * lit, (1. - smoothstep(.1, 1.6, length(ck))) * f_ch * .45);

    // Eyes. Both lids are curves that cut a round eye; shut, only a line is left.
    float R = f_R; vec2 q = vec2(sf.x - side * .345, sf.y - .07); float qo = q.x * side;
    float lid = clamp(f_lid - f_asym * side + (1. - f_lid) * blink, 0., 1.);
    float ball = length(q / vec2(1., 1.1)) - R;
    float top = q.y - (R * 1.1 * (1. - 1.95 * lid) + f_tilt * qo - mix(.5, .1, smoothstep(.05, .4, lid)) * q.x * q.x / R);
    float low = -(q.y + R * 1.1 * (1. - 1.7 * f_low) + 1.3 * f_low * q.x * q.x / R);
    float see = max(ball, max(top, low)), awake = 1. - smoothstep(.72, .86, max(lid, f_hug));
    if (awake > .01) {
      float socket = (1. - smoothstep(-.004, .05, see)) * awake; vec2 e = q / (R * vec2(1., 1.1)); float z = sqrt(max(.05, 1. - dot(e, e) * .8));
      vec3 right = normalize(vec3(n.z, 0., -n.x)), up = cross(n, right), en = normalize(n * z + right * e.x * .62 + up * e.y * .62);
      vec2 o = (q - vec2(f_gx, f_gy) * R * .36) / (R * (.42 + .52 * f_pup)) / vec2(1., 1.06); float far = length(o), in_ = 1. - smoothstep(.95, 1.03, far), ang = atan(o.y, o.x);
      float ray_ = noise(vec3(cos(ang) * 9., sin(ang) * 9., far * 1.6)) * .7 + noise(vec3(cos(ang) * 22., sin(ang) * 22., far * 3.)) * .3;
      vec3 tone = lin(mix(shade, wool, .45)); tone = mix(vec3(dot(tone, vec3(.33))), tone, 1.5); tone = mix(tone, vec3(.2, .085, .03), smoothstep(.3, .5, wool.r - max(wool.g, wool.b))); // never red: brown is as warm, and kind
      vec3 iris = max(tone, .006) * (.55 + .5 * ray_) * (.12 + 1.25 * smoothstep(-.35, 1., dot(o, vec2(.3, -.9)))); iris *= 1. - .9 * smoothstep(.74, 1., far); // light gathers at the bottom of it, as in a glass button
      iris = mix(iris, vec3(.004), 1. - smoothstep(.6, .72, far));
      vec3 white = vec3(.86, .82, .74);
      vec3 ball_ = mix(white, iris, in_) * (light(en, .9, 1.) * .8 + vec3(.5, .47, .44)); // eyes are never left in the dark
      ball_ *= mix(.5, 1., smoothstep(-.01, .34 * R, -top)) * mix(.6, 1., smoothstep(0., .16 * R, -see)); // under the lid and in the corners
      vec3 cn = normalize(en + (right * o.x + up * o.y) * .16 * in_), rf = reflect(vec3(0., 0., -1.), cn);
      ball_ += vec3(1.9, 1.85, 1.75) * (1. - smoothstep(.24, .3, length(o - vec2(-.3, .34)))) + vec3(.5, .5, .6) * (1. - smoothstep(.09, .13, length(o - vec2(.32, -.36)))) + sky(rf.y) * (.03 + .3 * pow(1. - clamp(cn.z, 0., 1.), 3.));
      fc = mix(fc, lin(deep) * .035, socket); fc = mix(fc, ball_, 1. - smoothstep(-.006, .006, see)); face = max(face, socket); halo = max(halo, cover(see - .05) * awake);
    }
    if (awake < .99) { // asleep the line curves down, in a hug it curves up
      float up = mix(-1., 1., smoothstep(.4, .6, f_hug)), y = q.y + .03 * up;
      float arc = max(abs(y - up * (.055 - 3.1 * q.x * q.x)) / sqrt(1. + 38. * q.x * q.x) - .02, abs(q.x) - .135), on = cover(arc) * (1. - awake);
      fc = mix(fc, INK, on); face = max(face, on); halo = max(halo, cover(arc - .022) * (1. - awake));
    }
    { vec2 b = vec2(qo, q.y - (R * 1.1 + .02 + f_by + f_ba * step(0., side)) - f_bt * qo); // brows: darker hair
      float l = max(abs(b.y + 2.4 * b.x * b.x) / sqrt(1. + f_bt * f_bt) - mix(.036, .016, abs(b.x) / .13), abs(b.x) - .125);
      c *= mix(vec3(1.), lin(deep) * .3 + .05, 1. - smoothstep(-.014, .024, l)); }
    { vec2 p = sf - vec2(f_mx, f_my); p.y -= f_sk * p.x; // mouth: a line that opens into two
      float w = f_mW, x = clamp(p.x / w, -1., 1.), k = 1. - x * x, line = f_mK * w * (x * x - .5), hi = line + f_mU * k, lo = line - f_mO * k;
      float in_ = cover(max(max(p.y - hi, lo - p.y), abs(p.x) - w)) * smoothstep(.01, .03, f_mO + f_mU);
      float tongue = length((p - vec2(0., -f_mO * .92 - f_mK * w * .5)) / vec2(w * .6, max(f_mO * .55, .02))) - 1.;
      fc = mix(fc, mix(vec3(.42, .1, .2), vec3(.98, .5, .52), cover(tongue * .05)), in_);
      float lip = length(vec2(min(abs(p.y - hi), abs(p.y - lo)) / sqrt(1. + 4. * f_mK * f_mK * x * x), max(abs(p.x) - w, 0.))) - .012, on = cover(lip);
      fc = mix(fc, INK, on); face = max(face, max(on, in_)); halo = max(halo, max(cover(lip - .022), in_)); }
    if (f_tear > .02) { vec2 p = sf - vec2(-.44, -.17 - .03 * f_tear); float on = cover(length(vec2(p.x * (1. + 1.6 * smoothstep(-.02, .09, p.y)), p.y)) - .066 * f_tear);
      fc = mix(fc, mix(vec3(.62, .86, 1.), vec3(1.), cover(length(p - vec2(-.014, .012)) - .014)), on); face = max(face, on); }
  }`;
const HAIR_FACE = FACE.replace('cover(see - .05)', 'cover(see - .026)').replaceAll('- .022)', '- .036)').replace('mix(c, mix(vec3(1., .3, .36), base, .15) * lit,', 'mix(c, c * vec3(1.5, .62, .66) + vec3(.1, .0, .01),');
const PAINT = (hair: boolean) => `precision highp float; ${hair ? 'varying vec3 vT; varying float vU, vR; uniform float scarfOn; uniform vec4 hat;' : ''} ${NOISE} ${LIGHT} ${BODY_GLSL} ${PASS} ${FLAT_FACE}
uniform float cloth, pWaves, pCraters, pStripes, badge, open, blink, ${FACE_KEYS.filter((k) => !['ch', 'hug', 'low'].includes(k)).map((k) => `f_${k}`).join(', ')};
uniform vec3 wool, shade, tipA, tipB, yarn;
const vec3 INK = vec3(.012, .008, .014), THREAD = vec3(1., .95, .84), GOLD = vec3(1., .79, .36);
void finish(vec3 c) { gl_FragColor = vec4(c, 1.); }
void main() {
  vec3 d = normalize(vD), n = normalize(vN); vec2 st = d.xy * 2. / (1. + max(d.z, -.8)), sf = mix(st, vF, kCrescent); // st: a place on the body, sf: on its face
  float front = smoothstep(-.1, .05, d.z), th = atan(d.x, d.z);
  float fib = fibres(d, length(fwidth(d)) * 56.), mat = noise(d * 6.) * .55 + noise(d * 23.) * .45, flat0 = 0.; // flat0: combed down, where something is sewn on
  vec3 base = wool, deep = shade;
${hair ? `  if (scarfOn > .5 && abs(${SCARF}) < .2) discard;
  if (open < .985) { float close = 1. - smoothstep(0., .5, open), fall = smoothstep(.5, 1., open); vec2 w = (sf - vec2(0., mix(-.02, .17, close))) / vec2(mix(mix(.86, .72, close), mix(.67, .62, close), kCrescent), mix(.74, .36, close)); if (min(d.z < -.05 ? 1. : (length(w) - 1.) * .5, mix(1.25, -1.05, fall) + .05 * sin(th * 5.) - d.y) > -.07) discard; }
` : ''}
  if (cloth > 1.5) { // a knitted scarf
    if (abs(${SCARF}) > .15 || vS > 0. && noise(d * 190.) < .3 + vS * .6) discard;
    float stripe = step(.62, fract(th * 2.2)); base = mix(yarn, vec3(1., .96, .88), stripe);
    vec2 kn = vec2(th * 15., d.y * 34.); float leg = abs(fract(kn.x) - .5) * 2., row = abs(fract(kn.y + leg * .9) - .5) * 2.; // stitches: rows of small Vs
    float knit = mix(.5, 1.08, smoothstep(.0, .62, 1. - row)) * mix(.62, 1., smoothstep(0., .22, min(leg, 1. - leg)));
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
    ${CRATERS.map(([x, y, r]) => `{ float c = length(st - vec2(${x.toFixed(3)}, ${y.toFixed(3)})) - ${r.toFixed(3)}; base = mix(base, ${hair ? 'deep * .92' : 'mix(base, deep, .5)'}, pCraters * front * cover(c)); base = mix(base, deep * .8, pCraters * front * cover(abs(c) - .012)); }`).join('\n    ')}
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
    base = mix(base, deep * .7, front * (1. - on) * (1. - smoothstep(0., .03, sd)) * .5); flat0 = max(flat0, cover(sd - ${hair ? '.06' : '.03'}) * front);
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
${hair ? `  {
    vec3 T = normalize(vT), V = vec3(0., 0., 1.); float guard = step(.87, vR), own = fract(vR * 57.3), sh = reach(13.);
    vec3 a = mix(base * base * mix(vec3(1.), deep, .25) * 1.05, base, smoothstep(0., .6, vS)); a = mix(a, a + (1. - a) * .2, vS * vS * mix(.5, 1., guard)) * mix(.88, 1.08, own) * mix(.92, 1.07, noise(d * 4.6 + 9.));
    float tl = dot(T, beam), body_ = .45 + .55 * sqrt(max(0., 1. - tl * tl)); // a hair is lit from its side, not from its end
    c = lin(a) * light(n, .45, mix(.3, 1., vS)) * body_ * 1.3;
    if (exposing < 1.5) { // the gleam on its scales, and the tinted one from inside
      vec3 H = normalize(beam + V); float one = dot(normalize(T - n * .12), H), two = dot(normalize(T + n * .2), H);
      c += (exposing > .5 ? 2. : 1.) * SUN * sh * clamp(dot(n, beam) + .3, 0., 1.) * vS * (pow(max(0., 1. - one * one), 45.) * mix(.03, .1, guard) + lin(a) * pow(max(0., 1. - two * two), 10.) * .22);
    }
    c += mix(lin(a), vec3(.55, .5, .9), .35) * pow(1. - clamp(n.z, 0., 1.), 2.2) * .38 * vS; // light comes through the thin edge
    if (exposing > .5 && fract(vR * 917.3 + turnNo * .618034) < smoothstep(.45, 1., vS) * .8) discard; // a tip is finer than it can be drawn: it is there part of the time
  }
` : ''}  c *= mix(.9, 1.05, glow); c += lin(wool) * .05 * glow * smoothstep(.2, 1., n.z); // a little light of its own
  ${hair ? HAIR_FACE : FACE}
${hair ? '  if (face > .1 || halo > .1 || flat0 > .2) discard;' : '  if (vS > 0. && (face > .12 || halo > .5 && vS > .2 || fib < .32 + vS * .52 + flat0 * .6)) discard;'}
  finish(mix(c, fc, face) * mix(.62, 1., smoothstep(-foot - .02, -foot + .38, vP.y)));
}`;

export const BODY_FRAGMENT = PAINT(false);
export const HAIR_FRAGMENT = PAINT(true);

/**
 * One hair: a thin ribbon that faces the eye, grown from `root.xyz` on the body. It is combed: out of the face, then down,
 * and out along a ray. Its neighbours lean the same way, which makes tufts. `drag` is what moving does to it, `touch` a hand.
 */
export const HAIR_VERTEX = `${NOISE.slice(0, NOISE.indexOf('/** 1 where v'))} ${BODY_GLSL} ${PASS} ${FLAT_FACE}
attribute vec4 root; uniform float furLong, furWide, pCraters, f_mx, f_my, f_mW, curlWide, curlTurns, tufts, lift, comb; uniform sampler2D net; uniform vec4 touch; varying vec3 vT, vM; varying float vU, vR;
vec3 P, N, G, W; float L, curl, wound, calmFace, lain = 0.; // lain: pressed flat by a hand
vec3 spine(float h) {
  float bend = pow(h, 1.5);
  float turn = h * curlTurns + curl;
  return P + N * (h * L * lift * (1. - .62 * lain) * mix(.3, 1., calmFace)) + G * (mix(h, bend, calmFace) * L * comb) + W * (h * h * L) + (cross(N, G) * sin(turn) + G * cos(turn)) * wound * h;
}
vec3 stand(vec3 p) { p.y = (p.y + foot) * pose.x - foot; p.xz *= 1. + (1. - pose.x) * .55; p.x += (p.y + foot) * pose.y; return p; }
void main() {
  vec3 d = root.xyz, a = normalize(cross(d, abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(d, a);
  P = body(d); float tip = ray; vF = (P.xy - vec2(${BOW_FACE.x.toFixed(3)}, ${BOW_FACE.y.toFixed(3)})) / ${BOW_FACE.size.toFixed(3)};
  vec3 pa = body(normalize(d + a * .014)), pb = body(normalize(d + b * .014));
  N = normalize(cross(pa - P, pb - P)); if (dot(N, d) < 0.) N = -N;
  vec2 sf = mix(d.xy * 2. / (1. + max(d.z, -.8)), vF, kCrescent), at = (sf - vec2(0., -.03)) / vec2(.66, .44);
  float m = d.z > 0. ? length(at) : 9., near = 1. - smoothstep(.9, 2., m), h = position.y, rnd = fract(root.w * 91.7);
  vec3 swirl = vec3(noise(d * 2.6 + 3.), noise(d * 2.6 + 11.), noise(d * 2.6 + 23.)) - .5, tuft = vec3(noise(d * 7.5 + 1.), noise(d * 7.5 + 31.), noise(d * 7.5 + 57.)) - .5;
  vec3 flow = mix(vec3(0., -1., .1), vec3(normalize(at + 1e-3), 0.) * 1.1, near) + swirl * .9;
  flow = mix(flow, vec3(normalize(d.xy + 1e-3), 0.) * 1.5, clamp(tip + .45 * kStar * step(.3, length(d.xy)), 0., 1.));
  vec2 ec = sf - vec2(sf.x < 0. ? -.345 : .345, .07); float lidded = d.z > 0. ? 1. - smoothstep(.2, .42, length(ec)) : 0.;
  flow = mix(flow, vec3(normalize(ec + 1e-3), 0.), lidded);
  G = normalize(flow - N * dot(flow, N) + 1e-4); float guard = step(.87, root.w);
  float free = smoothstep(1., 2., m); calmFace = smoothstep(.75, 1.7, m); // beside the face a hand hardly moves it, or it would lie over an eye
  W = tuft * tufts * mix(.55, 1., free) + mix(.16, 1., free) * texture2D(net, vec2(atan(d.x, d.z) / 6.2831853 + .5, 1. - acos(clamp(d.y, -1., 1.)) / 3.14159265)).xyz; if (touch.w > .01) { vec3 off = P - touch.xyz; float by = smoothstep(.66, .08, length(off)) * min(1., touch.w) * mix(.12, 1., free); W += off / (length(off) + .06) * by * 1.9; lain = by; } W -= N * min(0., dot(W, N));
  float worn = 0.; if (pCraters > .01 && d.z > 0.) { ${CRATERS.map(([x, y, q]) => `worn = max(worn, 1. - smoothstep(${(q * 0.75).toFixed(3)}, ${(q * 1.15).toFixed(3)}, length(d.xy * 2. / (1. + d.z) - vec2(${x.toFixed(3)}, ${y.toFixed(3)}))));`).join(' ')} }
  L = furLong * mix(1., .34, worn * pCraters) * mix(.72, 1.28, rnd) * mix(.5, 1., smoothstep(.8, 1.7, m)) * (d.z > 0. ? mix(.5, 1., smoothstep(.06, .2, length(max(abs(sf - vec2(f_mx, f_my)) - vec2(f_mW, .02), 0.)))) : 1.) * mix(.3, 1., smoothstep(-foot, -foot + .34, P.y)) * mix(1., .72, kCrescent); curl = curlWide > .2 ? 11. * (noise(d * 4.2 + 5.) + noise(d * 4.2 + 41.)) + (root.w - .5) * .5 : root.w * 40.;
  L *= mix(mix(.62, .9, fract(root.w * 31.3)), 1.14, guard); W += (vec3(fract(root.w * 13.7), fract(root.w * 23.9), fract(root.w * 47.1)) - .5) * mix(.75, .35, guard) * mix(.4, 1., free);
  wound = curlWide * L * mix(.2, 1., free);
  vec3 p = stand(spine(h)), q = stand(spine(h + .06)); vec3 t = normalize(q - p);
  vec4 mv = modelViewMatrix * vec4(p, 1.); vec3 tv = normalize((modelViewMatrix * vec4(t, 0.)).xyz), side = normalize(cross(tv, normalize(-mv.xyz)) + 1e-5);
  float size = length(modelViewMatrix[0].xyz);
  mv.xyz += side * position.x * furWide * size * mix(.86, 1.3, guard) * (1. - pow(h, 1.7) * .9);
  vec3 seen = normalize(normalMatrix * N);
  vM = mv.xyz; vR = root.w; vD = d; vP = P; vRay = tip; vS = h; vU = position.x; vT = tv; vN = normalize(seen + tv * .28);
  gl_Position = seen.z < -.45 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
}`;

/** Trinkets: shapes sewn in sewing.ts and covered with the same wool. `tint.a`: 0 smooth, up to 1 fluffy, -1 dark glass, over 1.5 dyed like the scarf. */
/** Cotton is lumpy. The same lumps for the thing and for what grows on it. */
const LUMPS = `${NOISE.slice(0, NOISE.indexOf('/** 1 where v'))} uniform float cotton; vec3 lump(vec3 p, vec3 n) { return p + n * cotton * ((noise(p * 4.3 + 2.) - .5) * .17 + (noise(p * 10. + 5.) - .5) * .07); }`;
/** A hair of a hat or a cloud. It leans with its neighbours and hangs a little; cotton winds round itself. */
export const PILE_VERTEX = `${LUMPS} attribute vec4 root, tint; attribute vec3 way; uniform float pileLong, pileWide; varying vec3 vT, vM, vN, vC; varying float vU, vR, vS;
void main() {
  float h = position.y, seed = root.w; vec3 N = normalize(way), P = lump(root.xyz, N);
  vec3 tuft = vec3(noise(P * 11. + 1.), noise(P * 11. + 31.), noise(P * 11. + 57.)) - .5, own = vec3(fract(seed * 13.7), fract(seed * 23.9), fract(seed * 47.1)) - .5;
  vec3 lean = mix(tuft * 1.7 + vec3(0., -.35, 0.), tuft * .8, cotton) + own * mix(.8, 1.5, cotton); lean -= N * dot(lean, N);
  float L = pileLong * mix(.2, 1., smoothstep(.3, 1., tint.a)) * mix(.65, 1.25, fract(seed * 31.3));
  vec3 a = normalize(cross(N, vec3(.3, .8, .52))), b = cross(N, a); float turn0 = noise(P * 7.) * 12. + seed * 5.;
#define AT(k) (P + N * (k) * L * mix(.75, .5, cotton) + lean * (k) * (k) * L + (a * sin((k) * 7.5 + turn0) + b * cos((k) * 7.5 + turn0)) * cotton * .3 * L * (k))
  vec3 p = AT(h), q = AT(h + .08); vec4 mv = modelViewMatrix * vec4(p, 1.); vec3 tv = normalize((modelViewMatrix * vec4(q - p, 0.)).xyz), side = normalize(cross(tv, normalize(-mv.xyz)) + 1e-5);
  mv.xyz += side * position.x * pileWide * length(modelViewMatrix[0].xyz) * (1. - pow(h, 1.7) * .88);
  vec3 seen = normalize(normalMatrix * N); vT = tv; vM = mv.xyz; vN = normalize(seen + tv * .25); vC = tint.rgb; vU = position.x; vR = seed; vS = h;
  gl_Position = seen.z < -.45 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
}`;
export const PILE_FRAGMENT = `precision highp float; ${NOISE} ${LIGHT} uniform float cotton; varying vec3 vT, vN, vC; varying float vU, vR, vS;
void main() {
  if (exposing > .5 && fract(vR * 917.3 + turnNo * .618034) < mix(smoothstep(.4, 1., vS) * .8, .25 + .65 * vS, cotton)) discard; // cotton is more air than thread
  vec3 n = normalize(vN), T = normalize(vT), base = vC * mix(1., .93, cotton); float t = dot(T, beam), sh = reach(mix(13., 5., cotton));
  vec3 a = mix(base * mix(base, vec3(.93, .93, .99), cotton), base, smoothstep(0., .6, vS)) * mix(1. - .1 * (1. - cotton), 1. + .05 * (1. - cotton), fract(vR * 57.3));
  vec3 c = lin(a) * light(n, mix(.45, 1., cotton), mix(mix(.3, .75, cotton), 1., vS)) * mix(.5 + .5 * sqrt(max(0., 1. - t * t)), 1., cotton * .8) * mix(1.25, 1.12, cotton);
  if (exposing < 1.5) { float two = dot(normalize(T + n * .2), normalize(beam + vec3(0., 0., 1.))); c += (exposing > .5 ? 2. : 1.) * SUN * sh * clamp(dot(n, beam) + .3, 0., 1.) * vS * lin(a) * pow(max(0., 1. - two * two), 10.) * mix(.22, .05, cotton); }
  c += mix(lin(a), vec3(.55, .5, .9), .3) * pow(1. - clamp(n.z, 0., 1.), 2.2) * .32 * vS;
  gl_FragColor = vec4(c, 1.);
}`;
export const THING_VERTEX = `${LUMPS} uniform float under; varying vec3 vM; uniform float exposing, turnNo; attribute vec4 tint; varying vec4 vT; ${PASS}
void main() {
  float fur = tint.a > 1.5 ? tint.a - 1. : max(tint.a, 0.); vS = exposing > .5 && gl_InstanceID > 0 ? (float(gl_InstanceID) - fract(turnNo * .618034)) / max(layers - 1., 1.) : float(gl_InstanceID) / max(layers - 1., 1.);
  vec3 p = lump(position, normal * step(.3, tint.a)) + normal * vS * mix(.05, .02, under) * fur; vD = position; vT = tint; vRay = 0.; vP = p;
  vN = normalize(normalMatrix * normal); vM = (modelViewMatrix * vec4(p, 1.)).xyz; gl_Position = projectionMatrix * vec4(vM, 1.);
}`;
export const THING_FRAGMENT = `precision highp float; ${NOISE} ${LIGHT} varying vec4 vT; ${PASS} uniform vec3 yarn;
void main() {
  float fur = vT.a > 1.5 ? vT.a - 1. : vT.a; vec3 tint = vT.a > 1.5 ? yarn * vT.rgb : vT.rgb, n = normalize(vN);
  bool knitted = vT.a > 1.5; if (vS > 0. && (fur < .05 || (knitted ? noise(vD * 190.) * .9 : fibres(vD * .92, length(fwidth(vD)) * 52.)) < .34 + vS * .5)) discard;
  vec3 c = plush(tint, tint * vec3(.68, .58, .78), n, vS, noise(vD * 14.), step(.05, fur));
  if (knitted) { vec2 k = vec2(vD.x * 19., vD.y * 30.); float leg = abs(fract(k.x) - .5) * 2., row = abs(fract(k.y + leg * .9) - .5) * 2.; c *= mix(.5, 1.08, smoothstep(0., .62, 1. - row)) * mix(.62, 1., smoothstep(0., .22, min(leg, 1. - leg))); }
  if (vT.a < -.5) c = mix(lin(tint), vec3(.3, .33, .85), smoothstep(0., .06, sin((vD.x + vD.y * .55) * 11.) - .72) * .55) + pow(1. - clamp(n.z, 0., 1.), 3.) * .25;
  gl_FragColor = vec4(c, 1.);
}`;
