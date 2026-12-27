/** The programs that draw the scene. Pictures hold colour, direction and depth, and the light is worked out here. */

export const MAX_LIGHTS = 16;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
precision highp int;
const float SC = 101.8234, RAISE = .363, TILE = ${(10 / 29.4).toFixed(8)}, NEAR = 25., FAR = 35.5;
const vec3 R = vec3(.70710678, -.70710678, 0.), F = vec3(-.61237244, -.61237244, -.5), U = vec3(-.35355339, -.35355339, .8660254);
const ivec2 SIZE = ivec2(960, 600);
`;

export const FULL_SCREEN = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;

/** Copies the field's own pictures into the working layers. */
export const FIELD = `${HEAD}
uniform sampler2D uColour, uNormal, uDepth, uMaterial;
layout(location=0) out vec4 oColour; layout(location=1) out vec4 oNormal; layout(location=2) out vec4 oDepth; layout(location=3) out vec4 oMaterial;
void main() {
  ivec2 p = ivec2(gl_FragCoord.x, 600. - gl_FragCoord.y);
  vec3 d = texelFetch(uDepth, p, 0).rgb;
  oColour = vec4(texelFetch(uColour, p, 0).rgb, 0.);
  oNormal = vec4(texelFetch(uNormal, p, 0).rgb, 0.);
  oDepth = vec4(d, 1.);
  oMaterial = vec4(texelFetch(uMaterial, p, 0).rgb, 1.);
  gl_FragDepth = (floor(d.r * 255. + .5) * 256. + floor(d.g * 255. + .5)) / 65535.;
}`;

/** Places one mech: a rectangle of its sheet, at a whole pixel. */
export const MECH_VERTEX = `#version 300 es
uniform ivec4 uRect;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 at = vec2(uRect.xy) + corner * vec2(uRect.zw);
  gl_Position = vec4(at.x / 480. - 1., 1. - at.y / 300., 0., 1.);
}`;

const MECH_READ = `
uniform sampler2D uColour, uNormal, uDepth, uMaterial;
uniform ivec4 uRect; uniform ivec2 uCell; uniform float uAt; uniform int uUnit, uBurnt; uniform float uFlash;
ivec2 texel() { return uCell + ivec2(gl_FragCoord.x, 600. - gl_FragCoord.y) - uRect.xy; }
float far(ivec2 q) { return (uAt + (texelFetch(uDepth, q, 0).r - .5) * 2.6 - NEAR) / (FAR - NEAR); }
`;

export const MECH = `${HEAD}${MECH_READ}
layout(location=0) out vec4 oColour; layout(location=1) out vec4 oNormal; layout(location=2) out vec4 oDepth; layout(location=3) out vec4 oMaterial;
void main() {
  ivec2 q = texel();
  vec3 m = texelFetch(uMaterial, q, 0).rgb;
  int code = int(m.r * 255. + .5);
  if (code == 0) discard;
  int part = (code - 8) / 2;
  bool burnt = part > 0 && ((uBurnt >> part) & 1) == 1;
  vec3 c = texelFetch(uColour, q, 0).rgb;
  float d = far(q);
  oColour = vec4(mix(burnt ? c * .38 : c, vec3(1), uFlash), float(uUnit) / 255.);
  oNormal = vec4(texelFetch(uNormal, q, 0).rg, 1., 0.);
  float whole = floor(d * 65535. + .5);
  oDepth = vec4(floor(whole / 256.) / 255., mod(whole, 256.) / 255., texelFetch(uDepth, q, 0).g, 1.);
  oMaterial = vec4((((code & 1) == 1 && !burnt) ? 5. : 4.) / 255., burnt ? 0. : m.g, m.b, 1.);
  gl_FragDepth = d;
}`;

/** Marks where a mech stands behind something, so that it can still be seen. */
export const HIDDEN = `${HEAD}${MECH_READ}
uniform sampler2D uFront, uOwner;
out vec4 o;
void main() {
  ivec2 q = texel(), p = ivec2(gl_FragCoord.xy);
  if (int(texelFetch(uMaterial, q, 0).r * 255. + .5) == 0) discard;
  vec2 front = texelFetch(uFront, p, 0).rg;
  bool covered = (floor(front.r * 255. + .5) * 256. + floor(front.g * 255. + .5)) / 65535. < far(q) - .004;
  if (!covered || texelFetch(uOwner, p, 0).a > 0.) discard;
  o = vec4(float(uUnit) / 255., 0., 0., 1.);
}`;

const LAYERS = `
uniform sampler2D uColour, uNormal, uDepth, uMaterial;
uniform int uNight, uTurn; uniform vec2 uTiles;
ivec2 here() { return ivec2(gl_FragCoord.xy); }
float depthAt(ivec2 p) { vec2 d = texelFetch(uDepth, p, 0).rg; return NEAR + (FAR - NEAR) * (floor(d.r * 255. + .5) * 256. + floor(d.g * 255. + .5)) / 65535.; }
vec3 spot(ivec2 p, float t) { return R * ((float(p.x) + .5 - 480.) / SC) + U * ((float(p.y) + .5 - 300.) / SC + RAISE) + F * (t - 30.); }
/* Across, up and away, for a spot in the view. */
vec3 onScreen(vec3 s) { return vec3(dot(s, R) * SC + 480., (dot(s, U) - RAISE) * SC + 300., dot(s, F) + 30.); }
vec2 world(vec2 v) { for (int i = 0; i < uTurn; i++) v = vec2(-v.y, v.x); return v; }
bool outside(ivec2 p) { return p.x < 0 || p.y < 0 || p.x >= SIZE.x || p.y >= SIZE.y; }
`;

export const LIGHT = `${HEAD}${LAYERS}
uniform sampler2D uTops;
uniform int uLights; uniform vec3 uSpot[${MAX_LIGHTS}], uShine[${MAX_LIGHTS}]; uniform float uReach[${MAX_LIGHTS}];
out vec4 o;
/* Houses, walls and ledges, from a map of how high everything is. Fades over a pixel or two, never in speckles. */
float past(vec3 from, vec3 to, int steps) {
  float lit = 1.;
  for (int i = 1; i < steps; i++) {
    vec3 s = mix(from, to, float(i) / float(steps));
    float top = texture(uTops, world(s.xy) / (uTiles * TILE) + .5).r * 2.55;
    lit = min(lit, 1. - smoothstep(0., .045, top - s.z));
    if (lit <= 0.) return 0.;
  }
  return lit;
}
/* Mechs, from the picture itself. A mech never shades itself, because its own shape already does that. */
float pastMechs(vec3 from, vec3 to, int steps, float owner) {
  vec3 a = onScreen(from), b = onScreen(to);
  for (int i = 1; i < steps; i++) {
    vec3 s = mix(a, b, float(i) / float(steps));
    ivec2 p = ivec2(s.xy);
    if (outside(p)) break;
    float unit = texelFetch(uColour, p, 0).a;
    if (unit == 0. || abs(unit - owner) < .001) continue;
    float behind = s.z - depthAt(p);
    if (behind > .02 && behind < .5) return 0.;
  }
  return 1.;
}
float steps(float x, bool hard) { return hard ? floor(x * 6. + .5) / 6. : x; }
void main() {
  ivec2 p = here();
  vec4 paint = texelFetch(uColour, p, 0);
  vec3 m = texelFetch(uMaterial, p, 0).rgb, nk = texelFetch(uNormal, p, 0).rgb;
  int kind = int(m.r * 255. + .5);
  if (kind == 0) { o = vec4(0, 0, 0, 1); return; }
  bool mech = kind >= 4, metal = kind == 5 || kind == 2;
  vec3 c = paint.rgb * paint.rgb;
  vec2 nn = nk.rg * 2. - 1.;
  vec3 n = vec3(nn, sqrt(max(0., 1. - dot(nn, nn))));
  float ao = texelFetch(uDepth, p, 0).b;
  vec3 s = spot(p, depthAt(p)), from = s + n * .03;
  vec3 sun = normalize(vec3(.75, -.62, .52));
  vec3 sunlight = uNight == 1 ? vec3(.10, .17, .34) : vec3(2.5, 1.6, .92), sky = uNight == 1 ? vec3(.115, .155, .33) : vec3(.34, .43, .76);
  if (mech) sky *= uNight == 1 ? 1.9 : 1.4;
  float key = mech ? max(0., dot(n, sun)) : nk.b;
  if (key > .01) {
    if (mech) key *= past(from, from + sun * 2.6, 26);
    if (key > .01) key *= pastMechs(from, from + sun * 2.2, 44, paint.a);
  }
  vec3 light = sunlight * steps(key, mech) + sky * ao, glint = vec3(0), bounce = reflect(F, n);
  if (metal) glint += sunlight * .35 * pow(max(dot(bounce, sun), 0.), 10.) * key;
  for (int i = 0; i < uLights; i++) {
    vec3 d = uSpot[i] - s;
    float far = length(d);
    if (far > uReach[i]) continue;
    d /= far;
    float face = dot(n, d);
    if (face <= 0.) continue;
    float a = 1. - far / uReach[i];
    a *= a * face * 1.7;
    if (a * max(uShine[i].r, max(uShine[i].g, uShine[i].b)) < .012) continue;
    a *= past(from, uSpot[i], 18);
    if (a > .003) a *= pastMechs(from, uSpot[i], 22, paint.a);
    light += uShine[i] * steps(a, mech);
    if (metal) glint += uShine[i] * pow(max(dot(bounce, d), 0.), 8.) * a * .3;
  }
  vec3 glow = c * m.g * (uNight == 1 ? 2.3 : 1.5);
  c = c * light + glint + glow;
  if (m.b < .1) c = c * .10 + vec3(.018, .016, .036);
  else if (m.b < .28) c = c * .38 + vec3(.008, .008, .018);
  else if (m.b < .4) c = c * .42 + vec3(.008, .008, .018);
  else if (m.b > .7) c = c * 1.25 + sunlight * .02 * key + sky * .035;
  o = vec4(sqrt(clamp(c / 4., 0., 1.)), 1.);
}`;

export const COMPOSE = `${HEAD}${LAYERS}
uniform sampler2D uLit, uHidden, uMarks;
uniform float uTime; uniform int uChosen, uTarget, uFoes; uniform vec3 uInks[8];
out vec4 o;
vec3 lit(ivec2 p) { vec3 c = texelFetch(uLit, p, 0).rgb; return c * c * 4.; }
int owner(ivec2 p) { return outside(p) ? 0 : int(texelFetch(uColour, p, 0).a * 255. + .5); }
void main() {
  ivec2 p = here();
  int kind = int(texelFetch(uMaterial, p, 0).r * 255. + .5);
  vec3 c;
  if (kind == 0) c = mix(vec3(.0055, .0085, .021), vec3(.012, .019, .044), float(p.y) / 600.);
  else {
    c = lit(p);
    vec3 s = spot(p, depthAt(p));
    vec2 g = world(s.xy) / TILE + uTiles * .5;
    if (kind == 3) {
      float wave = sin((s.x + s.y) * 17. + sin((s.x - s.y) * 3. + uTime * .8) * 2.2 + uTime * 1.3) * sin((s.x - s.y) * 4.3 - uTime * .6 + sin((s.x + s.y) * 5.) * 1.5);
      vec3 sky = uNight == 1 ? vec3(.022, .042, .095) : vec3(.42, .28, .30);
      c = c * .5 + sky * (.52 + .05 * smoothstep(.35, .75, wave));
      vec3 a = onScreen(s), b = onScreen(s + vec3(F.xy, -F.z) * 2.4), step = (b - a) / 100.;
      for (int i = 1; i < 100; i++) {
        vec3 q = a + step * float(i);
        ivec2 e = ivec2(q.x + wave * 1.5 * min(float(i) / 14., 1.), q.y);
        if (outside(e)) break;
        float behind = q.z - depthAt(e);
        if (behind > 0. && behind < .09) {
          int hit = int(texelFetch(uMaterial, e, 0).r * 255. + .5);
          vec2 up = texelFetch(uNormal, e, 0).rg * 2. - 1.;
          if (hit != 3 && hit != 0 && dot(up, up) > .1) { c = c * .25 + lit(e) * .72; break; }
        }
      }
    }
    /* Marks lie on the ground, under the mechs. */
    vec2 flatness = texelFetch(uNormal, p, 0).rg * 2. - 1.;
    if (kind < 4 && dot(flatness, flatness) < .02) {
      ivec2 cell = ivec2(floor(g));
      if (all(greaterThanEqual(cell, ivec2(0))) && all(lessThan(cell, ivec2(uTiles)))) {
        vec4 mark = texelFetch(uMarks, cell, 0);
        int ink = int(mark.r * 255. + .5), sides = int(mark.b * 255. + .5);
        if (ink > 0) {
          vec3 dye = uInks[ink];
          c = mix(c, dye * (.35 + dot(c, vec3(.4))), mark.g);
          vec2 f = fract(g);
          bool line = ((sides & 1) > 0 && f.x > .955) || ((sides & 2) > 0 && f.y > .955) || ((sides & 4) > 0 && f.x < .045) || ((sides & 8) > 0 && f.y < .045);
          if (line) c = dye * 1.5;
        }
      }
    }
  }
  int mine = owner(p);
  if (mine == 0 || kind < 4) {
    int behind = int(texelFetch(uHidden, p, 0).r * 255. + .5);
    if (behind > 0) {
      vec3 dye = ((uFoes >> behind) & 1) == 1 ? uInks[5] : uInks[6];
      bool rim = false;
      for (int i = 0; i < 4; i++) { ivec2 e = p + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0); if (int(texelFetch(uHidden, e, 0).r * 255. + .5) != behind && owner(e) != behind) rim = true; }
      c = rim ? dye * 1.1 : mix(c, dye * .5, .55);
    }
  }
  for (int i = 0; i < 4; i++) {
    int next = owner(p + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0));
    if (next == mine) continue;
    if (next > 0 && next == uTarget) c = uInks[4] * 1.8;
    else if (next > 0 && next == uChosen) c = vec3(2.6);
  }
  c = c * (1. + c * .1) / (1. + c * .62);
  o = vec4(sqrt(clamp(c, 0., 1.)), 1.);
}`;

/** Sparks, smoke, shells and beams, as plain square pixels. */
export const DOTS_VERTEX = `#version 300 es
layout(location=0) in vec3 aAt; layout(location=1) in vec4 aDye;
out vec4 vDye;
void main() { gl_Position = vec4((floor(aAt.x) + .5 * mod(aAt.z, 2.)) / 480. - 1., 1. - (floor(aAt.y) + .5 * mod(aAt.z, 2.)) / 300., 0., 1.); gl_PointSize = aAt.z; vDye = aDye; }`;
export const DOTS = `#version 300 es
precision mediump float;
in vec4 vDye; out vec4 o;
void main() { o = vec4(vDye.rgb * vDye.a, vDye.a); }`;

/** Puts the finished scene on the screen, enlarged by a whole number so that it stays sharp. */
export const SHOW = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uScene; uniform vec2 uFrom; uniform float uZoom; uniform float uTall;
out vec4 o;
void main() {
  ivec2 p = ivec2(floor((vec2(gl_FragCoord.x, uTall - gl_FragCoord.y)) / uZoom + uFrom));
  if (p.y >= 600) o = vec4(.074, .092, .145, 1.);
  else if (p.x < 0 || p.x >= 960 || p.y < 0) { float h = p.y < 0 ? 1. : 1. - float(p.y) / 600.; vec3 c = mix(vec3(.0055, .0085, .021), vec3(.012, .019, .044), h); o = vec4(sqrt(c), 1.); }
  else o = vec4(texelFetch(uScene, ivec2(p.x, 599 - p.y), 0).rgb, 1.);
}`;
