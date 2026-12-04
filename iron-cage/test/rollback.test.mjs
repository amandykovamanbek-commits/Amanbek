// Rollback netcode test: two peers over a simulated lossy, jittery link must end in exactly
// the same state as a reference run that knew all inputs up front.
import {createMatch, step, checksum, cloneState, PH, ST} from '../src/sim.js';
import {Rollback} from '../src/rollback.js';
import {AI} from '../src/ai.js';

function run(seed, latency, jitter, loss, frames) {
  let rs = seed;
  const rnd = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };
  const opts = {p0: 2, p1: 5, rounds: 3, roundSec: 30, seed: 777};
  const A = new Rollback(createMatch(opts), 0, {delay: 2});
  const B = new Rollback(createMatch(opts), 1, {delay: 2});
  const aiA = new AI(3, 0.4), aiB = new AI(3, 0.7);
  const queue = []; // {at, to, msg}
  let now = 0;
  const send = (to, msg) => { if (rnd() < loss) return; queue.push({at: now + latency + rnd() * jitter, to, msg: JSON.parse(JSON.stringify(msg))}); };
  let stallsA = 0, stallsB = 0;
  for (let t = 0; t < frames; t++) {
    now = t * 16.667;
    // deliver
    for (let i = queue.length - 1; i >= 0; i--) {
      const q = queue[i];
      if (q.at <= now) { queue.splice(i, 1); const R = q.to === 'A' ? A : B; if (q.msg.t === 'in') R.receive(q.msg.s, q.msg.b, q.msg.cf, q.msg.ack); }
    }
    // each peer samples input from its own (predicted) view of the game
    for (const [P, ai, me, name] of [[A, aiA, 0, 'A'], [B, aiB, 1, 'B']]) {
      const s = P.state;
      const bits = ai.think(s, s.f[me], s.f[1 - me]);
      if (P.frame + P.delay >= P.inp[P.local].length) P.addLocal(bits);
      const ok = P.advance();
      if (!ok) { if (name === 'A') stallsA++; else stallsB++; }
      send(name === 'A' ? 'B' : 'A', P.packet());
    }
  }
  // drain: deliver everything, then advance until both are fully confirmed at the same frame
  for (let k = 0; k < 400; k++) {
    now += 16.667;
    for (const q of queue.splice(0)) { const R = q.to === 'A' ? A : B; if (q.msg.t === 'in') R.receive(q.msg.s, q.msg.b, q.msg.cf, q.msg.ack); }
    send('B', A.packet()); send('A', B.packet());
  }
  // apply the corrections that arrived during the drain (no new frames are simulated)
  A.applyRollback(); B.applyRollback();
  // reference: replay the exact inputs both peers committed
  const target = Math.min(A.frame, B.frame, A.remoteKnown + 1, B.remoteKnown + 1);
  const ref = createMatch(opts);
  for (let f = 0; f < target; f++) step(ref, A.inp[0][f] ?? 0, B.inp[1][f] ?? 0);
  // bring both peers to exactly `target` frames using their snapshots (re-simulate from confirmed snapshot)
  const at = (P) => {
    const s = cloneState(P.snap.get(Math.min(...[...P.snap.keys()].filter(k => k <= target).slice(-1))) || P.state);
    let f = s.m.frame;
    while (f < target) { step(s, P.inp[0][f] ?? 0, P.inp[1][f] ?? 0); f++; }
    return s;
  };
  // simplest exact check: re-run each peer's own input log from scratch
  const replay = (P) => { const s = createMatch(opts); for (let f = 0; f < target; f++) step(s, P.inp[0][f] ?? 0, P.inp[1][f] ?? 0); return s; };
  const ca = checksum(replay(A)), cb = checksum(replay(B)), cr = checksum(ref);
  // live state check: each peer's live state at its current frame vs reference replay to that frame
  const live = (P) => { const s = createMatch(opts); for (let f = 0; f < P.frame; f++) step(s, P.inp[0][f] ?? 0, P.inp[1][f] ?? 0); return checksum(s) === checksum(P.state); };
  return {target, ca, cb, cr, liveA: live(A), liveB: live(B), rbA: A.rollbacks, rbB: B.rollbacks, maxA: A.maxRoll, maxB: B.maxRoll, stallsA, stallsB, desync: A.desync || B.desync,
    phase: ref.m.phase, hp: ref.f.map(f => [f.hpH.toFixed(1), f.hpB.toFixed(1), f.landed, f.thrown, f.kds]), winner: ref.m.winner, method: ref.m.method};
}

let fail = 0;
for (const [lat, jit, loss] of [[0, 0, 0], [40, 10, 0], [80, 40, 0.05], [140, 60, 0.15]]) {
  const r = run(42 + lat, lat, jit, loss, 5400);
  const ok = r.ca === r.cb && r.ca === r.cr && r.liveA && r.liveB && !r.desync;
  if (!ok) fail++;
  console.log(ok ? 'PASS' : 'FAIL', `lat=${lat} jit=${jit} loss=${loss}`, JSON.stringify(r));
}
process.exit(fail ? 1 : 0);
