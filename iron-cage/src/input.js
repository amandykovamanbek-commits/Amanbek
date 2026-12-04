// Keyboard, gamepad and touch input -> fighter-relative bitmask.
// The camera always shows the local fighter on the left facing right, so screen directions map
// to fighter directions: right = forward, left = back, up (into the screen) = fighter's left.
import {IN} from './sim.js';

const KEYMAP = {
  KeyJ: IN.JAB, KeyK: IN.CROSS, KeyU: IN.LBODY, KeyI: IN.RBODY, KeyL: IN.KICK, KeyO: IN.HKICK,
  Space: IN.BLOCK, ShiftLeft: IN.DODGE, ShiftRight: IN.DODGE, KeyE: IN.SPEC, KeyP: IN.SPEC,
  Numpad4: IN.JAB, Numpad5: IN.CROSS, Numpad7: IN.LBODY, Numpad8: IN.RBODY, Numpad6: IN.KICK, Numpad9: IN.HKICK,
  Numpad0: IN.BLOCK, NumpadDecimal: IN.DODGE,
};

export class Input {
  constructor() {
    this.keys = new Set();
    this.tapped = new Set(); // keys pressed since the last sample (quick taps between two sim ticks still count)
    this.touchBits = 0;
    this.touchTap = 0;
    this.touchDir = {x: 0, y: 0};
    this.enabled = true;
    this.lastDevice = 'kb';
    window.addEventListener('keydown', e => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      this.keys.add(e.code);
      if (!e.repeat) this.tapped.add(e.code);
      this.lastDevice = 'kb';
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', e => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.tapped.clear(); this.touchBits = 0; this.touchDir = {x: 0, y: 0}; });
  }

  gamepadBits() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let bits = 0, dx = 0, dy = 0;
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const b = i => p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5);
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      if (Math.abs(ax) > 0.35) dx += Math.sign(ax);
      if (Math.abs(ay) > 0.35) dy += Math.sign(ay);
      if (b(14)) dx -= 1; if (b(15)) dx += 1; if (b(12)) dy -= 1; if (b(13)) dy += 1;
      if (b(2)) bits |= IN.JAB;
      if (b(3)) bits |= IN.CROSS;
      if (b(0)) bits |= IN.KICK;
      if (b(1)) bits |= IN.HKICK;
      if (b(4)) bits |= IN.LBODY;
      if (b(5)) bits |= IN.RBODY;
      if (b(7)) bits |= IN.BLOCK;
      if (b(6)) bits |= IN.DODGE;
      if (b(11) || b(10)) bits |= IN.SPEC;
      if (bits || dx || dy) this.lastDevice = 'pad';
    }
    return {bits, dx: Math.sign(dx), dy: Math.sign(dy)};
  }

  sample() {
    if (!this.enabled) return 0;
    const k = this.keys;
    let bits = 0, dx = 0, dy = 0;
    if (k.has('KeyD') || k.has('ArrowRight')) dx += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) dx -= 1;
    if (k.has('KeyW') || k.has('ArrowUp')) dy -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) dy += 1;
    for (const c of k) if (KEYMAP[c]) bits |= KEYMAP[c];
    for (const c of this.tapped) if (KEYMAP[c]) bits |= KEYMAP[c];
    this.tapped.clear();
    const g = this.gamepadBits();
    bits |= g.bits; dx += g.dx; dy += g.dy;
    bits |= this.touchBits | this.touchTap;
    this.touchTap = 0;
    dx += this.touchDir.x; dy += this.touchDir.y;
    if (dx > 0) bits |= IN.F;
    if (dx < 0) bits |= IN.B;
    if (dy < 0) bits |= IN.L;
    if (dy > 0) bits |= IN.R;
    return bits;
  }

  anyMenuPress() {
    const g = this.gamepadBits();
    return g.bits !== 0;
  }
}

// On-screen controls for phones and tablets
export function buildTouchControls(input, root, onPause) {
  const wrap = document.createElement('div');
  wrap.className = 'touch';
  wrap.innerHTML = `
    <button class="pz" aria-label="Пауза">❚❚</button>
    <div class="stick"><div class="knob"></div></div>
    <div class="tbtns">
      <button data-b="${IN.JAB}">Джеб</button><button data-b="${IN.CROSS}">Кросс</button>
      <button data-b="${IN.LBODY}">Корпус Л</button><button data-b="${IN.RBODY}">Корпус П</button>
      <button data-b="${IN.KICK}">Мидл</button><button data-b="${IN.HKICK}">Хай-кик</button>
      <button data-b="${IN.BLOCK}" class="blk">Блок</button><button data-b="${IN.DODGE}" class="dg">Уклон</button>
      <button data-b="${IN.SPEC}" class="sp">Коронка</button>
    </div>`;
  root.appendChild(wrap);
  const stick = wrap.querySelector('.stick'), knob = wrap.querySelector('.knob');
  let sid = null, cx = 0, cy = 0;
  const setDir = (x, y) => {
    const r = 46, l = Math.hypot(x, y), k = l > r ? r / l : 1;
    knob.style.transform = `translate(${x * k}px, ${y * k}px)`;
    input.touchDir = {x: Math.abs(x) > 16 ? Math.sign(x) : 0, y: Math.abs(y) > 16 ? Math.sign(y) : 0};
  };
  stick.addEventListener('touchstart', e => {
    const t = e.changedTouches[0]; sid = t.identifier;
    const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    setDir(t.clientX - cx, t.clientY - cy); e.preventDefault();
  }, {passive: false});
  stick.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) if (t.identifier === sid) setDir(t.clientX - cx, t.clientY - cy);
    e.preventDefault();
  }, {passive: false});
  const endStick = e => { for (const t of e.changedTouches) if (t.identifier === sid) { sid = null; setDir(0, 0); } };
  stick.addEventListener('touchend', endStick); stick.addEventListener('touchcancel', endStick);
  wrap.querySelectorAll('.tbtns button').forEach(b => {
    const bit = +b.dataset.b;
    const on = e => { input.touchBits |= bit; input.touchTap |= bit; b.classList.add('on'); e.preventDefault(); };
    const off = e => { input.touchBits &= ~bit; b.classList.remove('on'); e.preventDefault(); };
    b.addEventListener('touchstart', on, {passive: false});
    b.addEventListener('touchend', off, {passive: false});
    b.addEventListener('touchcancel', off, {passive: false});
  });
  const pz = wrap.querySelector('.pz');
  pz.addEventListener('touchstart', e => { e.preventDefault(); if (onPause) onPause(); }, {passive: false});
  pz.addEventListener('click', () => { if (onPause) onPause(); });
  return wrap;
}
