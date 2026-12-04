// All sound is synthesized with WebAudio (no sample files): punches, kicks, whooshes, bell,
// crowd ambience and reactions, a menu beat, plus the browser's speech synthesis as ring announcer.
// storage may be missing or throw (private mode, sandboxed frames): settings are a convenience only
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* not persisted */ } },
};

export class GameAudio {
  constructor() {
    this.ctx = null;
    const vol = parseFloat(ls.get('ic_vol'));
    this.volume = Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.8;
    this.musicOn = ls.get('ic_music') !== '0';
    this.voiceOn = ls.get('ic_voice') !== '0';
    this.excite = 0.2;
    this.musicTimer = null;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    if (this.failed) return;
    try { this.setup(); } catch (e) { this.failed = true; this.ctx = null; } // the game runs silently without WebAudio
  }

  setup() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.failed = true; return; }
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.volume;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master);
    this.crowdBus = c.createGain(); this.crowdBus.gain.value = 0.7; this.crowdBus.connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.gain.value = 0.32; this.musicBus.connect(this.master);
    // reverb (arena tail)
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(2.2, 2.5);
    const vg = c.createGain(); vg.gain.value = 0.22; this.verb.connect(vg); vg.connect(this.master);
    this.noiseW = this.noiseBuffer('white'); this.noiseP = this.noiseBuffer('pink'); this.noiseB = this.noiseBuffer('brown');
    this.startCrowd();
  }

  setVolume(v) { this.volume = v; ls.set('ic_vol', String(v)); if (this.master) this.master.gain.value = v; }
  setMusic(on) { this.musicOn = on; ls.set('ic_music', on ? '1' : '0'); }
  setVoice(on) { this.voiceOn = on; ls.set('ic_voice', on ? '1' : '0'); }

  impulse(sec, decay) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }

  noiseBuffer(kind) {
    const c = this.ctx, n = c.sampleRate * 3, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w;
      else if (kind === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
    return b;
  }

  noise(buf, t, dur, {type = 'bandpass', f = 1000, f2 = null, q = 1, gain = 0.5, attack = 0.002, out = null, verb = 0} = {}) {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(out || this.sfx);
    if (verb) { const vg = c.createGain(); vg.gain.value = verb; g.connect(vg); vg.connect(this.verb); }
    src.start(t, Math.random() * 2); src.stop(t + dur + 0.05);
  }

  tone(t, f1, f2, dur, gain, type = 'sine', out = null) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.sfx);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // ---------------------------------------------------------------- fight sounds
  hit(power, zone, blocked, kick) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.005, p = Math.max(0.15, Math.min(1, power));
    if (blocked) {
      this.noise(this.noiseW, t, 0.09, {type: 'lowpass', f: 900, gain: 0.35 * p + 0.15});
      this.noise(this.noiseW, t, 0.03, {type: 'bandpass', f: 2400, q: 1.5, gain: 0.18});
      this.tone(t, 120, 60, 0.1, 0.35 * p);
      return;
    }
    if (zone === 0) {
      this.noise(this.noiseW, t, 0.05 + p * 0.03, {type: 'highpass', f: 1400, gain: 0.5 + p * 0.4, verb: 0.3});
      this.noise(this.noiseW, t, 0.12, {type: 'lowpass', f: 1200, gain: 0.5 + p * 0.3});
      this.tone(t, 150 + 40 * p, 50, 0.12 + p * 0.08, 0.7 + p * 0.3);
    } else {
      this.noise(this.noiseW, t, 0.16, {type: 'lowpass', f: 700, gain: 0.7 + p * 0.3, verb: 0.2});
      this.noise(this.noiseW, t, 0.035, {type: 'bandpass', f: 2000, q: 1.2, gain: 0.35});
      this.tone(t, kick ? 85 : 105, 38, 0.22 + p * 0.1, 0.9);
    }
    if (kick) this.tone(t, 70, 30, 0.3, 0.6 * p);
    if (p > 0.7) this.noise(this.noiseB, t, 0.5, {type: 'lowpass', f: 300, gain: 0.5 * p, verb: 0.6});
  }

  whoosh(kick, heavy) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = kick ? 0.28 : 0.16;
    this.noise(this.noiseW, t, d, {type: 'bandpass', f: kick ? 350 : 600, f2: kick ? 1400 : 2600, q: 1.6, gain: heavy ? 0.28 : 0.16, attack: d * 0.6});
  }

  step() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(this.noiseW, t, 0.05, {type: 'bandpass', f: 500, q: 0.8, gain: 0.05});
  }

  thud() { // body hitting the canvas
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(t, 70, 28, 0.5, 1.0);
    this.noise(this.noiseB, t, 0.45, {type: 'lowpass', f: 400, gain: 0.9, verb: 0.5});
    this.noise(this.noiseW, t + 0.02, 0.15, {type: 'bandpass', f: 1200, q: 0.8, gain: 0.25});
  }

  bell(times = 3) {
    if (!this.ctx) return;
    const c = this.ctx;
    for (let k = 0; k < times; k++) {
      const t = c.currentTime + 0.05 + k * 0.32;
      [[1, 0.5], [2.76, 0.25], [5.4, 0.14], [8.93, 0.08], [0.5, 0.15]].forEach(([r, g]) => {
        const o = c.createOscillator(); o.frequency.value = 760 * r;
        const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(g * 0.6, t + 0.003);
        gg.gain.exponentialRampToValueAtTime(0.0001, t + 1.6 / Math.sqrt(r));
        o.connect(gg); gg.connect(this.sfx); const v = c.createGain(); v.gain.value = 0.3; gg.connect(v); v.connect(this.verb);
        o.start(t); o.stop(t + 2);
      });
    }
  }

  clapper() {
    if (!this.ctx) return;
    for (let k = 0; k < 3; k++) {
      const t = this.ctx.currentTime + k * 0.18;
      this.noise(this.noiseW, t, 0.04, {type: 'bandpass', f: 2800, q: 3, gain: 0.5, verb: 0.4});
    }
  }

  // ---------------------------------------------------------------- crowd
  startCrowd() {
    const c = this.ctx;
    const layer = (buf, f, q, gain) => {
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
      const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
      const g = c.createGain(); g.gain.value = gain;
      s.connect(fl); fl.connect(g); g.connect(this.crowdBus); s.start(0, Math.random() * 2);
      return {g, fl};
    };
    this.murmur = layer(this.noiseP, 650, 0.6, 0.14);
    this.murmur2 = layer(this.noiseP, 1300, 0.9, 0.05);
    this.roar = layer(this.noiseB, 900, 0.5, 0.0);
    const lfo = c.createOscillator(); lfo.frequency.value = 0.13;
    const lg = c.createGain(); lg.gain.value = 0.04;
    lfo.connect(lg); lg.connect(this.murmur.g.gain); lfo.start();
  }

  setExcite(x) {
    this.excite = x;
    if (!this.ctx || !this.roar) return;
    const t = this.ctx.currentTime;
    this.roar.g.gain.setTargetAtTime(0.05 + x * x * 0.55, t, 0.4);
    this.murmur.g.gain.setTargetAtTime(0.12 + x * 0.08, t, 0.5);
  }

  react(kind) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + 0.08;
    const swell = (f, q, gain, a, rel, f2) => {
      const s = c.createBufferSource(); s.buffer = this.noiseP; s.loop = true;
      const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
      if (f2) fl.frequency.linearRampToValueAtTime(f2, t + a + rel);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + rel);
      s.connect(fl); fl.connect(g); g.connect(this.crowdBus); const v = c.createGain(); v.gain.value = 0.5; g.connect(v); v.connect(this.verb);
      s.start(t, Math.random() * 2); s.stop(t + a + rel + 0.1);
    };
    if (kind === 'ooh') { swell(480, 5, 0.9, 0.18, 1.0, 380); swell(950, 5, 0.35, 0.18, 0.9, 800); }
    else if (kind === 'cheer') { swell(1100, 0.8, 0.8, 0.12, 1.6); swell(2400, 1.2, 0.3, 0.1, 1.2); }
    else if (kind === 'roar') { swell(900, 0.5, 1.6, 0.15, 3.5); swell(2000, 0.9, 0.6, 0.1, 3.0); swell(420, 3, 0.8, 0.2, 2.0, 330); }
    else if (kind === 'boo') { swell(300, 4, 0.7, 0.3, 1.5, 260); }
  }

  // ---------------------------------------------------------------- menu music (procedural beat)
  startMusic() {
    if (!this.ctx || this.musicTimer || !this.musicOn) return;
    const c = this.ctx, bpm = 92, sp = 60 / bpm / 4;
    let step = 0, next = c.currentTime + 0.1;
    const bassNotes = [36, 36, 39, 36, 41, 36, 39, 34];
    const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
    const bus = this.musicBus;
    const sched = () => {
      while (next < c.currentTime + 0.15) {
        const s = step % 32, t = next;
        if (s % 8 === 0 || s === 22 || s === 27) { this.tone(t, 120, 40, 0.28, 0.9, 'sine', bus); }
        if (s % 8 === 4) { this.noise(this.noiseW, t, 0.16, {type: 'bandpass', f: 1800, q: 0.7, gain: 0.45, out: bus}); this.tone(t, 220, 140, 0.08, 0.3, 'triangle', bus); }
        if (s % 2 === 0) this.noise(this.noiseW, t, s % 4 === 2 ? 0.06 : 0.03, {type: 'highpass', f: 7000, gain: s % 4 === 2 ? 0.12 : 0.07, out: bus});
        if (s % 4 === 0) {
          const n = bassNotes[(Math.floor(step / 4)) % 8];
          const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(n);
          const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(500, t); fl.frequency.exponentialRampToValueAtTime(120, t + sp * 3.5); fl.Q.value = 6;
          const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + sp * 3.8);
          o.connect(fl); fl.connect(g); g.connect(bus); o.start(t); o.stop(t + sp * 4);
        }
        if (s === 0 || s === 16) {
          [60, 63, 67].forEach(n => {
            const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(n + (s === 16 ? -2 : 0));
            const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + sp * 15);
            o.connect(g); g.connect(bus); o.start(t); o.stop(t + sp * 16);
          });
        }
        step++; next += sp;
      }
    };
    this.musicTimer = setInterval(sched, 25);
    this.musicBus.gain.setTargetAtTime(0.32, c.currentTime, 0.3);
  }

  stopMusic() {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }

  // ---------------------------------------------------------------- announcer
  say(text, opts = {}) {
    if (!this.voiceOn || !('speechSynthesis' in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU';
      const vs = speechSynthesis.getVoices().filter(v => v.lang && v.lang.toLowerCase().startsWith('ru'));
      if (vs.length) u.voice = vs.find(v => /male|муж|dmitr|yuri|pavel/i.test(v.name)) || vs[0];
      u.rate = opts.rate || 0.92; u.pitch = opts.pitch || 0.7; u.volume = Math.min(1, this.volume + 0.2);
      if (opts.interrupt !== false) speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { /* speech is optional */ }
  }
}
