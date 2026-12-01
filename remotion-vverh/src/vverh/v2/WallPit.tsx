// Стена Грома (55.3–65.4 с) и яма для наказанных (65.4–73.6 с).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, refDraw, levaBackDraw, RIM_WARM } from "../cards";
import { drawPick, clamp, track } from "../toon";
import { displace, Dust, FallBurst, Haze, Lantern, Rock, rockColors, Shaft as Beam } from "../geo";
import { Post } from "../post";
import { EV2, LN } from "../timeline2";
import { GRADE, keys3, mouth2, setCam, blinkAt, Crate, RopeCoil, V } from "./common";

// рисунки мелом: небо, солнце, птицы, человечек с поднятыми руками, «ДО НЕБА 212 М», зарубки
const chalkTex = () => {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 1024; const g = c.getContext("2d")!;
  g.strokeStyle = "rgba(240,236,226,0.92)"; g.fillStyle = "rgba(240,236,226,0.92)"; g.lineCap = "round"; g.lineJoin = "round";
  const wob = (x: number, y: number, i: number) => [x + Math.sin(i * 1.7) * 2, y + Math.cos(i * 2.3) * 2];
  // солнце
  g.lineWidth = 9; g.beginPath(); g.arc(420, 260, 90, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(420 + Math.cos(a) * 120, 260 + Math.sin(a) * 120); g.lineTo(420 + Math.cos(a) * 175, 260 + Math.sin(a) * 175); g.stroke(); }
  // облака
  const cloud = (x: number, y: number, s: number) => { g.beginPath(); g.arc(x, y, 40 * s, Math.PI, 0); g.arc(x + 55 * s, y - 20 * s, 50 * s, Math.PI, 0); g.arc(x + 115 * s, y, 40 * s, Math.PI, 0); g.lineTo(x - 40 * s, y); g.stroke(); };
  cloud(780, 220, 1.2); cloud(1150, 320, 0.9); cloud(620, 470, 0.8);
  // птицы
  for (const [x, y] of [[900, 420], [980, 380], [1060, 440]]) { g.beginPath(); g.moveTo(x - 30, y); g.quadraticCurveTo(x - 15, y - 22, x, y); g.quadraticCurveTo(x + 15, y - 22, x + 30, y); g.stroke(); }
  // человечек
  g.lineWidth = 8; g.beginPath(); g.arc(300, 640, 30, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(300, 670); g.lineTo(300, 790); g.moveTo(300, 700); g.lineTo(250, 640); g.moveTo(300, 700); g.lineTo(350, 640); g.moveTo(300, 790); g.lineTo(265, 870); g.moveTo(300, 790); g.lineTo(335, 870); g.stroke();
  // надпись и стрелка вверх
  g.font = "700 130px Oswald, sans-serif"; g.fillText("ДО НЕБА", 1350, 650); g.font = "700 190px Oswald, sans-serif"; g.fillText("212 М", 1370, 850);
  g.lineWidth = 10; g.beginPath(); g.moveTo(1850, 900); g.lineTo(1850, 560); g.moveTo(1800, 620); g.lineTo(1850, 560); g.lineTo(1900, 620); g.stroke();
  // зачёркнутые старые числа
  g.font = "700 90px Oswald, sans-serif"; g.globalAlpha = 0.6; g.fillText("230", 1400, 400); g.fillText("225", 1620, 420); g.globalAlpha = 1;
  g.lineWidth = 7; g.beginPath(); g.moveTo(1390, 370); g.lineTo(1560, 380); g.moveTo(1610, 390); g.lineTo(1780, 400); g.stroke();
  // зарубки
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { const x0 = 560 + i * 95, y0 = 700 + row * 100; g.lineWidth = 6; for (let j = 0; j < 4; j++) { const [x, y] = wob(x0 + j * 14, y0, i + j); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y + 60); g.stroke(); } g.beginPath(); g.moveTo(x0 - 8, y0 + 50); g.lineTo(x0 + 56, y0 + 10); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

export const WallScene: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const geos = useMemo(() => {
    const wall = new THREE.PlaneGeometry(10, 6, 80, 50); wall.translate(0, 2.4, -1.5); displace(wall, 0.12, 0.8, 33); rockColors(wall, "#5a4a44", "#2c2321", "#76625a", 0.5);
    const floor = new THREE.PlaneGeometry(12, 8, 40, 30); floor.rotateX(-Math.PI / 2); displace(floor, 0.06, 1, 2); rockColors(floor, "#43332a", "#1c1411", "#62493a");
    const tunnel = new THREE.CylinderGeometry(0.9, 1.0, 9, 32, 30, true); tunnel.translate(0, 4, 0); displace(tunnel, 0.2, 1.2, 70); rockColors(tunnel, "#5e4838", "#241b16", "#7e624e", 0.9);
    return { wall, floor, tunnel, chalk: chalkTex() };
  }, []);
  const upShot = t >= 61.4;
  if (!upShot) setCam(cam, keys3(t, [[55.3, [-2.8, 2.2, 2.6]], [57.7, [-0.6, 2.3, 2.5]], [59.4, [1.6, 2.1, 1.9]], [61.4, [1.9, 2.1, 1.6]]]), keys3(t, [[55.3, [-2.4, 2.5, -1.5]], [57.7, [-0.4, 2.5, -1.5]], [59.4, [1.7, 2.2, -1.5]], [61.4, [1.9, 2.2, -1.5]]]), track(t, [[55.3, 44], [59.4, 34]]), 0.02);
  else setCam(cam, keys3(t, [[61.4, [0.35, 0.6, 0.55]], [65.4, [0.3, 1.0, 0.45]]]), keys3(t, [[61.4, [0.0, 4.5, 0]], [65.4, [0.0, 4.2, 0]]]), track(t, [[61.4, 62], [65.4, 54]]));
  const dig = Math.max(0, Math.sin(t * 5.2));
  const drop = t > 64.0 ? clamp((t - 64.0) / 0.5) : 0;
  const gromDig = refDraw("grom", { t, face: { look: 0, lookY: -1, headTilt: -0.5, blink: drop > 0.2 && drop < 0.9 ? 1 : blinkAt(t, 8), smile: drop > 0.6 ? 0.9 : 0.3, mouth: 0 },
    pose: { shF: -2.6 - dig * 0.4, elF: 0.3 + dig * 0.3, shB: -2.5 + dig * 0.3, elB: 0.4, hipF: -0.2, kneeF: 0.2, hipB: 0.15, kneeB: 0.1 },
    frontProp: (g: CanvasRenderingContext2D, h: number[]) => drawPick(g, h, -3.0 - dig * 0.3, 0.1) }, RIM_WARM);
  const gromWrite = refDraw("grom", { t, face: { look: -0.6, smile: 0.6, blink: blinkAt(t, 9) }, pose: { shF: -1.9 + Math.sin(t * 6) * 0.08, elF: -0.5, shB: 0.3, elB: -0.3 } }, RIM_WARM);
  return (
    <>
      <color attach="background" args={["#1d1622"]} />
      <fog attach="fog" args={["#3d3350", 3, 20]} />
      <ambientLight color="#8a7aa6" intensity={upShot ? 0.7 : 1.0} />
      {!upShot ? <>
        <Rock geo={geos.wall} /><Rock geo={geos.floor} />
        <mesh position={[0, 2.4, -1.38]}><planeGeometry args={[5.4, 2.7]} /><meshStandardMaterial map={geos.chalk} transparent roughness={1} /></mesh>
        <Lantern pos={[-1.2, 1.2, -0.6]} power={1.1} /><Lantern pos={[2.2, 1.0, -0.7]} power={0.9} />
        <Crate p={[2.6, 0, -0.9]} s={0.5} /><RopeCoil p={[-2.6, 0, -0.4]} />
        <Card draw={gromWrite} pos={[3.1, 0, -0.6]} heightM={2.55} tint="#f3e4d8" />
      </> : <>
        <Rock geo={geos.tunnel} side={THREE.BackSide} />
        <pointLight position={[0.2, 3.0, 0.3]} color="#ffc98a" intensity={10} distance={6} decay={2} />
        <Card draw={gromDig} pos={[0, 2.2, 0]} heightM={2.55} tint="#f3e4d8" />
        <FallBurst t={t} t0={64.0} p0={[0.05, 4.8, 0]} n={70} up={0} spread={0.6} life={1.4} seed={12} color="#7a5f4c" pt={0.035} />
        <FallBurst t={t} t0={62.6} p0={[0.05, 4.8, 0]} n={30} up={0} spread={0.5} life={1.2} seed={13} color="#7a5f4c" pt={0.03} />
      </>}
      <Dust t={t} center={[0, 2.5, 0]} size={[6, 4, 4]} n={180} pt={0.02} />
      <Post p={{ ...GRADE, focus: upShot ? 2.2 : track(t, [[55.3, 4.5], [59.4, 3.5]]), coc: upShot ? 8 : 9, seed: Math.round(t * 60), fade: clamp((55.55 - t) / 0.25) + clamp((t - 65.2) / 0.2) }} />
    </>
  );
};

export const PitScene: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const geos = useMemo(() => {
    const pit = new THREE.CylinderGeometry(1.4, 1.2, 4, 48, 20, true); pit.translate(0, -2, 0); displace(pit, 0.2, 1.1, 23); rockColors(pit, "#5e4838", "#241b16", "#7e624e", 0.8);
    const bottom = new THREE.CircleGeometry(1.3, 32); bottom.rotateX(-Math.PI / 2); bottom.translate(0, -4, 0); rockColors(bottom, "#43332a", "#1c1411", "#62493a");
    const ground = new THREE.RingGeometry(1.4, 9, 48, 6); ground.rotateX(-Math.PI / 2); displace(ground, 0.05, 1, 6); rockColors(ground, "#4a3a30", "#1c1411", "#66503f");
    return { pit, bottom, ground };
  }, []);
  const fall = clamp((t - EV2.pitDrop) / 0.35);
  const gy = -4 + (1 - fall * fall) * 4.5;
  const land = t > EV2.pitDrop + 0.35 ? Math.exp(-(t - EV2.pitDrop - 0.35) * 8) : 0;
  const pump = clamp((t - 71.4) / 0.25);
  const wave = t > 66.5 && t < 68.4 ? Math.sin(t * 9) * 0.4 : 0;
  const grom = refDraw("grom", { t, face: { mouth: mouth2(t, LN.G05), smile: 0.95, brow: 0.5 + pump * 0.3, look: 0.2, lookY: -1, headTilt: -0.25, blink: blinkAt(t, 4) },
    pose: { lean: -0.05, bob: land * 10, shF: -2.3 + wave - pump * 0.6, elF: -0.2, shB: 0.4, elB: -0.6, hipF: -0.2, kneeF: 0.25, hipB: 0.2, kneeB: -0.05 }, fist: [0, pump > 0.5 ? 1 : 0] }, RIM_WARM);
  setCam(cam, keys3(t, [[65.4, [0.6, 2.0, 2.6]], [66.6, [0.45, 1.6, 1.9]], [71.4, [0.3, 1.3, 1.5]], [73.6, [0.2, 0.9, 1.15]]]), keys3(t, [[65.4, [0, -2.5, 0]], [66.6, [0, -3.0, 0]], [73.6, [0, -2.9, 0]]]), track(t, [[65.4, 50], [73.6, 40]]));
  return (
    <>
      <color attach="background" args={["#1d1622"]} />
      <fog attach="fog" args={["#3d3350", 3, 18]} />
      <ambientLight color="#8a7aa6" intensity={0.9} />
      <hemisphereLight args={["#5fafa8", "#6a4a36", 0.7]} />
      <Rock geo={geos.pit} side={THREE.BackSide} /><Rock geo={geos.bottom} /><Rock geo={geos.ground} />
      <pointLight position={[0.2, -2.0, 0.4]} color="#ffc98a" intensity={8} distance={5} decay={2} />
      <Beam from={[0.7, 1.5, 1.6]} to={[0.0, -4, 0]} r0={0.05} r1={0.9} color="#ffe2b0" opacity={0.18} />
      <Lantern pos={[-1.8, 0.2, 0.3]} power={0.9} /><Lantern pos={[1.9, 0.2, -0.6]} power={0.7} />
      <Haze pos={[0, 3, -5]} size={[10, 6]} color="#5fb8b0" opacity={0.25} />
      <Card draw={grom} pos={[0, gy, 0]} heightM={2.55} tint="#f3e4d8" />
      <FallBurst t={t} t0={EV2.pitDrop + 0.35} p0={[0, -3.95, 0]} n={60} up={1.4} spread={2.0} life={1.2} seed={21} color="#8a7058" pt={0.03} />
      {/* Лёва у края ямы со спины, размыт */}
      <Card draw={levaBackDraw(0.6, t)} pos={[0.55, 0.05, 1.05]} heightM={0.95} cw={520} ch={760} anchorY={0} tint="#d9cfe0" />
      <Dust t={t} center={[0, -1.5, 0]} size={[3, 5, 3]} n={150} pt={0.02} />
      <Post p={{ ...GRADE, focus: track(t, [[65.4, 5], [66.6, 4.6], [73.6, 4.0]]), coc: 9, seed: Math.round(t * 60), fade: clamp((65.6 - t) / 0.2) + clamp((t - 73.45) / 0.15) }} />
    </>
  );
};
export { V };
