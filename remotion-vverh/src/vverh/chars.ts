// @ts-nocheck
// Персонажи в стиле референса: плоские формы без контура, мягкий градиент, тонкая светлая кромка с одной стороны,
// простые лица (миндалевидные глаза), туника с рваным низом, сумка через плечо, шарф, гогглы, обмотки на ногах.
import { limbPts, clamp, lerp } from "./toon";

export const C = {
  skin: "#c9926b", skinSh: "#a8724f", skinLi: "#dcaa84",
  levaHair: "#2a2427", gromHair: "#8a3a22", gromHairLi: "#b5552e",
  levaTunic: "#6f7f93", levaTunicSh: "#55637a", levaShirt: "#46546a", levaPants: "#3d4658", levaScarf: "#5b8fb0", levaScarfSh: "#3f6f8f",
  gromTunic: "#a8987c", gromTunicSh: "#857558", gromShirt: "#6c6258", gromPants: "#4a4552", gromScarf: "#d9542e", gromScarfSh: "#a83a1c",
  zinaDress: "#8c5a5a", zinaDressSh: "#6b4040", zinaApron: "#d9cdb4", zinaScarf: "#c9a03a", zinaScarfSh: "#9a7622", zinaHair: "#5a4034",
  wrap: "#d8cbb2", wrapSh: "#b4a68c", wrapLine: "#8f826b", bag: "#7a5236", bagSh: "#5c3c26", strap: "#5e4230", belt: "#4a3428",
  soykaHair: "#e6ecf4", soykaHairSh: "#aebbd0", soykaSkin: "#ecc8a6", soykaSkinSh: "#c99c7c", soykaCloak: "#6a9ad0", soykaCloakSh: "#3f6aa0", soykaShirt: "#e8ecf2", soykaPants: "#34405a",
  helmet: "#d9a23c", helmetSh: "#a87a22", goggle: "#d6a33a", lens: "#c9b9e0", eye: "#2a1a14", iris: "#6b3c22", brow: "#2a1c18",
};
const grad = (g, x0, y0, x1, y1, a, b) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; };
const cap = (g, x0, y0, x1, y1, r0, r1) => {
  const dx = x1 - x0, dy = y1 - y0, Ln = Math.hypot(dx, dy) || 1e-6, a = Math.atan2(dy, dx), d = Math.asin(clamp((r0 - r1) / Ln, -1, 1));
  g.beginPath(); g.arc(x0, y0, r0, a + Math.PI / 2 + d, a - Math.PI / 2 - d, false); g.arc(x1, y1, r1, a - Math.PI / 2 - d, a + Math.PI / 2 + d, false); g.closePath();
};
// заливка части: mono — одним цветом (для кромки света), иначе цветом/градиентом
const fillP = (g, mono, f) => { g.fillStyle = mono || f; g.fill(); };

// ---------------- ЛИЦО: центр (0,0) на линии глаз, голова от -58 до 44 ----------------
export function refFace(g, who, f = {}, mono?) {
  const Z = who === "zina", S = who === "soyka";
  const L = who === "leva" || Z || S, tr = clamp(f.turn ?? 0.3, -1, 1), ox = tr * 6, sx = 1 - Math.abs(tr) * 0.1;
  g.save(); g.rotate(f.headTilt || 0);
  // волосы сзади
  g.beginPath();
  if (S) { g.moveTo(-36, 46); g.bezierCurveTo(-50, -14, -44, -62, 0, -66); g.bezierCurveTo(44, -62, 50, -14, 36, 46); g.quadraticCurveTo(0, 56, -36, 46); }
  else { g.moveTo(-34, 18); g.bezierCurveTo(-44, -16, -40, -58, 0, -62); g.bezierCurveTo(40, -58, 44, -16, 34, 18); }
  g.closePath();
  fillP(g, mono, S ? grad(g, 0, -60, 0, 50, C.soykaHair, C.soykaHairSh) : Z ? C.zinaHair : L ? C.levaHair : C.gromHair);
  // уши
  g.beginPath(); g.ellipse(-31 + ox * 0.5, 8, 5, 8, 0.1, 0, Math.PI * 2); fillP(g, mono, S ? C.soykaSkinSh : C.skinSh);
  g.beginPath(); g.ellipse(31 + ox * 0.5, 8, 5, 8, -0.1, 0, Math.PI * 2); fillP(g, mono, S ? C.soykaSkinSh : C.skinSh);
  // лицо: мягкий вытянутый овал
  g.beginPath(); g.moveTo(-31 * sx + ox * 0.3, -18);
  g.bezierCurveTo(-32 * sx, 10, -27 * sx, 30, -12 + ox * 0.7, 40);
  g.quadraticCurveTo(0 + ox, 46, 12 + ox * 0.7, 40);
  g.bezierCurveTo(27 * sx, 30, 32 * sx, 10, 31 * sx + ox * 0.3, -18);
  g.bezierCurveTo(28, -54, -28, -54, -31 * sx + ox * 0.3, -18); g.closePath();
  fillP(g, mono, S ? grad(g, 30, 0, -30, 0, C.soykaSkin, C.soykaSkinSh) : grad(g, 30, 0, -30, 0, C.skinLi, C.skinSh));
  if (!mono) {
    // мягкая тень под чёлкой
    g.save(); g.clip(); g.fillStyle = "rgba(110,60,40,0.25)"; g.beginPath(); g.ellipse(0, -26, 40, 14, 0, 0, Math.PI * 2); g.fill(); g.restore();
    // глаза — миндалевидные, тёмное верхнее веко
    const blink = clamp(f.blink || 0), lk = (f.look || 0) * 1.8 + ox * 0.7, lkY = (f.lookY || 0) * 1.5;
    for (const sd of [-1, 1]) {
      const cx = sd * 13 + ox, cy = 4, w = 8.5 * (sd * tr > 0 ? 1.05 : 0.92), h = 5.6 * (1 - blink * 0.95);
      if (h > 0.8) {
        g.save(); g.beginPath(); g.moveTo(cx - w, cy); g.quadraticCurveTo(cx, cy - h * 1.6, cx + w, cy - 0.5); g.quadraticCurveTo(cx, cy + h * 1.1, cx - w, cy); g.closePath();
        g.fillStyle = "#f3ece4"; g.fill(); g.clip();
        g.fillStyle = S ? "#4f86c0" : C.iris; g.beginPath(); g.arc(cx + lk, cy + lkY, 4.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#1a0f0b"; g.beginPath(); g.arc(cx + lk, cy + lkY, 2.3, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(cx + lk - 1.4, cy + lkY - 1.6, 1.2, 0, Math.PI * 2); g.fill();
        if (f.eyeLight) { g.fillStyle = `rgba(255,214,150,${f.eyeLight})`; g.beginPath(); g.arc(cx + lk + 1, cy + lkY + 1, 1.6, 0, Math.PI * 2); g.fill(); }
        g.restore();
      }
      g.strokeStyle = C.eye; g.lineCap = "round"; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(cx - w - 0.5, cy + 0.5); g.quadraticCurveTo(cx, cy - Math.max(h, 0.6) * 1.65, cx + w + 1, cy - 1); g.stroke();
      g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx + sd * w * 0.9 + (sd > 0 ? 1 : -1), cy - 1.2); g.lineTo(cx + sd * (w + 3), cy - 2.6); g.stroke();
    }
    // брови
    const br = (f.brow || 0) * 2.5, sad = f.sad || 0;
    g.strokeStyle = C.brow; g.lineWidth = 2.2;
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * 6 + ox, -10 - br + sad * 2.5); g.quadraticCurveTo(sd * 14 + ox, -14 - br, sd * 22 + ox, -11 - br - sad * 1.2); g.stroke(); }
    // нос
    g.strokeStyle = "rgba(110,60,40,0.7)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(3 + ox * 1.2, 12); g.quadraticCurveTo(5 + ox * 1.2, 19, 1 + ox * 1.2, 20); g.stroke();
    // рот
    const mo = clamp(f.mouth || 0), sm = f.smile || 0, mx = ox * 1.15;
    if (mo > 0.12) { g.fillStyle = "#5a2420"; g.beginPath(); g.ellipse(mx, 29 + mo * 1.5, 5 + sm * 2, 1.5 + mo * 4, 0, 0, Math.PI * 2); g.fill();
      if (sm > 0.5) { g.fillStyle = "#efe6dc"; g.fillRect(mx - 4 - sm, 27.6, 8 + sm * 2, 1.6); } }
    else { g.strokeStyle = "#7a3a2c"; g.lineWidth = 1.7; g.beginPath(); g.moveTo(mx - 5 - sm, 29 - sm * 0.8); g.quadraticCurveTo(mx, 30 + sm * 2.5, mx + 5 + sm, 29 - sm * 0.8); g.stroke(); }
    if (!L) { g.strokeStyle = "rgba(235,200,175,0.95)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-23 + ox, 14); g.lineTo(-16 + ox, 21); g.stroke(); }
  }
  // чёлка — колючие пряди, пара торчащих
  if (S) { // гладкая чёлка набок, серебряная заколка-перо
    g.beginPath(); g.moveTo(-36, 6); g.bezierCurveTo(-42, -40, -18, -64, 2, -64); g.bezierCurveTo(30, -64, 44, -40, 38, 4);
    g.quadraticCurveTo(32, -20, 16, -28); g.quadraticCurveTo(0, -18, -18, -10); g.quadraticCurveTo(-30, -4, -36, 6); g.closePath();
    fillP(g, mono, grad(g, 30, -62, -30, 0, "#ffffff", C.soykaHairSh));
    if (!mono) { g.strokeStyle = "rgba(150,165,190,0.6)"; g.lineWidth = 1.6; for (const x of [-16, -2, 12, 24]) { g.beginPath(); g.moveTo(x + 6, -58); g.quadraticCurveTo(x, -36, x - 8, -14); g.stroke(); }
      g.fillStyle = "#cfd8e4"; g.beginPath(); g.ellipse(28, -34, 4, 10, 0.5, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#8a9ab0"; g.lineWidth = 1; g.beginPath(); g.moveTo(24, -42); g.lineTo(32, -26); g.stroke(); }
    g.restore(); return;
  }
  if (Z) {
    g.beginPath(); g.moveTo(-40, 14); g.bezierCurveTo(-46, -40, -24, -64, 0, -64); g.bezierCurveTo(24, -64, 46, -40, 40, 14); g.quadraticCurveTo(34, -14, 22, -22); g.quadraticCurveTo(0, -30, -22, -22); g.quadraticCurveTo(-34, -14, -40, 14); g.closePath();
    fillP(g, mono, grad(g, 30, -60, -30, 10, C.zinaScarf, C.zinaScarfSh));
    g.beginPath(); g.moveTo(30, 8); g.lineTo(46, 30); g.lineTo(36, 34); g.closePath(); fillP(g, mono, C.zinaScarfSh);
    if (!mono) { g.fillStyle = "rgba(255,240,200,0.5)"; for (const [x, y] of [[-20, -44], [0, -50], [18, -42], [-30, -24], [28, -26]]) { g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill(); } }
    g.restore(); return;
  }
  g.beginPath();
  if (L) {
    g.moveTo(-35, 4); g.bezierCurveTo(-40, -36, -20, -60, 2, -60); g.bezierCurveTo(26, -60, 40, -38, 36, 2);
    g.lineTo(30, -12); g.lineTo(26, -2); g.lineTo(20, -18); g.lineTo(12, -8); g.lineTo(8, -22); g.lineTo(0, -10); g.lineTo(-6, -22); g.lineTo(-14, -10); g.lineTo(-20, -20); g.lineTo(-26, -6); g.lineTo(-30, -14); g.closePath();
    if (!f.helmet) { g.moveTo(-6, -58); g.lineTo(-2, -72); g.lineTo(6, -58); g.closePath(); g.moveTo(10, -56); g.lineTo(22, -66); g.lineTo(20, -52); g.closePath(); }
  } else {
    g.moveTo(-36, 6); g.lineTo(-44, -14); g.lineTo(-38, -16); g.lineTo(-48, -36); g.lineTo(-30, -40); g.lineTo(-34, -60); g.lineTo(-12, -54); g.lineTo(-6, -76); g.lineTo(6, -56); g.lineTo(20, -74);
    g.lineTo(24, -52); g.lineTo(42, -58); g.lineTo(36, -36); g.lineTo(48, -28); g.lineTo(38, -12); g.lineTo(38, 4); g.lineTo(30, -10); g.lineTo(24, 0); g.lineTo(18, -16); g.lineTo(10, -6); g.lineTo(4, -18); g.lineTo(-4, -6); g.lineTo(-10, -18); g.lineTo(-18, -6); g.lineTo(-24, -16); g.lineTo(-30, -2); g.closePath();
  }
  fillP(g, mono, L ? grad(g, 0, -70, 0, 0, "#3a3338", C.levaHair) : grad(g, 0, -70, 0, 0, C.gromHairLi, C.gromHair));
  // гогглы на лбу (Гром) / каска (Лёва)
  if (!L && f.goggles !== false) {
    g.fillStyle = mono || "#3a2a22"; g.fillRect(-36, -36, 72, 6);
    for (const sd of [-1, 1]) { g.beginPath(); g.arc(sd * 13, -33, 10, 0, Math.PI * 2); fillP(g, mono, C.goggle); g.beginPath(); g.arc(sd * 13, -33, 7, 0, Math.PI * 2); fillP(g, mono, grad(g, sd * 13 - 6, -40, sd * 13 + 6, -26, "#efe6ff", C.lens));
      if (!mono) { g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 1.4; g.beginPath(); g.arc(sd * 13, -33, 4.5, 3.6, 4.6); g.stroke(); } }
  }
  // очки Грома на лбу Лёвы (с части 5)
  if (who === "leva" && f.goggles && !f.helmet) {
    g.fillStyle = mono || "#3a2a22"; g.fillRect(-36, -36, 72, 6);
    for (const sd of [-1, 1]) { g.beginPath(); g.arc(sd * 13, -33, 10, 0, Math.PI * 2); fillP(g, mono, C.goggle); g.beginPath(); g.arc(sd * 13, -33, 7, 0, Math.PI * 2); fillP(g, mono, grad(g, sd * 13 - 6, -40, sd * 13 + 6, -26, "#efe6ff", C.lens));
      if (!mono) { g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 1.4; g.beginPath(); g.arc(sd * 13, -33, 4.5, 3.6, 4.6); g.stroke(); } }
  }
  if (L && f.helmet) {
    g.save(); g.translate(0, -44 + (f.helmetDown || 0) * 8); g.rotate((f.helmetDown || 0) * 0.15);
    g.beginPath(); g.moveTo(-40, 4); g.bezierCurveTo(-40, -32, 40, -32, 40, 4); g.closePath(); fillP(g, mono, grad(g, 30, -26, -30, 4, "#f0c25e", C.helmetSh));
    g.beginPath(); g.rect(-46, 1, 92, 7); fillP(g, mono, C.helmetSh);
    g.beginPath(); g.rect(-8, -22, 16, 13); fillP(g, mono, "#3a3236");
    g.beginPath(); g.arc(0, -15.5, 5.2, 0, Math.PI * 2); fillP(g, mono, f.lampOn ? "#fff6d0" : "#9aa0a8");
    g.restore();
  }
  g.restore();
}

// ---------------- ФИГУРА ----------------
export const CR = {
  zina: { torso: 160, neck: 12, shW: 48, hipW: 42, ua: 96, fa: 88, th: 130, sh: 125, armR: [18, 15, 12], legR: [22, 17, 14], head: 1.2, hem: 40 },
  leva: { torso: 150, neck: 12, shW: 40, hipW: 30, ua: 88, fa: 82, th: 128, sh: 122, armR: [15, 12, 10], legR: [19, 15, 13], head: 1.28, hem: 52 },
  soyka: { torso: 146, neck: 12, shW: 38, hipW: 30, ua: 86, fa: 80, th: 124, sh: 118, armR: [13, 11, 9], legR: [17, 14, 12], head: 1.26, hem: 60 },
  grom: { torso: 182, neck: 16, shW: 52, hipW: 34, ua: 108, fa: 98, th: 160, sh: 152, armR: [18, 15, 12], legR: [22, 17, 14], head: 1.18, hem: 62 },
};
export function refFigure(g, who, o, mono?) {
  const R = CR[who], p = o.pose || {}, S = who === "soyka", Z = who === "zina", L = who === "leva" || Z || S;
  const tunic = S ? C.soykaCloak : Z ? C.zinaDress : L ? C.levaTunic : C.gromTunic, tunicSh = S ? C.soykaCloakSh : Z ? C.zinaDressSh : L ? C.levaTunicSh : C.gromTunicSh, shirt = S ? C.soykaCloakSh : Z ? C.zinaDressSh : L ? C.levaShirt : C.gromShirt, pants = S ? C.soykaPants : Z ? C.zinaDressSh : L ? C.levaPants : C.gromPants;
  g.save(); g.translate(o.x, o.y); g.scale(o.s * (o.dir || 1), o.s);
  const bob = p.bob || 0, hipY = -(R.th + R.sh) + bob, lean = p.lean || 0;
  const shX = Math.sin(lean) * R.torso, shY = hipY - Math.cos(lean) * R.torso;
  const leg = ([ha, ka, side], back) => {
    const hx = side * R.hipW * 0.45, [kx, ky, ax, ay] = limbPts(hx, hipY, -ha, R.th, -ka, R.sh), r = R.legR;
    // бедро — штаны
    cap(g, hx, hipY, kx, ky, r[0], r[1]); fillP(g, mono, back ? grad(g, 0, hipY, 0, ky, "#2f3644", pants) : pants);
    // голень в обмотках
    cap(g, kx, ky, ax, ay - r[2] * 0.4, r[1] * 1.05, r[2] * 1.1); fillP(g, mono, back ? C.wrapSh : grad(g, kx - 20, 0, kx + 20, 0, C.wrapSh, C.wrap));
    if (!mono) { g.save(); cap(g, kx, ky, ax, ay - r[2] * 0.4, r[1] * 1.05, r[2] * 1.1); g.clip(); g.strokeStyle = C.wrapLine; g.lineWidth = 2.2;
      for (let i = 1; i < 7; i++) { const u = i / 7, x = lerp(kx, ax, u), y = lerp(ky, ay, u); g.beginPath(); g.moveTo(x - 30, y - 6); g.lineTo(x + 30, y + 10); g.stroke(); g.beginPath(); g.moveTo(x - 30, y + 10); g.lineTo(x + 30, y - 6); g.stroke(); }
      g.restore(); }
    // стопа в обмотке
    g.beginPath(); g.moveTo(ax - r[2] * 1.2, ay - r[2] * 1.2); g.lineTo(ax - r[2] * 1.3, ay + r[2] * 1.0); g.quadraticCurveTo(ax + r[2] * 1.0, ay + r[2] * 1.2, ax + r[2] * 2.6, ay + r[2] * 1.0);
    g.quadraticCurveTo(ax + r[2] * 2.7, ay - r[2] * 0.2, ax + r[2] * 0.8, ay - r[2] * 1.0); g.closePath(); fillP(g, mono, back ? C.wrapSh : C.wrap);
    if (!mono) { g.strokeStyle = C.wrapLine; g.lineWidth = 2; g.beginPath(); g.moveTo(ax, ay - r[2]); g.lineTo(ax + r[2] * 1.2, ay + r[2]); g.moveTo(ax + r[2] * 1.4, ay - r[2] * 0.5); g.lineTo(ax + r[2] * 0.4, ay + r[2]); g.stroke(); }
  };
  const arm = ([sa, ea, side], back) => {
    const sx = shX + side * R.shW * 0.7, sy = shY + 14, [ex, ey, hx, hy] = limbPts(sx, sy, -sa, R.ua, -ea, R.fa), r = R.armR;
    const sl = back ? (Z ? C.zinaDressSh : L ? C.levaShirt : C.gromShirt) : shirt;
    cap(g, sx, sy, ex, ey, r[0], r[1]); fillP(g, mono, back ? grad(g, 0, sy, 0, ey, "#2c3340", sl) : sl);
    cap(g, ex, ey, hx, hy, r[1], r[2]); fillP(g, mono, sl);
    if (!mono && L) { g.save(); cap(g, ex, ey, hx, hy, r[1], r[2]); g.clip(); g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = 6; for (let i = 1; i < 5; i++) { const x = lerp(ex, hx, i / 5), y = lerp(ey, hy, i / 5); g.beginPath(); g.moveTo(x - 20, y); g.lineTo(x + 20, y); g.stroke(); } g.restore(); }
    const ha = Math.atan2(hx - ex, hy - ey);
    g.save(); g.translate(hx, hy); g.rotate(-ha); g.beginPath();
    if (o.fist && o.fist[back ? 0 : 1]) g.ellipse(0, r[2] * 0.7, r[2] * 1.05, r[2] * 1.0, 0, 0, Math.PI * 2);
    else { g.moveTo(-r[2] * 0.85, 0); g.quadraticCurveTo(-r[2] * 1.0, r[2] * 1.9, 0, r[2] * 2.2); g.quadraticCurveTo(r[2] * 0.95, r[2] * 2.0, r[2] * 0.9, r[2] * 0.9); g.quadraticCurveTo(r[2] * 1.5, r[2] * 0.6, r[2] * 1.1, 0.1); g.closePath(); }
    fillP(g, mono, back ? C.skinSh : C.skin); g.restore();
    return [hx, hy, ha];
  };
  const legs = [[p.hipB ?? 0.08, p.kneeB ?? -0.05, -1], [p.hipF ?? -0.08, p.kneeF ?? 0.1, 1]];
  const arms = [[p.shB ?? 0.12, p.elB ?? -0.25, -1], [p.shF ?? -0.1, p.elF ?? -0.3, 1]];
  leg(legs[0], true);
  const bh = arm(arms[0], true); if (o.backProp && !mono) o.backProp(g, bh);
  leg(legs[1], false);
  // туника с рваным низом
  const tw = R.shW, hw = R.hipW, hemY = hipY + (Z ? R.th * 0.95 : S ? R.th * 0.7 : R.hem);
  g.beginPath(); g.moveTo(shX - tw * 0.95, shY + 10); g.quadraticCurveTo(shX, shY - 8, shX + tw * 0.95, shY + 10);
  g.bezierCurveTo(shX + tw * 1.05, shY + 60, hw * 1.25, hipY - 20, hw * 1.45, hemY);
  const teeth = 7; for (let i = 0; i <= teeth; i++) { const x = lerp(hw * 1.45, -hw * 1.45, i / teeth); g.lineTo(x + (hw * 2.9 / teeth) * 0.5, hemY + (i % 2 ? -10 : 6)); }
  g.lineTo(-hw * 1.45, hemY); g.bezierCurveTo(-hw * 1.25, hipY - 20, shX - tw * 1.05, shY + 60, shX - tw * 0.95, shY + 10); g.closePath();
  fillP(g, mono, grad(g, shX + tw, 0, shX - tw, 0, tunic, tunicSh));
  if (!mono) {
    // ворот рубашки, ремень, ремень сумки, сумка
    g.fillStyle = S ? C.soykaShirt : shirt; g.beginPath(); g.moveTo(shX - 14, shY - 2); g.lineTo(shX, shY + 26); g.lineTo(shX + 14, shY - 2); g.closePath(); g.fill();
    if (S) { g.strokeStyle = "#c8d0dc"; g.lineWidth = 2; g.beginPath(); g.moveTo(shX - 12, shY); g.quadraticCurveTo(shX, shY + 22, shX + 12, shY); g.stroke();
      g.fillStyle = "#e4eaf2"; g.beginPath(); g.ellipse(shX, shY + 30, 5, 12, 0.2, 0, Math.PI * 2); g.fill();
      if (o.beacon > 0) { g.fillStyle = `rgba(255,50,40,${o.beacon})`; g.beginPath(); g.arc(shX, shY + 26, 3.5, 0, Math.PI * 2); g.fill(); } }
    g.fillStyle = C.belt; g.fillRect(-hw * 1.2, hipY - 6, hw * 2.4, 12); g.fillStyle = "#b89350"; g.fillRect(-6, hipY - 5, 12, 10);
    if (!Z && !S) { g.strokeStyle = C.strap; g.lineWidth = 7; g.beginPath(); g.moveTo(shX + tw * 0.6, shY + 6); g.lineTo(-hw * 1.1, hipY + 14); g.stroke(); }
    if (S) { g.fillStyle = C.soykaShirt; g.fillRect(-hw * 1.2, hipY - 6, hw * 2.4, 5); }
    else if (Z) { g.fillStyle = C.zinaApron; g.beginPath(); g.moveTo(-hw * 0.8, hipY - 30); g.lineTo(hw * 0.8, hipY - 30); g.lineTo(hw * 1.0, hemY - 20); g.lineTo(-hw * 1.0, hemY - 20); g.closePath(); g.fill(); }
    else { g.fillStyle = C.bag; g.beginPath(); g.roundRect ? g.roundRect(-hw * 1.9, hipY + 4, 44, 34, 6) : g.rect(-hw * 1.9, hipY + 4, 44, 34); g.fill();
    g.fillStyle = C.bagSh; g.fillRect(-hw * 1.9, hipY + 4, 44, 11); }
    g.strokeStyle = "rgba(0,0,0,0.12)"; g.lineWidth = 2; g.beginPath(); g.moveTo(shX - 6, shY + 40); g.quadraticCurveTo(-4, (shY + hipY) / 2, 4, hipY - 10); g.stroke(); // складка
  }
  // шея + шарф
  const nx = shX + Math.sin(lean) * R.neck, ny = shY - R.neck;
  cap(g, shX, shY + 6, nx, ny, 11, 10); fillP(g, mono, C.skinSh);
  if (!o.noScarf && !Z && !S) {
    const t = o.t || 0, wind = o.wind || 0, sway = Math.sin(t * 2) * 0.1 - wind, sc = L ? C.levaScarf : C.gromScarf, scS = L ? C.levaScarfSh : C.gromScarfSh;
    const ex = nx - 26 - Math.sin(sway) * 80 - wind * 90, ey = ny + (L ? 90 : 120) - Math.abs(wind) * 50;
    g.beginPath(); g.moveTo(nx - 14, ny + 12); g.bezierCurveTo(nx - 26, ny + 40, ex + 20, ey - 50, ex, ey); g.lineTo(ex + 18, ey + 4); g.bezierCurveTo(ex + 36, ey - 46, nx - 2, ny + 40, nx + 6, ny + 14); g.closePath(); fillP(g, mono, scS);
    g.beginPath(); g.ellipse(nx, ny + 10, 26, 12, 0, 0, Math.PI * 2); fillP(g, mono, sc);
    if (!mono) { g.strokeStyle = "rgba(0,0,0,0.15)"; g.lineWidth = 2; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(nx - 22, ny + 10 + i * 6); g.lineTo(nx + 22, ny + 10 + i * 6); g.stroke(); } }
  }
  // голова
  const HS = R.head;
  g.save(); g.translate(nx + (p.headX || 0), ny - 40 * HS + (p.headY || 0)); g.scale(HS, HS);
  refFace(g, who, Object.assign({ turn: 0.35 }, o.face || {}, { helmet: o.helmet, headTilt: (o.face && o.face.headTilt || 0) + lean * 0.4 }), mono);
  g.restore();
  const fh = arm(arms[1], false); if (o.frontProp && !mono) o.frontProp(g, fh);
  g.restore();
}
// с кромкой света (как в референсе): силуэт светлым цветом со сдвигом, сверху сама фигура
export function refFigureLit(g, who, o, rim = { dx: 3, dy: -1, color: "rgba(255,236,200,0.95)" }) {
  if (rim) { g.save(); g.translate(rim.dx, rim.dy); refFigure(g, who, o, rim.color); g.restore(); }
  refFigure(g, who, o);
}

// Бюст крупно: голова + плечи + шарф. cx,cy — линия глаз, size — масштаб (100 = голова ~100 px)
export function refBust(g, who, o, rim = { dx: 4, dy: -2, color: "rgba(255,236,200,0.9)" }) {
  const Z = who === "zina", S = who === "soyka";
  const L = who === "leva" || Z || S, s = o.size / 100, tw = L ? 66 : 78;
  const draw = (mono?) => {
    g.save(); g.translate(o.cx, o.cy); g.scale(s, s);
    g.beginPath(); g.moveTo(-tw - 26, 240); g.bezierCurveTo(-tw - 22, 120, -tw + 6, 76, -20, 62); g.lineTo(20, 62); g.bezierCurveTo(tw - 6, 76, tw + 22, 120, tw + 26, 240); g.closePath();
    fillP(g, mono, grad(g, tw, 0, -tw, 0, S ? C.soykaCloak : Z ? C.zinaDress : L ? C.levaTunic : C.gromTunic, S ? C.soykaCloakSh : Z ? C.zinaDressSh : L ? C.levaTunicSh : C.gromTunicSh));
    if (!mono && S) { g.fillStyle = C.soykaShirt; g.beginPath(); g.moveTo(-20, 62); g.lineTo(0, 110); g.lineTo(20, 62); g.closePath(); g.fill();
      g.fillStyle = "#e4eaf2"; g.beginPath(); g.ellipse(0, 112, 6, 14, 0.2, 0, Math.PI * 2); g.fill();
      if (o.beacon > 0) { g.fillStyle = `rgba(255,50,40,${o.beacon})`; g.beginPath(); g.arc(0, 106, 4.5, 0, Math.PI * 2); g.fill(); g.fillStyle = `rgba(255,80,60,${o.beacon * 0.3})`; g.beginPath(); g.arc(0, 106, 12, 0, Math.PI * 2); g.fill(); } }
    if (!mono && !Z && !S) { g.strokeStyle = C.strap; g.lineWidth = 9; g.beginPath(); g.moveTo(tw * 0.5, 80); g.lineTo(-tw * 0.3, 240); g.stroke(); }
    g.beginPath(); g.moveTo(-11, 34); g.lineTo(11, 34); g.lineTo(13, 64); g.lineTo(-13, 64); g.closePath(); fillP(g, mono, S ? C.soykaSkinSh : C.skinSh);
    if (!S) { g.beginPath(); g.moveTo(-34, 58); g.quadraticCurveTo(0, 50, 34, 58); g.quadraticCurveTo(38, 72, 30, 78); g.quadraticCurveTo(0, 86, -30, 78); g.quadraticCurveTo(-38, 72, -34, 58); g.closePath(); fillP(g, mono, Z ? C.zinaApron : L ? C.levaScarf : C.gromScarf);
    if (!mono) { g.strokeStyle = "rgba(0,0,0,0.12)"; g.lineWidth = 2; g.beginPath(); g.moveTo(-30, 68); g.quadraticCurveTo(0, 74, 30, 68); g.stroke(); } }
    refFace(g, who, Object.assign({ helmet: o.helmet, turn: 0.2 }, o.face || {}), mono);
    g.restore();
  };
  if (rim) { g.save(); g.translate(rim.dx, rim.dy); draw(rim.color); g.restore(); }
  draw();
}

// Старейшина в стиле референса: серая шапка-капюшон, белая пышная борода, слепые молочные глаза, посох-арматура
export function elderRef(g, o, rim = { dx: 4, dy: -2, color: "rgba(200,240,235,0.85)" }) {
  const s = o.size / 100, t = o.t || 0, thump = o.thump || 0;
  const draw = (mono?) => {
    g.save(); g.translate(o.cx, o.cy); g.scale(s, s);
    // плечи, плащ
    g.beginPath(); g.moveTo(-120, 260); g.bezierCurveTo(-116, 120, -80, 70, -26, 56); g.lineTo(26, 56); g.bezierCurveTo(80, 70, 116, 120, 120, 260); g.closePath();
    fillP(g, mono, grad(g, 100, 0, -100, 0, "#6e6a70", "#4a4650"));
    g.beginPath(); g.ellipse(0, 58, 46, 16, 0, 0, Math.PI * 2); fillP(g, mono, "#a8452c");
    // лицо
    g.beginPath(); g.moveTo(-30, -16); g.bezierCurveTo(-31, 12, -26, 32, -11, 42); g.quadraticCurveTo(0, 46, 11, 42); g.bezierCurveTo(26, 32, 31, 12, 30, -16); g.bezierCurveTo(27, -50, -27, -50, -30, -16); g.closePath();
    fillP(g, mono, grad(g, 30, 0, -30, 0, "#c9926b", "#9c6648"));
    if (!mono) {
      g.strokeStyle = "rgba(90,50,35,0.45)"; g.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-14, -22 + i * 4); g.quadraticCurveTo(0, -24 + i * 4, 14, -22 + i * 4); g.stroke(); }
      for (const sd of [-1, 1]) {
        const cx = sd * 12, cy = 2;
        g.fillStyle = "#e9eef0"; g.beginPath(); g.moveTo(cx - 8, cy); g.quadraticCurveTo(cx, cy - 7, cx + 8, cy - 0.5); g.quadraticCurveTo(cx, cy + 5, cx - 8, cy); g.fill();
        g.fillStyle = "rgba(170,195,205,0.7)"; g.beginPath(); g.arc(cx, cy - 0.5, 3.2, 0, Math.PI * 2); g.fill();
        if (o.glint) { g.fillStyle = `rgba(255,255,255,${o.glint})`; g.beginPath(); g.arc(cx + 1.5, cy - 1.5, 1.6 + o.glint, 0, Math.PI * 2); g.fill(); }
        g.strokeStyle = "#3a2a22"; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 8.5, cy + 0.5); g.quadraticCurveTo(cx, cy - 8, cx + 9, cy - 1); g.stroke();
        g.fillStyle = "#efece6"; g.beginPath(); g.moveTo(cx - sd * 2 - 9, cy - 9); g.quadraticCurveTo(cx, cy - 16, cx + 10, cy - 10); g.lineTo(cx + 9, cy - 7); g.quadraticCurveTo(cx, cy - 12, cx - 9, cy - 6); g.closePath(); g.fill();
      }
      g.strokeStyle = "rgba(110,60,40,0.7)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(2, 8); g.quadraticCurveTo(5, 17, 0, 18); g.stroke();
    }
    // борода и усы — пышные «облачные» края
    const beard = () => { g.beginPath(); g.moveTo(-28, 14); g.quadraticCurveTo(-36, 40, -30, 70); for (let i = 0; i <= 8; i++) { const a = i / 8, x = lerp(-30, 30, a), y = 70 + Math.sin(a * Math.PI) * 70 + Math.sin(i * 1.7 + t * 1.2) * 3; g.quadraticCurveTo(x - 4, y + 12, x + 3.5, y); } g.quadraticCurveTo(36, 40, 28, 14); g.quadraticCurveTo(14, 30, 0, 24); g.quadraticCurveTo(-14, 30, -28, 14); g.closePath(); };
    beard(); fillP(g, mono, grad(g, 0, 10, 0, 140, "#f4f1ec", "#cfc9c0"));
    if (!mono) { g.strokeStyle = "rgba(160,150,140,0.45)"; g.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 10, 34); g.quadraticCurveTo(i * 12 + 3, 80, i * 7, 125); g.stroke(); } }
    g.beginPath(); g.moveTo(-18, 22); g.quadraticCurveTo(-6, 16, 0, 22); g.quadraticCurveTo(6, 16, 18, 22); g.quadraticCurveTo(8, 30, 0, 27); g.quadraticCurveTo(-8, 30, -18, 22); g.closePath(); fillP(g, mono, "#e4dfd7");
    // шапка-капюшон
    g.beginPath(); g.moveTo(-36, -4); g.bezierCurveTo(-42, -64, 42, -64, 36, -4); g.quadraticCurveTo(30, -22, 0, -24); g.quadraticCurveTo(-30, -22, -36, -4); g.closePath(); fillP(g, mono, grad(g, 30, -50, -30, 0, "#8a868c", "#5e5a62"));
    // посох и рука
    const sy = -thump * 30;
    g.beginPath(); g.rect(62, -170 + sy, 12, 440); fillP(g, mono, "#8c9096");
    if (!mono) { g.fillStyle = "#b0602f"; for (let y = -150; y < 260; y += 34) g.fillRect(62, y + sy, 12, 5); g.beginPath(); g.arc(68, -176 + sy, 14, Math.PI, Math.PI * 2.6); g.strokeStyle = "#8c9096"; g.lineWidth = 7; g.stroke(); }
    g.beginPath(); g.ellipse(68, 120 + sy, 19, 23, 0.1, 0, Math.PI * 2); fillP(g, mono, "#b07a56");
    g.restore();
  };
  if (rim) { g.save(); g.translate(rim.dx, rim.dy); draw(rim.color); g.restore(); }
  draw();
}
