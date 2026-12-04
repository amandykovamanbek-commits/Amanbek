// CPU opponent: footwork rhythm, combos, reactions with human-like delay. Runs only on the local machine.
import {IN, ST, MOVES, MV, PH} from './sim.js';

export const AI_LEVELS = [
  {name: 'Новичок', react: 24, block: 0.15, dodge: 0.04, aggr: 0.28, combo: 0.15, think: 30},
  {name: 'Любитель', react: 17, block: 0.33, dodge: 0.1, aggr: 0.42, combo: 0.35, think: 22},
  {name: 'Профи', react: 12, block: 0.52, dodge: 0.16, aggr: 0.55, combo: 0.55, think: 16},
  {name: 'Чемпион', react: 8, block: 0.7, dodge: 0.24, aggr: 0.66, combo: 0.72, think: 11},
];

const COMBOS = [
  ['jab'], ['jab'], ['cross'], ['jab', 'cross'], ['jab', 'cross'], ['jab', 'cross', 'lbody'], ['jab', 'rbody'],
  ['lbody', 'cross'], ['jab', 'mkick'], ['cross', 'hkick'], ['mkick'], ['teep'], ['jab', 'jab', 'cross'],
  ['rbody', 'hkick'], ['skick'], ['spin'], ['hkick'], ['lbody', 'rbody', 'cross'],
];
const KEY = {jab: IN.JAB, cross: IN.CROSS, lbody: IN.LBODY, rbody: IN.RBODY, mkick: IN.KICK, hkick: IN.HKICK, teep: IN.F | IN.KICK, skick: IN.B | IN.KICK, spin: IN.B | IN.HKICK, super: IN.SPEC};

export class AI {
  constructor(level = 1, kicker = 0.5) {
    this.L = AI_LEVELS[level];
    this.kicker = kicker;
    this.plan = [];
    this.wait = 0;
    this.moveHold = 0; this.lat = 0; this.wantD = 1.2;
    this.defUntil = -1; this.defKind = 0; this.defAt = -1;
    this.lastOppAtk = -1;
    this.cool = 40;
    this.pressed = 0;
  }

  pick() {
    const k = this.kicker;
    let best = null, total = 0;
    const list = COMBOS.map(c => {
      const kicks = c.filter(m => ['mkick', 'hkick', 'teep', 'skick', 'spin'].includes(m)).length;
      let w = 1 + (kicks ? (k * 2 - 0.6) * kicks : (1.2 - k));
      if (c.length > 1) w *= 0.4 + this.L.combo;
      w = Math.max(0.05, w);
      total += w;
      return [c, w];
    });
    let r = Math.random() * total;
    for (const [c, w] of list) { r -= w; if (r <= 0) { best = c; break; } }
    return (best || ['jab']).slice();
  }

  think(s, me, op) {
    const m = s.m;
    if (m.phase !== PH.FIGHT) { this.plan.length = 0; return 0; }
    let bits = 0;
    const dx = op.x - me.x, dz = op.z - me.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const L = this.L;
    const hurt = me.rock > 0 || me.hpH < 30;
    const frame = m.frame;

    // ---- defensive reaction to a new attack
    if (op.st === ST.ATTACK && op.atkF !== this.lastOppAtk) {
      this.lastOppAtk = op.atkF;
      const mv = MOVES[op.mv];
      const delay = L.react + Math.floor(Math.random() * 8) - 3;
      const r = Math.random();
      const bChance = L.block * (hurt ? 1.3 : 1), dChance = L.dodge;
      if (d < mv.range + 0.5 && delay < mv.S) {
        if (r < dChance) { this.defKind = 2; this.defAt = frame + delay; this.defUntil = frame + mv.S + mv.A + 2; }
        else if (r < dChance + bChance) { this.defKind = 1; this.defAt = frame + delay; this.defUntil = frame + mv.S + mv.A + 6; }
      }
    }
    if (this.defKind && frame >= this.defAt && frame <= this.defUntil) {
      if (this.defKind === 1) bits |= IN.BLOCK;
      else if (frame === this.defAt) bits |= IN.DODGE | (Math.random() < 0.5 ? IN.L : IN.R);
      if (frame === this.defUntil) this.defKind = 0;
      this.plan.length = 0;
      return bits;
    }

    // ---- footwork rhythm
    if (--this.moveHold <= 0) {
      this.moveHold = 25 + Math.floor(Math.random() * 50);
      const aggressive = Math.random() < L.aggr * (hurt ? 0.4 : 1) * (me.sta > 30 ? 1 : 0.5);
      this.wantD = aggressive ? 0.9 + Math.random() * 0.15 : 1.35 + Math.random() * 0.5;
      this.lat = Math.random() < 0.45 ? (Math.random() < 0.5 ? -1 : 1) : 0;
    }
    const center = Math.sqrt(me.x * me.x + me.z * me.z);
    if (me.st === ST.IDLE || me.st === ST.BLOCK) {
      if (d > this.wantD + 0.1) bits |= IN.F;
      else if (d < this.wantD - 0.15 && center < 3.2) bits |= IN.B;
      if (this.lat) bits |= this.lat < 0 ? IN.L : IN.R;
      if (center > 3.0) {
        // circle off the fence: pick the lateral direction that moves toward the center
        const rx = -me.fz, rz = me.fx; // fighter right
        const toC = -(me.x * rx + me.z * rz);
        bits = (bits & ~(IN.L | IN.R | IN.B)) | (toC > 0 ? IN.R : IN.L);
      }
      if (hurt && Math.random() < 0.5) bits |= IN.BLOCK;
    }

    // ---- offense
    if (this.cool > 0) this.cool--;
    if (this.plan.length === 0 && this.cool <= 0 && (me.st === ST.IDLE || me.st === ST.BLOCK)) {
      const wantAttack = d < 1.25 && Math.random() < 0.12 + L.aggr * 0.25;
      if (wantAttack && me.sta > 12) {
        this.plan = me.spec >= 100 && Math.random() < 0.5 ? ['super'] : this.pick();
        this.cool = L.think + Math.floor(Math.random() * L.think);
      }
    }
    if (this.plan.length) {
      const next = this.plan[0];
      const mv = MOVES[MV[next]];
      const canStart = me.st === ST.IDLE || me.st === ST.BLOCK ||
        (me.st === ST.ATTACK && me.mvHit && me.sf > MOVES[me.mv].S + MOVES[me.mv].A + 2);
      if (canStart && !(this.pressed)) {
        if (d <= mv.range + 0.35) {
          bits = (bits & (IN.L | IN.R)) | KEY[next];
          this.plan.shift();
          this.pressed = 2;
        } else if (me.st !== ST.ATTACK) {
          bits |= IN.F;
        }
      }
      if (me.st === ST.ATTACK && !me.mvHit && me.sf > MOVES[me.mv].S + MOVES[me.mv].A) this.plan.length = 0; // whiffed: abort combo
    }
    if (this.pressed > 0) this.pressed--;
    return bits;
  }
}
