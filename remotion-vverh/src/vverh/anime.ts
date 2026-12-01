// @ts-nocheck
// Аниме-стиль: контур, двухтоновые (cel) тени, большие глаза с бликами, пряди волос с бликом.
// Лицо рисуется в координатах головы высотой 100 (центр черепа в 0,0), смотрит вправо в 3/4.
import { RIG, limbPts, clamp, lerp } from "./toon";

export const INK = "#2b1a24";
export const A = {
  skin: "#f6d3bd", skinSh: "#e3a58e", skinLi: "#fff0e4", blush: "rgba(240,120,110,0.28)",
  levaHair: "#2a2f45", levaHairSh: "#171a29", levaHairLi: "#6a7aa8", levaIris: "#8a5a2b", levaIris2: "#f0b35e",
  gromHair: "#e0602e", gromHairSh: "#a8361d", gromHairLi: "#ffb27a", gromIris: "#2f7d5a", gromIris2: "#9fe2a0",
  levaSuit: "#4f6f8f", levaSuitSh: "#35506b", levaSuitLi: "#7c9cbc",
  gromJacket: "#6a4330", gromJacketSh: "#47291c", gromShirt: "#d9c9a8", gromShirtSh: "#b5a07c", gromPants: "#3a3946", gromPantsSh: "#26252f",
  red: "#e0402f", redSh: "#a32418", helmet: "#e1ad3e", helmetSh: "#a87a22", helmetLi: "#ffe08a",
  boots: "#3b2a22", bootsSh: "#24180f",
};

const lw = (g, w) => { g.lineWidth = w; g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = INK; };
// залить путь с контуром и тенью: shadowFn строит путь тени (в тех же координатах), обрезается по форме
function inked(g, pathFn, fill, w, shadow?, shadowFill?) {
  pathFn(); g.fillStyle = fill; g.fill();
  if (shadow) { g.save(); pathFn(); g.clip(); g.beginPath(); shadow(); g.fillStyle = shadowFill; g.fill(); g.restore(); }
  pathFn(); lw(g, w); g.stroke();
}

// ---------- лицо ----------
export function animeFace(g, who, f = {}) {
  const lean = f.headTilt || 0;
  g.save(); g.rotate(lean);
  const L = who === "leva";
  const hair = L ? A.levaHair : A.gromHair, hairSh = L ? A.levaHairSh : A.gromHairSh, hairLi = L ? A.levaHairLi : A.gromHairLi;
  const W = 2.2; // толщина контура в единицах головы

  // задние пряди
  inked(g, () => { g.beginPath(); g.moveTo(-30, 30); g.bezierCurveTo(-52, 20, -54, -40, -20, -56); g.bezierCurveTo(10, -66, 40, -50, 44, -24); g.lineTo(20, 10); g.lineTo(-8, 34); g.closePath(); }, hairSh, W);

  // шея — рисуется снаружи. ухо
  inked(g, () => { g.beginPath(); g.ellipse(-26, 6, 7, 10, 0.2, 0, Math.PI * 2); }, A.skinSh, W);

  // лицо: череп + щека + острый подбородок (3/4 вправо)
  const face = () => {
    g.beginPath(); g.moveTo(-34, -8);
    g.bezierCurveTo(-36, -52, 34, -56, 40, -14);   // лоб
    g.bezierCurveTo(42, 0, 41, 10, 37, 20);         // правая скула
    g.bezierCurveTo(32, 34, 20, 44, 10, 47);        // к подбородку
    g.bezierCurveTo(4, 48, -2, 46, -8, 40);         // подбородок
    g.bezierCurveTo(-20, 30, -30, 18, -34, -8);     // челюсть к уху
    g.closePath();
  };
  inked(g, face, A.skin, W, () => { g.moveTo(-40, -6); g.bezierCurveTo(-26, 0, -16, 16, -12, 30); g.bezierCurveTo(-6, 40, 4, 46, 14, 48); g.lineTo(-40, 60); g.closePath(); g.moveTo(-40, -60); g.lineTo(10, -60); g.bezierCurveTo(-6, -40, -20, -26, -40, -18); g.closePath(); }, A.skinSh);
  // румянец
  g.fillStyle = A.blush; g.beginPath(); g.ellipse(26, 26, 8, 4, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(-6, 27, 6, 3.5, 0, 0, Math.PI * 2); g.fill();

  // глаза
  const blink = clamp(f.blink || 0), lk = (f.look || 0) * 2.2, lkY = (f.lookY || 0) * 2;
  const eye = (cx, cy, w, h, far) => {
    const hh = h * (1 - blink * 0.94);
    if (hh < 2) { lw(g, W * 1.4); g.beginPath(); g.moveTo(cx - w, cy + 2); g.quadraticCurveTo(cx, cy + 5, cx + w, cy + 1); g.stroke(); return; }
    // белок
    g.save(); g.beginPath(); g.moveTo(cx - w, cy); g.bezierCurveTo(cx - w * 0.7, cy - hh, cx + w * 0.8, cy - hh * 1.05, cx + w, cy - hh * 0.2);
    g.bezierCurveTo(cx + w * 0.7, cy + hh * 0.75, cx - w * 0.6, cy + hh * 0.8, cx - w, cy); g.closePath();
    g.fillStyle = "#fffaf6"; g.fill(); g.clip();
    // радужка
    const ix = cx + lk + (far ? 0.5 : 1.2), iy = cy + lkY + hh * 0.1, ir = w * (far ? 0.66 : 0.62);
    const gr = g.createLinearGradient(ix, iy - hh, ix, iy + hh); gr.addColorStop(0, "#1b1018"); gr.addColorStop(0.35, L ? A.levaIris : A.gromIris); gr.addColorStop(1, L ? A.levaIris2 : A.gromIris2);
    g.fillStyle = gr; g.beginPath(); g.ellipse(ix, iy, ir, hh * 0.95, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#140a10"; g.beginPath(); g.ellipse(ix, iy - 1, ir * 0.45, hh * 0.45, 0, 0, Math.PI * 2); g.fill();
    // тень века
    g.fillStyle = "rgba(120,60,70,0.25)"; g.fillRect(cx - w - 2, cy - hh - 2, w * 2 + 4, hh * 0.45);
    // блики
    g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(ix - ir * 0.35, iy - hh * 0.42, ir * 0.32, hh * 0.24, -0.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(ix + ir * 0.4, iy + hh * 0.38, ir * 0.14, 0, Math.PI * 2); g.fill();
    if (f.eyeLight) { g.fillStyle = `rgba(255,220,150,${f.eyeLight})`; g.beginPath(); g.arc(ix + ir * 0.1, iy + hh * 0.05, ir * 0.22, 0, Math.PI * 2); g.fill(); }
    g.restore();
    // верхнее веко — толстая линия с «ресничкой»
    lw(g, W * 1.7); g.beginPath(); g.moveTo(cx - w * 1.05, cy + 1); g.bezierCurveTo(cx - w * 0.7, cy - hh * 1.05, cx + w * 0.8, cy - hh * 1.12, cx + w * 1.12, cy - hh * 0.15); g.stroke();
    lw(g, W * 1.2); g.beginPath(); g.moveTo(cx + w * 1.05, cy - hh * 0.25); g.lineTo(cx + w * 1.32, cy - hh * 0.05); g.stroke();
    lw(g, W * 0.7); g.beginPath(); g.moveTo(cx - w * 0.5, cy + hh * 0.78); g.quadraticCurveTo(cx + w * 0.1, cy + hh * 0.9, cx + w * 0.7, cy + hh * 0.62); g.stroke();
  };
  eye(19, 8, 11.5, 14.5, false);
  eye(-8, 9, 7.8, 13.8, true);
  // брови
  const br = (f.brow || 0) * 3, sad = f.sad || 0;
  lw(g, W * 1.1);
  g.beginPath(); g.moveTo(8, -12 - br + sad * 2); g.quadraticCurveTo(20, -17 - br, 32, -13 - br + sad * 4); g.stroke();
  g.beginPath(); g.moveTo(-16, -11 - br + sad * 4); g.quadraticCurveTo(-8, -15 - br, 1, -13 - br + sad * 1); g.stroke();
  // нос
  lw(g, W * 0.7); g.beginPath(); g.moveTo(27, 18); g.quadraticCurveTo(30, 23, 26.5, 24); g.stroke();
  // рот
  const mo = clamp(f.mouth || 0), sm = f.smile || 0;
  if (mo > 0.1) {
    inked(g, () => { g.beginPath(); g.moveTo(12, 33 - sm * 1.5); g.quadraticCurveTo(20, 33 + mo * 10 + sm * 3, 28, 32 - sm * 2); g.quadraticCurveTo(20, 31 - sm * 0.5, 12, 33 - sm * 1.5); g.closePath(); }, "#9a3a3a", W * 0.8);
    if (sm > 0.4) { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(13, 33.3 - sm * 1.5); g.quadraticCurveTo(20, 34.5, 27, 32.4 - sm * 2); g.lineTo(26, 34.5); g.quadraticCurveTo(20, 36, 14, 34.6); g.closePath(); g.fill(); }
  } else {
    lw(g, W * 0.9); g.beginPath(); g.moveTo(14, 33 - sm); g.quadraticCurveTo(20, 34 + sm * 3, 27, 32 - sm * 2.5); g.stroke();
  }
  if (who === "grom") { g.strokeStyle = "rgba(255,240,230,0.9)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-4, 20); g.lineTo(6, 28); g.stroke(); } // шрам

  // чёлка и пряди (передний план волос)
  const front = () => {
    g.beginPath();
    if (L) {
      g.moveTo(-40, 4); g.bezierCurveTo(-48, -40, -10, -66, 18, -58); g.bezierCurveTo(42, -52, 52, -26, 46, -2);
      g.lineTo(40, -6); g.lineTo(43, 8); g.lineTo(33, -10); g.lineTo(30, 6); g.lineTo(20, -14); g.lineTo(14, 2); g.lineTo(6, -16);
      g.lineTo(-2, -2); g.lineTo(-8, -18); g.lineTo(-18, 0); g.lineTo(-24, -14); g.lineTo(-32, 6); g.closePath();
    } else {
      g.moveTo(-40, 2); g.lineTo(-54, -20); g.lineTo(-40, -26); g.lineTo(-56, -48); g.lineTo(-30, -48); g.lineTo(-34, -74); g.lineTo(-8, -58);
      g.lineTo(2, -86); g.lineTo(16, -60); g.lineTo(36, -78); g.lineTo(38, -52); g.lineTo(60, -56); g.lineTo(46, -32); g.lineTo(56, -18); g.lineTo(42, -12);
      g.lineTo(40, 4); g.lineTo(32, -8); g.lineTo(26, 4); g.lineTo(18, -12); g.lineTo(8, -2); g.lineTo(2, -16); g.lineTo(-10, -2); g.lineTo(-18, -14); g.lineTo(-28, 4); g.closePath();
    }
  };
  inked(g, front, hair, W, () => { g.moveTo(-60, -90); g.lineTo(-10, -90); g.bezierCurveTo(-24, -40, -30, -10, -26, 20); g.lineTo(-60, 20); g.closePath(); }, hairSh);
  // блик-«нимб» на волосах
  g.save(); front(); g.clip(); g.strokeStyle = hairLi; g.lineWidth = 4; g.globalAlpha = 0.85;
  g.beginPath(); g.moveTo(-26, -40); g.quadraticCurveTo(4, -52, 30, -38); g.stroke(); g.restore();

  // каска
  if (f.helmet) {
    g.save(); g.translate(L ? 2 : -16, L ? -30 : -58); g.scale(0.92, 0.92); g.rotate(L ? (f.helmetDown || 0) * 0.28 - 0.06 : -0.42);
    inked(g, () => { g.beginPath(); g.moveTo(-46, 6); g.bezierCurveTo(-46, -36, 46, -36, 46, 6); g.closePath(); }, A.helmet, W, () => { g.moveTo(-50, -40); g.lineTo(-8, -40); g.bezierCurveTo(-20, -20, -24, 0, -22, 8); g.lineTo(-50, 8); g.closePath(); }, A.helmetSh);
    g.fillStyle = A.helmetLi; g.beginPath(); g.ellipse(14, -16, 12, 4, -0.3, 0, Math.PI * 2); g.fill();
    inked(g, () => { g.beginPath(); g.moveTo(-54, 4); g.lineTo(54, 4); g.lineTo(52, 12); g.lineTo(-52, 12); g.closePath(); }, A.helmetSh, W);
    inked(g, () => { g.beginPath(); g.rect(20, -20, 16, 14); }, "#3a3236", W);
    g.fillStyle = L && f.lampOn ? "#fff6d0" : "#9aa0a8"; g.beginPath(); g.arc(37, -13, 6, 0, Math.PI * 2); g.fill(); lw(g, W); g.stroke();
    if (!L) { lw(g, 1.4); g.beginPath(); g.moveTo(34, -17); g.lineTo(38, -12); g.lineTo(35, -9); g.stroke(); }
    g.restore();
  }
  g.restore();
}

// ---------- фигура ----------
const ARMR = { leva: [16, 13, 11], grom: [20, 17, 14] };
const LEGR = { leva: [21, 17, 14], grom: [25, 20, 16] };
function limb(g, x0, y0, x1, y1, r0, r1, fill, shade, w) {
  const dx = x1 - x0, dy = y1 - y0, Ln = Math.hypot(dx, dy) || 1e-6, a = Math.atan2(dy, dx), d = Math.asin(clamp((r0 - r1) / Ln, -1, 1));
  const path = () => { g.beginPath(); g.arc(x0, y0, r0, a + Math.PI / 2 + d, a - Math.PI / 2 - d, false); g.arc(x1, y1, r1, a - Math.PI / 2 - d, a + Math.PI / 2 + d, false); g.closePath(); };
  inked(g, path, fill, w, () => { // тень вдоль одной стороны
    const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2);
    g.moveTo(x0 + nx * r0 * 0.25, y0 + ny * r0 * 0.25); g.lineTo(x1 + nx * r1 * 0.25, y1 + ny * r1 * 0.25); g.lineTo(x1 + nx * r1 * 3, y1 + ny * r1 * 3); g.lineTo(x0 + nx * r0 * 3, y0 + ny * r0 * 3); g.closePath();
  }, shade);
}
function hand(g, x, y, ang, r, fist, w) {
  g.save(); g.translate(x, y); g.rotate(-ang);
  if (fist) inked(g, () => { g.beginPath(); g.ellipse(0, r * 0.4, r * 1.05, r * 0.95, 0, 0, Math.PI * 2); }, A.skin, w, () => { g.rect(-r * 2, r * 0.5, r * 4, r * 2); }, A.skinSh);
  else {
    inked(g, () => { g.beginPath(); g.moveTo(-r * 0.8, -r * 0.2); g.quadraticCurveTo(-r * 1.0, r * 1.5, -r * 0.2, r * 1.9); g.quadraticCurveTo(r * 0.7, r * 2.0, r * 0.85, r * 0.9); g.quadraticCurveTo(r * 1.5, r * 0.6, r * 1.1, r * 0.1); g.lineTo(r * 0.8, -r * 0.2); g.closePath(); }, A.skin, w, () => { g.rect(-r * 2, r * 1.0, r * 4, r * 2); }, A.skinSh);
    lw(g, w * 0.6); g.beginPath(); g.moveTo(-r * 0.2, r * 1.0); g.lineTo(-r * 0.15, r * 1.8); g.moveTo(r * 0.3, r * 1.0); g.lineTo(r * 0.35, r * 1.75); g.stroke();
  }
  g.restore();
}

// o: x,y,s,dir, pose{...как в toon}, face{...}, helmet, fist[back,front], t, wind, noScarf, frontProp(g,hand), backProp
// Пропорции аниме: голова крупнее (масштаб головы headScale относительно RIG)
export function animeFigure(g, who, o) {
  const R0 = RIG[who], k = 0.86, R = Object.assign({}, R0, { th: R0.th * k, sh: R0.sh * k, ua: R0.ua * 0.9, fa: R0.fa * 0.9, torso: R0.torso * 0.92 }), p = o.pose || {}, L = who === "leva", w = 3.2;
  g.save(); g.translate(o.x, o.y); g.scale(o.s * (o.dir || 1), o.s);
  const bob = p.bob || 0, hipY = -(R.th + R.sh) + bob, lean = p.lean || 0;
  const shX = Math.sin(lean) * R.torso, shY = hipY - Math.cos(lean) * R.torso;
  const suit = L ? A.levaSuit : A.gromJacket, suitSh = L ? A.levaSuitSh : A.gromJacketSh;
  const pant = L ? A.levaSuit : A.gromPants, pantSh = L ? A.levaSuitSh : A.gromPantsSh;
  const legs = [[p.hipB ?? 0.1, p.kneeB ?? -0.1, -1], [p.hipF ?? -0.1, p.kneeF ?? 0.15, 1]];
  const arms = [[p.shB ?? 0.15, p.elB ?? -0.3, -1], [p.shF ?? -0.1, p.elF ?? -0.35, 1]];
  const drawLeg = ([ha, ka, side]) => {
    const hx = side * R.hipW * 0.35, [kx, ky, ax, ay] = limbPts(hx, hipY, -ha, R.th, -ka, R.sh), r = LEGR[who];
    limb(g, hx, hipY, kx, ky, r[0], r[1], side < 0 ? pantSh : pant, pantSh, w);
    limb(g, kx, ky, ax, ay, r[1], r[2], side < 0 ? pantSh : pant, pantSh, w);
    // ботинок
    inked(g, () => { g.beginPath(); g.moveTo(ax - r[2] * 1.1, ay - r[2] * 1.2); g.lineTo(ax - r[2] * 1.25, ay + r[2] * 1.05); g.lineTo(ax + r[2] * 2.7, ay + r[2] * 1.05); g.quadraticCurveTo(ax + r[2] * 2.8, ay - r[2] * 0.3, ax + r[2] * 0.7, ay - r[2] * 1.2); g.closePath(); }, side < 0 ? A.bootsSh : A.boots, w);
  };
  const armPts = ([sa, ea, side]) => { const sx = shX + side * R.shW * 0.42, sy = shY + 12; return [sx, sy, ...limbPts(sx, sy, -sa, R.ua, -ea, R.fa)]; };
  const drawArm = (a, front) => {
    const [sx, sy, ex, ey, hx, hy] = armPts(a), r = ARMR[who];
    if (L) { limb(g, sx, sy, ex, ey, r[0], r[1], front ? suit : suitSh, suitSh, w); limb(g, ex, ey, hx, hy, r[1], r[2], front ? suit : suitSh, suitSh, w); }
    else { limb(g, sx, sy, ex, ey, r[0] * 0.92, r[1], A.skin, A.skinSh, w); limb(g, ex, ey, hx, hy, r[1], r[2], A.skin, A.skinSh, w); limb(g, sx, sy, lerp(sx, ex, 0.3), lerp(sy, ey, 0.3), r[0] * 1.05, r[0], A.gromShirt, A.gromShirtSh, w); }
    const ha = Math.atan2(hx - ex, hy - ey);
    hand(g, hx, hy, ha, r[2] * 1.05, o.fist && o.fist[front ? 1 : 0], w * 0.85);
    return [hx, hy, ha];
  };
  drawLeg(legs[0]);
  const bh = drawArm(arms[0], false); if (o.backProp) o.backProp(g, bh);
  // торс
  const tw = R.shW, hw = R.hipW;
  const torso = () => { g.beginPath(); g.moveTo(-hw * 0.95, hipY + 10); g.quadraticCurveTo(-hw * 1.1 + shX * 0.5, (hipY + shY) / 2, shX - tw * 0.92, shY + 16); g.quadraticCurveTo(shX, shY - 10, shX + tw * 0.92, shY + 16); g.quadraticCurveTo(hw * 1.15 + shX * 0.5, (hipY + shY) / 2, hw * 0.95, hipY + 10); g.closePath(); };
  inked(g, torso, suit, w, () => { g.moveTo(-200, shY - 40); g.lineTo(shX - tw * 0.15, shY - 40); g.quadraticCurveTo(-hw * 0.2, (hipY + shY) / 2, -hw * 0.1, hipY + 30); g.lineTo(-200, hipY + 30); g.closePath(); }, suitSh);
  if (L) {
    lw(g, w * 0.7); g.beginPath(); g.moveTo(shX * 0.85 + 4, shY + 14); g.lineTo(4, hipY - 8); g.stroke(); // молния
    inked(g, () => { g.beginPath(); g.rect(shX * 0.6 + 12, shY + 46, 24, 26); }, A.levaSuitSh, w * 0.7);
    inked(g, () => { g.beginPath(); g.rect(-hw * 1.02, hipY - 8, hw * 2.04, 14); }, "#3a2c25", w * 0.8);
    lw(g, w * 0.5); g.beginPath(); g.moveTo(-hw * 0.4, (hipY + shY) / 2 + 10); g.quadraticCurveTo(-hw * 0.1, (hipY + shY) / 2 + 22, hw * 0.2, (hipY + shY) / 2 + 14); g.stroke(); // складка
  } else {
    inked(g, () => { g.beginPath(); g.moveTo(shX - tw * 0.28, shY + 6); g.lineTo(shX + tw * 0.38, shY + 6); g.lineTo(hw * 0.55, hipY); g.lineTo(-hw * 0.18, hipY); g.closePath(); }, A.gromShirt, w * 0.8, () => { g.rect(-200, hipY - 60, 400, 80); }, A.gromShirtSh);
    inked(g, () => { g.beginPath(); g.rect(-hw * 1.02, hipY - 9, hw * 2.04, 16); }, "#2a211c", w * 0.8);
  }
  // шея и голова (крупнее для аниме)
  const nx = shX + Math.sin(lean) * R.neck, ny = shY - R.neck - 2;
  limb(g, shX, shY + 8, nx, ny, 12 * (R.head / 100), 11 * (R.head / 100), A.skin, A.skinSh, w);
  // шарф Грома
  if (!L && !o.noScarf) {
    const t = o.t || 0, wind = o.wind || 0, sway = Math.sin(t * 2.2) * 0.12 - wind;
    const ex = nx - 40 - Math.sin(sway) * 110 - wind * 120, ey = ny + 160 - Math.abs(wind) * 60;
    inked(g, () => { g.beginPath(); g.moveTo(nx - 20, ny + 8); g.bezierCurveTo(nx - 40, ny + 50, ex + 30, ey - 70, ex, ey); g.lineTo(ex + 28, ey + 6); g.bezierCurveTo(ex + 52, ey - 60, nx - 8, ny + 50, nx + 8, ny + 12); g.closePath(); }, A.redSh, w);
    inked(g, () => { g.beginPath(); g.ellipse(nx - 2, ny + 6, R.head * 0.38, R.head * 0.18, 0, 0, Math.PI * 2); }, A.red, w);
  }
  const HS = (o.headScale || 1.62) * R.head / 100;
  g.save(); g.translate(nx + (p.headX || 0), ny - 44 * HS + (p.headY || 0)); g.scale(HS, HS);
  animeFace(g, who, Object.assign({}, o.face || {}, { helmet: o.helmet, headTilt: (o.face && o.face.headTilt || 0) + lean * 0.4 }));
  g.restore();
  drawLeg(legs[1]);
  const fh = drawArm(arms[1], true); if (o.frontProp) o.frontProp(g, fh);
  g.restore();
}

// Бюст крупно: плечи + голова. cx,cy — центр головы, size — высота головы в px
export function animeBust(g, who, o) {
  const L = who === "leva", s = o.size / 100, w = 3.2;
  g.save(); g.translate(o.cx, o.cy); g.scale(s, s);
  const sh = L ? A.levaSuit : A.gromJacket, shS = L ? A.levaSuitSh : A.gromJacketSh;
  // плечи
  inked(g, () => { g.beginPath(); g.moveTo(-118, 250); g.bezierCurveTo(-116, 110, -66, 70, -22, 60); g.lineTo(26, 60); g.bezierCurveTo(78, 72, 122, 110, 124, 250); g.closePath(); }, sh, w, () => { g.moveTo(-140, 50); g.lineTo(-40, 50); g.bezierCurveTo(-60, 120, -50, 200, -30, 260); g.lineTo(-140, 260); g.closePath(); }, shS);
  if (!L) inked(g, () => { g.beginPath(); g.moveTo(-26, 64); g.lineTo(30, 64); g.lineTo(18, 250); g.lineTo(-14, 250); g.closePath(); }, A.gromShirt, w);
  // шея
  inked(g, () => { g.beginPath(); g.moveTo(-12, 36); g.lineTo(14, 36); g.lineTo(17, 66); g.lineTo(-15, 66); g.closePath(); }, A.skin, w, () => { g.rect(-30, 36, 60, 14); }, A.skinSh);
  if (!L) inked(g, () => { g.beginPath(); g.ellipse(0, 64, 44, 16, 0, 0, Math.PI * 2); }, A.red, w);
  animeFace(g, who, Object.assign({ helmet: o.helmet }, o.face || {}));
  g.restore();
}
