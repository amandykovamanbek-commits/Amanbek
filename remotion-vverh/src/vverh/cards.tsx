// Персонажи-карточки: плоский 2D-рисунок на плоскости в 3D-мире, всегда повёрнут к камере (по оси Y).
// Рисунок перерисовывается каждый кадр (поза, моргание, рот), свет сцены задаётся тоном tint.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { drawFigureLit, drawPick, PAL, capsule, rrect, clamp } from "./toon";

export type CardDraw = (g: CanvasRenderingContext2D, cw: number, ch: number) => void;

// heightM — высота плоскости в метрах, aspect — ширина/высота канвы
export const Card: React.FC<{
  draw: CardDraw; pos: [number, number, number]; heightM: number; cw?: number; ch?: number;
  tint?: string; billboard?: boolean; rotY?: number; anchorY?: number; renderOrder?: number; opacity?: number; fog?: boolean;
}> = ({ draw, pos, heightM, cw = 900, ch = 1300, tint = "#ffffff", billboard = true, rotY = 0, anchorY = 0.04, renderOrder = 0, opacity = 1, fog = true }) => {
  const { camera } = useThree();
  const { tex, canvas, geo } = useMemo(() => {
    const canvas = document.createElement("canvas"); canvas.width = cw; canvas.height = ch;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const w = heightM * cw / ch;
    const geo = new THREE.PlaneGeometry(w, heightM); geo.translate(0, heightM * (0.5 - anchorY), 0);
    return { tex, canvas, geo };
  }, [cw, ch, heightM, anchorY]);
  const g = canvas.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
  draw(g, cw, ch);
  tex.needsUpdate = true;
  const ry = billboard ? Math.atan2(camera.position.x - pos[0], camera.position.z - pos[2]) : rotY;
  return (
    <mesh geometry={geo} position={pos} rotation={[0, ry, 0]} renderOrder={renderOrder}>
      <meshBasicMaterial map={tex} transparent alphaTest={0.02} color={tint} toneMapped={false} fog={fog} opacity={opacity} depthWrite={opacity > 0.99} />
    </mesh>
  );
};

// Рисует фигуру так, чтобы стопы были у низа канвы (feetY) по центру
export const figureDraw = (who: "leva" | "grom", o: Record<string, unknown>, rim?: { dx: number; dy: number; color: string }, feetY = 0.96, scale = 1): CardDraw =>
  (g, cw, ch) => drawFigureLit(g, who, { x: cw / 2, y: ch * feetY, s: scale, ...o }, rim);

// Лёва со спины, смотрит вверх (передний план в сцене 1)
export const levaBackDraw = (look: number, t: number): CardDraw => (g, cw, ch) => {
  g.save(); g.translate(cw / 2, ch * 0.98); const s = cw / 520; g.scale(s, s);
  const breath = Math.sin(t * 1.6) * 3;
  // плечи и спина
  const sg = g.createLinearGradient(-200, -300, 200, 0); sg.addColorStop(0, PAL.levaSuitLi); sg.addColorStop(0.5, PAL.levaSuit); sg.addColorStop(1, PAL.levaSuitSh);
  g.fillStyle = sg; g.beginPath(); g.moveTo(-235, 0); g.bezierCurveTo(-240, -170, -190, -250 - breath, -95, -268 - breath);
  g.lineTo(95, -268 - breath); g.bezierCurveTo(190, -250 - breath, 240, -170, 235, 0); g.closePath(); g.fill();
  g.strokeStyle = "rgba(25,35,45,0.35)"; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -262); g.lineTo(0, 0); g.stroke();
  // шея
  g.fillStyle = PAL.skinSh; rrect(g, -38, -320 - breath, 76, 70, 20); g.fill();
  // голова со спины (тёмные волосы), наклон назад — смотрит вверх
  g.save(); g.translate(0, -360 - breath); g.rotate(look * 0.05); g.scale(1, 1 - look * 0.12);
  g.fillStyle = PAL.skinSh; g.beginPath(); g.ellipse(-92, 18, 16, 26, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(92, 18, 16, 26, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = PAL.hairDark; g.beginPath(); g.ellipse(0, 0, 92, 100, 0, 0, Math.PI * 2); g.fill();
  for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * 20 - 10, 70); g.lineTo(i * 20 + 4, 108 + (i % 2) * 10); g.lineTo(i * 20 + 14, 70); g.fill(); }
  // каска сзади
  const hg = g.createLinearGradient(-100, -120, 100, 0); hg.addColorStop(0, PAL.helmetLi); hg.addColorStop(0.5, PAL.helmet); hg.addColorStop(1, PAL.helmetSh);
  g.fillStyle = hg; g.beginPath(); g.moveTo(-110, -10); g.bezierCurveTo(-110, -150, 110, -150, 110, -10); g.closePath(); g.fill();
  g.fillStyle = PAL.helmetSh; rrect(g, -122, -18, 244, 22, 8); g.fill();
  g.fillStyle = "#6f5320"; g.fillRect(-9, -118, 18, 104);
  // ремешок лампы
  g.fillStyle = "#2c2520"; rrect(g, -112, -40, 224, 12, 5); g.fill();
  g.restore();
  // контровой свет по краю (тёплый сверху)
  g.globalCompositeOperation = "source-atop";
  const rg = g.createLinearGradient(0, -480, 0, -200); rg.addColorStop(0, "rgba(255,214,150,0.55)"); rg.addColorStop(1, "rgba(255,214,150,0)");
  g.fillStyle = rg; g.fillRect(-260, -500, 520, 300);
  g.restore();
};

// Старейшина: крупный бюст снизу, слепые глаза, борода, посох-арматура
export const elderDraw = (t: number, thump: number, eyeGlint: number, mouth: number): CardDraw => (g, cw, ch) => {
  g.save(); g.translate(cw / 2, ch); const s = cw / 900; g.scale(s, s);
  const sway = Math.sin(t * 0.9) * 4;
  // плащ-капюшон
  const cg = g.createLinearGradient(-400, -1100, 400, 0); cg.addColorStop(0, "#5b4636"); cg.addColorStop(0.55, "#3a2b22"); cg.addColorStop(1, "#1e1612");
  g.fillStyle = cg; g.beginPath(); g.moveTo(-440, 0); g.bezierCurveTo(-430, -420, -330, -780, -170, -930 + sway);
  g.bezierCurveTo(-60, -1010, 70, -1010, 175, -925 + sway); g.bezierCurveTo(330, -780, 430, -420, 440, 0); g.closePath(); g.fill();
  // глубина капюшона
  g.fillStyle = "#1a120e"; g.beginPath(); g.moveTo(-205, -560); g.bezierCurveTo(-210, -860, 210, -860, 205, -560); g.lineTo(150, -420); g.lineTo(-150, -420); g.closePath(); g.fill();
  // лицо
  const fg = g.createLinearGradient(-150, -820, 150, -480); fg.addColorStop(0, "#d9a27d"); fg.addColorStop(0.6, "#b57a5a"); fg.addColorStop(1, "#7d4c37");
  g.fillStyle = fg; g.beginPath(); g.moveTo(-138, -700); g.bezierCurveTo(-150, -835, 150, -835, 138, -700);
  g.bezierCurveTo(136, -610, 110, -545, 0, -530); g.bezierCurveTo(-110, -545, -136, -610, -138, -700); g.closePath(); g.fill();
  // морщины
  g.strokeStyle = "rgba(80,40,28,0.55)"; g.lineWidth = 4; g.lineCap = "round";
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-70, -775 + i * 14); g.quadraticCurveTo(0, -785 + i * 14, 70, -775 + i * 14); g.stroke(); }
  g.beginPath(); g.moveTo(-36, -660); g.quadraticCurveTo(-50, -600, -30, -575); g.stroke(); g.beginPath(); g.moveTo(36, -660); g.quadraticCurveTo(50, -600, 30, -575); g.stroke();
  // брови
  g.fillStyle = "#e8e2da"; g.beginPath(); g.moveTo(-110, -722); g.quadraticCurveTo(-60, -752, -16, -726); g.lineTo(-22, -712); g.quadraticCurveTo(-62, -732, -104, -708); g.fill();
  g.beginPath(); g.moveTo(110, -722); g.quadraticCurveTo(60, -752, 16, -726); g.lineTo(22, -712); g.quadraticCurveTo(62, -732, 104, -708); g.fill();
  // слепые глаза: молочно-белые
  for (const ex of [-62, 62]) {
    g.fillStyle = "#3d2a22"; g.beginPath(); g.ellipse(ex, -690, 34, 19, 0, 0, Math.PI * 2); g.fill();
    const eg = g.createRadialGradient(ex, -690, 2, ex, -690, 22); eg.addColorStop(0, `rgba(235,245,250,${0.95})`); eg.addColorStop(1, "rgba(170,190,205,0.9)");
    g.fillStyle = eg; g.beginPath(); g.ellipse(ex, -690, 25, 12, 0, 0, Math.PI * 2); g.fill();
    if (eyeGlint > 0) { g.fillStyle = `rgba(255,255,255,${eyeGlint})`; g.beginPath(); g.arc(ex + 8, -694, 4 + eyeGlint * 3, 0, Math.PI * 2); g.fill(); }
  }
  // нос
  g.fillStyle = "rgba(120,70,48,0.75)"; g.beginPath(); g.moveTo(0, -684); g.bezierCurveTo(16, -650, 22, -628, 6, -622); g.bezierCurveTo(-10, -622, -18, -632, -8, -640); g.closePath(); g.fill();
  g.fillStyle = "rgba(255,220,190,0.35)"; g.beginPath(); g.ellipse(-4, -660, 5, 16, 0.1, 0, Math.PI * 2); g.fill();
  // борода — слои прядей
  const beard = (off: number, col: string) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(-122 + off, -640);
    g.bezierCurveTo(-150, -470, -120, -260, -40 + off * 0.5, -150 + Math.sin(t * 1.3) * 4);
    g.lineTo(0, -120 + Math.sin(t * 1.1) * 5); g.lineTo(40 - off * 0.5, -150 + Math.sin(t * 1.3 + 1) * 4);
    g.bezierCurveTo(120, -260, 150, -470, 122 - off, -640); g.bezierCurveTo(80, -560, 30, -560, 0, -575); g.bezierCurveTo(-30, -560, -80, -560, -122 + off, -640); g.closePath(); g.fill();
  };
  beard(0, "#bdb6ad"); beard(18, "#d9d3ca"); beard(40, "#efeae3");
  g.strokeStyle = "rgba(160,150,140,0.35)"; g.lineWidth = 2.5;
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 30 + 8, -540); g.bezierCurveTo(i * 34 - 10, -440, i * 28 + 12, -330, i * 14, -230); g.stroke(); }
  // тень бороды под носом и щёки
  g.fillStyle = "rgba(90,60,45,0.25)"; g.beginPath(); g.ellipse(0, -585, 70, 14, 0, 0, Math.PI * 2); g.fill();
  // рот (почти не виден в бороде)
  g.fillStyle = "#4a2a22"; g.beginPath(); g.ellipse(0, -568, 26, 3 + mouth * 9, 0, 0, Math.PI * 2); g.fill();
  // рука на посохе
  const sx = 300, top = -1180 - thump * 60;
  g.fillStyle = "#6e7378"; rrect(g, sx - 16, top, 32, 1300, 10); g.fill();
  g.fillStyle = "#8a4b2a"; for (let y = top + 40; y < 0; y += 70) { g.fillRect(sx - 16, y, 32, 10); }
  g.fillStyle = "#4f5458"; rrect(g, sx - 16, top, 10, 1300, 5); g.fill();
  g.fillStyle = "#9a6a4e"; g.beginPath(); g.ellipse(sx, -520 - thump * 60, 62, 78, 0.15, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#6a4232"; g.lineWidth = 6; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(sx - 40, -560 + i * 26 - thump * 60); g.lineTo(sx + 44, -548 + i * 26 - thump * 60); g.stroke(); }
  // рукав
  g.fillStyle = "#3a2b22"; g.beginPath(); g.moveTo(140, -360); g.quadraticCurveTo(260, -470, sx - 30, -460 - thump * 60); g.lineTo(sx + 40, -420 - thump * 60); g.quadraticCurveTo(300, -250, 220, -120); g.closePath(); g.fill();
  // контровой холодный свет справа и тёплый снизу
  g.globalCompositeOperation = "source-atop";
  const r1 = g.createLinearGradient(440, 0, 200, 0); r1.addColorStop(0, "rgba(120,220,210,0.45)"); r1.addColorStop(1, "rgba(120,220,210,0)"); g.fillStyle = r1; g.fillRect(-450, -1300, 900, 1300);
  const r2 = g.createLinearGradient(0, 0, 0, -500); r2.addColorStop(0, "rgba(255,170,90,0.35)"); r2.addColorStop(1, "rgba(255,170,90,0)"); g.fillStyle = r2; g.fillRect(-450, -1300, 900, 1300);
  g.restore();
};

export { drawPick, capsule, clamp };

// --- v2: персонажи в стиле референса ---
import { refFigureLit, refBust, elderRef } from "./chars";
export const RIM_WARM = { dx: 3, dy: -2, color: "rgba(255,226,180,0.95)" };
export const RIM_COOL = { dx: -3, dy: -2, color: "rgba(190,240,232,0.9)" };
export const refDraw = (who: "leva" | "grom" | "zina" | "soyka", o: Record<string, unknown>, rim: { dx: number; dy: number; color: string } | null = RIM_WARM, feetY = 0.97, scale = 1.25): CardDraw =>
  (g, cw, ch) => refFigureLit(g, who, { x: cw / 2, y: ch * feetY, s: scale, ...o }, rim as never);
export const bustDraw = (who: "leva" | "grom" | "zina" | "soyka", o: Record<string, unknown>, rim = RIM_WARM): CardDraw =>
  (g, cw, ch) => refBust(g, who, { cx: cw / 2, cy: ch * 0.42, size: cw * 0.36, ...o }, rim as never);
export const elderDraw2 = (o: Record<string, unknown>): CardDraw => (g, cw, ch) => elderRef(g, { cx: cw / 2, cy: ch * 0.3, size: cw * 0.42, ...o });
