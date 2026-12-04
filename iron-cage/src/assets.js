import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {FIGHTER_GLB_B64, FIGHTER_DQ} from './generated/fighter.js';
import {ANIM_META, ANIM_B64} from './generated/anims.js';

function b64ToBuf(b64) {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}

function decodeAnims() {
  const buf = b64ToBuf(ANIM_B64);
  const fps = ANIM_META.fps;
  const clips = {};
  for (const c of ANIM_META.clips) {
    const tracks = c.tracks.map(([off, cnt]) => {
      const a = new Int16Array(buf, off, cnt * 4);
      const f = new Float32Array(cnt * 4);
      for (let i = 0; i < f.length; i++) f[i] = a[i] / 32767;
      return f;
    });
    const pa = new Int16Array(buf, c.pos, c.frames * 3);
    const pos = new Float32Array(c.frames * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = pa[i] / 10000;
    clips[c.name] = {
      name: c.name, frames: c.frames, dur: (c.frames - 1) / fps, tracks, pos,
      impact: c.impact != null ? c.impact / fps : null, eff: c.eff,
    };
  }
  return {fps, bones: ANIM_META.bones, fingers: ANIM_META.fingers, fist: ANIM_META.fist, clips};
}

export async function loadAssets() {
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(b64ToBuf(FIGHTER_GLB_B64), '');
  const anims = decodeAnims();
  const extras = {...gltf.parser.json.extras, dq: FIGHTER_DQ};
  return {gltf, extras, anims};
}

// ---------------------------------------------------------------- pose helpers
// A pose is Float32Array(nBones*4 + 3): quaternions of the main bones + pelvis position.
export function newPose(n) { return new Float32Array(n * 4 + 3); }

export function sampleClip(clip, t, out, loop = false) {
  const fps = 30;
  const n = clip.frames;
  let f = t * fps;
  if (loop) { const len = n - 1; f = ((f % len) + len) % len; } else f = Math.min(Math.max(f, 0), n - 1);
  const i0 = Math.floor(f), i1 = Math.min(i0 + 1, n - 1), a = f - i0;
  const tr = clip.tracks;
  for (let b = 0; b < tr.length; b++) {
    const k = tr[b], o = b * 4;
    if (k.length === 4) { out[o] = k[0]; out[o + 1] = k[1]; out[o + 2] = k[2]; out[o + 3] = k[3]; continue; }
    const p = i0 * 4, q = i1 * 4;
    let x = k[p] + (k[q] - k[p]) * a, y = k[p + 1] + (k[q + 1] - k[p + 1]) * a,
      z = k[p + 2] + (k[q + 2] - k[p + 2]) * a, w = k[p + 3] + (k[q + 3] - k[p + 3]) * a;
    const l = 1 / Math.hypot(x, y, z, w);
    out[o] = x * l; out[o + 1] = y * l; out[o + 2] = z * l; out[o + 3] = w * l;
  }
  const P = tr.length * 4, pp = clip.pos;
  out[P] = pp[i0 * 3] + (pp[i1 * 3] - pp[i0 * 3]) * a;
  out[P + 1] = pp[i0 * 3 + 1] + (pp[i1 * 3 + 1] - pp[i0 * 3 + 1]) * a;
  out[P + 2] = pp[i0 * 3 + 2] + (pp[i1 * 3 + 2] - pp[i0 * 3 + 2]) * a;
  return out;
}

// out = a*(1-w) + b*w ; optional per-bone mask (Float32Array of weights per bone)
export function blendPose(a, b, w, out, mask = null) {
  const nb = (a.length - 3) / 4;
  for (let i = 0; i < nb; i++) {
    const ww = mask ? w * mask[i] : w;
    const o = i * 4;
    if (ww <= 0) { if (out !== a) { out[o] = a[o]; out[o + 1] = a[o + 1]; out[o + 2] = a[o + 2]; out[o + 3] = a[o + 3]; } continue; }
    let bx = b[o], by = b[o + 1], bz = b[o + 2], bw = b[o + 3];
    if (a[o] * bx + a[o + 1] * by + a[o + 2] * bz + a[o + 3] * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
    const x = a[o] + (bx - a[o]) * ww, y = a[o + 1] + (by - a[o + 1]) * ww,
      z = a[o + 2] + (bz - a[o + 2]) * ww, q = a[o + 3] + (bw - a[o + 3]) * ww;
    const l = 1 / Math.hypot(x, y, z, q);
    out[o] = x * l; out[o + 1] = y * l; out[o + 2] = z * l; out[o + 3] = q * l;
  }
  const P = nb * 4;
  const wp = mask ? w * (mask.pelvisPos ?? 1) : w;
  for (let k = 0; k < 3; k++) out[P + k] = a[P + k] + (b[P + k] - a[P + k]) * wp;
  return out;
}

export function copyPose(src, dst) { dst.set(src); return dst; }
