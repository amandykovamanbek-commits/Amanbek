// Procedural fighter materials: skin with hair/beard/brows/damage, fight shorts, MMA gloves, eyes.
// All masks are evaluated on the bind-pose position (pre-morph, pre-skinning), so they stick to the body.
import * as THREE from 'three';

const v3 = a => `vec3(${a.map(x => (+x).toFixed(5)).join(',')})`;

function defines(ex) {
  const e = ex.eyes.find(e => e.side === 'l');
  const f = ex.face, lm = ex.landmarks;
  return `
#define DQ_S ${ex.dq.s.toFixed(6)}
#define DQ_O ${v3(ex.dq.o)}
#define BIND(p) ((p) * DQ_S + DQ_O)
#define EYE_C ${v3(e.center)}
#define EYE_R ${e.radius.toFixed(5)}
#define MOUTH ${v3(f.mouth)}
#define CHIN ${v3(f.chin)}
#define NIPPLE ${v3(f.nipple)}
#define NAVEL ${v3(f.navel)}
#define WAIST_Y ${ex.waistY.toFixed(5)}
#define HEM_Y ${ex.hemY.toFixed(5)}
#define WRIST ${v3(lm.hand_l)}
#define ELBOW ${v3(lm.lowerarm_l)}
`;
}

const NOISE = `
float cgHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float cgNoise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cgHash(i), cgHash(i + vec3(1,0,0)), f.x), mix(cgHash(i + vec3(0,1,0)), cgHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(cgHash(i + vec3(0,0,1)), cgHash(i + vec3(1,0,1)), f.x), mix(cgHash(i + vec3(0,1,1)), cgHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
`;

const MASKS = `
float hairMask(vec3 p) {
  if (p.y < 1.585) return 0.0;
  float ax = abs(p.x);
  float z = p.z;
  float hl = 1.615 + 0.09 * smoothstep(-0.03, 0.05, z) + 0.05 * smoothstep(0.08, 0.135, z);
  hl += 0.008 * smoothstep(0.035, 0.06, ax) * smoothstep(0.09, 0.13, z);
  float m = smoothstep(hl - 0.002, hl + 0.008, p.y);
  float sb = smoothstep(0.058, 0.064, ax) * smoothstep(0.066, 0.072, z) * (1.0 - smoothstep(0.092, 0.1, z)) * smoothstep(1.652, 1.662, p.y);
  m = max(m, sb);
  float ear = smoothstep(0.066, 0.072, ax) * (1.0 - smoothstep(1.700, 1.712, p.y)) * smoothstep(1.62, 1.63, p.y)
            * smoothstep(0.0, 0.012, z) * (1.0 - smoothstep(0.078, 0.09, z));
  return m * (1.0 - ear);
}
float lipMask(vec3 p) {
  vec2 d = vec2(p.x / 0.025, (p.y - MOUTH.y) / 0.0088);
  return (1.0 - smoothstep(0.75, 1.0, length(d))) * smoothstep(MOUTH.z - 0.03, MOUTH.z - 0.015, p.z);
}
float beardMask(vec3 p) {
  float ax = abs(p.x);
  if (p.y > 1.70 || p.y < 1.53 || p.z < 0.02) return 0.0;
  float ub = 1.624 + 0.028 * smoothstep(0.03, 0.062, ax);
  float m = 1.0 - smoothstep(ub - 0.012, ub + 0.002, p.y);
  m *= smoothstep(1.538, 1.552, p.y);
  m *= smoothstep(0.03, 0.055, p.z);
  m *= 1.0 - lipMask(p);
  return m;
}
float browMask(vec3 p) {
  float dx = abs(p.x) - 0.032;
  float yb = EYE_C.y + 0.024 - 9.0 * dx * dx + 0.002 * sign(-dx) * step(0.0, -dx);
  float th = mix(0.0036, 0.0019, smoothstep(-0.018, 0.022, dx));
  float m = 1.0 - smoothstep(th * 0.7, th, abs(p.y - yb));
  m *= 1.0 - smoothstep(0.019, 0.024, abs(dx + 0.001));
  return m * smoothstep(0.12, 0.13, p.z);
}
float eyeBruise(vec3 p, float s) {
  vec3 c = vec3(EYE_C.x * s + 0.006 * s, EYE_C.y - 0.007, EYE_C.z);
  vec3 d = (p - c) * vec3(1.0, 1.25, 1.6);
  return (1.0 - smoothstep(0.008, 0.026, length(d))) * smoothstep(0.08, 0.11, p.z);
}
`;

// ------------------------------------------------------------------ skin
export function makeSkinMaterial(ex, look) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(look.skin), roughness: 0.52, metalness: 0,
    sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ff9f8a'),
    clearcoat: 0.06, clearcoatRoughness: 0.45, specularIntensity: 0.55,
  });
  const u = {
    uHair: {value: new THREE.Color(look.hair)},
    uHairStyle: {value: look.hairStyle},
    uBeard: {value: look.beard},
    uDmg: {value: new THREE.Vector4(0, 0, 0, 0)}, // bruise L, bruise R, cut, body
    uSweat: {value: 0},
    uFlush: {value: 0},
  };
  mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    const head = defines(ex) + `
uniform vec3 uHair; uniform float uHairStyle; uniform float uBeard; uniform vec4 uDmg; uniform float uSweat; uniform float uFlush;
varying vec3 vBP;
` + NOISE + MASKS;
    sh.vertexShader = head + sh.vertexShader.replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
  vBP = BIND(position);
  {
    vec3 bp = vBP;
    float hm = hairMask(bp) * step(0.5, uHairStyle);
    float bm = beardMask(bp) * step(1.5, uBeard);
    float tuft = 0.75 + 0.5 * cgNoise(bp * 140.0);
    float disp = hm * (uHairStyle > 1.5 ? 0.0085 * tuft : 0.0012) + bm * 0.0045 * tuft;
    disp += (eyeBruise(bp, 1.0) * uDmg.x + eyeBruise(bp, -1.0) * uDmg.y) * 0.0035;
    transformed += normalize(normal) * disp / DQ_S;
  }`);
    sh.fragmentShader = head + `
vec3 cgPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz));
  vec3 vSigmaY = normalize(dFdy(surf_pos.xyz));
  vec3 vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN);
  vec3 R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 p = vBP;
  float aaHi = clamp(1.6 - length(fwidth(p)) * 900.0, 0.0, 1.0);
  float aaMid = clamp(1.6 - length(fwidth(p)) * 250.0, 0.0, 1.0);
  float nStrand = mix(0.5, cgNoise(p * vec3(1500.0, 1500.0, 220.0)), aaHi);
  float nDot = mix(0.5, cgNoise(p * 2400.0), aaHi);
  float nMott = cgNoise(p * 45.0) * 0.6 + cgNoise(p * 160.0) * 0.4;
  vec3 col = diffuseColor.rgb;
  col *= 0.93 + 0.14 * nMott;
  // warm tones: ears, nose, cheeks, knuckles; slight redness with exertion
  float warm = smoothstep(0.065, 0.085, abs(p.x)) * step(1.62, p.y) * step(p.y, 1.71);
  warm += (1.0 - smoothstep(0.0, 0.03, length((p - vec3(0.0, 1.652, 0.18)) * vec3(1.0, 1.0, 2.0))));
  warm += (1.0 - smoothstep(0.0, 0.03, length(vec3(abs(p.x) - 0.05, p.y - 1.655, (p.z - 0.14) * 1.5)))) * 0.6;
  col = mix(col, col * vec3(1.08, 0.86, 0.82), clamp(warm, 0.0, 1.0) * 0.45 + uFlush * 0.25);
  // lips, areola, navel
  col = mix(col, col * vec3(0.80, 0.52, 0.52), lipMask(p) * 0.8);
  float ar = 1.0 - smoothstep(0.008, 0.013, length(vec3(abs(p.x) - NIPPLE.x, p.y - NIPPLE.y, 0.0)));
  ar *= smoothstep(NIPPLE.z - 0.04, NIPPLE.z - 0.02, p.z);
  col = mix(col, col * vec3(0.62, 0.45, 0.40), ar * 0.75);
  float nv = 1.0 - smoothstep(0.003, 0.008, length((p - NAVEL) * vec3(1.0, 0.8, 0.0)));
  col = mix(col, col * 0.55, nv * step(NAVEL.z - 0.03, p.z));
  // hair
  float hm = hairMask(p) * step(0.5, uHairStyle);
  float hAmt = uHairStyle > 1.5 ? hm * (0.88 + 0.12 * nStrand) : hm * (0.45 + 0.35 * smoothstep(0.2, 0.8, nDot));
  vec3 hairCol = uHair * (0.45 + 1.0 * nStrand);
  col = mix(col, hairCol, hAmt);
  // beard / stubble
  float bm = beardMask(p) * step(0.5, uBeard);
  float nB = mix(0.5, cgNoise(p * vec3(1800.0, 700.0, 1800.0)), aaHi);
  float bEdge = smoothstep(0.15, 0.85, bm + (nB - 0.5) * 0.5);
  float bAmt = uBeard > 1.5 ? bEdge * (0.7 + 0.3 * nB) : bm * 0.55 * smoothstep(0.25, 0.85, nDot);
  col = mix(col, uHair * (0.45 + 0.9 * nB), bAmt);
  // brows
  float brw = browMask(p);
  col = mix(col, uHair * 0.75, brw * (0.72 + 0.28 * nStrand));
  // damage: bruised eyes, cut + blood, red ribs
  float bruise = max(eyeBruise(p, 1.0) * uDmg.x, eyeBruise(p, -1.0) * uDmg.y);
  col = mix(col, col * vec3(0.62, 0.32, 0.42), clamp(bruise, 0.0, 1.0) * 0.85);
  float cheek = (1.0 - smoothstep(0.01, 0.03, length(vec3(abs(p.x) - 0.045, p.y - 1.665, (p.z - 0.13) * 1.4))));
  col = mix(col, col * vec3(1.05, 0.62, 0.6), cheek * clamp(max(uDmg.x, uDmg.y) * 0.8, 0.0, 1.0) * 0.6);
  float cut = 0.0;
  if (uDmg.z > 0.01) {
    vec2 cd = vec2((p.x - 0.036) / 0.011, (p.y - 1.719 - (p.x - 0.036) * 0.3) / 0.0011);
    cut = (1.0 - smoothstep(0.55, 1.0, length(cd))) * step(0.11, p.z);
    float wob = (cgNoise(vec3(p.y * 70.0, 3.1, 0.0)) - 0.5) * 0.008;
    float len = uDmg.z * 0.09;
    float tr = (1.0 - smoothstep(0.0012, 0.0026 + 0.002 * uDmg.z, abs(p.x - 0.041 - wob)))
             * smoothstep(1.719 - len, 1.719 - len + 0.01, p.y) * step(p.y, 1.72) * step(0.115, p.z);
    cut = max(cut, tr * smoothstep(0.15, 0.4, uDmg.z));
    col = mix(col, vec3(0.32, 0.015, 0.02), cut * min(1.0, uDmg.z * 2.5));
  }
  float rib = 1.0 - smoothstep(0.02, 0.075, length(vec3(abs(p.x) - 0.11, (p.y - 1.17) * 0.8, (p.z - 0.07) * 0.6)));
  col = mix(col, col * vec3(1.0, 0.55, 0.52), rib * uDmg.w * 0.55);
  diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.33, uSweat * (1.0 - hAmt));
  roughnessFactor = mix(roughnessFactor, 0.78, max(hAmt, bAmt));
  roughnessFactor = mix(roughnessFactor, 0.2, cut);
  roughnessFactor = mix(roughnessFactor, 0.4, lipMask(p) * 0.5);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float bh = hAmt * nStrand + bAmt * nB * 1.4 + nMott * 0.18 * aaMid + brw * nStrand * 0.4;
    bh += mix(0.5, cgNoise(p * 700.0), aaHi) * 0.08 * (1.0 - hAmt);
    normal = cgPerturb(-vViewPosition, normal, vec2(dFdx(bh), dFdy(bh)) * 0.9, faceDirection);
  }`);
  };
  mat.customProgramCacheKey = () => 'cg-skin';
  return mat;
}

// ------------------------------------------------------------------ shorts
export function makeShortsMaterial(ex, look) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.66, metalness: 0, side: THREE.DoubleSide,
    sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xdddddd),
  });
  const u = {uC1: {value: new THREE.Color(look.shorts)}, uC2: {value: new THREE.Color(look.shorts2)}};
  mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    const head = defines(ex) + `uniform vec3 uC1; uniform vec3 uC2; varying vec3 vBP; varying vec3 vBN;\n` + NOISE;
    sh.vertexShader = head + sh.vertexShader.replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\n vBP = BIND(position); vBN = normalize(normal);');
    sh.fragmentShader = head + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  vec3 p = vBP;
  float side = sign(p.x);
  float outerN = smoothstep(0.25, 0.5, vBN.x * side);
  float zc = 0.012 + 0.02 * smoothstep(1.0, 0.85, p.y);
  float band = 1.0 - smoothstep(0.024, 0.028, abs(p.z - zc));
  float wb = smoothstep(WAIST_Y - 0.048, WAIST_Y - 0.043, p.y);
  float hem = 1.0 - smoothstep(HEM_Y + 0.04, HEM_Y + 0.045, p.y);
  float stripe = outerN * band * step(0.09, abs(p.x)) * (1.0 - wb);
  vec3 col = uC1;
  col = mix(col, uC2, hem * 0.92);
  col = mix(col, uC2, stripe);
  float pin = outerN * (1.0 - smoothstep(0.003, 0.0045, abs(abs(p.z - zc) - 0.033))) * step(0.09, abs(p.x)) * (1.0 - wb) * (1.0 - hem);
  col = mix(col, mix(uC2, vec3(1.0), 0.5), pin);
  col = mix(col, uC1 * 0.3, wb);
  col = mix(col, uC2, wb * (1.0 - smoothstep(0.002, 0.004, abs(p.y - (WAIST_Y - 0.022)))) * 0.9);
  float weave = mix(0.5, cgNoise(p * vec3(900.0, 2600.0, 900.0)), clamp(1.6 - length(fwidth(p)) * 900.0, 0.0, 1.0));
  col *= 0.97 + 0.05 * weave;
  diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float rib = wb * (0.5 + 0.5 * sin(p.y * 1400.0)) * 0.3;
    float f = (cgNoise(p * 60.0) * 0.6 + cgNoise(p * 160.0) * 0.4) * 0.12 + rib * 0.5;
    vec3 sx = normalize(dFdx(-vViewPosition)), sy = normalize(dFdy(-vViewPosition));
    vec3 R1 = cross(sy, normal), R2 = cross(normal, sx);
    float det = dot(sx, R1) * faceDirection;
    vec3 g = sign(det) * (dFdx(f) * R1 + dFdy(f) * R2);
    normal = normalize(abs(det) * normal - g);
  }`);
  };
  mat.customProgramCacheKey = () => 'cg-shorts';
  return mat;
}

// ------------------------------------------------------------------ gloves
export function makeGloveMaterial(ex, look) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.38, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.32,
    sheen: 0.4, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xffffff),
  });
  const u = {uBase: {value: new THREE.Color(look.glove || '#151517')}, uCuff: {value: new THREE.Color(look.cuff)}};
  mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    const head = defines(ex) + `uniform vec3 uBase; uniform vec3 uCuff; varying vec3 vBP;\n` + NOISE;
    sh.vertexShader = head + sh.vertexShader.replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\n vBP = BIND(position);');
    sh.fragmentShader = head + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  vec3 p = vBP;
  float s = sign(p.x);
  vec3 wr = vec3(WRIST.x * s, WRIST.y, WRIST.z), el = vec3(ELBOW.x * s, ELBOW.y, ELBOW.z);
  vec3 ax = normalize(wr - el);
  float t = dot(p - wr, ax);
  float strap = smoothstep(-0.072, -0.066, t) * (1.0 - smoothstep(-0.018, -0.012, t));
  vec3 col = mix(uBase, uCuff, strap);
  float line = (1.0 - smoothstep(0.0012, 0.0024, abs(t + 0.042))) * strap;
  col = mix(col, vec3(0.92), line * 0.85);
  float edge = (1.0 - smoothstep(0.0, 0.004, abs(t + 0.069))) + (1.0 - smoothstep(0.0, 0.004, abs(t + 0.015)));
  col *= 1.0 - 0.45 * clamp(edge, 0.0, 1.0);
  col *= 0.94 + 0.1 * cgNoise(p * 300.0);
  diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float f = cgNoise(p * 420.0) * 0.12 + (1.0 - smoothstep(0.0, 0.003, abs(t + 0.069))) * 0.5 + (1.0 - smoothstep(0.0, 0.003, abs(t + 0.015))) * 0.5;
    vec3 sx = normalize(dFdx(-vViewPosition)), sy = normalize(dFdy(-vViewPosition));
    vec3 R1 = cross(sy, normal), R2 = cross(normal, sx);
    float det = dot(sx, R1) * faceDirection;
    vec3 g = sign(det) * (dFdx(f) * R1 + dFdy(f) * R2);
    normal = normalize(abs(det) * normal - g);
  }`);
  };
  mat.customProgramCacheKey = () => 'cg-glove';
  return mat;
}

// ------------------------------------------------------------------ eyes
const eyeTexCache = new Map();
function eyeTexture(irisHex) {
  if (eyeTexCache.has(irisHex)) return eyeTexCache.get(irisHex);
  const W = 64, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const iris = new THREE.Color(irisHex);
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const fib = new Float32Array(W); for (let x = 0; x < W; x++) fib[x] = rand();
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    for (let x = 0; x < W; x++) {
      let r, gg, b;
      if (v < 0.05) { r = gg = b = 0.015; }
      else if (v < 0.165) {
        const k = (v - 0.05) / 0.115;
        const f = 0.65 + 0.55 * fib[x] * (0.6 + 0.4 * Math.sin(k * 9 + fib[(x + 7) % W] * 6));
        const ring = k > 0.85 ? 0.45 : 1;
        const inner = k < 0.25 ? 1.35 : 1;
        r = iris.r * f * ring * inner; gg = iris.g * f * ring * inner; b = iris.b * f * ring * inner;
      } else {
        const k = Math.min(1, (v - 0.165) / 0.25);
        const vein = (rand() < 0.02 && v > 0.25) ? 0.25 : 0;
        r = 0.93 - 0.05 * k + vein * 0.1; gg = 0.9 - 0.12 * k - vein; b = 0.88 - 0.12 * k - vein;
      }
      const i = (y * W + x) * 4;
      img.data[i] = Math.min(255, r * 255); img.data[i + 1] = Math.min(255, gg * 255); img.data[i + 2] = Math.min(255, b * 255); img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.flipY = false;
  eyeTexCache.set(irisHex, t);
  return t;
}

export function makeEyeMaterial(look) {
  return new THREE.MeshPhysicalMaterial({map: eyeTexture(look.eyes), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03});
}
