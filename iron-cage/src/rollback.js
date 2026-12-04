// Rollback netcode core (transport agnostic, unit-tested in test/rollback.test.mjs).
// Both peers run the deterministic sim. Local input is applied with a small delay; the remote
// player's input is predicted and, when the real input arrives and differs, the sim is rewound
// to that frame and re-simulated.
import {step, cloneState, checksum} from './sim.js';

const MAX_PREDICT = 14;      // how far ahead of confirmed remote input we may run
const SEND_WINDOW = 40;      // max inputs per packet (redundancy)

export class Rollback {
  constructor(state, local, {delay = 2, onEvents = null, onFrame = null, send = null} = {}) {
    this.state = state;
    this.frame = 0;                 // next frame to simulate
    this.local = local;             // 0 or 1
    this.delay = delay;
    this.inp = [[], []];            // known inputs by frame
    this.used = [];                 // remote input used when frame was simulated
    this.snap = new Map();          // frame -> state before simulating that frame
    this.remoteKnown = -1;          // remote inputs known for all frames <= remoteKnown
    this.rollFrom = Infinity;
    this.onEvents = onEvents;
    this.onFrame = onFrame;
    this.send = send;
    this.ackedByRemote = -1;        // remote has our inputs up to this frame
    this.lastRemoteFrame = 0;       // remote's current frame (from packets)
    this.rollbacks = 0; this.maxRoll = 0; this.stalls = 0;
    this.checks = new Map(); this.remoteChecks = new Map(); this.lastCheck = 0; this.desync = false;
    for (let f = 0; f < delay; f++) { this.inp[0][f] = 0; this.inp[1][f] = 0; }
    this.remoteKnown = delay - 1;
  }

  get remote() { return 1 - this.local; }

  // sample local input for (frame + delay)
  addLocal(bits) {
    const f = this.frame + this.delay;
    if (this.inp[this.local][f] === undefined) this.inp[this.local][f] = bits;
    return f;
  }

  receive(first, bits, remoteFrame, ack) {
    if (ack !== undefined && ack > this.ackedByRemote) this.ackedByRemote = ack;
    if (remoteFrame !== undefined) this.lastRemoteFrame = Math.max(this.lastRemoteFrame, remoteFrame);
    const R = this.remote;
    for (let i = 0; i < bits.length; i++) {
      const f = first + i;
      if (this.inp[R][f] !== undefined) continue;
      this.inp[R][f] = bits[i];
      if (f < this.frame && this.used[f] !== bits[i]) this.rollFrom = Math.min(this.rollFrom, f);
    }
    while (this.inp[R][this.remoteKnown + 1] !== undefined) this.remoteKnown++;
  }

  predict(f) {
    const R = this.remote;
    if (this.inp[R][f] !== undefined) return this.inp[R][f];
    return this.inp[R][this.remoteKnown] || 0; // players usually keep holding what they held
  }

  simFrame(f, emit) {
    this.snap.set(f, cloneState(this.state));
    const li = this.inp[this.local][f] ?? 0;
    const ri = this.predict(f);
    this.used[f] = ri;
    const i0 = this.local === 0 ? li : ri, i1 = this.local === 0 ? ri : li;
    step(this.state, i0, i1);
    if (this.onFrame) this.onFrame(f, this.state);
    if (emit && this.onEvents && this.state.ev.length) this.onEvents(this.state.ev, f);
  }

  // re-simulate from the earliest frame whose remote input was mispredicted
  applyRollback() {
    if (this.rollFrom < this.frame) {
      const from = this.rollFrom;
      const s = this.snap.get(from);
      if (s) {
        this.state = cloneState(s);
        this.rollbacks++; this.maxRoll = Math.max(this.maxRoll, this.frame - from);
        for (let f = from; f < this.frame; f++) this.simFrame(f, true);
      }
    }
    this.rollFrom = Infinity;
  }

  // advance one frame; returns false if we must wait for the remote player
  advance() {
    this.applyRollback();
    if (this.frame - this.remoteKnown > MAX_PREDICT) { this.stalls++; return false; }
    this.simFrame(this.frame, true);
    this.frame++;
    this.verify();
    // drop old snapshots
    const keep = Math.min(this.remoteKnown, this.frame) - 2;
    for (const k of this.snap.keys()) if (k < keep) this.snap.delete(k);
    return true;
  }

  // checksums of fully confirmed frames, exchanged to detect desyncs
  verify() {
    const confirmed = Math.min(this.remoteKnown + 1, this.frame - 1);
    for (let f = this.lastCheck + 120; f <= confirmed; f += 120) {
      const s = this.snap.get(f);
      if (!s) { this.lastCheck = f; continue; }
      const h = checksum(s);
      this.checks.set(f, h);
      this.lastCheck = f;
      if (this.send) this.send({t: 'ck', f, h});
      this.compare(f);
    }
  }

  remoteCheck(f, h) { this.remoteChecks.set(f, h); this.compare(f); }

  compare(f) {
    if (this.checks.has(f) && this.remoteChecks.has(f) && this.checks.get(f) !== this.remoteChecks.get(f)) this.desync = f;
  }

  // packet with our unacknowledged inputs
  packet() {
    const L = this.local;
    const last = this.inp[L].length - 1;
    const first = Math.max(this.ackedByRemote + 1, last - SEND_WINDOW + 1, 0);
    const b = [];
    for (let f = first; f <= last; f++) b.push(this.inp[L][f] ?? 0);
    return {t: 'in', s: first, b, cf: this.frame, ack: this.remoteKnown};
  }
}

