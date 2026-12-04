// Online play: peer-to-peer WebRTC data channels (PeerJS) + rollback netcode.
// Both peers run the deterministic sim. Local input is applied with a small delay; the remote
// player's input is predicted and, when the real input arrives and differs, the sim is rewound
// to that frame and re-simulated. Fights stay responsive even at 100-150 ms ping.
import {Peer} from 'peerjs';
export {Rollback} from './rollback.js';

export const NET_VERSION = 'ic3';
const PREFIX = 'ironcage-mma-' + NET_VERSION + '-';

export function randomCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)];
  return s;
}

// ------------------------------------------------------------------ transport + lobby
export class NetSession {
  constructor({onStatus, onMessage, onClose, onPing}) {
    this.onStatus = onStatus || (() => {});
    this.onMessage = onMessage || (() => {});
    this.onClose = onClose || (() => {});
    this.onPing = onPing || (() => {});
    this.peer = null; this.ctrl = null; this.game = null;
    this.isHost = false; this.code = '';
    this.rtt = 0; this.pingTimer = null; this.closed = false;
  }

  peerOptions() {
    const p = new URLSearchParams(location.search);
    const o = {debug: 0};
    if (p.get('peerhost')) {
      o.host = p.get('peerhost'); o.port = +(p.get('peerport') || 9000); o.path = p.get('peerpath') || '/';
      o.secure = p.get('peersecure') === '1';
    }
    return o;
  }

  host() {
    this.isHost = true;
    return new Promise((resolve, reject) => {
      let opened = false, retries = 0;
      const tryOpen = (attempt) => {
        this.code = randomCode();
        const peer = new Peer(PREFIX + this.code, this.peerOptions());
        this.peer = peer;
        peer.on('open', () => { retries = 0; if (!opened) { opened = true; this.onStatus('waiting'); resolve(this.code); } });
        peer.on('error', (e) => {
          if (e.type === 'unavailable-id' && attempt < 4) { peer.destroy(); tryOpen(attempt + 1); return; }
          if (opened && this.ctrl) return; // signaling trouble after the players are connected does not matter
          if (e.type === 'network' && opened && retries < 5) return; // a drop while waiting: 'disconnected' retries
          this.onStatus('error', e.type || String(e));
          this.abort();
          reject(e);
        });
        peer.on('connection', (conn) => {
          if (conn.label === 'ctrl') { if (this.ctrl) { conn.close(); return; } this.ctrl = conn; this.wire(conn); }
          else if (conn.label === 'game') { if (this.game) { conn.close(); return; } this.game = conn; this.wire(conn); }
        });
        // keep the room alive if the link to the signaling server drops while waiting for the friend
        peer.on('disconnected', () => {
          if (!opened || this.ctrl || this.closed) return;
          if (retries++ < 5) setTimeout(() => { if (!this.closed && !peer.destroyed) peer.reconnect(); }, 1000 * retries);
          else { this.onStatus('error', 'network'); this.abort(); }
        });
      };
      tryOpen(0);
    });
  }

  join(code) {
    this.isHost = false;
    this.code = code.toUpperCase().trim();
    return new Promise((resolve, reject) => {
      const peer = new Peer(this.peerOptions());
      this.peer = peer;
      let done = false;
      const fail = (why) => { if (!done) { done = true; this.onStatus('error', why); this.abort(); reject(new Error(why)); } };
      peer.on('error', (e) => fail(e.type === 'peer-unavailable' ? 'no-room' : (e.type || String(e))));
      peer.on('open', () => {
        this.onStatus('connecting');
        const ctrl = peer.connect(PREFIX + this.code, {label: 'ctrl', reliable: true, serialization: 'json'});
        const game = peer.connect(PREFIX + this.code, {label: 'game', reliable: false, serialization: 'json'});
        this.ctrl = ctrl; this.game = game;
        this.wire(ctrl); this.wire(game);
        let open = 0;
        const ok = () => { if (++open === 2 && !done) { done = true; resolve(); } };
        ctrl.on('open', ok); game.on('open', ok);
        setTimeout(() => fail('timeout'), 20000);
      });
    });
  }

  wire(conn) {
    conn.on('data', (m) => {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'ping') { this.sendGame({t: 'pong', ts: m.ts}); return; }
      if (m.t === 'pong') { this.rtt = this.rtt ? this.rtt * 0.8 + (performance.now() - m.ts) * 0.2 : performance.now() - m.ts; this.onPing(this.rtt); return; }
      this.onMessage(m, conn.label);
    });
    conn.on('open', () => {
      if (this.ctrl && this.game && this.ctrl.open && this.game.open) {
        this.onStatus('connected');
        if (!this.pingTimer) this.pingTimer = setInterval(() => this.sendGame({t: 'ping', ts: performance.now()}), 1000);
      }
    });
    conn.on('close', () => this.close('peer-left'));
    conn.on('error', () => this.close('conn-error'));
    if (conn.peerConnection) {
      conn.peerConnection.addEventListener('iceconnectionstatechange', () => {
        const st = conn.peerConnection && conn.peerConnection.iceConnectionState;
        if (st === 'failed' || st === 'closed') this.close('ice-' + st);
      });
    }
  }

  // give up before a game started: stop PeerJS quietly (the error has already been shown)
  abort() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.pingTimer);
    try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ }
  }

  sendCtrl(m) { if (this.ctrl && this.ctrl.open) this.ctrl.send(m); }
  sendGame(m) { if (this.game && this.game.open) this.game.send(m); }

  close(reason = 'closed') {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.pingTimer);
    try { this.sendCtrl({t: 'bye'}); } catch (e) { /* ignore */ }
    try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ }
    this.onClose(reason);
  }
}
