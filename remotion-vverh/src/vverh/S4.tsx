// Сцена 4 (25.7–38.9 с): узкая штольня, Лёва копает один. Кто-то проходит сверху — он прячет лицо.
// «Маму с папой» — камера на трещину в стене. «Молчу» — опирается на кирку. Падает верёвка, сверху ботинки Грома.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, figureDraw } from "./cards";
import { drawPick, pickTip } from "./toon";
import { displace, Dust, FallBurst, Haze, Lantern, Rock, rockColors, Shaft } from "./geo";
import { Post } from "./post";
import { EV } from "./timeline";
import { clamp, track } from "./toon";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const keys3 = (t: number, ks: [number, [number, number, number]][]) =>
  V(track(t, ks.map(([k, v]) => [k, v[0]])), track(t, ks.map(([k, v]) => [k, v[1]])), track(t, ks.map(([k, v]) => [k, v[2]])));

// поза удара киркой: подготовка (замах назад-вверх) → удар → отдача
const swingAt = (t: number) => {
  let best = 1e9, h0 = 0; for (const h of EV.hits) { const d = t - h; if (Math.abs(d) < Math.abs(best)) { best = d; h0 = h; } }
  const d = t - h0;
  if (d < -0.6 || d > 0.45) return { k: 0, impact: 0 };
  if (d < -0.12) return { k: clamp((d + 0.6) / 0.48), impact: 0 };          // замах
  if (d < 0) return { k: 1 - clamp((d + 0.12) / 0.12) * 1.0, impact: 0 };     // удар
  return { k: -0.05 * Math.exp(-d * 10), impact: Math.exp(-d * 14) };        // отдача
};

export const S4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const geos = useMemo(() => {
    const shaft = new THREE.CylinderGeometry(2.0, 2.3, 22, 64, 60, true); shaft.translate(0, 9, 0); displace(shaft, 0.45, 0.6, 51); rockColors(shaft, "#5a4436", "#221a16", "#7a5f4c", 0.7);
    const floor = new THREE.CircleGeometry(2.4, 40); floor.rotateX(-Math.PI / 2); displace(floor, 0.08, 1.5, 3); rockColors(floor, "#3e2f27", "#1c1411", "#5a4234");
    const ledge = new THREE.BoxGeometry(3.6, 0.35, 1.4, 12, 2, 6); displace(ledge, 0.1, 1.2, 9); rockColors(ledge, "#5a4436", "#2a201b", "#7a5f4c");
    return { shaft, floor, ledge };
  }, []);
  const sw = swingAt(t);
  const pause = clamp((t - 29.1) / 0.3) * clamp((31.1 - t) / 0.3); // прячет лицо
  const rest = clamp((t - 35.0) / 0.5); // опирается на кирку
  const lookUp = clamp((t - EV.rope - 0.25) / 0.4);
  const k = sw.k * (1 - pause) * (1 - rest);
  // углы: замах (k=1) — руки вверх-назад; удар (k=0) — руки вперёд-вниз
  const shF = -1.15 - k * 2.0 - pause * 0.2 + rest * 0.55, elF = -0.15 - k * 0.7 + rest * 0.1;
  const pickAng = -1.45 - k * 2.35 + pause * 0.55 + rest * 1.35;
  const hand: number[] = [0, 0];
  const leva = figureDraw("leva", {
    helmet: true, t,
    face: { blink: (t % 2.7 < 0.08 ? 1 : 0) + pause * 0.6 + rest * 0.35, look: 0.6 - pause * 1.2, lookY: lookUp * -1 + rest * 0.6, headTilt: 0.12 + pause * 0.25 + rest * 0.2 - lookUp * 0.45, brow: lookUp * 0.6, lampOn: true, eyeLight: lookUp * 0.8, helmetDown: pause },
    pose: { lean: 0.12 + k * -0.08 + pause * 0.18 + rest * 0.12 - lookUp * 0.1, bob: sw.impact * 6, shF, elF, shB: shF + 0.15, elB: elF - 0.1, hipF: -0.25, kneeF: 0.3, hipB: 0.18, kneeB: -0.05 },
    frontProp: (g: CanvasRenderingContext2D, h: number[]) => { hand[0] = h[0]; hand[1] = h[1]; drawPick(g, h, pickAng, 0.08); },
  }, { dx: 3, dy: -3, color: "rgba(255,206,140,0.9)" }, 0.96, 1);
  void pickTip;
  // камера
  const pos = keys3(t, [[25.7, [0.2, 9.5, 2.2]], [26.6, [0.4, 2.6, 2.8]], [28.4, [0.5, 1.45, 2.5]], [29.2, [0.3, 1.9, 2.9]], [31.1, [0.25, 2.0, 2.8]], [32.0, [0.9, 1.9, 2.2]], [33.2, [0.85, 1.85, 2.15]], [34.0, [0.5, 1.35, 2.5]], [36.8, [0.4, 1.3, 2.3]], [38.0, [0.3, 1.5, 2.9]], [38.9, [0.25, 1.8, 3.1]]]);
  const look = keys3(t, [[25.7, [0, 0.5, 0]], [26.6, [0.1, 0.9, 0]], [28.4, [0.25, 1.0, 0]], [29.2, [0.2, 2.6, -0.4]], [31.1, [0.25, 2.2, -0.3]], [32.0, [1.55, 1.6, -0.6]], [33.2, [1.55, 1.55, -0.6]], [34.0, [0.25, 0.95, 0]], [36.8, [0.2, 0.9, 0]], [38.0, [0.0, 2.2, 0]], [38.9, [-0.1, 2.9, 0]]]);
  cam.position.copy(pos); cam.up.set(Math.sin(track(t, [[25.7, 0.08], [26.6, 0.02], [32.0, -0.03], [36.8, 0.0]])), 1, 0).normalize(); cam.lookAt(look);
  cam.fov = track(t, [[25.7, 60], [26.6, 48], [28.4, 44], [32.0, 34], [33.2, 32], [34.0, 42], [38.9, 46]]); cam.near = 0.05; cam.far = 200; cam.updateProjectionMatrix();
  const focus = track(t, [[25.7, 8], [26.6, 2.7], [28.4, 2.5], [31.1, 2.8], [32.0, 1.35], [33.2, 1.35], [34.0, 2.5], [36.8, 2.3], [38.9, 3.0]]);
  const coc = track(t, [[25.7, 4], [26.6, 9], [32.0, 14], [33.2, 14], [34.0, 10], [38.9, 10]]);
  // прохожий на уступе сверху
  const pp = clamp((t - EV.passer[0]) / (EV.passer[1] - EV.passer[0]));
  const ph = t * 5;
  const passer = figureDraw("grom", { helmet: false, t, noScarf: true, mono: "#1c1520", pose: { hipF: Math.sin(ph) * 0.4, kneeF: Math.max(0, -Math.sin(ph)) * 0.6, hipB: -Math.sin(ph) * 0.4, kneeB: Math.max(0, Math.sin(ph)) * 0.6, shF: -Math.sin(ph) * 0.3, shB: Math.sin(ph) * 0.3, elF: -0.2, elB: -0.2, bob: Math.abs(Math.sin(ph)) * 6 }, face: {} }, { dx: -3, dy: -3, color: "rgba(255,196,130,0.95)" });
  // верёвка: падает, раскачивается
  const rt = t - EV.rope; const ropeEnd = rt < 0 ? 12 : Math.max(0.15, 12 - (rt < 0.45 ? 4.9 * rt * rt * 2.6 : 11.85));
  const swingX = rt > 0.45 ? Math.sin((rt - 0.45) * 3.2) * 0.25 * Math.exp(-(rt - 0.45) * 0.6) : 0;
  const ropeCurve = new THREE.CatmullRomCurve3([V(-0.6, 14, -0.2), V(-0.6 + swingX * 0.5, (14 + ropeEnd) / 2, -0.2), V(-0.6 + swingX, ropeEnd, -0.2)]);
  const ropeGeo = new THREE.TubeGeometry(ropeCurve, 30, 0.025, 6);
  const bootsY = track(t, [[EV.boots[0], 6.0], [EV.boots[1], 3.05]]);
  const gromLegs = figureDraw("grom", { helmet: false, t, wind: 0.3, pose: { hipF: -0.2, kneeF: 0.35, hipB: 0.15, kneeB: 0.1, shF: -3.0, elF: 0, shB: -2.9, elB: 0 }, face: {} }, { dx: -3, dy: 3, color: "rgba(255,196,120,0.9)" });
  return (
    <>
      <color attach="background" args={["#1d1622"]} />
      <fog attach="fog" args={["#3d3350", 4, 24]} />
      <ambientLight color="#8a7aa6" intensity={1.1} />
      <hemisphereLight args={["#5fafa8", "#6a4a36", 0.9]} />
      <pointLight position={[0, 7, 0.5]} color="#bff0e8" intensity={40} distance={14} decay={2} />
      <pointLight position={[-0.9, 1.7, 1.4]} color="#ffc98a" intensity={7} distance={4} decay={2} />
      <Rock geo={geos.shaft} side={THREE.BackSide} />
      <Rock geo={geos.floor} />
      <Rock geo={geos.ledge} position={[-0.4, 4.2, -1.5]} />
      {/* свет сверху из горловины штольни */}
      <Haze pos={[0, 16, -1]} size={[8, 8]} color="#9fe8dc" opacity={0.35} face={[Math.PI / 2, 0, 0]} />
      <Shaft from={[0.2, 18, -0.6]} to={[0.1, 0, 0]} r0={0.6} r1={1.8} color="#bfeee6" opacity={0.14} />
      {/* лампа Лёвы на каске светит в стену */}
      <pointLight position={[0.45, 1.5, 0.6]} color="#ffd59a" intensity={6} distance={4.5} decay={2} />
      <Lantern pos={[-1.5, 0.35, -0.6]} power={0.9} />
      {/* прохожий с фонарём */}
      {pp > 0 && pp < 1 ? <>
        <Card draw={passer} pos={[-1.8 + pp * 2.9, 4.38, -1.4]} heightM={2.3} tint="#ffffff" />
        <pointLight position={[-1.6 + pp * 2.9, 5.3, -1.2]} color="#ffb35a" intensity={8} distance={5} decay={2} />
      </> : null}
      {/* трещина в стене */}
      <mesh position={[1.7, 1.55, -0.75]} rotation={[0, -1.2, 0.2]}>
        <planeGeometry args={[0.9, 1.1]} /><meshBasicMaterial color="#0a0708" transparent opacity={0.0} />
      </mesh>
      <Crack pos={[1.62, 1.58, -0.62]} />
      {/* Лёва */}
      <Card draw={leva} pos={[0.1, 0, 0]} heightM={2.55} billboard={false} rotY={0.25} tint="#f3e8de" />
      {EV.hits.map((h, i) => <FallBurst key={i} t={t} t0={h} p0={[1.05, 1.05, -0.2]} n={26} up={1.3} spread={1.4} life={0.7} seed={60 + i} color="#ffd08a" pt={0.02} />)}
      {EV.hits.map((h, i) => <FallBurst key={"r" + i} t={t} t0={h} p0={[1.1, 1.0, -0.25]} n={18} up={0.4} spread={0.6} life={1.2} seed={80 + i} color="#7a5f4c" pt={0.035} />)}
      {/* верёвка и ботинки Грома */}
      {rt > 0 ? <mesh geometry={ropeGeo}><meshStandardMaterial color="#9a7a4e" roughness={1} /></mesh> : null}
      {t > EV.boots[0] ? <Card draw={gromLegs} pos={[-0.62 + swingX, bootsY, -0.15]} heightM={3.12} tint="#efe1d6" /> : null}
      <Dust t={t} center={[0, 3, 0]} size={[3.5, 7, 3.5]} n={180} pt={0.022} />
      <Post p={{ focus, coc, bloom: 0.75, bloomThr: 0.8, sat: 1.05, lift: [0.1, 0.085, 0.13], gain: [1.34, 1.26, 1.2], vignette: 0.38, grain: 0.03, seed: Math.round(t * 60), fade: clamp((25.95 - t) / 0.25) + clamp((t - 38.6) / 0.3) }} />
    </>
  );
};

// трещина: рисованная ломаная на плоскости
const Crack: React.FC<{ pos: [number, number, number] }> = ({ pos }) => {
  const tex = useMemo(() => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 320; const g = c.getContext("2d")!;
    g.strokeStyle = "#0d0909"; g.lineCap = "round"; g.lineJoin = "round";
    const pts: [number, number][] = [[128, 0], [118, 50], [140, 90], [112, 150], [132, 200], [104, 260], [120, 320]];
    g.lineWidth = 9; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(140, 90); g.lineTo(190, 120); g.lineTo(215, 170); g.moveTo(112, 150); g.lineTo(70, 175); g.lineTo(40, 230); g.stroke();
    g.strokeStyle = "rgba(255,210,160,0.35)"; g.lineWidth = 2; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + 4, y) : g.moveTo(x + 4, y))); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  return <mesh position={pos} rotation={[0, -1.05, 0]}><planeGeometry args={[0.7, 0.9]} /><meshBasicMaterial map={tex} transparent depthWrite={false} /></mesh>;
};
