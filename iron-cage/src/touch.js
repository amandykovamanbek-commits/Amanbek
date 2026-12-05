// On-screen controls for phones and tablets.
// One thumb steers with a joystick that appears under the finger, the other works an arc of action buttons.
// A finger can slide from button to button (jab -> cross -> high kick) to chain a combo, and a touch that
// lands between buttons goes to the nearest one. Players tune the layout in Settings: button size, opacity,
// left-handed mirror, joystick mode, vibration, and a drag editor for every control. Stored per device.
import {IN} from './sim.js';

const STORE = 'ic_touch';
const DEFAULTS = {size: 1, alpha: 0.85, joy: 'float', left: false, vib: true, pos: {}};

// Right-handed default layout: centre offset from the bottom-right corner (px at size 1) and diameter.
// Punches along the bottom, kicks up the edge column, block in the middle where every slide passes.
const BUTTONS = [
  {id: 'cross', bit: IN.CROSS, t: 'Кросс', c: 'pu', r: 62, b: 50, d: 76},
  {id: 'jab', bit: IN.JAB, t: 'Джеб', c: 'pu', r: 148, b: 46, d: 70},
  {id: 'lbody', bit: IN.LBODY, t: 'Корпус', s: 'левой', c: 'bo', r: 230, b: 46, d: 58},
  {id: 'kick', bit: IN.KICK, t: 'Мидл', s: 'кик', c: 'ki', r: 48, b: 132, d: 64},
  {id: 'block', bit: IN.BLOCK, t: 'Блок', c: 'bl', r: 132, b: 130, d: 68},
  {id: 'rbody', bit: IN.RBODY, t: 'Корпус', s: 'правой', c: 'bo', r: 216, b: 128, d: 58},
  {id: 'hkick', bit: IN.HKICK, t: 'Хай', s: 'кик', c: 'ki', r: 60, b: 214, d: 62},
  {id: 'dodge', bit: IN.DODGE, t: 'Уклон', c: 'dg', r: 146, b: 212, d: 58},
  {id: 'spec', bit: IN.SPEC, t: 'Коронка', c: 'sp', r: 230, b: 210, d: 60},
];
const JOY = {l: 112, b: 104, d: 132}; // joystick rest position, from the bottom-left corner
const TRAVEL = 46;                    // how far the knob moves, px at size 1
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE));
    if (v && typeof v === 'object') return {...DEFAULTS, ...v, pos: {...(v.pos || {})}};
  } catch (e) { /* storage blocked or corrupt */ }
  return {...DEFAULTS, pos: {}};
}

export class TouchControls {
  constructor(input, root, onPause) {
    this.input = input;
    this.cfg = load();
    this.editing = false;
    this.ptrs = new Map();  // pointerId -> {kind: 'joy' | 'btn' | 'drag', id}
    this.held = new Map();  // button id -> fingers on it
    this.joyPtr = null;
    this.specP = -1;
    this.onEditDone = null;
    const el = this.el = document.createElement('div');
    el.className = 'touch hidden';
    el.innerHTML = `<div class="tprobe"></div>
      <div class="joy" data-id="joy"><i></i></div>
      ${BUTTONS.map(b => `<div class="tb ${b.c}" data-id="${b.id}"><b>${b.t}</b>${b.s ? `<small>${b.s}</small>` : ''}</div>`).join('')}
      <button class="pz" aria-label="Пауза">❚❚</button>
      <div class="tedit">
        <div class="tt">Перетащите кнопки и джойстик туда, где удобно</div>
        <label>Размер <input type="range" min="0.7" max="1.4" step="0.05" data-k="size"></label>
        <label>Прозрачность <input type="range" min="0.3" max="1" step="0.05" data-k="alpha"></label>
        <button data-e="reset">Сбросить</button><button data-e="done" class="ok">Готово</button>
      </div>`;
    root.appendChild(el);
    this.joyEl = el.querySelector('.joy');
    this.knob = this.joyEl.querySelector('i');
    this.probe = el.querySelector('.tprobe');
    this.btnEls = {};
    el.querySelectorAll('.tb').forEach(b => { this.btnEls[b.dataset.id] = b; });

    const pz = el.querySelector('.pz');
    pz.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); if (!this.editing && onPause) onPause(); });
    const bar = el.querySelector('.tedit');
    bar.addEventListener('pointerdown', e => e.stopPropagation());
    bar.querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => { this.cfg[inp.dataset.k] = +inp.value; this.save(); this.layout(); }));
    bar.querySelector('[data-e=reset]').addEventListener('click', () => {
      this.cfg = {...this.cfg, size: DEFAULTS.size, alpha: DEFAULTS.alpha, pos: {}};
      this.save(); this.syncEditor(); this.layout();
    });
    bar.querySelector('[data-e=done]').addEventListener('click', () => { if (this.onEditDone) this.onEditDone(); });

    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.move(e));
    el.addEventListener('pointerup', e => this.up(e));
    el.addEventListener('pointercancel', e => this.up(e));
    el.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('resize', () => this.layout());
    window.addEventListener('blur', () => this.releaseAll());
  }

  // ------------------------------------------------------------ settings
  save() { try { localStorage.setItem(STORE, JSON.stringify(this.cfg)); } catch (e) { /* storage blocked */ } }
  set(k, v) { this.cfg[k] = v; this.save(); this.layout(); }
  syncEditor() { this.el.querySelectorAll('.tedit input').forEach(i => { i.value = this.cfg[i.dataset.k]; }); }

  show(on) {
    this.el.classList.toggle('hidden', !on);
    this.releaseAll();
    if (on) this.layout();
  }

  edit(on) {
    this.editing = on;
    this.el.classList.toggle('editing', on);
    this.releaseAll();
    this.syncEditor();
    this.layout();
  }

  // the special button's ring fills with the meter and pulses when the move is ready
  setSpec(v) {
    const p = Math.round(clamp(v, 0, 100));
    if (p === this.specP) return;
    this.specP = p;
    const el = this.btnEls.spec;
    el.style.setProperty('--p', p);
    el.classList.toggle('ready', p >= 100);
  }

  buzz(pattern) {
    if (!this.cfg.vib || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch (e) { /* not allowed here */ }
  }

  // ------------------------------------------------------------ layout
  insets() {
    const cs = getComputedStyle(this.probe);
    return {l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0, t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0};
  }

  layout() {
    if (this.el.classList.contains('hidden')) return;
    const W = window.innerWidth, H = window.innerHeight, ins = this.insets(), c = this.cfg;
    // shrink on small screens so the arc never reaches the health bars
    const k = c.size * Math.max(0.6, Math.min(1, (H - 84 - ins.b) / 252, (W - ins.l - ins.r) / 600));
    Object.assign(this, {W, H, ins, k});
    const place = (id, defX, defY, d) => {
      const p = c.pos[id];
      let x = p ? p[0] * W : defX;
      const y = p ? p[1] * H : defY;
      if (c.left) x = W - x;
      const r = d / 2;
      return {cx: clamp(x, r + ins.l + 2, W - r - ins.r - 2), cy: clamp(y, r + 2, H - r - ins.b - 2), r};
    };
    this.btn = BUTTONS.map(b => {
      const d = b.d * k;
      const P = place(b.id, W - ins.r - b.r * k, H - ins.b - b.b * k, d);
      const st = this.btnEls[b.id].style;
      st.left = (P.cx - P.r) + 'px'; st.top = (P.cy - P.r) + 'px';
      st.width = st.height = d + 'px';
      // long words get a smaller font so they stay inside the circle
      const n = b.t.length;
      st.fontSize = (15 * Math.sqrt(k) * (b.d < 62 ? 0.92 : 1) * (n >= 7 ? 0.7 : n === 6 ? 0.8 : n === 5 ? 0.92 : 1)).toFixed(1) + 'px';
      return {...b, ...P};
    });
    this.joyR = JOY.d * k / 2;
    this.travel = TRAVEL * k;
    this.joyRest = place('joy', ins.l + JOY.l * k, H - ins.b - JOY.b * k, JOY.d * k);
    this.el.style.setProperty('--ta', c.alpha);
    document.body.classList.toggle('lefty', !!c.left);
    if (this.joyPtr === null) this.drawJoy(this.joyRest.cx, this.joyRest.cy, 0, 0);
  }

  drawJoy(cx, cy, dx, dy) {
    const R = this.joyR, st = this.joyEl.style;
    st.left = (cx - R) + 'px'; st.top = (cy - R) + 'px';
    st.width = st.height = 2 * R + 'px';
    this.knob.style.transform = `translate(${dx}px,${dy}px)`;
  }

  // ------------------------------------------------------------ touches
  // a new touch may land a little outside a button; a sliding finger must really be on the next one
  hit(x, y, strict = false) {
    let best = null, bd = Infinity;
    for (const b of this.btn) {
      const d = Math.hypot(x - b.cx, y - b.cy);
      if (d < (strict ? b.r + 4 : b.r * 1.28 + 8) && d - b.r < bd) { bd = d - b.r; best = b; }
    }
    return best;
  }

  inJoyZone(x, y) {
    if (y < Math.min(72, this.H * 0.2)) return false;
    return (this.cfg.left ? this.W - x : x) < this.W * 0.46;
  }

  clampJoy(x, y) {
    const R = this.joyR, ins = this.ins;
    return {x: clamp(x, R + ins.l + 4, this.W - R - ins.r - 4), y: clamp(y, R + 60, this.H - R - ins.b - 4)};
  }

  down(e) {
    if (e.target.closest('.pz, .tedit')) return;
    e.preventDefault();
    if (this.editing) { this.startDrag(e); return; }
    const x = e.clientX, y = e.clientY;
    const b = this.hit(x, y);
    if (b) { this.ptrs.set(e.pointerId, {kind: 'btn', id: b.id}); this.press(b); return; }
    if (this.joyPtr === null && this.inJoyZone(x, y)) {
      this.joyPtr = e.pointerId;
      this.jc = this.cfg.joy === 'fixed' ? {x: this.joyRest.cx, y: this.joyRest.cy} : this.clampJoy(x, y);
      this.ptrs.set(e.pointerId, {kind: 'joy'});
      this.joyEl.classList.add('on');
      this.steer(x, y);
      return;
    }
    // missed everything: still track it, so sliding onto a button presses it
    this.ptrs.set(e.pointerId, {kind: 'btn', id: null});
  }

  move(e) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    if (p.kind === 'drag') { this.drag(p, e); return; }
    if (p.kind === 'joy') { this.steer(e.clientX, e.clientY); return; }
    const cur = p.id && this.btn.find(b => b.id === p.id);
    const near = cur && Math.hypot(e.clientX - cur.cx, e.clientY - cur.cy) < cur.r * 1.28 + 8;
    const b = near ? cur : this.hit(e.clientX, e.clientY, true);
    const id = b ? b.id : null;
    if (id !== p.id) {
      if (p.id) this.release(p.id);
      p.id = id;
      if (b) this.press(b);
    }
  }

  up(e) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    this.ptrs.delete(e.pointerId);
    if (p.kind === 'drag') { p.el.classList.remove('drag'); this.save(); return; }
    if (p.kind === 'joy') { this.stopJoy(); return; }
    if (p.id) this.release(p.id);
  }

  steer(x, y) {
    let dx = x - this.jc.x, dy = y - this.jc.y, l = Math.hypot(dx, dy);
    const T = this.travel;
    if (l > T && this.cfg.joy === 'float') {
      // the base follows the thumb, so turning back never needs a long way
      this.jc = this.clampJoy(this.jc.x + dx / l * (l - T), this.jc.y + dy / l * (l - T));
      dx = x - this.jc.x; dy = y - this.jc.y; l = Math.hypot(dx, dy);
    }
    if (l > T) { dx *= T / l; dy *= T / l; }
    // eight directions with a dead zone in the middle
    let sx = 0, sy = 0;
    if (l > 11 * this.k) { sx = Math.abs(dx / l) > 0.38 ? Math.sign(dx) : 0; sy = Math.abs(dy / l) > 0.38 ? Math.sign(dy) : 0; }
    this.input.touchDir = {x: sx, y: sy};
    this.drawJoy(this.jc.x, this.jc.y, dx, dy);
  }

  stopJoy() {
    this.joyPtr = null;
    this.input.touchDir = {x: 0, y: 0};
    this.joyEl.classList.remove('on');
    if (this.joyRest) this.drawJoy(this.joyRest.cx, this.joyRest.cy, 0, 0);
  }

  press(b) {
    const n = (this.held.get(b.id) || 0) + 1;
    this.held.set(b.id, n);
    if (n > 1) return;
    this.input.touchBits |= b.bit;
    this.input.touchTap |= b.bit;  // a tap shorter than one game tick still counts
    this.btnEls[b.id].classList.add('on');
    this.buzz(8);
  }

  release(id) {
    const n = (this.held.get(id) || 0) - 1;
    if (n > 0) { this.held.set(id, n); return; }
    this.held.delete(id);
    this.input.touchBits &= ~BUTTONS.find(b => b.id === id).bit;
    this.btnEls[id].classList.remove('on');
  }

  releaseAll() {
    this.ptrs.clear();
    this.held.clear();
    this.input.touchBits = 0;
    for (const el of Object.values(this.btnEls)) el.classList.remove('on', 'drag');
    this.joyEl.classList.remove('drag');
    this.stopJoy();
  }

  // ------------------------------------------------------------ layout editor
  startDrag(e) {
    const t = e.target.closest('[data-id]');
    if (!t) return;
    const id = t.dataset.id;
    const P = id === 'joy' ? this.joyRest : this.btn.find(b => b.id === id);
    this.ptrs.set(e.pointerId, {kind: 'drag', id, el: t, ox: e.clientX - P.cx, oy: e.clientY - P.cy});
    t.classList.add('drag');
  }

  drag(p, e) {
    const x = e.clientX - p.ox, y = e.clientY - p.oy;
    // positions are kept for the right hand and mirrored for the left
    this.cfg.pos[p.id] = [(this.cfg.left ? this.W - x : x) / this.W, y / this.H];
    this.layout();
  }
}
