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
