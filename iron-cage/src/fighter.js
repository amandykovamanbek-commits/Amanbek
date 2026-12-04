// Fighter view: rigged MakeHuman body on the Mesh2Motion skeleton, driven from the sim state.
// The view is a pure function of (sim state, time) plus cosmetic smoothing, so rollbacks are harmless.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {newPose, sampleClip, blendPose} from './assets.js';
import {ST, MOVES, FPS} from './sim.js';
import {makeSkinMaterial, makeShortsMaterial, makeGloveMaterial, makeEyeMaterial} from './materials.js';

const BONES = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r',
  'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r',
  'foot_l', 'foot_r', 'ball_l', 'ball_r'];
const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));

function mask(spec, pelvisPos = 0) {
  const m = new Float32Array(BONES.length);
  for (const [k, v] of Object.entries(spec)) m[BI[k]] = v;
  m.pelvisPos = pelvisPos;
  return m;
}
const LEGS = {thigh_l: 1, thigh_r: 1, calf_l: 1, calf_r: 1, foot_l: 1, foot_r: 1, ball_l: 1, ball_r: 1};
const LOCO_MASK = mask({...LEGS, pelvis: 0.85, spine_01: 0.3, spine_02: 0.12}, 1);
const UPPER_MASK = mask({spine_02: 0.6, spine_03: 1, neck_01: 1, head: 1, clavicle_l: 1, clavicle_r: 1, upperarm_l: 1, upperarm_r: 1,
  lowerarm_l: 1, lowerarm_r: 1, hand_l: 1, hand_r: 1}, 0);
const HURT_MASK = mask({pelvis: 0.5, spine_01: 1, spine_02: 1, spine_03: 1, neck_01: 1, head: 1, clavicle_l: 1, clavicle_r: 1,
  upperarm_l: 1, upperarm_r: 1, lowerarm_l: 1, lowerarm_r: 1, hand_l: 1, hand_r: 1}, 0.4);

const KO_CLIPS = [['ko_b', 55], ['ko_c', 72], ['ko_d', 64], ['ko_a', 134]];
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const _ax = new THREE.Vector3(), _v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

function rotateBoneWorld(bone, axis, angle) {
  if (Math.abs(angle) < 1e-5) return;
  bone.parent.getWorldQuaternion(_qp);
  _q.setFromAxisAngle(axis, angle);
  _qi.copy(_qp).invert();
  bone.quaternion.premultiply(_qp).premultiply(_q).premultiply(_qi);
}

export class FighterView {
  constructor(assets, entry) {
    this.assets = assets;
    this.entry = entry;
    const look = entry.look;
    const A = assets.anims;
    this.clips = A.clips;
    this.ratio = assets.extras.pelvisHeight / assets.extras.m2mPelvisHeight;
    this.root = new THREE.Group();
    this.model = SkeletonUtils.clone(assets.gltf.scene);
    this.scale = look.height / assets.extras.height;
    this.model.scale.setScalar(this.scale);
    this.root.add(this.model);

    const ex = assets.extras;
    this.skinMat = makeSkinMaterial(ex, look);
    this.shortsMat = makeShortsMaterial(ex, look);
    this.gloveMat = makeGloveMaterial(ex, look);
    this.eyeMat = makeEyeMaterial(look);
    this.meshes = [];
    this.model.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const n = o.material.name;
      o.material = n === 'skin' ? this.skinMat : n === 'shorts' ? this.shortsMat : n === 'gloves' ? this.gloveMat : this.eyeMat;
      o.frustumCulled = false;
      o.castShadow = n !== 'eyes';
      o.receiveShadow = true;
      if (o.morphTargetInfluences) for (let k = 0; k < 4; k++) o.morphTargetInfluences[k] = look.morph[k] || 0;
      this.meshes.push(o);
    });
    this.bones = BONES.map(b => this.model.getObjectByName(b));
    A.fingers.forEach((f, k) => { const b = this.model.getObjectByName(f); const q = A.fist[k]; b.quaternion.set(q[0], q[1], q[2], q[3]); });
    this.headBone = this.bones[BI.head];
    this.pose = newPose(BONES.length);
    this.tmp = [newPose(BONES.length), newPose(BONES.length), newPose(BONES.length), newPose(BONES.length)];
    this.out = newPose(BONES.length);
    this.fadeFrom = newPose(BONES.length);
    this.fadeT = 1; this.fadeDur = 0.15;
    this.key = '';
    this.locoPhase = 0;
    this.vF = 0; this.vR = 0; this.move = 0;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.prevSim = null;
    this.dmgSmooth = new THREE.Vector4();
    this.sweat = 0;
    sampleClip(this.clips.idle, 0, this.out, true);
    this.fadeFrom.set(this.out);
    this.applyPose(this.out);
  }

  dispose() {
    for (const m of [this.skinMat, this.shortsMat, this.gloveMat, this.eyeMat]) m.dispose();
  }

  applyPose(p) {
    const n = BONES.length;
    for (let i = 0; i < n; i++) this.bones[i].quaternion.set(p[i * 4], p[i * 4 + 1], p[i * 4 + 2], p[i * 4 + 3]);
    const P = n * 4, r = this.ratio;
    this.bones[BI.pelvis].position.set(p[P] * r, p[P + 1] * r, p[P + 2] * r);
  }

  // clip time for an attack: wind-up is warped so the clip's impact frame lands on the sim's first active frame
  attackTime(mv, frames) {
    const c = this.clips[mv.clip];
    const imp = c.impact ?? c.dur * 0.4;
    const S = mv.S;
    if (frames <= S) return (frames / S) * imp;
    const after = (frames - S) / (mv.A + mv.R);
    return imp + after * (c.dur - imp) * 0.85;
  }

  locomotion(dt, tIdle, out) {
    const c = this.clips;
    sampleClip(c.idle, tIdle, out, true);
    const sp = Math.sqrt(this.vF * this.vF + this.vR * this.vR);
    const w = Math.min(1, sp / 0.9);
    this.move += (w - this.move) * Math.min(1, dt * 8);
    if (this.move < 0.02) return out;
    this.locoPhase += dt * Math.max(0.6, sp / 1.25);
    const wf = Math.max(0, this.vF), wb = Math.max(0, -this.vF), wr = Math.max(0, this.vR), wl = Math.max(0, -this.vR);
    const tot = wf + wb + wr + wl + 1e-6;
    const L = this.tmp[1], T = this.tmp[2];
    let acc = 0, first = true;
    const add = (clip, wgt) => {
      if (wgt <= 0.001) return;
      sampleClip(clip, (this.locoPhase % 1) * clip.dur, first ? L : T, true);
      acc += wgt;
      if (!first) blendPose(L, T, wgt / acc, L);
      first = false;
    };
    add(c.walk, wf / tot); add(c.walk_back, wb / tot); add(c.strafe_r, wr / tot); add(c.strafe_l, wl / tot);
    if (first) return out;
    return blendPose(out, L, this.move, out, LOCO_MASK);
  }

  // compute the target pose and a key that identifies the current action (for crossfades)
  target(f, m, dt, tSub) {
    const c = this.clips;
    const out = this.tmp[0];
    const frames = f.sf + tSub;
    const t = frames / FPS;
    const tIdle = (m.frame + tSub) / FPS;
    let key = 'loco', fade = 0.2;
    switch (f.st) {
      case ST.ATTACK: {
        const mv = MOVES[f.mv];
        sampleClip(c[mv.clip], this.attackTime(mv, frames), out);
        key = 'atk' + f.mv + ':' + (m.frame - f.sf); fade = 0.08;
        break;
      }
      case ST.BLOCK: {
        this.locomotion(dt, tIdle, out);
        sampleClip(c.block, 0.1 + 0.02 * Math.sin(tIdle * 3), this.tmp[3]);
        blendPose(out, this.tmp[3], 1, out, UPPER_MASK);
        key = 'block'; fade = 0.1;
        break;
      }
      case ST.DODGE: {
        const name = ['dodge_back', 'dodge_left', 'dodge_right'][f.dodge];
        this.locomotion(dt, tIdle, out);
        sampleClip(c[name], Math.min(t * 2.1, 0.75), this.tmp[3]);
        const w = 0.78 * Math.min(1, (26 - frames) / 8);
        blendPose(out, this.tmp[3], Math.max(0, w), out);
        key = 'dodge' + (m.frame - f.sf); fade = 0.06;
        break;
      }
      case ST.HIT: {
        this.locomotion(dt, tIdle, out);
        const clip = f.hitZone === 0 ? c.hit_head : c.hit_body;
        sampleClip(clip, Math.min(t * 1.25, clip.dur), this.tmp[3]);
        const w = (0.55 + 0.45 * f.hitPow) * Math.min(1, (f.stun - frames + 6) / 8);
        blendPose(out, this.tmp[3], Math.max(0, Math.min(1, w)), out);
        key = 'hit' + (m.frame - f.sf); fade = 0.05;
        break;
      }
      case ST.KNOCKDOWN:
        sampleClip(c.hit_big, Math.min(1 / 30 + t * 0.95, 12.5 / 30), out);
        key = 'kd' + (m.frame - f.sf); fade = 0.06;
        break;
      case ST.DOWN:
        sampleClip(c.hit_big, 12.5 / 30 + 0.02 * Math.sin(t * 2.2), out);
        key = 'kd' + (m.frame - f.sf - 44);
        break;
      case ST.GETUP:
        sampleClip(c.getup, Math.min(t, c.getup.dur), out);
        key = 'getup'; fade = 0.35;
        break;
      case ST.KO: {
        if (f.koClip >= 4) { sampleClip(c.hit_big, 12.5 / 30, out); key = 'kostay'; break; }
        const [name, hold] = KO_CLIPS[f.koClip];
        sampleClip(c[name], Math.min(t * 1.05, hold / 30), out);
        key = 'ko'; fade = 0.07;
        break;
      }
      case ST.WIN: {
        if (t < c.victory.dur) { sampleClip(c.victory, t, out); key = 'win'; }
        else { sampleClip(c.victory2, t - c.victory.dur, out, true); key = 'win2'; fade = 0.3; }
        break;
      }
      case ST.LOSE:
        sampleClip(c.hurt, t, out, true); key = 'lose'; fade = 0.4;
        break;
      default: {
        this.locomotion(dt, tIdle, out);
        if (f.rock > 0) {
          sampleClip(c.hurt, tIdle, this.tmp[3], true);
          blendPose(out, this.tmp[3], 0.7 * Math.min(1, f.rock / 30), out, HURT_MASK);
        }
        key = 'loco';
        fade = 0.18;
      }
    }
    return {pose: out, key, fade};
  }

  update(f, o, m, dt, tSub, interp) {
    // position / facing (interpolated between sim frames)
    const px = interp ? interp.x : f.x, pz = interp ? interp.z : f.z;
    this.pos.set(px, 0, pz);
    this.root.position.copy(this.pos);
    const yaw = Math.atan2(f.fx, f.fz);
    let dy = yaw - this.yaw;
    while (dy > Math.PI) dy -= 2 * Math.PI;
    while (dy < -Math.PI) dy += 2 * Math.PI;
    this.yaw += dy * Math.min(1, dt * 20);
    this.root.rotation.y = this.yaw;
    // local velocity for locomotion
    this.vF += (f.walk - this.vF) * Math.min(1, dt * 12);
    this.vR += (f.strafe - this.vR) * Math.min(1, dt * 12);

    const tg = this.target(f, m, dt, tSub);
    if (tg.key !== this.key) {
      this.fadeFrom.set(this.out);
      this.fadeT = 0; this.fadeDur = tg.fade;
      this.key = tg.key;
    }
    if (this.fadeT < 1) {
      this.fadeT = Math.min(1, this.fadeT + dt / Math.max(0.001, this.fadeDur));
      blendPose(this.fadeFrom, tg.pose, smooth(this.fadeT), this.out);
    } else this.out.set(tg.pose);
    this.applyPose(this.out);
    this.model.updateMatrixWorld(true);
    this.procedural(f, o, m, dt, tSub);
    this.updateLook(f, m, dt);
  }

  procedural(f, o, m, dt, tSub) {
    const fx = f.fx, fz = f.fz;
    const right = _ax.set(-fz, 0, fx); // world right of the fighter
    const B = this.bones;
    // head-kick lift: lean back and raise the kicking leg around the impact
    if (f.st === ST.ATTACK && MOVES[f.mv].lift) {
      const mv = MOVES[f.mv];
      const fr = f.sf + tSub;
      const w = Math.exp(-Math.pow((fr - mv.S - 1) / (mv.S * 0.45), 2));
      const kick = mv.clip === 'spinkick' ? 'thigh_l' : 'thigh_l';
      rotateBoneWorld(B[BI.pelvis], right, -0.32 * w);
      rotateBoneWorld(B[BI.thigh_r], right, 0.32 * w);
      rotateBoneWorld(B[BI.spine_02], right, 0.18 * w);
      rotateBoneWorld(B[BI[kick]], right, -0.45 * w);
    }
    // hit reactions: damped spring driven by the frame of the last hit
    const since = (m.frame - f.hitF + tSub) / FPS;
    if (since >= 0 && since < 1.2) {
      const amp = (f.hitBlk ? 0.08 : 0.22 + 0.5 * f.hitPow);
      const s = amp * Math.exp(-since * 7.5) * Math.sin(since * 19 + 0.5) / Math.sin(0.5 + 1e-3) * 0.55;
      const fwd = _v.set(fx, 0, fz);
      if (f.hitZone === 0 && !f.hitBlk) {
        if (f.hitSnap === 0) {
          rotateBoneWorld(B[BI.neck_01], right, s * 0.5);
          rotateBoneWorld(B[BI.head], right, s * 0.8);
          rotateBoneWorld(B[BI.spine_03], right, s * 0.25);
        } else {
          rotateBoneWorld(B[BI.neck_01], UP, -f.hitSnap * s * 0.6);
          rotateBoneWorld(B[BI.head], fwd, f.hitSnap * s * 0.7);
          rotateBoneWorld(B[BI.head], UP, -f.hitSnap * s * 0.6);
        }
      } else {
        rotateBoneWorld(B[BI.spine_02], right, -s * 0.45);
        rotateBoneWorld(B[BI.spine_01], fwd, f.hitSnap * s * 0.2);
      }
    }
  }

  updateLook(f, m, dt) {
    const u = this.skinMat.userData.u;
    const headDmg = Math.max(0, Math.min(1, (100 - f.hpH) / 85));
    const bodyDmg = Math.max(0, Math.min(1, (100 - f.hpB) / 85));
    const k = Math.min(1, dt * 2), d = this.dmgSmooth;
    d.x += (headDmg * 0.9 - d.x) * k;
    d.y += (headDmg * 0.75 - d.y) * k;
    d.z += (Math.max(0, (headDmg - 0.25) / 0.75) - d.z) * k;
    d.w += (bodyDmg - d.w) * k;
    u.uDmg.value.copy(this.dmgSmooth);
    const elapsed = (m.round - 1) * 0.35 + (1 - m.time / m.roundF) * 0.35 + (100 - f.sta) / 250;
    this.sweat += (Math.min(1, 0.15 + elapsed) - this.sweat) * Math.min(1, dt * 0.5);
    u.uSweat.value = this.sweat;
    u.uFlush.value = Math.min(1, (100 - f.sta) / 100 + headDmg * 0.3);
    this.skinMat.clearcoat = 0.06 + this.sweat * 0.32;
  }

  headWorld(out) { return this.headBone.getWorldPosition(out); }
  boneWorld(name, out) { return this.model.getObjectByName(name).getWorldPosition(out); }
}
