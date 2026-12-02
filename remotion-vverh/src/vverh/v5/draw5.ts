// @ts-nocheck
// Вставка: панель Шила со спиральной скважиной и рука Лёвы с ключом-буром (дрожит, промахивается, вставляет, поворачивает).
import { C } from "../chars";
import type { CardDraw } from "../cards";
// kx,ky — смещение кончика ключа от скважины (0,0 — в скважине); rot — поворот ключа (0..1.57), glow — свет скважины и лампы
export const keyholeDraw = (o: { kx: number; ky: number; rot: number; glow: number; inserted: number; t: number }): CardDraw => (g, cw, ch) => {
  g.save(); g.translate(cw / 2, ch * 0.42); const s = cw / 900; g.scale(s, s);
  // панель
  const pg = g.createLinearGradient(0, -500, 0, 500); pg.addColorStop(0, "#3a3330"); pg.addColorStop(1, "#221d1a");
  g.fillStyle = pg; g.fillRect(-520, -560, 1040, 1120);
  g.fillStyle = "#6a4a2e"; for (const [x, y] of [[-380, -380], [380, -380], [-380, 380], [380, 380], [0, -420]]) { g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = "rgba(0,0,0,0.4)"; g.lineWidth = 6; g.strokeRect(-430, -430, 860, 860);
  // лампы-индикаторы
  for (const [x, c] of [[-200, "#7cf0a8"], [200, "#ffcf7a"]]) { g.fillStyle = "#151210"; g.beginPath(); g.arc(x, -300, 46, 0, Math.PI * 2); g.fill();
    g.fillStyle = o.glow > 0.05 ? c : "#2a302c"; g.globalAlpha = 0.35 + o.glow * 0.65; g.beginPath(); g.arc(x, -300, 34, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    if (o.glow > 0.05) { const rg = g.createRadialGradient(x, -300, 10, x, -300, 140); rg.addColorStop(0, c + "aa"); rg.addColorStop(1, c + "00"); g.fillStyle = rg; g.globalAlpha = o.glow; g.fillRect(x - 140, -440, 280, 280); g.globalAlpha = 1; } }
  // скважина: бронзовое кольцо и спиральная прорезь
  g.fillStyle = "#8a5a2a"; g.beginPath(); g.arc(0, 0, 120, 0, Math.PI * 2); g.fill(); g.fillStyle = "#c08a3a"; g.beginPath(); g.arc(0, 0, 100, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#0e0b09"; g.beginPath(); g.arc(0, 0, 70, 0, Math.PI * 2); g.fill();
  g.strokeStyle = o.glow > 0.05 ? `rgba(160,255,200,${0.4 + o.glow * 0.6})` : "#4a3420"; g.lineWidth = 9;
  g.beginPath(); for (let a = 0; a < Math.PI * 5; a += 0.1) { const r = 8 + a * 3.6; const x = Math.cos(a + o.rot * 2) * r, y = Math.sin(a + o.rot * 2) * r; a === 0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
  if (o.glow > 0.05) { const rg = g.createRadialGradient(0, 0, 20, 0, 0, 260); rg.addColorStop(0, `rgba(160,255,200,${o.glow * 0.8})`); rg.addColorStop(1, "rgba(160,255,200,0)"); g.fillStyle = rg; g.fillRect(-260, -260, 520, 520); }
  // ключ-бур: остриё в скважине (если вставлен — короче видимая часть), повёрнут на rot
  g.save(); g.translate(o.kx, o.ky); g.rotate(-0.55 + o.rot);
  const vis = 1 - o.inserted * 0.45;
  const bg = g.createLinearGradient(0, -40, 0, 40); bg.addColorStop(0, "#7a4a1c"); bg.addColorStop(0.5, "#f2c46a"); bg.addColorStop(1, "#8a5a24");
  g.fillStyle = bg; g.beginPath(); g.moveTo(0, 0); g.lineTo(300 * vis + 60, -46); g.lineTo(300 * vis + 60, 46); g.closePath(); g.fill();
  g.strokeStyle = "#6a4018"; g.lineWidth = 8; for (let i = 0; i < 5; i++) { const x = 60 + i * 55 * vis, w = 10 + i * 7; g.beginPath(); g.moveTo(x, -w); g.lineTo(x + 26, w); g.stroke(); }
  g.fillStyle = "#c08a3a"; g.beginPath(); g.arc(300 * vis + 100, 0, 52, 0, Math.PI * 2); g.fill(); g.fillStyle = "#1a120c"; g.beginPath(); g.arc(300 * vis + 100, 0, 22, 0, Math.PI * 2); g.fill();
  // пальцы Лёвы держат кольцо
  g.strokeStyle = C.skin; g.lineCap = "round"; g.lineWidth = 46;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(300 * vis + 200, -40 + i * 40); g.lineTo(300 * vis + 70, -60 + i * 46); g.stroke(); }
  g.lineWidth = 50; g.beginPath(); g.moveTo(300 * vis + 180, 70); g.lineTo(300 * vis + 60, 60); g.stroke();
  g.fillStyle = C.skin; g.beginPath(); g.ellipse(300 * vis + 270, 10, 120, 100, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = C.levaTunicSh; g.beginPath(); g.moveTo(300 * vis + 330, -120); g.lineTo(300 * vis + 900, -260); g.lineTo(300 * vis + 900, 300); g.lineTo(300 * vis + 330, 140); g.closePath(); g.fill();
  g.restore();
  g.restore();
};
