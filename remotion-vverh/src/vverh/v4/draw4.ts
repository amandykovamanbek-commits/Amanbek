// @ts-nocheck
// 2D-рисунки части 3: Вран (полный рост и бюст, белая маска с клювом), руки с ключом-буром, наложения на бюсты.
import { C, refBust } from "../chars";
import type { CardDraw } from "../cards";

const lerp = (a, b, k) => a + (b - a) * k;
const grad = (g, x0, y0, x1, y1, a, b) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; };

// ---------- Вран ----------
// маска: центр (0,0), высота ~120 ед.; клюв вправо-вниз
function vranHead(g, o, mono) {
  const fl = (c) => { g.fillStyle = mono || c; g.fill(); };
  g.save(); g.rotate(o.tilt || 0);
  // капюшон
  g.beginPath(); g.moveTo(-70, 80); g.bezierCurveTo(-92, -20, -66, -108, 0, -112); g.bezierCurveTo(66, -108, 92, -20, 70, 80); g.closePath(); fl(grad(g, -70, 0, 70, 0, "#d8d2c8", "#a8a096"));
  g.beginPath(); g.moveTo(-50, 70); g.bezierCurveTo(-60, -10, -44, -80, 0, -84); g.bezierCurveTo(44, -80, 60, -10, 50, 70); g.closePath(); fl("#16131a");
  // маска
  g.beginPath(); g.moveTo(-40, -40); g.bezierCurveTo(-42, -74, 40, -74, 40, -40); g.bezierCurveTo(44, 0, 30, 30, 10, 46); g.lineTo(-12, 44); g.bezierCurveTo(-32, 28, -44, 0, -40, -40); g.closePath(); fl(grad(g, 40, -40, -40, 30, "#fbf8f2", "#cfc9be"));
  // клюв
  g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(30, -4, 92, 58); g.quadraticCurveTo(40, 34, 8, 30); g.closePath(); fl(grad(g, 0, 0, 90, 60, "#f4f0e8", "#b8b0a4"));
  if (!mono) {
    g.strokeStyle = "rgba(90,80,70,0.45)"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 14); g.quadraticCurveTo(40, 22, 88, 56); g.stroke();
    // глазницы
    for (const sd of [-1, 1]) {
      g.fillStyle = "#0c0a0e"; g.beginPath(); g.ellipse(sd * 18 - 2, -24, 11, 6.5, sd * 0.25, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgba(255,60,50,${0.5 + (o.eye ?? 0.6) * 0.5})`; g.beginPath(); g.arc(sd * 18 - 1, -24, 2.6 + (o.eye ?? 0.6) * 1.2, 0, Math.PI * 2); g.fill();
    }
    // красная метка Небесных на лбу
    g.fillStyle = "#b8302a"; g.beginPath(); g.moveTo(0, -60); g.lineTo(6, -48); g.lineTo(0, -40); g.lineTo(-6, -48); g.closePath(); g.fill();
    // трещина
    if (o.crack > 0) {
      g.strokeStyle = "#1a1418"; g.lineWidth = 3; g.lineJoin = "round"; const k = o.crack;
      g.beginPath(); g.moveTo(14, -64); g.lineTo(lerp(14, 6, k), lerp(-64, -46, k)); g.lineTo(lerp(14, 18, k), lerp(-64, -30, k)); g.lineTo(lerp(14, 4, k), lerp(-64, -6, k)); g.lineTo(lerp(14, 12, k), lerp(-64, 16, k)); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.moveTo(lerp(14, 18, k), lerp(-64, -30, k)); g.lineTo(lerp(14, 32, k), lerp(-64, -22, k)); g.stroke();
    }
  }
  g.restore();
}
function vranBody(g, o, mono) {
  const fl = (c) => { g.fillStyle = mono || c; g.fill(); };
  const sway = Math.sin((o.t || 0) * 0.8) * 4;
  // плащ до земли
  g.beginPath(); g.moveTo(-90, 60); g.bezierCurveTo(-130, 260, -170, 520, -200 + sway, 760); g.lineTo(200 + sway, 760); g.bezierCurveTo(170, 520, 130, 260, 90, 60); g.closePath();
  fl(grad(g, -150, 0, 150, 0, "#e6e0d6", "#9c948a"));
  if (!mono) {
    g.strokeStyle = "rgba(80,70,60,0.28)"; g.lineWidth = 6;
    for (const x of [-90, -30, 40, 100]) { g.beginPath(); g.moveTo(x * 0.5, 120); g.quadraticCurveTo(x * 0.9, 420, x * 1.5 + sway, 750); g.stroke(); }
    g.fillStyle = "#8a2a2a"; g.fillRect(-12, 90, 24, 660);
  }
  // наплечники и чёрный воротник
  g.beginPath(); g.moveTo(-120, 90); g.quadraticCurveTo(-110, 30, -40, 20); g.lineTo(40, 20); g.quadraticCurveTo(110, 30, 120, 90); g.quadraticCurveTo(0, 70, -120, 90); g.closePath(); fl("#f2eee6");
  g.beginPath(); g.moveTo(-46, 40); g.lineTo(-40, -30); g.lineTo(40, -30); g.lineTo(46, 40); g.closePath(); fl("#141118");
}
export const vranDraw = (o: { mode: "full" | "bust"; t: number; crack?: number; eye?: number; tilt?: number; rim?: string }): CardDraw => (g, cw, ch) => {
  const full = o.mode === "full";
  const draw = (mono) => {
    g.save();
    if (full) { const s = ch / 1000; g.translate(cw / 2, ch * 0.2); g.scale(s, s); }
    else { const s = cw / 360; g.translate(cw / 2, ch * 0.4); g.scale(s, s); }
    vranBody(g, o, mono); g.save(); g.translate(0, -90); vranHead(g, o, mono); g.restore();
    g.restore();
  };
  g.save(); g.translate(-4, -2); draw(o.rim ?? "rgba(170,220,255,0.85)"); g.restore();
  draw(undefined);
};

// ---------- руки с ключом-буром (вставка крупным планом) ----------
// k: 0 — ключ на ладони Грома, 1 — ключ в ладони Лёвы, кулак Грома сжимает его кулак
export const keyHandsDraw = (k: number, t: number, glint = 0): CardDraw => (g, cw, ch) => {
  g.save(); g.translate(cw / 2, ch * 0.4); const s = cw / 900; g.scale(s, s);
  const cap = (x0, y0, x1, y1, r) => { g.lineCap = "round"; g.lineWidth = r * 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  // ---- ладонь Лёвы снизу-слева, раскрыта вверх ----
  g.fillStyle = C.levaTunicSh; g.beginPath(); g.moveTo(-520, 520); g.lineTo(-520, 250); g.lineTo(-230, 120); g.lineTo(-150, 260); g.lineTo(-380, 520); g.closePath(); g.fill();
  g.fillStyle = C.levaTunic; g.beginPath(); g.moveTo(-250, 110); g.lineTo(-150, 270); g.lineTo(-120, 250); g.lineTo(-215, 95); g.closePath(); g.fill();
  g.fillStyle = C.skin; g.beginPath(); g.ellipse(-40, 120, 175, 120, -0.35, 0, Math.PI * 2); g.fill();
  g.strokeStyle = C.skin; const curl = k * 60;
  [[60, -10, 190, -70 + curl], [95, 40, 235, 0 + curl], [100, 95, 240, 75 + curl * 0.8], [80, 145, 200, 150 + curl * 0.6]].forEach(([x0, y0, x1, y1], i) => cap(x0, y0, x1, y1, 30 - i * 3));
  cap(-120, 20, -150, -80 + curl * 0.5, 30); // большой палец
  g.strokeStyle = "rgba(120,70,48,0.35)"; g.lineWidth = 5; g.beginPath(); g.moveTo(-120, 160); g.quadraticCurveTo(-20, 110, 80, 150); g.stroke();
  // ---- ключ-бур (бронза) ----
  const kx = lerp(170, 20, k), ky = lerp(-260, 60, k), kr = lerp(-0.4, -1.2, k);
  g.save(); g.translate(kx, ky); g.rotate(kr);
  g.strokeStyle = "#5a3a1c"; g.lineWidth = 7; g.beginPath(); g.moveTo(-150, 0); g.bezierCurveTo(-260, -60, -330, -220, -260, -420); g.stroke();
  g.fillStyle = "#c08a3a"; g.beginPath(); g.arc(-150, 0, 40, 0, Math.PI * 2); g.fill(); g.fillStyle = "#1a120c"; g.beginPath(); g.arc(-150, 0, 18, 0, Math.PI * 2); g.fill();
  const bg = g.createLinearGradient(0, -40, 0, 40); bg.addColorStop(0, "#7a4a1c"); bg.addColorStop(0.5, "#f2c46a"); bg.addColorStop(1, "#8a5a24");
  g.fillStyle = bg; g.beginPath(); g.moveTo(-115, -42); g.lineTo(-115, 42); g.lineTo(150, 0); g.closePath(); g.fill();
  g.strokeStyle = "#6a4018"; g.lineWidth = 8; for (let i = 0; i < 6; i++) { const x = -100 + i * 42, w = 40 * (1 - (i * 42) / 265); g.beginPath(); g.moveTo(x, -w); g.lineTo(x + 26, w); g.stroke(); }
  if (glint > 0) { g.fillStyle = `rgba(255,250,220,${glint})`; g.beginPath(); g.moveTo(-40, -70); g.lineTo(-30, -20); g.lineTo(20, -10); g.lineTo(-30, 0); g.lineTo(-40, 50); g.lineTo(-50, 0); g.lineTo(-100, -10); g.lineTo(-50, -20); g.closePath(); g.fill(); }
  g.restore();
  // ---- большая рука Грома сверху-справа: подаёт ключ, потом накрывает кулак Лёвы ----
  const gx = lerp(330, 120, k), gy = lerp(-380, 20, k);
  g.save(); g.translate(gx, gy); g.rotate(lerp(0.35, 0.9, k));
  g.fillStyle = C.skinSh; g.beginPath(); g.moveTo(80, -90); g.lineTo(560, -330); g.lineTo(640, -150); g.lineTo(150, 80); g.closePath(); g.fill();
  g.fillStyle = C.wrap; g.beginPath(); g.moveTo(250, -170); g.lineTo(350, -220); g.lineTo(400, -110); g.lineTo(300, -60); g.closePath(); g.fill();
  g.strokeStyle = C.wrapLine; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(270 + i * 28, -180 - i * 12); g.lineTo(320 + i * 28, -70 - i * 12); g.stroke(); }
  g.fillStyle = C.skin; g.beginPath(); g.ellipse(20, 0, 180, 140, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = C.skin; [[-120, -90], [-160, -20], [-160, 55], [-130, 120]].forEach(([x, y], i) => cap(-60, y * 0.7, x - k * 20, y + k * 30, 36 - i * 3));
  g.strokeStyle = C.skinSh; g.lineWidth = 4; [[-120, -90], [-160, -20], [-160, 55]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x + 40, y + 10); g.lineTo(x + 60, y + 14); g.stroke(); });
  g.fillStyle = C.skinLi; g.beginPath(); g.ellipse(70, -60, 90, 34, -0.2, 0, Math.PI * 2); g.fill();
  g.restore();
  g.restore();
};

// ---------- наложения в координатах лица бюста (как в bustDraw) ----------
const faceSpace = (g, cw, ch, fn) => { g.save(); g.translate(cw / 2, ch * 0.42); const s = (cw * 0.36) / 100; g.scale(s, s); fn(g); g.restore(); };
export const withBlood = (base: CardDraw, k: number): CardDraw => (g, cw, ch) => { base(g, cw, ch); if (k <= 0) return; faceSpace(g, cw, ch, (g) => {
  g.strokeStyle = `rgba(150,20,20,${0.9 * k})`; g.lineCap = "round"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(9, 30); g.quadraticCurveTo(11, 38, 10, 30 + 16 * k); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.moveTo(-24, -10); g.lineTo(-17, -4); g.stroke();
  g.fillStyle = `rgba(40,20,20,${0.25 * k})`; g.beginPath(); g.ellipse(18, 18, 10, 6, 0.3, 0, Math.PI * 2); g.fill(); }); };
export const withTears = (base: CardDraw, k: number, t: number): CardDraw => (g, cw, ch) => { base(g, cw, ch); if (k <= 0) return; faceSpace(g, cw, ch, (g) => {
  for (const sd of [-1, 1]) { const run = ((t * 0.6 + (sd > 0 ? 0.4 : 0)) % 1) * 22 * k;
    g.strokeStyle = `rgba(210,240,255,${0.75 * k})`; g.lineWidth = 2.2; g.lineCap = "round"; g.beginPath(); g.moveTo(sd * 13 + sd * 3, 9); g.quadraticCurveTo(sd * 17, 18, sd * 15, 12 + run); g.stroke();
    g.fillStyle = `rgba(230,248,255,${0.9 * k})`; g.beginPath(); g.ellipse(sd * 15, 13 + run, 1.8, 2.6, 0, 0, Math.PI * 2); g.fill(); } }); };
// очки Грома на лбу Лёвы
export const withGoggles = (base: CardDraw, k: number): CardDraw => (g, cw, ch) => { base(g, cw, ch); if (k <= 0) return; faceSpace(g, cw, ch, (g) => {
  g.save(); g.globalAlpha = Math.min(1, k * 1.5); const y = -28 + (1 - k) * -40;
  g.fillStyle = "#2a2220"; g.fillRect(-36, y - 3, 72, 7);
  for (const sd of [-1, 1]) { g.fillStyle = C.goggle; g.beginPath(); g.arc(sd * 13, y, 10.5, 0, Math.PI * 2); g.fill(); g.fillStyle = C.lens; g.beginPath(); g.arc(sd * 13, y, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,0.7)"; g.beginPath(); g.arc(sd * 13 - 2.5, y - 2.5, 2, 0, Math.PI * 2); g.fill(); }
  g.restore(); }); };
export { refBust };
