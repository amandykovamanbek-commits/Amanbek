// Deterministic fight simulation at 60 Hz.
// Only +, -, *, /, Math.sqrt, Math.floor, Math.abs, Math.min, Math.max are used, so every
// browser produces bit-identical results. That property is what makes rollback netcode work:
// both peers run exactly this code on exactly the same inputs.
import {ROSTER} from './roster.js';

export const FPS = 60;
export const IN = {F: 1, B: 2, L: 4, R: 8, JAB: 16, CROSS: 32, LBODY: 64, RBODY: 128, KICK: 256, HKICK: 512,
  BLOCK: 1024, DODGE: 2048, SPEC: 4096};
const ATTACK_BITS = IN.JAB | IN.CROSS | IN.LBODY | IN.RBODY | IN.KICK | IN.HKICK | IN.SPEC;

export const ST = {IDLE: 0, ATTACK: 1, BLOCK: 2, DODGE: 3, HIT: 4, KNOCKDOWN: 5, DOWN: 6, GETUP: 7, KO: 8, WIN: 9, LOSE: 10};
export const PH = {INTRO: 0, FIGHT: 1, ROUND_END: 2, BREAK: 3, KO: 4, DECISION: 5, OVER: 6};
export const METHOD = {NONE: 0, KO: 1, TKO: 2, UD: 3, SD: 4, MD: 5, DRAW: 6};
export const ZONE = {HEAD: 0, BODY: 1};

// snap: how the defender's head/torso reacts: 0 straight back, -1/+1 sideways (defender's left/right)
export const MOVES = [
  {id: 'jab', name: 'Джеб', clip: 'jab', S: 9, A: 3, R: 13, dmg: 4, zone: 0, range: 1.0, sta: 2.5, hs: 13, bs: 8, push: 0.05, rock: 0.5, snap: 0},
  {id: 'cross', name: 'Кросс', clip: 'cross', S: 12, A: 3, R: 17, dmg: 8, zone: 0, range: 1.0, sta: 5, hs: 17, bs: 10, push: 0.10, rock: 1.0, snap: 0},
  {id: 'lbody', name: 'Левой в корпус', clip: 'hook', S: 12, A: 3, R: 17, dmg: 7, zone: 1, range: 1.05, sta: 4.5, hs: 16, bs: 9, push: 0.07, rock: 0, snap: 1},
  {id: 'rbody', name: 'Правой в корпус', clip: 'overhand', S: 13, A: 3, R: 18, dmg: 9, zone: 1, range: 1.05, sta: 5.5, hs: 17, bs: 10, push: 0.10, rock: 0, snap: -1},
  {id: 'mkick', name: 'Мидл-кик', clip: 'roundhouse', S: 17, A: 4, R: 21, dmg: 11, zone: 1, range: 1.2, sta: 8, hs: 19, bs: 12, push: 0.18, rock: 0, snap: 1, kick: 1},
  {id: 'hkick', name: 'Хай-кик', clip: 'roundhouse', S: 21, A: 4, R: 25, dmg: 17, zone: 0, range: 1.2, sta: 12, hs: 24, bs: 14, push: 0.22, rock: 2.2, snap: 1, kick: 1, lift: 1},
  {id: 'teep', name: 'Фронт-кик', clip: 'teep', S: 15, A: 4, R: 18, dmg: 6, zone: 1, range: 1.2, sta: 6, hs: 15, bs: 10, push: 0.55, rock: 0, snap: 0, kick: 1},
  {id: 'skick', name: 'Сайд-кик', clip: 'sidekick', S: 17, A: 4, R: 21, dmg: 10, zone: 1, range: 1.25, sta: 8, hs: 18, bs: 12, push: 0.45, rock: 0, snap: 0, kick: 1},
  {id: 'spin', name: 'Вертушка', clip: 'spinkick', S: 25, A: 4, R: 24, dmg: 15, zone: 1, range: 1.25, sta: 12, hs: 22, bs: 14, push: 0.40, rock: 0, snap: -1, kick: 1},
  {id: 'super', name: 'Коронка: вертушка в голову', clip: 'spinkick', S: 23, A: 4, R: 26, dmg: 28, zone: 0, range: 1.25, sta: 6, hs: 28, bs: 16, push: 0.35, rock: 4, snap: -1, kick: 1, lift: 1, spec: 1},
];
export const MV = {}; MOVES.forEach((m, i) => { MV[m.id] = i; });

const INTRO_F = 150, FIRST_INTRO_F = 210, ROUND_END_F = 150, BREAK_F = 300, KO_F = 330, DECISION_F = 420;
const DODGE_F = 26, GETUP_F = 94, KNOCKDOWN_F = 44;
const MIN_SEP = 0.75, CAGE_LIM = 3.55;
const HP_SCALE = 0.24; // health lost per point of strike impact (impact itself drives knockdown odds, stun and sound)
const S2 = 0.7071067811865476;
const NORMALS = [[1, 0], [S2, S2], [0, 1], [-S2, S2], [-1, 0], [-S2, -S2], [0, -1], [S2, -S2]];

// mulberry32 on an integer state stored in the match
function rnd(m) {
  m.rng = (m.rng + 0x6D2B79F5) | 0;
  let t = m.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function newFighter(id, rosterIdx) {
  const r = ROSTER[rosterIdx];
  const st = r.stats;
  return {
    id, ri: rosterIdx,
    pow: st.power, spd: st.speed, chin: st.chin, card: st.cardio, kik: st.kicks, def: st.defense,
    x: id === 0 ? -1.6 : 1.6, z: 0, fx: id === 0 ? 1 : -1, fz: 0, vx: 0, vz: 0,
    st: ST.IDLE, sf: 0, mv: -1, mvHit: 0, dodge: 0, stun: 0, koClip: 0, downT: 0,
    hpH: 100, hpB: 100, sta: 100, rockM: 0, rock: 0, spec: 0,
    pin: 0, buf: -1, bufT: 0, ctrT: 0, blockLock: 0,
    hitF: -9999, hitZone: 0, hitPow: 0, hitSnap: 0, hitBlk: 0, hitMv: 0,
    atkF: -9999, kdF: -9999,
    // statistics
    thrown: 0, landed: 0, sig: 0, kds: 0, headLanded: 0, bodyLanded: 0, dmgDealt: 0,
    rs: 0, rkd: 0, // per-round score accumulators
    walk: 0, // signed forward walk speed (for the view) * 1000
    strafe: 0,
  };
}

export function createMatch({p0 = 0, p1 = 1, rounds = 3, roundSec = 90, seed = 12345} = {}) {
  return {
    m: {
      frame: 0, phase: PH.INTRO, phaseF: 0, round: 1, rounds, roundF: roundSec * FPS, time: roundSec * FPS,
      rng: seed | 0, winner: -1, method: METHOD.NONE, endRound: 0, endTime: 0, finisher: -1,
      // judges: score totals [judge][fighter]
      j00: 0, j01: 0, j10: 0, j11: 0, j20: 0, j21: 0,
      lastR0: 0, lastR1: 0, // last round card of judge 0 (for display)
      introLen: FIRST_INTRO_F, slowmo: 0,
    },
    f: [newFighter(0, p0), newFighter(1, p1)],
    ev: [],
  };
}

export function cloneState(s) {
  return {m: {...s.m}, f: [{...s.f[0]}, {...s.f[1]}], ev: []};
}

export function checksum(s) {
  let h = 2166136261 >>> 0;
  const mix = v => { h ^= (v | 0); h = Math.imul(h, 16777619) >>> 0; };
  mix(s.m.frame); mix(s.m.phase); mix(s.m.time); mix(s.m.rng);
  for (const f of s.f) {
    mix(Math.round(f.x * 10000)); mix(Math.round(f.z * 10000)); mix(f.st); mix(f.sf); mix(f.mv);
    mix(Math.round(f.hpH * 100)); mix(Math.round(f.hpB * 100)); mix(Math.round(f.sta * 100));
  }
  return h >>> 0;
}

function setSt(f, st) { f.st = st; f.sf = 0; }
function ev(s, k, a, extra) { s.ev.push(Object.assign({k, a, f: s.m.frame}, extra)); }

function staFactor(f) { return 0.55 + 0.45 * Math.min(1, f.sta / 35); }
function staMax(f) { return 55 + 0.45 * f.hpB; }

function moveFromInput(f, inp, pressed) {
  if (!(pressed & ATTACK_BITS)) return -1;
  if (pressed & IN.SPEC) return f.spec >= 100 ? MV.super : -1;
  if (pressed & IN.JAB) return MV.jab;
  if (pressed & IN.CROSS) return MV.cross;
  if (pressed & IN.LBODY) return MV.lbody;
  if (pressed & IN.RBODY) return MV.rbody;
  if (pressed & IN.KICK) {
    if (inp & IN.F) return MV.teep;
    if (inp & IN.B) return MV.skick;
    return MV.mkick;
  }
  if (pressed & IN.HKICK) {
    if (inp & IN.B) return MV.spin;
    return MV.hkick;
  }
  return -1;
}

function startAttack(s, f, mvId) {
  const mv = MOVES[mvId];
  setSt(f, ST.ATTACK);
  f.mv = mvId; f.mvHit = 0; f.buf = -1; f.bufT = 0;
  f.sta = Math.max(0, f.sta - mv.sta * (1.15 - 0.025 * f.card));
  if (mv.spec) f.spec = 0;
  f.thrown++;
  f.atkF = s.m.frame;
}

function startDodge(s, f, inp) {
  setSt(f, ST.DODGE);
  f.dodge = (inp & IN.L) ? 1 : (inp & IN.R) ? 2 : 0;
  f.sta = Math.max(0, f.sta - 5);
  f.buf = -1; f.bufT = 0;
  ev(s, 'dodge', f.id);
}

function speedOf(f) {
  const rocked = f.rock > 0 ? 0.55 : 1;
  return (0.82 + 0.035 * f.spd) * (0.7 + 0.3 * staFactor(f)) * rocked;
}

function walk(f, inp, scale) {
  let fw = 0, rt = 0;
  if (inp & IN.F) fw += 1;
  if (inp & IN.B) fw -= 1;
  if (inp & IN.R) rt += 1;
  if (inp & IN.L) rt -= 1;
  const sp = speedOf(f) * scale;
  let vf = fw > 0 ? 1.75 * sp : fw < 0 ? -1.5 * sp : 0;
  let vr = rt * 1.55 * sp;
  if (vf !== 0 && vr !== 0) { vf *= S2; vr *= S2; }
  // right vector = (-fz, fx)
  f.x += (f.fx * vf - f.fz * vr) / FPS;
  f.z += (f.fz * vf + f.fx * vr) / FPS;
  f.walk = vf; f.strafe = vr;
}

function inFrontOf(a, o) {
  const dx = o.x - a.x, dz = o.z - a.z;
  return dx * a.fx + dz * a.fz;
}

function invulnerable(f) {
  if (f.st === ST.DODGE) return f.sf >= 3 && f.sf <= 18;
  return f.st === ST.KNOCKDOWN || f.st === ST.DOWN || f.st === ST.GETUP || f.st === ST.KO || f.st === ST.WIN || f.st === ST.LOSE;
}

// returns a hit record or null (computed from the state at the start of the frame)
function checkHit(s, a, o) {
  if (a.st !== ST.ATTACK || a.mvHit) return null;
  const mv = MOVES[a.mv];
  if (a.sf < mv.S || a.sf >= mv.S + mv.A) return null;
  const dx = o.x - a.x, dz = o.z - a.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > mv.range) return null;
  if (inFrontOf(a, o) < 0.35 * d) return null;
  if (invulnerable(o)) return {miss: 1, dodged: o.st === ST.DODGE};
  return {mv: a.mv, d};
}

function applyHit(s, a, o, h) {
  const m = s.m;
  const mv = MOVES[h.mv];
  a.mvHit = 1;
  const counter = (o.st === ST.ATTACK && o.sf < MOVES[o.mv].S) ? 1 : 0;
  const ctrBonus = a.ctrT > 0 ? 1 : 0;
  const head = mv.zone === ZONE.HEAD;
  const blocked = o.st === ST.BLOCK && o.rock === 0;
  let dmg = mv.dmg * (0.7 + 0.06 * a.pow) * staFactor(a);
  if (mv.kick) dmg *= 0.75 + 0.05 * a.kik;
  if (counter) dmg *= 1.2;
  if (ctrBonus) dmg *= 1.2;
  if (blocked) dmg *= head ? 0.12 : 0.4;
  dmg *= 1.12 - 0.024 * o.def;
  if (head) dmg *= 1.15 - 0.03 * o.chin;
  const pow = Math.min(1, dmg / 20);
  // push both apart (knockback)
  const push = mv.push * (blocked ? 0.7 : 1) * (0.8 + 0.04 * a.pow);
  o.vx += a.fx * push * 6;
  o.vz += a.fz * push * 6;
  o.hitF = m.frame; o.hitZone = mv.zone; o.hitPow = pow; o.hitSnap = mv.snap; o.hitBlk = blocked ? 1 : 0; o.hitMv = h.mv;
  a.landed += blocked ? 0 : 1;
  const hd = dmg * HP_SCALE;
  if (!blocked) {
    a.sig++;
    if (head) a.headLanded++; else a.bodyLanded++;
    a.dmgDealt += hd;
  }
  a.rs += blocked ? dmg * 0.3 : dmg;
  a.spec = Math.min(100, a.spec + (blocked ? 1.5 : 2.5 + dmg * 0.22));
  o.spec = Math.min(100, o.spec + (blocked ? 1 : 1.5));
  if (blocked) {
    o.sta = Math.max(0, o.sta - mv.dmg * 0.45);
    o.stun = mv.bs;
    o.sf = 0; // stays in block, re-locked
    o.blockLock = mv.bs;
    ev(s, 'hit', a.id, {v: o.id, z: mv.zone, p: pow, bl: 1, mv: h.mv, c: 0});
    return;
  }
  if (head) o.hpH -= hd; else { o.hpB -= hd; o.hpH -= hd * 0.15; }
  o.sta = Math.max(0, o.sta - dmg * (head ? 0.25 : 0.9));
  if (head) o.rockM += dmg * mv.rock * 0.12 + (counter ? 2 : 0);

  let result = 0; // 0 stun, 1 knockdown, 2 KO
  if (o.hpH <= 0) result = 2;
  else if (head) {
    const danger = Math.max(0, 45 - o.hpH) / 45; // grows as head health drops
    let p = 0;
    // a fresh fighter rarely goes down; the odds climb as head health drops
    if (dmg >= 7) {
      p = danger * danger * 0.5 + (Math.max(0, dmg - 14) * 0.008 + (counter ? 0.04 : 0) + (o.rock > 0 ? 0.12 : 0) + (mv.spec ? 0.25 : 0)) *
        (0.4 + 0.006 * Math.max(0, 100 - o.hpH));
    }
    if (p > 0 && rnd(m) < p) result = dmg >= 15 && o.hpH < 30 && rnd(m) < 0.5 ? 2 : 1;
  } else if (o.hpB <= 0) result = 1;
  else if (o.hpB < 25 && dmg >= 8 && rnd(m) < 0.25) result = 1;

  ev(s, 'hit', a.id, {v: o.id, z: mv.zone, p: pow, bl: 0, mv: h.mv, c: counter || ctrBonus ? 1 : 0, r: result});

  if (result === 2) {
    setSt(o, ST.KO); o.koClip = Math.floor(rnd(m) * 4);
    o.hpH = Math.min(o.hpH, 0);
    finish(s, a.id, METHOD.KO);
    ev(s, 'ko', o.id);
    return;
  }
  if (result === 1) {
    setSt(o, ST.KNOCKDOWN);
    o.downT = 140 + Math.floor(rnd(m) * 60) + Math.floor(Math.max(0, 40 - o.hpH));
    a.kds++; a.rkd++; a.rs += 14;
    o.kdF = m.frame;
    o.rockM = 0; o.rock = 0;
    ev(s, 'kd', o.id);
    return;
  }
  if (o.rockM >= 10) { o.rock = 150; o.rockM = 0; ev(s, 'rocked', o.id); }
  setSt(o, ST.HIT);
  o.stun = mv.hs;
  o.buf = -1;
}

function finish(s, winner, method) {
  const m = s.m;
  if (m.phase === PH.KO || m.phase === PH.OVER || m.phase === PH.DECISION) return;
  m.winner = winner; m.method = method; m.endRound = m.round; m.endTime = m.roundF - m.time;
  m.finisher = winner;
  m.phase = PH.KO; m.phaseF = 0;
  m.slowmo = 1;
}

function updateFighter(s, f, o, inp, canAct) {
  const pressed = inp & ~f.pin;
  f.pin = inp;
  f.sf++;
  if (f.rock > 0) f.rock--;
  if (f.rockM > 0) f.rockM = Math.max(0, f.rockM - 0.02);
  if (f.ctrT > 0) f.ctrT--;
  if (f.bufT > 0) { f.bufT--; if (f.bufT === 0) f.buf = -1; }
  if (f.blockLock > 0) f.blockLock--;
  f.walk = 0; f.strafe = 0;
  // stamina
  const regen = (0.07 + 0.011 * f.card) * (f.st === ST.ATTACK ? 0 : f.st === ST.BLOCK ? 0.5 : 1);
  f.sta = Math.min(staMax(f), f.sta + regen);

  if (canAct) {
    const mv = moveFromInput(f, inp, pressed);
    if (mv >= 0) { f.buf = mv; f.bufT = 12; }
  } else { f.buf = -1; }

  switch (f.st) {
    case ST.IDLE:
    case ST.BLOCK: {
      if (!canAct) { if (f.st !== ST.IDLE) setSt(f, ST.IDLE); break; }
      if (f.blockLock > 0) break;
      if (f.buf >= 0) { startAttack(s, f, f.buf); break; }
      if ((pressed & IN.DODGE) && f.sta >= 4) { startDodge(s, f, inp); break; }
      const wantBlock = (inp & IN.BLOCK) !== 0 && f.rock === 0;
      if (wantBlock && f.st !== ST.BLOCK) setSt(f, ST.BLOCK);
      else if (!wantBlock && f.st === ST.BLOCK) setSt(f, ST.IDLE);
      walk(f, inp, f.st === ST.BLOCK ? 0.5 : 1);
      break;
    }
    case ST.ATTACK: {
      const mv = MOVES[f.mv];
      const total = mv.S + mv.A + mv.R;
      // step-in assist during the wind-up so strikes visually connect
      if (f.sf < mv.S) {
        const dx = o.x - f.x, dz = o.z - f.z;
        const d = Math.sqrt(dx * dx + dz * dz);
        const ideal = mv.range - 0.12;
        if (d > ideal && d < mv.range + 0.45 && !invulnerable(o)) {
          const stp = Math.min(0.022, (d - ideal) * 0.25);
          f.x += f.fx * stp; f.z += f.fz * stp;
        }
      }
      if (f.sf === mv.S) ev(s, 'swing', f.id, {mv: f.mv});
      if (f.sf === mv.S + mv.A && !f.mvHit) ev(s, 'whiff', f.id, {mv: f.mv});
      // combo cancel after a landed/blocked strike
      if (f.mvHit && f.sf > mv.S + mv.A + 2 && f.buf >= 0 && f.buf !== f.mv && canAct) { startAttack(s, f, f.buf); break; }
      if (f.sf >= total) setSt(f, ST.IDLE);
      break;
    }
    case ST.DODGE: {
      if (f.sf < 14) {
        const sp = 1.6 * speedOf(f) / FPS;
        if (f.dodge === 0) { f.x -= f.fx * sp; f.z -= f.fz * sp; }
        else {
          const sg = f.dodge === 1 ? -1 : 1;
          f.x += -f.fz * sg * sp * 0.6; f.z += f.fx * sg * sp * 0.6;
        }
      }
      if (f.sf >= DODGE_F) setSt(f, ST.IDLE);
      break;
    }
    case ST.HIT:
      if (f.sf >= f.stun) setSt(f, ST.IDLE);
      break;
    case ST.KNOCKDOWN:
      if (f.sf >= KNOCKDOWN_F) setSt(f, ST.DOWN);
      break;
    case ST.DOWN: {
      if (f.sf >= f.downT) {
        // referee stoppage when badly hurt or after the third knockdown
        if (f.hpH < 12 || f.hpB <= 0 || o.kds >= 3) {
          setSt(f, ST.KO); f.koClip = 4; // stays down
          finish(s, o.id, METHOD.TKO);
          ev(s, 'tko', f.id);
        } else {
          setSt(f, ST.GETUP);
          f.hpH = Math.max(f.hpH, 8);
          f.hpB = Math.max(f.hpB, 5);
        }
      }
      break;
    }
    case ST.GETUP:
      if (f.sf >= GETUP_F) { setSt(f, ST.IDLE); f.rock = 90; }
      break;
    default:
      break;
  }
}

function physics(f) {
  f.x += f.vx / FPS; f.z += f.vz / FPS;
  f.vx *= 0.82; f.vz *= 0.82;
  if (Math.abs(f.vx) < 1e-4) f.vx = 0;
  if (Math.abs(f.vz) < 1e-4) f.vz = 0;
}

function clampCage(f) {
  for (let k = 0; k < 8; k++) {
    const n = NORMALS[k];
    const d = f.x * n[0] + f.z * n[1];
    if (d > CAGE_LIM) { f.x -= (d - CAGE_LIM) * n[0]; f.z -= (d - CAGE_LIM) * n[1]; }
  }
}

function face(f, o, rate) {
  if (f.st === ST.KNOCKDOWN || f.st === ST.DOWN || f.st === ST.GETUP || f.st === ST.KO) return;
  const dx = o.x - f.x, dz = o.z - f.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d < 1e-4) return;
  let nx = dx / d, nz = dz / d;
  if (rate < 1) {
    nx = f.fx + (nx - f.fx) * rate; nz = f.fz + (nz - f.fz) * rate;
    const l = Math.sqrt(nx * nx + nz * nz);
    if (l < 1e-6) return;
    nx /= l; nz /= l;
  }
  f.fx = nx; f.fz = nz;
}

function separate(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const lying = (a.st === ST.DOWN || a.st === ST.KO || b.st === ST.DOWN || b.st === ST.KO);
  const min = lying ? 0.55 : MIN_SEP;
  if (d < min) {
    let nx = 1, nz = 0;
    if (d > 1e-5) { nx = dx / d; nz = dz / d; }
    const push = (min - d) * 0.5;
    a.x -= nx * push; a.z -= nz * push;
    b.x += nx * push; b.z += nz * push;
  }
}

function resetPositions(s) {
  const [a, b] = s.f;
  a.x = -1.6; a.z = 0; a.fx = 1; a.fz = 0;
  b.x = 1.6; b.z = 0; b.fx = -1; b.fz = 0;
  for (const f of s.f) {
    f.vx = f.vz = 0; setSt(f, ST.IDLE); f.mv = -1; f.rock = 0; f.rockM = 0; f.buf = -1; f.blockLock = 0;
  }
}

function scoreRound(s) {
  const m = s.m;
  const [a, b] = s.f;
  let r0 = 0, r1 = 0;
  for (let j = 0; j < 3; j++) {
    const ba = 1 + (rnd(m) - 0.5) * 0.3, bb = 1 + (rnd(m) - 0.5) * 0.3;
    const sa = a.rs * ba + a.rkd * 10, sb = b.rs * bb + b.rkd * 10;
    const diff = sa - sb;
    let pa = 10, pb = 10;
    if (Math.abs(diff) >= 3) {
      const lose = (Math.abs(diff) > 55 || ((diff > 0 ? a.rkd - b.rkd : b.rkd - a.rkd) >= 2)) ? 8 : 9;
      if (diff > 0) pb = lose; else pa = lose;
    }
    m['j' + j + '0'] += pa; m['j' + j + '1'] += pb;
    if (j === 0) { r0 = pa; r1 = pb; }
  }
  m.lastR0 = r0; m.lastR1 = r1;
  a.rs = 0; b.rs = 0; a.rkd = 0; b.rkd = 0;
}

function decide(s) {
  const m = s.m;
  let wa = 0, wb = 0, dr = 0;
  for (let j = 0; j < 3; j++) {
    const x = m['j' + j + '0'], y = m['j' + j + '1'];
    if (x > y) wa++; else if (y > x) wb++; else dr++;
  }
  m.endRound = m.rounds; m.endTime = m.roundF;
  if (wa === wb) { m.winner = -1; m.method = METHOD.DRAW; return; }
  m.winner = wa > wb ? 0 : 1;
  const w = Math.max(wa, wb);
  if (w === 3) m.method = METHOD.UD;
  else if (w === 2 && dr === 1) m.method = METHOD.MD;
  else if (w === 2) m.method = METHOD.SD;
  else { m.winner = -1; m.method = METHOD.DRAW; }
}

export function step(s, in0, in1) {
  const m = s.m;
  s.ev.length = 0;
  m.frame++;
  m.phaseF++;
  const [a, b] = s.f;
  let canAct = false;

  switch (m.phase) {
    case PH.INTRO:
      if (m.phaseF === 1) ev(s, 'intro', -1, {r: m.round});
      if (m.phaseF >= m.introLen) { m.phase = PH.FIGHT; m.phaseF = 0; ev(s, 'fight', -1, {r: m.round}); }
      break;
    case PH.FIGHT:
      canAct = true;
      m.time--;
      if (m.time === 10 * FPS) ev(s, 'clapper', -1);
      if (m.time <= 0) {
        m.time = 0;
        m.phase = PH.ROUND_END; m.phaseF = 0;
        scoreRound(s);
        ev(s, 'bell', -1, {end: 1});
      }
      break;
    case PH.ROUND_END:
      if (m.phaseF >= ROUND_END_F) {
        if (m.round < m.rounds) { m.phase = PH.BREAK; m.phaseF = 0; ev(s, 'break', -1); }
        else { m.phase = PH.DECISION; m.phaseF = 0; decide(s); ev(s, 'decision', -1); }
      }
      break;
    case PH.BREAK:
      if (m.phaseF === 1) {
        resetPositions(s);
        for (const f of s.f) {
          f.hpH = Math.min(100, f.hpH + 12 + f.chin);
          f.hpB = Math.min(100, f.hpB + 10 + f.card * 0.5);
          f.sta = staMax(f);
        }
      }
      if (m.phaseF >= BREAK_F) {
        m.round++; m.time = m.roundF; m.phase = PH.INTRO; m.phaseF = 0; m.introLen = INTRO_F;
      }
      break;
    case PH.KO:
      if (m.slowmo && m.phaseF > 90) m.slowmo = 0;
      if (m.phaseF === 60) {
        const w = s.f[m.winner], l = s.f[1 - m.winner];
        if (w.st !== ST.KO) setSt(w, ST.WIN);
        if (l.st !== ST.KO) setSt(l, ST.LOSE);
      }
      if (m.phaseF >= KO_F) { m.phase = PH.OVER; m.phaseF = 0; ev(s, 'over', -1); }
      break;
    case PH.DECISION:
      if (m.phaseF === 200) {
        if (m.winner >= 0) { setSt(s.f[m.winner], ST.WIN); setSt(s.f[1 - m.winner], ST.LOSE); }
        ev(s, 'verdict', -1);
      }
      if (m.phaseF >= DECISION_F) { m.phase = PH.OVER; m.phaseF = 0; ev(s, 'over', -1); }
      break;
    default:
      break;
  }

  // hits are resolved from the state at the start of the frame, so trades are symmetric
  const hA = canAct ? checkHit(s, a, b) : null;
  const hB = canAct ? checkHit(s, b, a) : null;

  updateFighter(s, a, b, canAct ? in0 : 0, canAct);
  updateFighter(s, b, a, canAct ? in1 : 0, canAct);

  if (hA && !hA.miss) applyHit(s, a, b, hA);
  else if (hA && hA.dodged) { a.mvHit = 2; b.ctrT = 24; ev(s, 'evade', b.id); }
  if (hB && !hB.miss && s.m.phase === PH.FIGHT) applyHit(s, b, a, hB);
  else if (hB && hB.dodged) { b.mvHit = 2; a.ctrT = 24; ev(s, 'evade', a.id); }

  physics(a); physics(b);
  separate(a, b);
  clampCage(a); clampCage(b);
  face(a, b, a.st === ST.ATTACK ? 0.12 : 0.35);
  face(b, a, b.st === ST.ATTACK ? 0.12 : 0.35);
  return s;
}

export function phaseName(p) {
  return ['intro', 'fight', 'roundEnd', 'break', 'ko', 'decision', 'over'][p];
}
