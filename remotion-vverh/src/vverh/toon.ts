// @ts-nocheck
// Рисование персонажей Canvas2D (перенесено из первой версии). Используется для карточек в 3D.
// Базовые утилиты, камера, рисование персонажей. Всё детерминировано по времени t.

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export const easeIn = t => t * t * t;
export const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export function prog(t, a, b, e = easeInOut) { return e(clamp((t - a) / (b - a))); }

export function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let q = Math.imul(seed ^ seed >>> 15, 1 | seed);
    q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q;
    return ((q ^ q >>> 14) >>> 0) / 4294967296;
  };
}
export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
export function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; }

// Плавная кривая через ключи (кубический Эрмит): скорость не обнуляется на промежуточных ключах.
export function track(t, ks) {
  const n = ks.length;
  if (t <= ks[0][0]) return ks[0][1];
  if (t >= ks[n - 1][0]) return ks[n - 1][1];
  let i = 0; while (t > ks[i + 1][0]) i++;
  const [t0, v0] = ks[i], [t1, v1] = ks[i + 1], h = t1 - t0, u = (t - t0) / h;
  const m = j => (j <= 0 || j >= n - 1) ? 0 : (ks[j + 1][1] - ks[j - 1][1]) / (ks[j + 1][0] - ks[j - 1][0]);
  const m0 = m(i) * h, m1 = m(i + 1) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1;
}

export function makeCanvas(w = 1080, h = 1920) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// Камера 2.5D: слой с глубиной p (0 — бесконечно далеко, 1 — основной план, >1 — передний).
export function applyCam(g, cam, p) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.translate(W / 2 + (cam.sx || 0), H / 2 + (cam.sy || 0));
  g.rotate((cam.rot || 0) * Math.min(p, 1.3));
  const s = 1 + (cam.zoom - 1) * p;
  g.scale(s, s);
  g.translate(-cam.x * p, -cam.y * p);
}

// --- примитивы ---
export function capsule(g, x0, y0, x1, y1, r0, r1) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1e-6, a = Math.atan2(dy, dx);
  const d = Math.asin(clamp((r0 - r1) / L, -1, 1));
  g.beginPath();
  g.arc(x0, y0, r0, a + Math.PI / 2 + d, a - Math.PI / 2 - d, false);
  g.arc(x1, y1, r1, a - Math.PI / 2 - d, a + Math.PI / 2 + d, false);
  g.closePath();
}
export function rrect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function glow(g, x, y, r, color, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color.replace('A', a)); gr.addColorStop(0.35, color.replace('A', a * 0.45)); gr.addColorStop(1, color.replace('A', 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
export function cone(g, x, y, ang, spread, len, color, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, len);
  gr.addColorStop(0, color.replace('A', a)); gr.addColorStop(1, color.replace('A', 0));
  g.fillStyle = gr; g.beginPath(); g.moveTo(x, y);
  g.arc(x, y, len, ang - spread, ang + spread); g.closePath(); g.fill();
}
export const PAL = {
  skin: '#e7b08b', skinSh: '#b9785a', skinLi: '#f6c9a6',
  hairDark: '#231915', hairRed: '#a24a24',
  levaSuit: '#4d6478', levaSuitSh: '#33475a', levaSuitLi: '#6d879c',
  gromJacket: '#5a3b2a', gromJacketSh: '#3d271b', gromShirt: '#7d6a55', gromPants: '#3b3a3f', gromPantsSh: '#28272c',
  boots: '#2b1f19', bootsLi: '#4a362a', red: '#d8342c', redSh: '#97201b',
  helmet: '#c99a3a', helmetSh: '#8f6a22', helmetLi: '#ecc56b',
  wood: '#6b4a32', woodSh: '#3f2a1c', woodLi: '#8f6a4b',
  teal: '#3fb8a6', lamp: '#f2b544',
};

// Заливка с градиентом «свет слева-сверху → тень»
export function shadeFill(g, base, sh, li, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, li); gr.addColorStop(0.45, base); gr.addColorStop(1, sh); return gr;
}

// ----------------- ПЕРСОНАЖ -----------------
// Система координат: (0,0) — между стоп, ось y вверх отрицательна, смотрит вправо (dir=1).
// pose: углы в радианах (0 = вниз), лицо: blink 0..1, mouth 0..1, look (-1..1), headTilt.
export const RIG = {
  leva: { head: 100, neck: 16, torso: 196, hipW: 34, shW: 46, ua: 112, fa: 100, th: 148, sh: 140, armR: [17, 13, 12], legR: [21, 16, 14] },
  grom: { head: 102, neck: 22, torso: 238, hipW: 40, shW: 62, ua: 132, fa: 118, th: 172, sh: 162, armR: [22, 17, 15], legR: [25, 19, 16] },
};
export function limbPts(x, y, a1, l1, a2, l2) {
  const ex = x + Math.sin(a1) * l1, ey = y + Math.cos(a1) * l1;
  const hx = ex + Math.sin(a1 + a2) * l2, hy = ey + Math.cos(a1 + a2) * l2;
  return [ex, ey, hx, hy];
}

export function drawHand(g, x, y, ang, r, col, colSh) {
  g.save(); g.translate(x, y); g.rotate(-ang);
  g.fillStyle = col; g.beginPath(); g.ellipse(0, r * 0.55, r * 0.95, r * 1.15, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = colSh; g.beginPath(); g.ellipse(r * 0.75, r * 0.25, r * 0.38, r * 0.62, -0.5, 0, Math.PI * 2); g.fill();
  g.restore();
}
export function drawFist(g, x, y, r, col, colSh) {
  g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r * 1.05, r * 0.95, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = colSh; g.lineWidth = r * 0.16; g.lineCap = 'round';
  for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + r * 0.2, y + i * r * 0.42 - r * 0.15); g.lineTo(x + r * 0.85, y + i * r * 0.42 - r * 0.1); g.stroke(); }
}

// Голова в 3/4 вправо. Центр черепа (0,0), высота ~head.
export function drawHead(g, who, R, f) {
  const hd = R.head, w = hd * 0.43, mono = f.mono;
  const skin = mono || PAL.skin, skinSh = mono || PAL.skinSh;
  g.save(); g.rotate(f.headTilt || 0);
  // ухо
  g.fillStyle = skinSh; g.beginPath(); g.ellipse(-w * 0.62, hd * 0.06, w * 0.17, w * 0.24, 0.2, 0, Math.PI * 2); g.fill();
  // форма головы: череп + челюсть
  g.beginPath();
  g.moveTo(-w * 0.85, -hd * 0.08);
  g.bezierCurveTo(-w * 0.95, -hd * 0.55, w * 0.75, -hd * 0.62, w * 0.98, -hd * 0.12);
  g.bezierCurveTo(w * 1.08, hd * 0.08, w * 1.02, hd * 0.2, w * 0.92, hd * 0.3);
  g.bezierCurveTo(w * 0.72, hd * 0.5, w * 0.25, hd * 0.52, -w * 0.15, hd * 0.42);
  g.bezierCurveTo(-w * 0.6, hd * 0.32, -w * 0.82, hd * 0.18, -w * 0.85, -hd * 0.08);
  g.closePath();
  g.fillStyle = mono ? mono : shadeFill(g, PAL.skin, PAL.skinSh, PAL.skinLi, w, -hd * 0.4, -w, hd * 0.4);
  g.fill();
  if (!mono) {
    // мягкая тень щеки
    g.fillStyle = 'rgba(214,110,90,0.16)'; g.beginPath(); g.ellipse(w * 0.72, hd * 0.17, w * 0.16, hd * 0.05, 0, 0, Math.PI * 2); g.fill();
    // глаза
    const ey = -hd * 0.02, lk = (f.look || 0) * w * 0.06, lkY = (f.lookY || 0) * hd * 0.03;
    const blink = clamp(f.blink || 0), eh = hd * 0.095 * (1 - blink * 0.92);
    const eyes = [[w * 0.62, hd * 0.085, 1], [w * 0.05, hd * 0.1, 0.92]];
    for (const [ex, ew, k] of eyes) {
      g.fillStyle = '#1b1210'; g.beginPath(); g.ellipse(ex + lk, ey + lkY, ew * 0.55 * k, Math.max(eh * k, 1.5), 0, 0, Math.PI * 2); g.fill();
      if (blink < 0.6) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(ex + lk + ew * 0.16, ey + lkY - eh * 0.35, ew * 0.15, 0, Math.PI * 2); g.fill(); }
      if (f.eyeLight) { g.fillStyle = `rgba(255,214,140,${f.eyeLight})`; g.beginPath(); g.arc(ex + lk - ew * 0.12, ey + lkY + eh * 0.25, ew * 0.08, 0, Math.PI * 2); g.fill(); }
    }
    // брови
    g.strokeStyle = who === 'grom' ? '#5a2a16' : '#2a1b15'; g.lineCap = 'round'; g.lineWidth = hd * 0.03;
    const bU = (f.brow || 0) * hd * 0.04;
    g.beginPath(); g.moveTo(w * 0.42, -hd * 0.13 - bU); g.quadraticCurveTo(w * 0.62, -hd * 0.17 - bU * 1.4, w * 0.8, -hd * 0.13 - bU * (who === 'leva' ? 0.2 : 1)); g.stroke();
    g.beginPath(); g.moveTo(-w * 0.12, -hd * 0.12 - bU * 0.5); g.quadraticCurveTo(w * 0.05, -hd * 0.165 - bU * 1.4, w * 0.2, -hd * 0.135 - bU); g.stroke();
    // нос
    g.fillStyle = PAL.skinSh; g.beginPath(); g.moveTo(w * 0.98, hd * 0.02); g.quadraticCurveTo(w * 1.16, hd * 0.12, w * 0.96, hd * 0.15); g.closePath(); g.fill();
    // рот
    const mo = clamp(f.mouth || 0), sm = f.smile || 0;
    if (mo > 0.08) {
      g.fillStyle = '#5a1f18'; g.beginPath(); g.ellipse(w * 0.6, hd * 0.29, w * 0.17 + sm * w * 0.06, hd * 0.02 + mo * hd * 0.07, 0, 0, Math.PI * 2); g.fill();
      if (sm > 0.3) { g.fillStyle = '#f3ece6'; g.fillRect(w * 0.47, hd * 0.27 - mo * hd * 0.04, w * 0.27, hd * 0.022); }
    } else {
      g.strokeStyle = '#7a3a2c'; g.lineWidth = hd * 0.018; g.beginPath();
      g.moveTo(w * 0.45, hd * 0.28 - sm * hd * 0.01); g.quadraticCurveTo(w * 0.6, hd * 0.3 + sm * hd * 0.05, w * 0.78, hd * 0.26 - sm * hd * 0.03); g.stroke();
    }
    // пыль/грязь на щеке
    if (who === 'grom') { // шрам на скуле
      g.strokeStyle = 'rgba(245,210,190,0.85)'; g.lineWidth = hd * 0.022; g.beginPath(); g.moveTo(w * 0.2, hd * 0.08); g.lineTo(w * 0.42, hd * 0.2); g.stroke();
    }
  }
  // волосы
  g.fillStyle = mono || (who === 'grom' ? PAL.hairRed : PAL.hairDark);
  if (who === 'leva') {
    g.beginPath(); g.moveTo(-w * 0.92, -hd * 0.05);
    g.lineTo(-w * 1.05, hd * 0.12); g.lineTo(-w * 0.7, hd * 0.0); g.lineTo(-w * 0.78, hd * 0.2); g.lineTo(-w * 0.45, hd * 0.02);
    g.lineTo(-w * 0.2, -hd * 0.12); g.lineTo(w * 0.15, -hd * 0.08); g.lineTo(w * 0.05, -hd * 0.2); g.lineTo(w * 0.55, -hd * 0.12); g.lineTo(w * 0.4, -hd * 0.24);
    g.lineTo(w * 0.95, -hd * 0.2); g.lineTo(w * 0.9, -hd * 0.42); g.lineTo(-w * 0.9, -hd * 0.45); g.closePath(); g.fill();
  } else {
    g.beginPath(); g.moveTo(-w * 0.95, hd * 0.02);
    const spikes = [[-1.05, -0.2], [-1.2, -0.38], [-0.75, -0.42], [-0.9, -0.66], [-0.35, -0.55], [-0.3, -0.8], [0.1, -0.58], [0.35, -0.78], [0.5, -0.52], [0.95, -0.62], [0.85, -0.36], [1.1, -0.3], [0.92, -0.18]];
    for (const [sx, sy] of spikes) g.lineTo(w * sx, hd * sy);
    g.lineTo(w * 0.5, -hd * 0.3); g.lineTo(-w * 0.2, -hd * 0.22); g.lineTo(-w * 0.62, -hd * 0.12); g.closePath(); g.fill();
  }
  // каска
  if (f.helmet) {
    const hx = who === 'grom' ? -w * 0.35 : 0, hy = who === 'grom' ? -hd * 0.55 : -hd * 0.18, rot = who === 'grom' ? -0.55 : (f.helmetDown || 0) * 0.25;
    g.save(); g.translate(hx, hy); g.rotate(rot);
    const hc = mono || PAL.helmet;
    g.fillStyle = mono || shadeFill(g, PAL.helmet, PAL.helmetSh, PAL.helmetLi, w * 0.5, -hd * 0.45, -w * 0.5, 0);
    g.beginPath(); g.moveTo(-w * 1.05, 0); g.bezierCurveTo(-w * 1.05, -hd * 0.58, w * 1.05, -hd * 0.58, w * 1.05, 0); g.closePath(); g.fill();
    g.fillStyle = mono || PAL.helmetSh; rrect(g, -w * 1.15, -hd * 0.03, w * 2.45, hd * 0.075, hd * 0.03); g.fill();
    g.fillStyle = mono || '#6f5320'; g.fillRect(-w * 0.1, -hd * 0.5, w * 0.2, hd * 0.47);
    // лампа
    g.fillStyle = mono || '#3a3230'; rrect(g, w * 0.55, -hd * 0.3, w * 0.42, hd * 0.2, hd * 0.05); g.fill();
    if (!mono) {
      if (who === 'grom') { g.fillStyle = '#8a8f96'; g.beginPath(); g.arc(w * 0.92, -hd * 0.2, hd * 0.075, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.86, -hd * 0.26); g.lineTo(w * 0.95, -hd * 0.19); g.lineTo(w * 0.88, -hd * 0.13); g.stroke(); }
      else { g.fillStyle = f.lampOn ? '#fff4cf' : '#9a9080'; g.beginPath(); g.arc(w * 0.94, -hd * 0.2, hd * 0.075, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
  }
  g.restore();
}

export function drawFigure(g, who, o) {
  const R = RIG[who];
  const p = o.pose || {};
  const mono = o.mono;
  g.save();
  g.translate(o.x, o.y); g.scale(o.s * (o.dir || 1), o.s);
  const bob = p.bob || 0;
  const hipY = -(R.th + R.sh) + bob, lean = p.lean || 0;
  const shX = Math.sin(lean) * R.torso, shY = hipY - Math.cos(lean) * R.torso;
  const cols = who === 'leva'
    ? { suit: PAL.levaSuit, suitSh: PAL.levaSuitSh, suitLi: PAL.levaSuitLi, pant: PAL.levaSuit, pantSh: PAL.levaSuitSh, arm: PAL.levaSuit, armSh: PAL.levaSuitSh }
    : { suit: PAL.gromJacket, suitSh: PAL.gromJacketSh, suitLi: '#7a5640', pant: PAL.gromPants, pantSh: PAL.gromPantsSh, arm: PAL.skin, armSh: PAL.skinSh };
  const C = k => mono || cols[k];
  const legs = [[p.hipB || 0.1, p.kneeB || -0.1, -1], [p.hipF || -0.1, p.kneeF || 0.15, 1]];
  const arms = [[p.shB ?? 0.15, p.elB ?? -0.3, -1], [p.shF ?? -0.1, p.elF ?? -0.35, 1]];
  const drawLeg = ([ha, ka, side]) => {
    const hx = side * R.hipW * 0.35, [kx, ky, ax, ay] = limbPts(hx, hipY, -ha, R.th, -ka, R.sh);
    g.fillStyle = side < 0 ? C('pantSh') : C('pant');
    capsule(g, hx, hipY, kx, ky, R.legR[0], R.legR[1]); g.fill();
    capsule(g, kx, ky, ax, ay, R.legR[1], R.legR[2]); g.fill();
    // ботинок
    g.fillStyle = mono || (side < 0 ? PAL.boots : '#35271f');
    g.beginPath(); g.moveTo(ax - R.legR[2] * 1.1, ay - R.legR[2] * 0.9); g.lineTo(ax - R.legR[2] * 1.2, ay + R.legR[2] * 1.05);
    g.lineTo(ax + R.legR[2] * 2.6, ay + R.legR[2] * 1.05); g.quadraticCurveTo(ax + R.legR[2] * 2.6, ay - R.legR[2] * 0.2, ax + R.legR[2] * 0.6, ay - R.legR[2] * 0.9); g.closePath(); g.fill();
    if (!mono) { g.fillStyle = PAL.bootsLi; g.fillRect(ax - R.legR[2] * 1.2, ay + R.legR[2] * 0.75, R.legR[2] * 3.8, R.legR[2] * 0.3); }
  };
  const armPts = ([sa, ea, side]) => { const sx = shX + side * R.shW * 0.42, sy = shY + R.armR[0] * 0.6; return [sx, sy, ...limbPts(sx, sy, -sa, R.ua, -ea, R.fa)]; };
  const drawArm = (a, front) => {
    const [sx, sy, ex, ey, hx, hy] = armPts(a);
    if (who === 'grom') { // рукав футболки + голая рука
      g.fillStyle = mono || (front ? PAL.skin : PAL.skinSh); capsule(g, sx, sy, ex, ey, R.armR[0] * 0.9, R.armR[1]); g.fill(); capsule(g, ex, ey, hx, hy, R.armR[1], R.armR[2]); g.fill();
      g.fillStyle = mono || PAL.gromShirt; capsule(g, sx, sy, lerp(sx, ex, 0.28), lerp(sy, ey, 0.28), R.armR[0] * 0.98, R.armR[0] * 0.92); g.fill();
    } else {
      g.fillStyle = front ? C('arm') : C('armSh'); capsule(g, sx, sy, ex, ey, R.armR[0], R.armR[1]); g.fill(); capsule(g, ex, ey, hx, hy, R.armR[1], R.armR[2]); g.fill();
    }
    const ha = Math.atan2(hx - ex, hy - ey);
    if (o.fist && o.fist[front ? 1 : 0]) drawFist(g, hx, hy + R.armR[2] * 0.6, R.armR[2] * 1.25, mono || PAL.skin, mono || PAL.skinSh);
    else drawHand(g, hx, hy, ha, R.armR[2] * 1.15, mono || (front ? PAL.skin : PAL.skinSh), mono || PAL.skinSh);
    return [hx, hy, ha];
  };
  // задние конечности
  drawLeg(legs[0]);
  const backHand = drawArm(arms[0], false);
  if (o.backProp) o.backProp(g, backHand);
  // торс
  const tw = R.shW, hw = R.hipW;
  g.beginPath();
  g.moveTo(-hw * 0.95, hipY + 10);
  g.quadraticCurveTo(-hw * 1.1 + shX * 0.5, (hipY + shY) / 2, shX - tw * 0.95, shY + 18);
  g.quadraticCurveTo(shX, shY - 12, shX + tw * 0.95, shY + 18);
  g.quadraticCurveTo(hw * 1.15 + shX * 0.5, (hipY + shY) / 2, hw * 0.95, hipY + 10);
  g.closePath();
  g.fillStyle = mono || shadeFill(g, cols.suit, cols.suitSh, cols.suitLi, shX + tw, shY, -hw, hipY);
  g.fill();
  if (!mono) {
    if (who === 'leva') {
      // ремень, карман, молния
      g.fillStyle = '#2c2520'; g.beginPath(); g.moveTo(-hw * 1.02, hipY - 6); g.lineTo(hw * 1.02, hipY - 6); g.lineTo(hw, hipY + 10); g.lineTo(-hw, hipY + 10); g.fill();
      g.fillStyle = '#9b8a5a'; g.fillRect(hw * 0.1, hipY - 5, 12, 13);
      g.strokeStyle = 'rgba(25,35,45,0.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(shX * 0.9 + 6, shY + 20); g.lineTo(6, hipY - 8); g.stroke();
      g.fillStyle = PAL.levaSuitSh; rrect(g, shX * 0.6 + 10, shY + 50, 28, 30, 5); g.fill();
    } else {
      // футболка под жилеткой + жилетка
      g.fillStyle = PAL.gromShirt; g.beginPath(); g.moveTo(shX - tw * 0.25, shY + 4); g.lineTo(shX + tw * 0.4, shY + 4); g.lineTo(hw * 0.55, hipY); g.lineTo(-hw * 0.2, hipY); g.closePath(); g.fill();
      g.fillStyle = '#2a211c'; g.fillRect(-hw * 1.02, hipY - 8, hw * 2.04, 16);
      g.fillStyle = '#b08d4e'; g.fillRect(hw * 0.05, hipY - 7, 14, 14);
    }
  }
  // голова
  const nx = shX + Math.sin(lean) * R.neck, ny = shY - R.neck - 4;
  g.fillStyle = mono || PAL.skinSh; capsule(g, shX, shY + 6, nx, ny, 14 * (R.head / 100), 13 * (R.head / 100)); g.fill();
  g.save(); g.translate(nx + (p.headX || 0), ny - R.head * 0.42 + (p.headY || 0));
  drawHead(g, who, R, Object.assign({}, o.face || {}, { mono, headTilt: (o.face && o.face.headTilt || 0) + lean * 0.4, helmet: o.helmet }));
  g.restore();
  // шарф Грома
  if (who === 'grom' && !o.noScarf) {
    const t = o.t || 0, wind = o.wind || 0;
    g.fillStyle = mono || PAL.red;
    g.beginPath(); g.ellipse(nx - 2, ny + 6, R.head * 0.36, R.head * 0.17, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = mono || PAL.redSh;
    const sway = Math.sin(t * 2.2) * 0.12 + noise1(t * 1.3) * 0.08 - wind;
    g.beginPath(); g.moveTo(nx - 20, ny + 8);
    const ex = nx - 40 - Math.sin(sway) * 110 - wind * 120, ey = ny + 150 - Math.abs(wind) * 60;
    g.bezierCurveTo(nx - 40, ny + 50, ex + 30, ey - 70, ex, ey);
    g.lineTo(ex + 26, ey + 4); g.bezierCurveTo(ex + 50, ey - 60, nx - 8, ny + 50, nx + 8, ny + 10); g.closePath(); g.fill();
  }
  // передняя нога и рука
  drawLeg(legs[1]);
  const frontHand = drawArm(arms[1], true);
  if (o.frontProp) o.frontProp(g, frontHand);
  g.restore();
}

// Персонаж с контровым светом: силуэт светом, смещённый к источнику, затем сам персонаж.
export function drawFigureLit(g, who, o, rim) {
  if (rim) {
    g.save(); g.translate(rim.dx, rim.dy); drawFigure(g, who, Object.assign({}, o, { mono: rim.color })); g.restore();
  }
  drawFigure(g, who, o);
}

// Кирка: hand=[x,y], ang — абсолютный угол рукояти (0 = вниз, -PI/2 = вперёд), grip — где хват по длине (0..1)
export function drawPick(g, hand, ang, grip = 0.1) {
  const [hx, hy] = hand, L = 250;
  g.save(); g.translate(hx, hy); g.rotate(-ang); g.translate(0, -grip * L);
  g.fillStyle = PAL.wood; rrect(g, -6, -6, 12, L + 10, 5); g.fill();
  g.fillStyle = PAL.woodLi; g.fillRect(-4, -4, 3, L);
  g.translate(0, L);
  g.fillStyle = '#5d6168';
  g.beginPath(); g.moveTo(-8, -10); g.quadraticCurveTo(-70, -26, -122, 10); g.lineTo(-106, 14); g.quadraticCurveTo(-60, -4, -8, 10); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(8, -10); g.quadraticCurveTo(55, -24, 96, -4); g.lineTo(90, 8); g.quadraticCurveTo(52, -2, 8, 10); g.closePath(); g.fill();
  g.fillStyle = '#9aa1a9'; g.beginPath(); g.moveTo(-8, -10); g.quadraticCurveTo(-70, -26, -122, 10); g.lineTo(-114, 6); g.quadraticCurveTo(-66, -18, -8, -4); g.fill();
  g.fillStyle = '#3c3f44'; rrect(g, -14, -16, 28, 30, 6); g.fill();
  g.restore();
}
// точка острия кирки в координатах фигуры
export function pickTip(hand, ang, grip = 0.1) { const L = 250, d = L * (1 - grip) + 8; return [hand[0] + Math.sin(ang) * d - Math.cos(ang) * 118, hand[1] + Math.cos(ang) * d + Math.sin(ang) * 118]; }
