// IRON CAGE — MMA 3D. Game shell: menus, local fights vs CPU, online fights, presentation.
import * as THREE from 'three';
import {loadAssets} from './assets.js';
import {ROSTER} from './roster.js';
import {createMatch, step, cloneState, ST, PH, MOVES, METHOD, FPS} from './sim.js';
import {FighterView} from './fighter.js';
import {Arena, drawJumbo} from './arena.js';
import {Renderer, CameraDirector, QUALITY} from './render.js';
import {Input} from './input.js';
import {TouchControls} from './touch.js';
import {AI, AI_LEVELS} from './ai.js';
import {GameAudio} from './audio.js';
import {NetSession, Rollback, NET_VERSION} from './net.js';
import {Particles} from './fx.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const DT = 1 / FPS;
const METHOD_TXT = {[METHOD.KO]: 'Нокаут', [METHOD.TKO]: 'Технический нокаут', [METHOD.UD]: 'Единогласное решение судей',
  [METHOD.SD]: 'Раздельное решение судей', [METHOD.MD]: 'Решение большинства судей', [METHOD.DRAW]: 'Решение судей'};
const ROUND_WORDS = ['первый', 'второй', 'третий', 'четвёртый', 'пятый'];
const fmtTime = frames => { const s = Math.ceil(frames / FPS); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('ic_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem('ic_' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};

class Game {
  constructor() {
    this.mode = 'boot';
    this.acc = 0;
    this.paused = false;
    this.local = 0;
    this.seen = new Set();
    this.seenQ = [];
    this.hist = new Map();
    this.replay = null;
    this.hitstop = 0;
    this.excite = 0.25;
    this.lastHud = {};
    this.focusV = new THREE.Vector3();
    this.opts = {
      p0: store.get('p0', 0), p1: store.get('p1', 4), ai: store.get('ai', 1), rounds: store.get('rounds', 3), sec: store.get('sec', 90),
    };
    this.quality = store.get('quality', 2);
    this.showFps = store.get('fps', false);
  }

  progress(p, txt) { $('#loadbar').style.width = (p * 100) + '%'; if (txt) $('#loadtxt').textContent = txt; }

  async boot() {
    this.progress(0.05, 'Запуск 3D-движка…');
    await new Promise(r => setTimeout(r, 30));
    this.R = new Renderer($('#view'), this.quality);
    this.scene = this.R.scene;
    this.progress(0.15, 'Строим октагон и трибуны…');
    await new Promise(r => setTimeout(r, 30));
    this.arena = new Arena(this.R.renderer, this.scene, Math.min(2, this.quality));
    this.progress(0.35, 'Загрузка бойцов и анимаций…');
    this.assets = await loadAssets();
    this.progress(0.7, 'Подготовка…');
    this.fx = new Particles(this.scene);
    this.fx.onLand = (x, z) => { if (Math.random() < 0.25 && Math.hypot(x, z) < 4.5) this.arena.stain(x, z, 0.02 + Math.random() * 0.03, 0.5); };
    this.cd = new CameraDirector(this.R.camera);
    this.input = new Input();
    this.audio = new GameAudio();
    this.views = [null, null];
    this.startDemo();
    this.progress(0.85, 'Компиляция шейдеров…');
    try { await this.R.renderer.compileAsync(this.scene, this.R.camera); } catch (e) { /* optional */ }
    this.progress(1, 'Готово');
    this.bindUI();
    $('#loading').classList.add('hidden');
    this.show('menu');
    this.last = performance.now();
    this.fpsT = 0; this.fpsN = 0; this.lowFps = 0;
    requestAnimationFrame(t => this.frame(t));
    window.__ready = true;
    const m = location.hash.match(/join=([A-Za-z0-9]{5})/);
    if (m) { this.openOnline(); $('#onCode').value = m[1].toUpperCase(); }
    else if (location.hash === '#online') this.openOnline();
  }

  // ---------------------------------------------------------------- views
  setFighters(r0, r1) {
    for (let k = 0; k < 2; k++) {
      const r = k === 0 ? r0 : r1;
      if (this.views[k] && this.views[k].entry === ROSTER[r]) continue;
      if (this.views[k]) { this.scene.remove(this.views[k].root); this.views[k].dispose(); }
      this.views[k] = new FighterView(this.assets, ROSTER[r]);
      this.scene.add(this.views[k].root);
    }
  }

  // ---------------------------------------------------------------- modes
  startDemo() {
    const a = Math.floor(Math.random() * ROSTER.length);
    let b = Math.floor(Math.random() * (ROSTER.length - 1)); if (b >= a) b++;
    this.state = createMatch({p0: a, p1: b, rounds: 99, roundSec: 600, seed: (Math.random() * 1e9) | 0});
    this.state.m.introLen = 30;
    this.setFighters(a, b);
    this.demoAI = [new AI(2, 0.5), new AI(2, 0.6)];
    this.mode = 'demo';
    this.local = 0;
    this.cd.mode = 'fight';
    this.resetPresentation();
  }

  resetPresentation() {
    this.seen.clear(); this.seenQ.length = 0;
    this.hist.clear();
    this.replay = null; this.koInfo = null; this.replayDone = false;
    this.acc = 0; this.hitstop = 0; this.slowmo = 0;
    this.prev = this.state.f.map(f => ({x: f.x, z: f.z}));
    $('#letterbox').classList.remove('on');
    $('#replay').classList.add('hidden');
    $('#hud').style.opacity = 1;
    this.R.grade.uniforms.uSat.value = 1;
    this.resultShown = false;
    this.breakShown = 0;
    this.lastJumbo = -1;
  }

  startLocal() {
    const o = this.opts;
    this.audio.init();
    this.audio.stopMusic();
    this.state = createMatch({p0: o.p0, p1: o.p1, rounds: o.rounds, roundSec: o.sec, seed: (Math.random() * 1e9) | 0});
    this.setFighters(o.p0, o.p1);
    const opp = ROSTER[o.p1].stats;
    this.ai = new AI(o.ai, Math.min(1, Math.max(0, (opp.kicks - 4) / 6)));
    this.mode = 'local';
    this.local = 0;
    this.paused = false;
    this.cd.mode = 'intro'; this.cd.t = 0;
    this.resetPresentation();
    this.hideAll();
    $('#hud').classList.remove('hidden');
    this.setupHud();
    this.hintTimer = 8;
    this.enterFight();
  }

  startOnline(cfg) {
    this.audio.init();
    this.audio.stopMusic();
    const s = createMatch({p0: cfg.p0, p1: cfg.p1, rounds: cfg.rounds, roundSec: cfg.sec, seed: cfg.seed});
    this.setFighters(cfg.p0, cfg.p1);
    this.local = this.net.isHost ? 0 : 1;
    this.rb = new Rollback(s, this.local, {
      delay: 2,
      onEvents: (ev) => { this.state = this.rb.state; this.handleEvents(ev); },
      onFrame: (f, st) => this.record(st),
      send: (m) => this.sendGame(m),
    });
    this.state = s;
    this.matchId = cfg.seed;
    this.desyncWarned = false;
    this.mode = 'online';
    this.paused = false;
    this.syncCount = 0;
    this.cd.mode = 'intro'; this.cd.t = 0;
    this.resetPresentation();
    this.hideAll();
    $('#hud').classList.remove('hidden');
    this.setupHud();
    this.hintTimer = 8;
    this.enterFight();
  }

  quitToMenu() {
    if (this.net) { this.net.close('quit'); this.net = null; }
    this.rb = null;
    $('#hud').classList.add('hidden');
    document.body.classList.remove('infight');
    if (this.touch) this.touch.show(false);
    $('#banner').innerHTML = '';
    this.paused = false;
    this.startDemo();
    this.show('menu');
    this.audio.startMusic();
  }

  // ---------------------------------------------------------------- main loop
  frame(t) {
    requestAnimationFrame(tt => this.frame(tt));
    let dt = (t - this.last) / 1000;
    this.last = t;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.25);
    this.fpsT += dt; this.fpsN++;
    if (this.fpsT >= 1) {
      const fps = this.fpsN / this.fpsT;
      if (this.showFps) { $('#fps').classList.remove('hidden'); $('#fps').textContent = fps.toFixed(0) + ' FPS · ' + QUALITY[this.R.qualityIdx].name + (this.rb ? ` · откатов ${this.rb.rollbacks}` : ''); }
      if ((this.mode === 'local' || this.mode === 'online') && fps < 38 && this.R.qualityIdx > 0) {
        if (++this.lowFps >= 4) { this.lowFps = 0; this.R.setQuality(this.R.qualityIdx - 1); this.toast('Качество графики понижено для плавности: ' + QUALITY[this.R.qualityIdx].name); }
      } else this.lowFps = 0;
      this.fpsT = 0; this.fpsN = 0;
    }
    this.update(dt);
    this.render(dt);
  }

  update(dt) {
    if (this.mode === 'demo') {
      this.acc += dt;
      let n = 0;
      while (this.acc >= DT && n++ < 5) {
        this.acc -= DT;
        const s = this.state;
        this.savePrev();
        step(s, this.demoAI[0].think(s, s.f[0], s.f[1]), this.demoAI[1].think(s, s.f[1], s.f[0]));
        this.handleEvents(s.ev, true);
        if (s.m.phase === PH.OVER && s.m.phaseF > 200) { this.startDemo(); break; }
      }
    } else if (this.mode === 'local') {
      if (this.paused) { this.acc = 0; return; }
      const scale = this.slowmo > 0 ? 0.35 : 1;
      this.acc += dt * scale;
      let n = 0;
      while (this.acc >= DT && n++ < 5) {
        this.acc -= DT;
        if (this.hitstop > 0) { this.hitstop--; continue; }
        const s = this.state;
        this.savePrev();
        const i0 = this.input.sample();
        const i1 = this.ai.think(s, s.f[1], s.f[0]);
        step(s, i0, i1);
        this.record(s);
        this.handleEvents(s.ev);
      }
      if (this.slowmo > 0) this.slowmo -= dt;
    } else if (this.mode === 'online' && this.rb) {
      this.acc += dt;
      let n = 0;
      const rb = this.rb;
      // time sync: estimate how far ahead of the remote player we are
      const remoteNow = rb.lastRemoteFrame + (this.net.rtt / 2) / (1000 / FPS);
      const ahead = rb.frame - remoteNow;
      if (ahead < -4) this.acc += DT; // we are behind: catch up
      while (this.acc >= DT && n++ < 6) {
        this.acc -= DT;
        if (ahead > 2 && (this.syncCount++ % 6 === 0)) { this.sendGame(rb.packet()); continue; }
        if (rb.frame + rb.delay >= rb.inp[rb.local].length) rb.addLocal(this.input.sample());
        this.savePrev();
        rb.advance();
        this.state = rb.state;
        this.sendGame(rb.packet());
      }
      if (rb.desync && !this.desyncWarned) { this.desyncWarned = true; this.toast('Внимание: рассинхронизация с соперником'); }
    }
  }

  // in-match packets carry the match id so late packets from a previous match are ignored
  sendGame(m) { if (this.net) { m.mid = this.matchId; this.net.sendGame(m); } }

  savePrev() {
    const f = this.state.f;
    this.prev[0].x = f[0].x; this.prev[0].z = f[0].z; this.prev[1].x = f[1].x; this.prev[1].z = f[1].z;
  }

  // history of recent frames for the knockout replay
  record(s) {
    if (s.m.phase !== PH.FIGHT && s.m.phase !== PH.KO) return;
    if (this.koInfo && s.m.frame > this.koInfo.frame + 60) return; // aftermath captured; keep the clip intact
    this.hist.set(s.m.frame, cloneState(s));
    if (!this.koInfo) this.hist.delete(s.m.frame - 300);
  }

  // ---------------------------------------------------------------- presentation of sim events
  handleEvents(evs, demo = false) {
    for (const e of evs) {
      const key = e.f + ':' + e.k + ':' + e.a + ':' + (e.v ?? '');
      if (this.seen.has(key)) continue;
      this.seen.add(key); this.seenQ.push(key);
      if (this.seenQ.length > 400) this.seen.delete(this.seenQ.shift());
      this.onEvent(e, demo);
    }
  }

  side(id) { return id === this.local ? 'l' : 'r'; }
  nameOf(id) { return ROSTER[this.state.f[id].ri].name; }

  onEvent(e, demo) {
    const A = this.audio, s = this.state;
    switch (e.k) {
      case 'hit': {
        const mv = MOVES[e.mv];
        const v = s.f[e.v], att = s.f[e.a];
        if (!demo) A.hit(e.p, e.z, e.bl, mv.kick);
        if (!demo && this.isTouch && !e.bl && e.v === this.local) this.touch.buzz(e.p > 0.6 ? 45 : 18);
        const view = this.views[e.v];
        if (view) {
          const p = new THREE.Vector3();
          view.boneWorld(e.z === 0 ? 'head' : 'spine_02', p);
          if (!e.bl) {
            const blood = e.z === 0 && v.hpH < 55 && e.p > 0.35;
            this.fx.spawn(p, new THREE.Vector3(att.fx, 0, att.fz), Math.round(6 + e.p * 26), blood, e.p);
          }
        }
        if (!e.bl) {
          this.excite = Math.min(1, this.excite + e.p * 0.35);
          if (!demo) {
            this.cd.addTrauma(0.18 + e.p * 0.55);
            if (this.mode === 'local' && e.p > 0.35) this.hitstop = Math.min(5, Math.round(e.p * 6));
            if (e.p > 0.6) A.react('ooh');
            if (e.c) this.pop('КОНТРУДАР!', this.side(e.a), 'gold');
            if (e.p > 0.75 && e.z === 0) this.pop('МОЩНО!', this.side(e.a));
          }
        } else if (!demo) this.cd.addTrauma(0.08);
        break;
      }
      case 'swing': if (!demo) A.whoosh(MOVES[e.mv].kick, MOVES[e.mv].dmg >= 14); break;
      case 'evade': if (!demo) { this.pop('УКЛОН!', this.side(e.a), 'gold'); } break;
      case 'rocked': if (!demo) { this.pop('ПОТРЯСЁН!', this.side(e.a)); A.react('ooh'); } this.excite = Math.min(1, this.excite + 0.3); break;
      case 'kd':
        this.excite = 1;
        if (!demo) {
          this.banner('НОКДАУН!', this.nameOf(1 - e.a) + ' роняет соперника');
          if (this.isTouch && e.a === this.local) this.touch.buzz([80, 60, 120]);
          setTimeout(() => A.thud(), 380);
          A.react('roar');
          A.say('Нокдаун!', {interrupt: true});
          this.cd.addTrauma(0.7);
          if (this.mode === 'local') this.slowmo = 0.6;
        }
        break;
      case 'ko':
      case 'tko':
        this.excite = 1;
        if (!demo) {
          this.banner(e.k === 'ko' ? 'НОКАУТ!' : 'ТЕХНИЧЕСКИЙ НОКАУТ!', '');
          if (e.k === 'ko') setTimeout(() => A.thud(), 600);
          A.react('roar');
          A.say(e.k === 'ko' ? 'Нокаут!' : 'Рефери останавливает бой!');
          this.cd.addTrauma(1);
          this.R.grade.uniforms.uFlash.value = 0.6;
          this.koInfo = {frame: e.f, victim: e.a, at: performance.now()};
          if (this.mode === 'local') this.slowmo = 1.2;
          A.bell(5);
        }
        break;
      case 'intro':
        if (!demo) {
          const r = e.r;
          this.banner('РАУНД ' + r, r === s.m.rounds ? 'ФИНАЛЬНЫЙ РАУНД' : `ИЗ ${s.m.rounds}`);
          if (r === 1) {
            A.say(`Дамы и господа! В синем углу — ${this.nameOf(0)}! В красном углу — ${this.nameOf(1)}! Раунд ${ROUND_WORDS[r - 1] || r}!`, {rate: 1.0});
          } else A.say(`Раунд ${ROUND_WORDS[r - 1] || r}!`);
          this.cd.mode = r === 1 ? 'intro' : 'fight';
          this.cd.t = 0;
          $('#break').classList.add('hidden');
        }
        break;
      case 'fight':
        if (!demo) { this.banner('БОЙ!', ''); A.bell(1); A.say('Бой!', {interrupt: false}); A.react('cheer'); }
        this.cd.mode = 'fight';
        this.excite = Math.max(this.excite, 0.55);
        break;
      case 'clapper': if (!demo) { A.clapper(); this.pop('10 СЕКУНД', 'c', 'gold'); } break;
      case 'bell':
        if (!demo) { A.bell(3); this.banner('КОНЕЦ РАУНДА', ''); A.react('cheer'); }
        this.excite = Math.max(this.excite, 0.6);
        break;
      case 'break': if (!demo) { this.showBreak(); this.cd.mode = 'corner'; } break;
      case 'decision':
        if (!demo) { this.banner('РЕШЕНИЕ СУДЕЙ', ''); A.say('Бой продлился все раунды. Решение судей!'); }
        break;
      case 'verdict':
        if (!demo) {
          const m = s.m;
          if (m.winner < 0) { A.say('Ничья!'); this.banner('НИЧЬЯ', ''); }
          else { A.say(`${METHOD_TXT[m.method]}. Победитель — ${this.nameOf(m.winner)}!`); this.banner('ПОБЕДА', this.nameOf(m.winner)); A.react('roar'); }
        }
        break;
      case 'over': break;
      default: break;
    }
  }

  // ---------------------------------------------------------------- rendering
  viewData() {
    // KO replay (slow motion) once the knockout has settled
    if (this.koInfo && !this.replay && !this.replayDone && this.state.m.frame > this.koInfo.frame + 3 &&
        this.state.m.method !== METHOD.KO && this.state.m.method !== METHOD.TKO) {
      this.koInfo = null; // an online rollback correction undid the knockout
    }
    if (this.koInfo && !this.replay && !this.replayDone && performance.now() - this.koInfo.at > 1500) {
      // replay up to ~1.7 s before the finishing blow (less if the round had only just started);
      // wait until the aftermath has been simulated (slow motion after a KO delays it)
      const ko = this.koInfo.frame, last = ko + 45;
      if (this.state.m.frame >= last) {
        let first = ko - 100;
        while (first < ko - 20 && !this.hist.has(first)) first++;
        if (this.hist.has(first) && this.hist.has(last)) {
          this.replay = {f: first, end: last, victim: this.koInfo.victim};
          $('#letterbox').classList.add('on'); $('#replay').classList.remove('hidden');
          $('#hud').style.opacity = 0;
          this.R.grade.uniforms.uSat.value = 0.7;
        } else this.replayDone = true;
      }
    }
    if (this.replay) {
      const r = this.replay;
      const i = Math.floor(r.f), sub = r.f - i;
      const a = this.hist.get(i), b = this.hist.get(Math.min(i + 1, r.end)) || a;
      if (!a) { this.endReplay(); return this.liveData(); }
      return {s: a, sub, interp: [0, 1].map(k => ({x: a.f[k].x + (b.f[k].x - a.f[k].x) * sub, z: a.f[k].z + (b.f[k].z - a.f[k].z) * sub})), timeScale: 0.3};
    }
    return this.liveData();
  }

  liveData() {
    const s = this.state;
    const sub = this.mode === 'local' && this.paused ? 0 : Math.min(1, this.acc / DT);
    const interp = [0, 1].map(k => ({x: this.prev[k].x + (s.f[k].x - this.prev[k].x) * sub, z: this.prev[k].z + (s.f[k].z - this.prev[k].z) * sub}));
    return {s, sub: this.hitstop > 0 ? 0 : sub, interp, timeScale: (this.mode === 'local' && this.paused) ? 0 : (this.slowmo > 0 ? 0.35 : 1)};
  }

  endReplay() {
    this.replay = null; this.replayDone = true;
    $('#letterbox').classList.remove('on'); $('#replay').classList.add('hidden');
    $('#hud').style.opacity = 1;
    this.R.grade.uniforms.uSat.value = 1;
    this.cd.mode = 'ko'; this.cd.t = 0;
  }

  render(dt) {
    const vd = this.viewData();
    const s = vd.s;
    const vdt = dt * vd.timeScale;
    if (this.replay) {
      this.replay.f += dt * FPS * 0.3;
      if (this.replay.f >= this.replay.end) this.endReplay();
    }
    for (let k = 0; k < 2; k++) this.views[k].update(s.f[k], s.f[1 - k], s.m, vdt, vd.sub, vd.interp[k]);
    // camera
    const L = vd.interp[this.local], Rm = vd.interp[1 - this.local];
    const opts = {};
    // knockout shots frame the victim's body (it falls away from the sim position)
    if (this.replay) { this.cd.mode = 'replay'; opts.focus = this.views[this.replay.victim].boneWorld('spine_02', this.focusV); }
    else if (this.cd.mode === 'ko' && this.koInfo) opts.focus = this.views[this.koInfo.victim].boneWorld('spine_02', this.focusV);
    if (this.mode === 'demo' && this.cd.mode !== 'fight') this.cd.mode = 'fight';
    this.cd.update(dt, L, Rm, opts);
    const mid = new THREE.Vector3((L.x + Rm.x) / 2, 1.0, (L.z + Rm.z) / 2);
    this.excite = Math.max(0.22, this.excite - dt * 0.08);
    this.arena.excite = this.excite;
    this.arena.update(dt, this.R.camera.position, mid);
    this.audio.setExcite(this.mode === 'demo' ? 0.25 : this.excite);
    this.fx.update(vdt);
    this.fx.mat.uniforms.uScale.value = this.R.renderer.domElement.height * 0.9;
    const fl = this.R.grade.uniforms.uFlash;
    fl.value = Math.max(0, fl.value - dt * 2.5);
    if (this.mode === 'local' || this.mode === 'online') this.updateHud(dt);
    this.updateJumbo();
    this.R.render();
  }

  updateJumbo() {
    const m = this.state.m;
    const sec = Math.ceil(m.time / FPS);
    if (sec === this.lastJumbo) return;
    this.lastJumbo = sec;
    const f = this.state.f;
    const short = n => ROSTER[n].name.split(' ')[1].toUpperCase();
    drawJumbo(this.arena.jumbo, {
      title: this.mode === 'demo' ? 'IRON CAGE · FIGHT NIGHT' : 'IRON CAGE · ГЛАВНЫЙ БОЙ',
      a: short(f[0].ri), b: short(f[1].ri),
      time: m.phase === PH.FIGHT || m.phase === PH.INTRO ? fmtTime(m.time) : (m.phase >= PH.KO ? 'FINAL' : fmtTime(m.time)),
      sub: m.phase === PH.BREAK ? 'ПЕРЕРЫВ' : `РАУНД ${m.round}`,
    });
  }

  // ---------------------------------------------------------------- HUD
  setupHud() {
    const s = this.state;
    for (const [sel, id] of [['#hudA', this.local], ['#hudB', 1 - this.local]]) {
      const r = ROSTER[s.f[id].ri];
      $(sel + ' .nm').textContent = r.flag + ' ' + r.name.toUpperCase();
      $(sel + ' small').textContent = '«' + r.nick + '»' + (this.mode === 'online' ? (id === this.local ? ' · ВЫ' : ' · СОПЕРНИК') : '');
    }
    this.lastHud = {};
    this.keyHint = this.keyHint || $('#hudHint').innerHTML;
    $('#hudHint').innerHTML = this.isTouch ? 'Ведите пальцем по кнопкам, не отрывая его, — удары свяжутся в комбо' : this.keyHint;
    $('#hudHint').style.opacity = 1;
  }

  updateHud(dt) {
    const s = this.state, m = s.m;
    const set = (key, val, fn) => { if (this.lastHud[key] !== val) { this.lastHud[key] = val; fn(val); } };
    [['#hudA', this.local], ['#hudB', 1 - this.local]].forEach(([sel, id]) => {
      const f = s.f[id];
      const h = Math.max(0, Math.min(1, f.hpH / 100));
      set(sel + 'h', h.toFixed(3), v => {
        const el = $(sel + ' .val');
        el.style.transform = `scaleX(${v})`;
        el.classList.toggle('mid', v < 0.5 && v >= 0.25); el.classList.toggle('low', v < 0.25);
        $(sel + ' .lag').style.transform = `scaleX(${v})`;
      });
      set(sel + 'b', (Math.max(0, f.hpB) / 100).toFixed(3), v => { $(sel + ' .body i').style.transform = `scaleX(${v})`; });
      set(sel + 's', (f.sta / 100).toFixed(2), v => { $(sel + ' .sta i').style.transform = `scaleX(${v})`; });
      set(sel + 'x', Math.floor(f.spec / 20), v => {
        $$(sel + ' .spec i').forEach((el, i) => el.classList.toggle('on', i < v));
        $(sel + ' .spec').classList.toggle('full', v >= 5);
      });
    });
    if (this.isTouch) {
      set('tspec', Math.floor(s.f[this.local].spec), v => this.touch.setSpec(v));
      // a phone turned upright mid-fight: pause until it is turned back
      if (this.mode === 'local' && !this.paused && m.phase === PH.FIGHT && this.portrait.matches) this.setPause(true);
    }
    set('round', m.round + '/' + m.rounds, () => { $('#hudRound').textContent = `РАУНД ${m.round} / ${m.rounds}`; });
    set('time', fmtTime(m.time), v => { $('#hudTime').textContent = v; $('#hudTime').classList.toggle('warn', m.time < 10 * FPS && m.phase === PH.FIGHT); });
    if (this.mode === 'online') set('ping', Math.round(this.net ? this.net.rtt : 0), v => { $('#hudPing').textContent = `пинг ${v} мс`; });
    else set('ping', '', () => { $('#hudPing').textContent = ''; });
    if (this.hintTimer > 0) { this.hintTimer -= dt; if (this.hintTimer <= 0) $('#hudHint').style.opacity = 0; }
    // results after the replay / decision
    if (m.phase === PH.OVER && !this.resultShown && !this.replay && (!this.koInfo || this.replayDone)) {
      this.resultShown = true;
      setTimeout(() => this.showResult(), this.koInfo ? 1200 : 300);
    }
    if (m.phase === PH.BREAK && m.phaseF > 270) $('#break').classList.add('hidden');
  }

  banner(t, sub) {
    const b = $('#banner');
    b.classList.remove('show');
    b.innerHTML = `<div class="b1">${t}</div>${sub ? `<div class="b2">${sub}</div>` : ''}`;
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(this.bannerT);
    this.bannerT = setTimeout(() => { b.innerHTML = ''; }, 2200);
  }

  pop(text, side, cls = '') {
    const el = document.createElement('div');
    el.className = 'pop ' + cls;
    el.textContent = text;
    el.style.top = (24 + Math.random() * 8) + '%';
    if (side === 'l') el.style.left = (8 + Math.random() * 6) + '%';
    else if (side === 'r') el.style.right = (8 + Math.random() * 6) + '%';
    else { el.style.left = '50%'; el.style.transform = 'translateX(-50%)'; el.style.top = '19%'; }
    $('#pops').appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  toast(t, ms = 3500) {
    const el = $('#toast');
    el.textContent = t; el.classList.remove('hidden'); el.style.opacity = 1;
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.classList.add('hidden'), 300); }, ms);
  }

  statsRows(a, b) {
    const acc = f => f.thrown ? Math.round(f.landed / f.thrown * 100) + '%' : '—';
    return [
      ['Значимые удары', a.sig + ' / ' + a.thrown, b.sig + ' / ' + b.thrown],
      ['Точность', acc(a), acc(b)],
      ['В голову', a.headLanded, b.headLanded],
      ['В корпус', a.bodyLanded, b.bodyLanded],
      ['Нокдауны', a.kds, b.kds],
      ['Нанесённый урон', Math.round(a.dmgDealt), Math.round(b.dmgDealt)],
    ];
  }

  showBreak() {
    const s = this.state, m = s.m;
    const a = s.f[this.local], b = s.f[1 - this.local];
    const ra = ROSTER[a.ri], rb = ROSTER[b.ri];
    const tips = ['Работайте джебом, чтобы держать дистанцию.', 'Удары в корпус отнимают выносливость — к концу боя это решает.',
      'Уклон в момент удара даёт контрудар с бонусом урона.', 'Не стойте у сетки: уходите в сторону.', 'Комбинации после попадания нельзя прервать — используйте их!'];
    $('#breakBody').innerHTML = `<h2>Перерыв · после раунда ${m.round}</h2>
      <table class="st"><tr><td>${ra.flag} ${ra.name.split(' ')[1]}</td><td></td><td>${rb.name.split(' ')[1]} ${rb.flag}</td></tr>
      ${this.statsRows(a, b).map(r => `<tr><td>${r[1]}</td><td>${r[0]}</td><td>${r[2]}</td></tr>`).join('')}</table>
      <div class="note" style="margin:0 auto">Совет из угла: ${tips[m.round % tips.length]}</div>`;
    $('#break').classList.remove('hidden');
    if (this.touch) this.touch.releaseAll();
  }

  showResult() {
    const s = this.state, m = s.m;
    const a = s.f[this.local], b = s.f[1 - this.local];
    const ra = ROSTER[a.ri], rb = ROSTER[b.ri];
    const win = m.winner;
    const youWin = win === this.local;
    const title = win < 0 ? 'НИЧЬЯ' : (this.mode === 'online' ? (youWin ? 'ВЫ ПОБЕДИЛИ!' : 'ПОРАЖЕНИЕ') : (youWin ? 'ПОБЕДА!' : 'ПОРАЖЕНИЕ'));
    const wName = win < 0 ? '' : ROSTER[s.f[win].ri].name;
    const isDec = m.method >= METHOD.UD;
    const when = isDec ? `${m.rounds} раунд(а/ов)` : `Раунд ${m.endRound} · ${fmtTime(m.endTime)}`;
    const jl = this.local === 0 ? ['0', '1'] : ['1', '0'];
    const cards = isDec ? `<div class="cards">${[0, 1, 2].map(j => `<div><small>Судья ${j + 1}</small><b>${m['j' + j + jl[0]]} – ${m['j' + j + jl[1]]}</b></div>`).join('')}</div>` : '';
    $('#resBody').innerHTML = `
      <div class="method">${METHOD_TXT[m.method] || ''}${win >= 0 ? ' · ' + when : ''}</div>
      <h2 class="winner">${title}</h2>
      ${wName ? `<div style="font-family:var(--head);font-size:24px;color:var(--gold)">${ROSTER[s.f[win].ri].flag} ${wName} «${ROSTER[s.f[win].ri].nick}»</div>` : ''}
      ${cards}
      <table class="st"><tr><td>${ra.flag} ${ra.name.split(' ')[1]}</td><td>${this.mode === 'online' ? 'вы · соперник' : ''}</td><td>${rb.name.split(' ')[1]} ${rb.flag}</td></tr>
      ${this.statsRows(a, b).map(r => `<tr><td>${r[1]}</td><td>${r[0]}</td><td>${r[2]}</td></tr>`).join('')}</table>
      <div class="status" id="resStatus"></div>
      <div class="row"><button class="btn small" id="resAgain">Реванш</button>${this.mode === 'local' ? '<button class="btn small gold" id="resSelect">Выбор бойцов</button>' : ''}<button class="btn small" id="resMenu" style="border-left-color:#555">В меню</button></div>`;
    this.show('result', false);
    $('#resAgain').onclick = () => {
      if (this.mode === 'local') this.startLocal();
      else if (this.net) {
        this.rematchMine = true;
        this.net.sendCtrl({t: 'rematch'});
        $('#resStatus').textContent = this.rematchTheirs ? '' : 'Ждём ответа соперника…';
        this.tryRematch();
      }
    };
    if ($('#resSelect')) $('#resSelect').onclick = () => this.openSelect('cpu');
    $('#resMenu').onclick = () => this.quitToMenu();
    if (this.mode === 'local') this.audio.react(youWin ? 'cheer' : 'boo');
  }

  // ---------------------------------------------------------------- UI wiring
  hideAll() { $$('.screen').forEach(e => { if (e.id !== 'loading') e.classList.add('hidden'); }); }

  show(id, hideOthers = true) {
    if (hideOthers) this.hideAll();
    if (this.touch && !this.touch.editing) this.touch.releaseAll();
    this.screenStack = this.screenStack || [];
    $('#' + id).classList.remove('hidden');
    this.current = id;
  }

  bindUI() {
    const A = this.audio;
    const firstGesture = () => { A.init(); if (this.mode === 'demo') A.startMusic(); };
    window.addEventListener('pointerdown', firstGesture, {once: true});
    window.addEventListener('keydown', firstGesture, {once: true});
    this.isTouch = matchMedia('(pointer: coarse)').matches;
    document.body.classList.toggle('touchmode', this.isTouch);
    this.portrait = matchMedia('(orientation: portrait)');
    this.touch = new TouchControls(this.input, document.body, () => {
      if ((this.mode === 'local' || this.mode === 'online') && $('#result').classList.contains('hidden')) this.setPause(this.mode === 'local' ? !this.paused : $('#pause').classList.contains('hidden'));
    });
    this.touch.onEditDone = () => this.closeLayoutEditor();
    window.addEventListener('touchstart', () => {
      if (this.isTouch) return;
      this.isTouch = true;
      document.body.classList.add('touchmode');
      this.updateFsButton();
      if (this.mode === 'local' || this.mode === 'online') this.touch.show(true);
    }, {passive: true});
    $('#fsBtn').addEventListener('click', () => this.toggleFullscreen());
    document.addEventListener('fullscreenchange', () => this.updateFsButton());
    document.addEventListener('webkitfullscreenchange', () => this.updateFsButton());
    this.updateFsButton();

    $$('[data-act]').forEach(b => b.addEventListener('click', () => {
      A.init();
      const act = b.dataset.act;
      if (act === 'cpu') this.openSelect('cpu');
      else if (act === 'online') this.openOnline();
      else if (act === 'controls') { this.backTo = this.current; this.show('controls'); }
      else if (act === 'settings') { this.backTo = this.current; this.openSettings(); }
      else if (act === 'resume') this.setPause(false);
      else if (act === 'quit') this.quitToMenu();
    }));
    $$('[data-back]').forEach(b => b.addEventListener('click', () => {
      if (this.backTo === 'pause') { this.show('pause'); } else this.show('menu');
    }));
    window.addEventListener('keydown', e => {
      if (e.code === 'Escape') {
        if (this.mode === 'local' || this.mode === 'online') {
          if (this.current === 'result' && !$('#result').classList.contains('hidden')) return;
          if (this.current === 'controls' || this.current === 'settings') { this.show('pause'); return; }
          this.setPause(!this.paused);
        } else if (this.current !== 'menu') this.show('menu');
      }
      if (e.code === 'Enter' && this.current === 'select' && !$('#select').classList.contains('hidden')) $('#selGo').click();
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'local' && !this.paused) this.setPause(true); });
    this.buildSelect();
    this.bindOnline();
  }

  setPause(p) {
    if (this.mode === 'online') {
      // the fight keeps running online: just show/hide the menu overlay
      if (p) { this.show('pause'); $('#pause h2').textContent = 'Меню'; $('#pause [data-act=resume]').textContent = 'Вернуться в бой'; }
      else this.hideAll();
      this.paused = false;
      return;
    }
    this.paused = p;
    $('#pause h2').textContent = 'Пауза';
    $('#pause [data-act=resume]').textContent = 'Продолжить';
    if (p) this.show('pause'); else this.hideAll();
  }

  openSettings() {
    const q = $('#optQ');
    q.innerHTML = '';
    QUALITY.forEach((Q, i) => {
      const b = document.createElement('button');
      b.textContent = Q.name; b.classList.toggle('on', i === this.R.qualityIdx);
      b.onclick = () => { this.R.setQuality(i); store.set('quality', i); this.openSettings(); };
      q.appendChild(b);
    });
    const v = $('#optVol'); v.value = this.audio.volume;
    v.oninput = () => this.audio.setVolume(+v.value);
    const tog = (id, get, setv) => { const b = $(id); b.classList.toggle('on', get()); b.onclick = () => { setv(!get()); b.classList.toggle('on', get()); }; };
    tog('#optMusic', () => this.audio.musicOn, v2 => { this.audio.setMusic(v2); if (v2 && this.mode === 'demo') this.audio.startMusic(); else this.audio.stopMusic(); });
    tog('#optVoice', () => this.audio.voiceOn, v2 => { this.audio.setVoice(v2); });
    tog('#optFps', () => this.showFps, v2 => { this.showFps = v2; store.set('fps', v2); if (!v2) $('#fps').classList.add('hidden'); });
    const T = this.touch;
    $('#touchSet').classList.toggle('hidden', !this.isTouch);
    const choice = (id, key, parse) => $$(id + ' button').forEach(b => {
      b.classList.toggle('on', String(T.cfg[key]) === b.dataset.v);
      b.onclick = () => { T.set(key, parse(b.dataset.v)); choice(id, key, parse); };
    });
    choice('#optHand', 'left', v => v === 'true');
    choice('#optJoy', 'joy', v => v);
    tog('#optVib', () => T.cfg.vib, v2 => { T.set('vib', v2); if (v2) T.buzz(40); });
    $('#optLayout').onclick = () => this.openLayoutEditor();
    this.show('settings');
  }

  // drag-to-place editor for the on-screen controls, opened from Settings
  openLayoutEditor() {
    this.hideAll();
    this.touch.show(true);
    this.touch.edit(true);
  }

  closeLayoutEditor() {
    this.touch.edit(false);
    if (this.mode !== 'local' && this.mode !== 'online') this.touch.show(false);
    this.openSettings();
  }

  enterFight() {
    document.body.classList.add('infight');
    if (this.isTouch) this.touch.show(true);
  }

  // phones: fight full screen, held in landscape where the browser allows it
  fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  fsSupported() {
    const el = document.documentElement;
    return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !!(el.requestFullscreen || el.webkitRequestFullscreen);
  }

  goFullscreen() {
    if (!this.fsSupported() || this.fsElement()) return;
    const el = document.documentElement;
    const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* not supported */ } };
    try {
      const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, {navigationUI: 'hide'});
      if (r && r.then) r.then(lock, () => {}); else lock();
    } catch (e) { /* refused */ }
  }

  toggleFullscreen() {
    if (!this.fsElement()) { this.goFullscreen(); return; }
    try { const r = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ }
  }

  updateFsButton() {
    const b = $('#fsBtn');
    b.classList.toggle('hidden', !this.isTouch || !this.fsSupported());
    b.classList.toggle('on', !!this.fsElement());
  }

  // ---------------------------------------------------------------- fighter select
  buildSelect() {
    const g = $('#grid');
    g.innerHTML = '';
    const statNames = {power: 'Сила', speed: 'Скорость', chin: 'Подбородок', cardio: 'Кардио', kicks: 'Ноги', defense: 'Защита'};
    ROSTER.forEach((r, i) => {
      const c = document.createElement('div');
      c.className = 'card';
      c.innerHTML = `<div class="flag">${r.flag}</div><div class="nm">${r.name}</div><div class="nk">«${r.nick}»</div>
        <div class="stats">${Object.entries(r.stats).map(([k, v]) => `<span>${statNames[k]}</span><i><b style="width:${v * 10}%"></b></i>`).join('')}</div>
        <div class="sw" style="background:linear-gradient(90deg,${r.look.shorts},${r.look.shorts2})"></div>`;
      let lpTimer = null;
      c.addEventListener('click', () => this.pick(i, false));
      c.addEventListener('contextmenu', e => { e.preventDefault(); this.pick(i, true); });
      c.addEventListener('touchstart', () => { lpTimer = setTimeout(() => { lpTimer = 'done'; this.pick(i, true); }, 450); }, {passive: true});
      c.addEventListener('touchend', e => { if (lpTimer === 'done') e.preventDefault(); clearTimeout(lpTimer); lpTimer = null; });
      g.appendChild(c);
    });
    const opt = (id, items, key) => {
      const el = $(id);
      el.innerHTML = '';
      items.forEach(([label, val]) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.onclick = () => {
          if (this.selMode === 'online' && !this.net?.isHost) return;
          this.opts[key] = val; store.set(key, val); this.refreshSelect();
          if (this.selMode === 'online') this.net.sendCtrl({t: 'opts', rounds: this.opts.rounds, sec: this.opts.sec});
        };
        b.dataset.val = val;
        el.appendChild(b);
      });
    };
    opt('#optAI', AI_LEVELS.map((l, i) => [l.name, i]), 'ai');
    opt('#optRounds', [['1', 1], ['3', 3], ['5', 5]], 'rounds');
    opt('#optTime', [['1:00', 60], ['1:30', 90], ['2:00', 120], ['3:00', 180]], 'sec');
    $('#selGo').onclick = () => {
      if (this.isTouch) this.goFullscreen();
      if (this.selMode === 'cpu') this.startLocal();
      else { this.myReady = !this.myReady; this.net.sendCtrl({t: 'ready', v: this.myReady, pick: this.myPick}); this.refreshSelect(); this.tryStartOnline(); }
    };
    $('#selRandom').onclick = () => {
      if (this.selMode === 'cpu') { let r = Math.floor(Math.random() * ROSTER.length); if (r === this.opts.p0) r = (r + 1) % ROSTER.length; this.opts.p1 = r; store.set('p1', r); }
      else { this.pick(Math.floor(Math.random() * ROSTER.length), false); }
      this.refreshSelect();
    };
    $('#selBack').onclick = () => { if (this.selMode === 'online') this.quitToMenu(); else this.show('menu'); };
  }

  pick(i, opp) {
    if (this.selMode === 'cpu') {
      if (opp) { this.opts.p1 = i; store.set('p1', i); } else { this.opts.p0 = i; store.set('p0', i); }
      this.setFighters(this.opts.p0, this.opts.p1);
    } else {
      if (opp || this.myReady) return;
      this.myPick = i; store.set('p0', i);
      this.net.sendCtrl({t: 'pick', id: i});
    }
    this.refreshSelect();
  }

  openSelect(mode) {
    this.selMode = mode;
    $('#selOpts').classList.toggle('hidden', false);
    $('#optAIBox').style.display = mode === 'cpu' ? '' : 'none';
    $('#selTitle').innerHTML = mode === 'cpu' ? 'Выбор <b>бойцов</b>' : 'Онлайн: выбор <b>бойца</b>';
    $('#selHint').textContent = mode === 'cpu' ? (this.isTouch ? 'Нажатие — ваш боец (красная рамка), долгое нажатие — соперник (синяя рамка)'
      : 'Клик — ваш боец (красная рамка), правый клик или долгое нажатие — соперник (синяя рамка)')
      : 'Выберите своего бойца и нажмите «Готов». ' + (this.net?.isHost ? 'Вы хост: раунды и время выбираете вы.' : 'Раунды и время выбирает хост.');
    $('#selRandom').textContent = 'Случайно';
    if (mode === 'online') { this.myReady = false; this.theirReady = false; this.myPick = this.myPick ?? this.opts.p0; this.net.sendCtrl({t: 'pick', id: this.myPick}); }
    this.refreshSelect();
    this.show('select');
  }

  refreshSelect() {
    const online = this.selMode === 'online';
    const p0 = online ? this.myPick : this.opts.p0;
    const p1 = online ? this.theirPick : this.opts.p1;
    $$('#grid .card').forEach((c, i) => { c.classList.toggle('p1', i === p0); c.classList.toggle('p2', i === p1); });
    const desc = (i, tag) => {
      if (i === undefined || i === null) return `<span class="tag ${tag}">${tag === 'p1' ? 'ВЫ' : 'СОПЕРНИК'}</span> <small>выбирает…</small>`;
      const r = ROSTER[i];
      return `<span class="tag ${tag}">${tag === 'p1' ? 'ВЫ' : (online ? 'СОПЕРНИК' : 'CPU')}</span> ${r.flag} ${r.name}<small>«${r.nick}» · рост ${Math.round(r.look.height * 100)} см</small>`;
    };
    $('#vsA').innerHTML = desc(p0, 'p1');
    $('#vsB').innerHTML = desc(p1, 'p2');
    for (const [id, key] of [['#optAI', 'ai'], ['#optRounds', 'rounds'], ['#optTime', 'sec']]) {
      $$(id + ' button').forEach(b => b.classList.toggle('on', +b.dataset.val === this.opts[key]));
    }
    if (online) {
      $('#selGo').textContent = this.myReady ? 'Отменить готовность' : 'Готов';
      const st = $('#selStatus');
      st.className = 'status ' + (this.theirReady ? 'ok' : '');
      st.textContent = (this.theirReady ? 'Соперник готов. ' : 'Соперник выбирает бойца… ') + (this.myReady ? 'Вы готовы — ждём соперника.' : '');
      $$('#optRounds button, #optTime button').forEach(b => { b.disabled = !this.net?.isHost; });
    } else {
      $('#selGo').textContent = 'В бой!';
      $('#selStatus').textContent = '';
      $$('#optRounds button, #optTime button').forEach(b => { b.disabled = false; });
    }
  }

  // ---------------------------------------------------------------- online lobby
  openOnline() {
    const blocked = this.onlineBlocked();
    $('#onChoose').classList.toggle('hidden', blocked);
    $('#onHosting').classList.add('hidden');
    if (blocked) this.onStatus('Онлайн-бой недоступен в этом окне предпросмотра: здесь запрещены прямые соединения между браузерами. Скачайте файл IronCage.html и откройте его в браузере — там онлайн работает. Бой с компьютером доступен и здесь.', 'err');
    else this.onStatus('');
    this.show('online');
  }

  // online play needs WebRTC and a WebSocket to the PeerJS server; preview frames (such as chat artifacts) forbid both
  onlineBlocked() {
    if (/(^|\.)(claudeusercontent\.com|claude\.ai)$/.test(location.hostname)) return true;
    if (self.origin === 'null' && /^https?:$/.test(location.protocol)) return true; // sandboxed frame with an opaque origin
    try { const pc = new RTCPeerConnection(); pc.close(); return false; } catch (e) { return true; }
  }

  onStatus(t, cls = '') { const el = $('#onStatus'); el.textContent = t; el.className = 'status ' + cls; }

  newNet() {
    if (this.net) this.net.close('restart');
    this.myPick = this.opts.p0; this.theirPick = null; this.myReady = false; this.theirReady = false;
    this.rematchMine = false; this.rematchTheirs = false;
    const net = new NetSession({
      onStatus: (st, info) => {
        if (st === 'waiting') this.onStatus('Ожидание соперника… Отправьте ему код или ссылку.');
        else if (st === 'connecting') this.onStatus('Подключение к комнате…');
        else if (st === 'connected') {
          this.onStatus('Соединение установлено!', 'ok');
          net.sendCtrl({t: 'hello', ver: NET_VERSION, pick: this.myPick});
          setTimeout(() => this.openSelect('online'), 400);
        } else if (st === 'error') {
          const msg = {'no-room': 'Комната не найдена. Проверьте код.', 'timeout': 'Не удалось подключиться (время ожидания истекло).',
            'network': 'Нет связи с сервером PeerJS. Проверьте интернет. Если игра открыта в окне предпросмотра (например, в чате), скачайте IronCage.html и откройте его прямо в браузере.',
            'server-error': 'Сервер PeerJS недоступен, попробуйте позже.',
            'browser-incompatible': 'Браузер не поддерживает WebRTC.'}[info] || ('Ошибка сети: ' + info);
          this.onStatus(msg, 'err');
        }
      },
      onMessage: (m) => this.onNet(m),
      onClose: (reason) => {
        if (this.net !== net) return;
        this.net = null;
        if (reason === 'quit' || reason === 'restart') return;
        if (this.mode === 'online' || this.current === 'select' || this.current === 'result') {
          this.toast('Соперник отключился');
          this.quitToMenu();
        } else this.onStatus('Соединение закрыто', 'err');
      },
      onPing: () => {},
    });
    this.net = net;
    return net;
  }

  bindOnline() {
    $('#onHost').onclick = async () => {
      const net = this.newNet();
      $('#onChoose').classList.add('hidden');
      this.onStatus('Создаём комнату…');
      try {
        const code = await net.host();
        $('#onHosting').classList.remove('hidden');
        // a link to a local file is useless to a friend: share only the code then
        $('#onCopy').classList.toggle('hidden', location.protocol === 'file:');
        $('#onShare').classList.toggle('hidden', !navigator.share || location.protocol === 'file:');
        $('#onCodeShow').textContent = code;
      } catch (e) { $('#onChoose').classList.remove('hidden'); }
    };
    $('#onJoin').onclick = async () => {
      const code = $('#onCode').value.trim().toUpperCase();
      if (code.length !== 5) { this.onStatus('Введите код из 5 символов', 'err'); return; }
      const net = this.newNet();
      try { await net.join(code); } catch (e) { /* status already shown */ }
    };
    $('#onCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#onJoin').click(); });
    const link = () => location.href.split('#')[0] + '#join=' + $('#onCodeShow').textContent;
    $('#onCopy').onclick = () => this.copy(link(), 'Ссылка скопирована');
    $('#onCopyCode').onclick = () => this.copy($('#onCodeShow').textContent, 'Код скопирован');
    $('#onShare').onclick = () => {
      const code = $('#onCodeShow').textContent;
      try { navigator.share({title: 'IRON CAGE — MMA 3D', text: 'Заходи на бой в IRON CAGE! Код комнаты: ' + code, url: link()}).catch(() => {}); } catch (e) { this.copy(link(), 'Ссылка скопирована'); }
    };
    $('#onBack').onclick = () => { if (this.net) this.net.close('quit'); this.net = null; this.show('menu'); };
  }

  copy(text, okMsg) {
    const fail = () => this.toast(text, 8000);
    try {
      if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(() => this.toast(okMsg), fail); return; }
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) this.toast(okMsg); else fail();
    } catch (e) { fail(); }
  }

  onNet(m) {
    switch (m.t) {
      case 'hello':
        if (m.ver !== NET_VERSION) { this.toast('У соперника другая версия игры'); }
        if (typeof m.pick === 'number') { this.theirPick = m.pick; this.refreshSelect(); }
        if (this.net.isHost) this.net.sendCtrl({t: 'opts', rounds: this.opts.rounds, sec: this.opts.sec});
        break;
      case 'pick': this.theirPick = m.id; this.refreshSelect(); break;
      case 'opts': if (!this.net.isHost) { this.opts.rounds = m.rounds; this.opts.sec = m.sec; this.refreshSelect(); } break;
      case 'ready': this.theirReady = m.v; if (typeof m.pick === 'number') this.theirPick = m.pick; this.refreshSelect(); this.tryStartOnline(); break;
      case 'start': if (!this.net.isHost) { this.lastCfg = m.cfg; this.startOnline(m.cfg); } break;
      case 'rematch': this.rematchTheirs = true; if ($('#resStatus')) $('#resStatus').textContent = 'Соперник хочет реванш!'; this.tryRematch(); break;
      case 'in': if (this.rb && m.mid === this.matchId) this.rb.receive(m.s, m.b, m.cf, m.ack); break;
      case 'ck': if (this.rb && m.mid === this.matchId) this.rb.remoteCheck(m.f, m.h); break;
      case 'bye': if (this.net) this.net.close('peer-left'); break;
      default: break;
    }
  }

  tryStartOnline() {
    if (!this.net || !this.net.isHost || !this.myReady || !this.theirReady || this.theirPick == null) return;
    const cfg = {p0: this.myPick, p1: this.theirPick, rounds: this.opts.rounds, sec: this.opts.sec, seed: (Math.random() * 1e9) | 0};
    this.lastCfg = cfg;
    this.net.sendCtrl({t: 'start', cfg});
    setTimeout(() => this.startOnline(cfg), Math.min(250, this.net.rtt / 2));
  }

  tryRematch() {
    if (!this.rematchMine || !this.rematchTheirs || !this.net) return;
    this.rematchMine = false; this.rematchTheirs = false;
    if (this.net.isHost) {
      const cfg = {...this.lastCfg, seed: (Math.random() * 1e9) | 0};
      this.lastCfg = cfg;
      this.net.sendCtrl({t: 'start', cfg});
      setTimeout(() => this.startOnline(cfg), Math.min(250, this.net.rtt / 2));
    }
  }
}

const game = new Game();
window.__game = game;
game.boot().catch(e => {
  console.error(e);
  $('#loadtxt').textContent = 'Ошибка запуска: ' + (e && e.message ? e.message : e) + '. Нужен браузер с поддержкой WebGL2.';
});
