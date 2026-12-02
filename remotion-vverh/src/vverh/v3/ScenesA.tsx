// Часть 2, сцены A: хук, «Ты нашёл!», землетрясение, «нужен ток», речь Лёвы, Зина и педали.
// Камера: на уровне глаз персонажей, плавные проезды/наезды (smootherstep), без ракурсов сверху.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, refDraw, bustDraw, elderDraw2, RIM_COOL } from "../cards";
import { refFigure } from "../chars";
import { displace, Dust, FallBurst, Haze, Lantern, Rock, rockColors, Shaft as Beam, rng } from "../geo";
import { Post } from "../post";
import { GRADE, Krot, setCam, V, Crate } from "../v2/common";
import { Chamber, KROT_P } from "../v2/Machine";
import { Village } from "../v2/Village";
import { ENV3 } from "./env3";
import { EV3, LN3 } from "./timeline3";
import { NEUTRAL, SIT, add, c01, idle, keyNum, keyPose, run, shotLerp, smoother, talkGesture, tremble, walk, CamKey } from "./anim";

export const env3 = (t: number) => ENV3[Math.max(0, Math.min(ENV3.length - 1, Math.round(t * 60)))] ?? 0;
export const mouth3 = (t: number, line: readonly [number, number]) => (t >= line[0] && t <= line[1] ? Math.min(1, env3(t) * 1.35) : 0);
export const blink3 = (t: number, seed = 0) => { const p = (t + seed * 0.77) % (2.4 + (seed % 3) * 0.7); return p < 0.075 ? 1 : 0; };
export const applyShot = (cam: THREE.PerspectiveCamera, t: number, t0: number, t1: number, a: CamKey, b: CamKey, shake = 0) => {
  const s = shotLerp(t, t0, t1, a, b); const sx = shake ? (Math.sin(t * 71) + Math.sin(t * 43)) * 0.5 * shake : 0, sy = shake ? (Math.sin(t * 59) + Math.sin(t * 37)) * 0.5 * shake : 0;
  setCam(cam, V(s.pos[0] + sx, s.pos[1] + sy, s.pos[2]), V(s.look[0] + sx * 0.5, s.look[1] + sy * 0.5, s.look[2]), s.fov, s.roll);
};
// силуэт толпы (как в референсе: тёмная фигура с тонкой светлой кромкой)
export const crowdDraw = (who: "leva" | "grom" | "zina", pose: Record<string, number>, t: number, rimC = "rgba(255,226,180,0.95)") =>
  (g: CanvasRenderingContext2D, cw: number, ch: number) => { const o = { x: cw / 2, y: ch * 0.97, s: 1.25, t, pose, helmet: who === "leva", face: {} };
    g.save(); g.translate(-3, -2); refFigure(g, who, o, rimC); g.restore(); refFigure(g, who, o, "#221a28"); };

type CrowdP = [number, number, "leva" | "grom" | "zina", number?];
export const Crowd: React.FC<{ t: number; list: CrowdP[]; k?: number }> = ({ t, list, k = 0.5 }) => <>{list.map(([x, z, w, h], i) =>
  <Card key={i} draw={crowdDraw(w, add(NEUTRAL, idle(t, i * 1.7, k)), t)} pos={[x, 0, z]} heightM={h ?? (w === "grom" ? 2.45 : 2.25)} tint="#ffffff" />)}</>;
// велогенератор: сиденье, руль, маховик спереди (персонаж смотрит вправо, +x)
export const DynamoBike: React.FC<{ p: [number, number, number]; spin: number; glow?: number }> = ({ p, spin, glow = 0 }) => {
  const rust = <meshStandardMaterial color="#6e4a34" metalness={0.5} roughness={0.6} />;
  return (
    <group position={p} scale={0.8}>
      <mesh position={[0, 0.3, 0]}><boxGeometry args={[0.05, 0.6, 0.05]} />{rust}</mesh>
      <mesh position={[0, 0.62, 0]}><boxGeometry args={[0.26, 0.05, 0.14]} /><meshStandardMaterial color="#2c2220" roughness={0.9} /></mesh>
      <mesh position={[0.24, 0.32, 0]} rotation={[0, 0, -1.1]}><boxGeometry args={[0.05, 0.62, 0.05]} />{rust}</mesh>
      <mesh position={[0.5, 0.62, 0]} rotation={[0, 0, -0.25]}><boxGeometry args={[0.05, 0.62, 0.05]} />{rust}</mesh>
      <mesh position={[0.56, 0.93, 0]}><boxGeometry args={[0.05, 0.05, 0.42]} /><meshStandardMaterial color="#3a3236" metalness={0.6} /></mesh>
      <group position={[0.5, 0.36, 0.07]} rotation={[0, 0, -spin]}>
        <mesh><torusGeometry args={[0.3, 0.035, 8, 28]} /><meshStandardMaterial color="#2a2a2e" metalness={0.6} roughness={0.5} /></mesh>
        {[0, 1, 2].map((k) => <mesh key={k} rotation={[0, 0, (k * Math.PI) / 3]}><boxGeometry args={[0.58, 0.02, 0.02]} /><meshStandardMaterial color="#8a8580" metalness={0.7} /></mesh>)}
      </group>
      <mesh position={[0.5, 0.36, -0.08]}><boxGeometry args={[0.14, 0.14, 0.1]} /><meshStandardMaterial color="#4a5a50" emissive="#ffb35a" emissiveIntensity={glow * 1.5} /></mesh>
      <mesh position={[0, 0.02, 0]}><boxGeometry args={[0.9, 0.04, 0.4]} />{rust}</mesh>
    </group>
  );
};

// ---------------- ХУК: свет пробивает потолок ----------------
export const Hook3: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const geo = useMemo(() => { const g = new THREE.CylinderGeometry(2.9, 3.1, 18, 64, 40, true); g.translate(0, 8, 0); displace(g, 0.5, 0.6, 51); rockColors(g, "#6a5240", "#241b16", "#8a6c54", 0.7); return g; }, []);
  const light = 0.35 + 0.65 * c01((t - 0.4) / 4.6), flash = c01((t - EV3.hookFlash) / 0.12) * (1 - c01((t - 6.4) / 0.08));
  const close = t >= EV3.hookLight;
  if (!close) applyShot(cam, t, 0, EV3.hookLight, { pos: [0.4, 0.85, 2.5], look: [0, 1.0, 0], fov: 50 }, { pos: [0.36, 0.88, 2.15], look: [0, 1.05, 0], fov: 48 }, 0.003 + light * 0.006);
  else applyShot(cam, t, EV3.hookLight, 6.9, { pos: [0.1, 1.2, 1.9], look: [0, 1.25, 0], fov: 36 }, { pos: [0.08, 1.2, 1.55], look: [0, 1.27, 0], fov: 34 }, 0.004);
  const shield = keyPose(t, [[0, { shF: -0.3, elF: -0.5 }], [1.7, { shF: -2.3, elF: -1.9, shB: -0.2, elB: -0.4 }]], 0.6);
  return (
    <>
      <color attach="background" args={["#0d0a0e"]} />
      <fog attach="fog" args={["#211826", 4, 22]} />
      <ambientLight color="#6a5a80" intensity={0.45 + light * 0.5} />
      <Rock geo={geo} side={THREE.BackSide} />
      <pointLight position={[0, 11, 0]} color="#dff6ff" intensity={60 + light * 260} distance={24} decay={2} />
      <pointLight position={[0, 2.6, 0.4]} color="#bfefff" intensity={light * 14} distance={5} decay={2} />
      <Beam from={[0, 17, -0.4]} to={[0, 0, 0.1]} r0={0.5 + light * 0.4} r1={1.0 + light * 1.0} color="#e8fbff" opacity={0.12 + light * 0.22} />
      <Haze pos={[0, 3.6, -1.6]} size={[7 + light * 3, 7 + light * 3]} color="#dff6ff" opacity={0.3 + light * 0.45} />
      <mesh position={[0, 0.02, 0.1]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.9 + light * 0.5, 32]} /><meshBasicMaterial color="#cfeeff" transparent opacity={0.16 + light * 0.2} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
      <FallBurst t={t} t0={0} p0={[0, 9, 0]} n={90} up={0} spread={1.8} life={5} seed={2} color="#e6d4bc" pt={0.04} />
      <FallBurst t={t} t0={3.6} p0={[0, 4.5, 0.2]} n={60} up={0} spread={1.4} life={2.6} seed={3} color="#cbb49a" pt={0.03} />
      {close ? <Card draw={bustDraw("leva", { helmet: true, face: { lampOn: true, eyeLight: 0.4 + light * 0.6, look: 0, lookY: -1, headTilt: -0.12, brow: 0.8, mouth: mouth3(t, LN3.H20) * 0.6, blink: blink3(t, 2) } }, RIM_COOL)} pos={[0, 0.65, 0]} heightM={1.0} cw={900} ch={1100} tint="#f3e9e0" />
        : <Card draw={refDraw("leva", { helmet: true, t, face: { lampOn: true, lookY: -1, headTilt: -0.25, eyeLight: light, brow: 0.7, mouth: mouth3(t, LN3.H20) * 0.5, blink: blink3(t, 2) }, pose: add(shield, idle(t, 1)) }, RIM_COOL)} pos={[0, 0, 0]} heightM={2.3} tint="#e8e4e6" />}
      <Dust t={t} center={[0, 2.4, 0.2]} size={[2.4, 5, 2.4]} n={260} pt={0.022} color="#eaf8ff" />
      <Post p={{ ...GRADE, focus: close ? 1.6 : 2.4, coc: close ? 11 : 8, seed: Math.round(t * 60), fade: c01((t - 6.42) / 0.05) }} />
      {flash > 0 ? <mesh position={cam.position.clone().add(cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.2))} quaternion={cam.quaternion}><planeGeometry args={[2, 2]} /><meshBasicMaterial color="#ffffff" transparent opacity={flash} depthTest={false} toneMapped={false} /></mesh> : null}
    </>
  );
};

// ---------------- «Ты нашёл!»: Гром подхватывает Лёву ----------------
export const Find3: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const lift = smoother((t - EV3.lift[0]) / 0.45) * (1 - smoother((t - (EV3.lift[1] - 0.4)) / 0.4));
  const cu = t >= 9.45;
  if (!cu) applyShot(cam, t, 6.9, 9.45, { pos: [0.55, 1.25, 2.4], look: [0.15, 1.15, -1.0], fov: 46 }, { pos: [0.5, 1.25, 2.15], look: [0.15, 1.2, -1.0], fov: 44 });
  else applyShot(cam, t, 9.45, 13.9, { pos: [0.4, 1.12, 0.45], look: [0.3, 1.1, -1.2], fov: 36 }, { pos: [0.38, 1.12, 0.2], look: [0.3, 1.12, -1.2], fov: 34 });
  const laugh = c01((t - 7.0) / 0.15) * (1 - c01((t - 9.4) / 0.3));
  const gPose = add(keyPose(t, [[6.9, { shF: -1.2, elF: -0.4, shB: -1.0, elB: -0.5 }], [7.15, { shF: -2.6, elF: -0.3, shB: -2.5, elB: -0.3, lean: -0.08 }], [9.0, { shF: -2.6, elF: -0.3, shB: -2.5, elB: -0.3, lean: -0.08 }], [9.5, { shF: -0.5, elF: -0.4, shB: 0.3, elB: -0.3 }]], 0.35), idle(t, 3, 0.8));
  const gFace = { mouth: Math.max(mouth3(t, LN3.G06t), laugh * Math.abs(Math.sin(t * 18)) * 0.7), smile: 1, brow: 0.7, look: 0.6, lookY: -lift * 0.8, blink: blink3(t, 4) };
  const lFace = { lampOn: true, mouth: laugh * 0.35, smile: 0.4 + lift * 0.4, look: -0.6, lookY: 0.3, brow: 0.4, blink: blink3(t, 1) };
  const lPose = add(lift > 0.05 ? { ...NEUTRAL, hipF: -0.3 - lift * 0.2, kneeF: 0.5, hipB: 0.2, kneeB: 0.4, shF: -2.3, elF: -0.5, shB: -2.1, elB: -0.6, bob: Math.sin(t * 9) * 4 * lift } : { ...NEUTRAL, shF: -0.2, elF: -0.4 }, idle(t, 1, 0.8));
  return (
    <>
      <color attach="background" args={["#0d0a0e"]} />
      <fog attach="fog" args={["#211826", 3, 18]} />
      <ambientLight color="#6a5a80" intensity={0.8} />
      <pointLight position={[-0.5, 4.5, -0.6]} color="#9fe8dc" intensity={22} distance={9} decay={2} />
      <pointLight position={[0.8, 1.8, 0.2]} color="#ffb35a" intensity={10} distance={5} decay={2} />
      <Chamber /><Krot p={KROT_P} ry={-0.9} />
      <Lantern pos={[1.25, 0.35, -0.4]} power={1.0} />
      <Haze pos={[-2, 3, -6.5]} size={[8, 6]} color="#6a5a90" opacity={0.25} />
      {cu ? <Card draw={bustDraw("leva", { helmet: true, face: { lampOn: true, eyeLight: 0.7, look: -0.4, lookY: 0.6, sad: 0.2, smile: 0.55, blink: blink3(t, 6), mouth: mouth3(t, LN3.L11) * 0.45, headTilt: 0.1 } })} pos={[0.3, 0.6, -1.2]} heightM={1.0} cw={900} ch={1100} tint="#f3e2d4" /> : <>
        <Card draw={refDraw("grom", { t, wind: 0.05, face: gFace, pose: gPose })} pos={[-0.25, 0, -1.0]} heightM={2.55} tint="#f3e4d8" />
        <Card draw={refDraw("leva", { t, helmet: true, face: lFace, pose: lPose })} pos={[0.28 - lift * 0.36, lift * 0.75, -0.9]} heightM={2.3} tint="#f3e8de" />
      </>}
      <Dust t={t} center={[0, 1.6, -1.2]} size={[4, 3, 4]} n={180} pt={0.02} />
      <Post p={{ ...GRADE, focus: cu ? 1.4 : 3.2, coc: cu ? 12 : 9, seed: Math.round(t * 60), fade: c01((7.1 - t) / 0.2) }} />
    </>
  );
};

// ---------------- Землетрясение в посёлке ----------------
const Rocks: React.FC<{ t: number }> = ({ t }) => {
  const r = useMemo(() => { const g = rng(9); return EV3.rockFalls.flatMap((tt, i) => Array.from({ length: 5 }, (_, j) => ({ t0: tt + j * 0.12, x: -5 + g() * 10, z: -2 + g() * 6, s: 0.12 + g() * 0.25, i: i * 5 + j }))); }, []);
  return <>{r.map((k) => { const d = t - k.t0; if (d < 0 || d > 1.6) return null; const y = 26 - 4.9 * d * d * 2.2; if (y < 0) return null;
    return <mesh key={k.i} position={[k.x, y, k.z]} rotation={[d * 3, d * 2, 0]}><dodecahedronGeometry args={[k.s, 0]} /><meshStandardMaterial color="#5a4436" flatShading roughness={1} /></mesh>; })}
    {EV3.rockFalls.map((tt, i) => <FallBurst key={i} t={t} t0={tt + 1.05} p0={[-3 + i * 1.6, 0.05, 1 + (i % 2)]} n={40} up={1.5} spread={2} life={1.2} seed={i + 30} color="#8a7058" pt={0.05} />)}</>;
};
export const Quake3: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < EV3.quake ? (t - 13.9) * 0.004 : 0.03 * (1 - c01((t - 21.3) / 0.6)) + 0.006;
  const shot = t < 17.8 ? 0 : t < 19.85 ? 1 : 2;
  if (shot === 0) applyShot(cam, t, 13.9, 17.8, { pos: [0.5, 1.7, 11.5], look: [0, 3.2, 0], fov: 50 }, { pos: [0.3, 1.6, 10.2], look: [0, 3.4, 0], fov: 48 }, sh);
  else if (shot === 1) applyShot(cam, t, 17.8, 19.85, { pos: [0.1, 1.35, 4.3], look: [0, 1.6, 1.0], fov: 40 }, { pos: [0.1, 1.35, 3.9], look: [0, 1.62, 1.0], fov: 38 }, sh * 0.6);
  else applyShot(cam, t, 19.85, 21.9, { pos: [2.1, 1.35, 6.5], look: [2.1, 1.42, 5.1], fov: 36 }, { pos: [2.1, 1.35, 6.25], look: [2.1, 1.45, 5.1], fov: 34 }, sh * 0.5);
  // бегущие люди
  const runners = [0, 1, 2, 3, 4, 5].map((i) => { const dir = i % 2 ? 1 : -1, sp = 2.2 + (i % 3) * 0.35, x = dir * (-2.8 + ((Math.max(0, t - 15.0) + i * 0.83) * sp) % 5.6); return { i, dir, x, z: 6.0 + (i % 3) * 0.9, ph: t * 11 + i }; });
  const lampSway = Math.sin(t * 5) * sh * 8;
  return (
    <>
      <color attach="background" args={["#2b2338"]} />
      <fog attach="fog" args={["#5a5078", 6, 48]} />
      <ambientLight color="#8a7aa6" intensity={1.1} />
      <hemisphereLight args={["#5fafa8", "#6a4a36", 1.0]} />
      <Haze pos={[0, 10, -24]} size={[50, 30]} color="#7fd8cc" opacity={0.5} />
      <pointLight position={[0, 22, -8]} color="#9ff0e2" intensity={160} distance={45} decay={2} />
      <group rotation={[0, 0, lampSway * 0.01]}><Village t={t} wave={1.3} /></group>
      <Rocks t={t} />
      {t > EV3.quake && shot === 0 ? runners.map((r) => <Card key={r.i} draw={crowdDraw(r.i % 3 === 0 ? "zina" : r.i % 3 === 1 ? "leva" : "grom", add(NEUTRAL, run(r.ph, 0.9)), t)} pos={[r.x, 0, r.z]} heightM={r.i % 3 === 2 ? 2.4 : 2.1} tint="#ffffff" />) : null}
      {shot === 1 ? <Card draw={elderDraw2({ t, thump: -0.6 - Math.sin(t * 6) * 0.1, glint: 0 })} pos={[0, 0.05, 1.0]} heightM={3.0} cw={900} ch={1300} anchorY={0} tint="#f3e6dc" /> : null}
      {shot === 2 ? <Card draw={bustDraw("grom", { face: { look: 0, lookY: -1, headTilt: -0.15, smile: 0.55, brow: -0.2, mouth: mouth3(t, LN3.G07) * 0.6, blink: blink3(t, 8) } })} pos={[2.1, 0.75, 5.1]} heightM={1.15} cw={900} ch={1100} tint="#f6dcc2" /> : null}
      <FallBurst t={t} t0={EV3.quake} p0={[0, 9, 2]} n={140} up={0} spread={14} life={5} seed={5} color="#cbb49a" pt={0.05} />
      <Dust t={t} center={[0, 6, 4]} size={[20, 14, 14]} n={420} pt={0.05} />
      <Post p={{ ...GRADE, focus: shot === 0 ? 9 : shot === 1 ? 3.2 : 1.3, coc: shot === 0 ? 5 : 11, seed: Math.round(t * 60), fade: 0 }} />
    </>
  );
};

// ---------------- Нужен ток: кабина «Крота» и Гром перед посёлком ----------------
export const Cabin: React.FC<{ t: number; power: number; shake?: number }> = ({ t, power, shake = 0 }) => {
  const gauge = (x: number, y: number, v: number, i: number) => (
    <group key={i} position={[x, y, -0.62]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.13, 0.13, 0.04, 24]} /><meshStandardMaterial color="#b59a5a" metalness={0.6} roughness={0.4} /></mesh>
      <mesh position={[0, 0, 0.025]}><circleGeometry args={[0.11, 24]} /><meshStandardMaterial color="#efe6d0" emissive="#ffe8b0" emissiveIntensity={0.3 + power * 0.5} /></mesh>
      <mesh position={[0, 0, 0.03]} rotation={[0, 0, 1.2 - v * 2.4]}><boxGeometry args={[0.012, 0.18, 0.005]} /><meshBasicMaterial color="#c8352c" /></mesh>
    </group>);
  return (
    <group position={[Math.sin(t * 61) * shake * 0.02, Math.sin(t * 47) * shake * 0.02, 0]}>
      <mesh position={[0, 1.2, -0.7]}><boxGeometry args={[3.2, 2.6, 0.1]} /><meshStandardMaterial color="#6e4a34" roughness={0.8} metalness={0.4} /></mesh>
      {[-1.2, -0.4, 0.4, 1.2].map((x) => <mesh key={x} position={[x, 1.2, -0.64]}><boxGeometry args={[0.04, 2.6, 0.04]} /><meshStandardMaterial color="#3e2a1e" metalness={0.5} /></mesh>)}
      {[0.4, 2.1].map((y) => <mesh key={y} position={[0, y, -0.64]}><boxGeometry args={[3.2, 0.05, 0.04]} /><meshStandardMaterial color="#3e2a1e" metalness={0.5} /></mesh>)}
      {gauge(-1.0, 1.75, power * (0.8 + Math.sin(t * 13) * 0.05), 0)}{gauge(1.0, 1.75, power * 0.6, 1)}{gauge(1.0, 1.35, power * 0.9, 2)}
      <mesh position={[-1.35, 2.3, -0.5]} rotation={[0, 0, 1.57]}><cylinderGeometry args={[0.05, 0.05, 1.4, 10]} /><meshStandardMaterial color="#7b7f86" metalness={0.7} roughness={0.4} /></mesh>
      <mesh position={[0, 2.4, -0.4]}><sphereGeometry args={[0.08, 12, 8]} /><meshStandardMaterial color="#fff1c8" emissive="#ffb35a" emissiveIntensity={0.4 + power * 3} toneMapped={false} /></mesh>
      <pointLight position={[0, 2.3, -0.2]} color="#ffb35a" intensity={2 + power * 9} distance={4} decay={2} />
      {/* сиденья */}
      {[-0.42, 0.38].map((x) => <mesh key={x} position={[x, 0.42, -0.35]}><boxGeometry args={[0.55, 0.08, 0.45]} /><meshStandardMaterial color="#4a3428" /></mesh>)}
      {/* пульт на переднем плане */}
      <mesh position={[0, 0.35, 0.65]}><boxGeometry args={[2.4, 0.7, 0.4]} /><meshStandardMaterial color="#5a3d2c" metalness={0.4} roughness={0.7} /></mesh>
      {[-0.6, -0.3, 0.2, 0.5].map((x, i) => <mesh key={i} position={[x, 0.72, 0.6]}><sphereGeometry args={[0.035, 10, 8]} /><meshStandardMaterial color={i % 2 ? "#c8352c" : "#3fb8a6"} emissive={i % 2 ? "#c8352c" : "#3fb8a6"} emissiveIntensity={power * 2} /></mesh>)}
    </group>
  );
};
export const Power3: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const inCabin = t < 27.65;
  if (inCabin) {
    const cough = EV3.coughs.reduce((a, c) => a + Math.exp(-Math.pow((t - c) / 0.18, 2)), 0);
    const power = cough * 0.6;
    applyShot(cam, t, 21.9, 27.65, { pos: [0, 1.0, 2.3], look: [0, 0.95, -0.3], fov: 44 }, { pos: [0, 1.0, 2.0], look: [0, 0.95, -0.3], fov: 42 }, cough * 0.01);
    const gP = add(keyPose(t, [[21.9, { ...SIT, shF: -0.9, elF: -0.6 }], [22.8, { ...SIT, shF: -0.45, elF: -1.25 }], [26.6, { ...SIT, shF: -0.45, elF: -1.25 }], [27.1, { ...SIT, shF: -0.4, elF: -1.0, lean: 0.12 }]], 0.3), idle(t, 2, 0.6));
    const lP = add({ ...SIT, shF: -0.6, elF: -1.2, shB: -0.5, elB: -1.2 }, add(idle(t, 5, 0.6), tremble(t, 0.4)));
    return (
      <>
        <color attach="background" args={["#120d10"]} />
        <ambientLight color="#7a6a90" intensity={0.55 + power * 0.4} />
        <Cabin t={t} power={power} shake={cough} />
        <Card draw={refDraw("grom", { t, face: { look: 0.7, brow: 0.5 + c01((t - EV3.dies) / 0.3) * 0.3, sad: c01((t - EV3.dies) / 0.3) * 0.2, smile: 0.4 - c01((t - EV3.dies) / 0.3) * 0.4, blink: blink3(t, 3) }, pose: gP })} pos={[-0.42, 0.0, -0.35]} heightM={2.55} tint="#f0dccb" />
        <Card draw={refDraw("leva", { t, helmet: true, face: { lampOn: true, look: -0.6, brow: 0.8, sad: 0.6, blink: blink3(t, 7) }, pose: lP })} pos={[0.38, 0.05, -0.35]} heightM={2.3} tint="#f0e0d6" />
        <Dust t={t} center={[0, 1.2, 0]} size={[2.5, 2, 2]} n={120} pt={0.015} />
        <Post p={{ ...GRADE, focus: 2.1, coc: 9, seed: Math.round(t * 60), fade: 0 }} />
      </>
    );
  }
  // Гром на ящике перед толпой, просит крутить; толпа на переднем плане силуэтами
  applyShot(cam, t, 27.65, 33.4, { pos: [0.4, 1.35, 9.6], look: [0, 1.9, 4.6], fov: 42 }, { pos: [0.3, 1.35, 8.9], look: [0, 1.95, 4.6], fov: 40 });
  const e = env3(t) * (t > LN3.G08[0] && t < LN3.G08[1] ? 1 : 0);
  const plead = c01((t - 30.6) / 0.3);
  const gP = add(add(keyPose(t, [[27.65, { shF: -0.4, elF: -0.4 }], [28.3, { shF: -0.5, elF: -1.2, shB: -0.4, elB: -1.2 }], [30.6, { shF: -0.75, elF: -1.1, shB: -0.7, elB: -1.1, lean: 0.06 }], [32.5, { shF: -0.6, elF: -0.4, shB: 0.2, elB: -0.3, lean: 0.02 }]], 0.35), idle(t, 2)), talkGesture(t, e * 0.4, 1));
  return (
    <>
      <color attach="background" args={["#2b2338"]} />
      <fog attach="fog" args={["#5a5078", 6, 48]} />
      <ambientLight color="#8a7aa6" intensity={1.0} />
      <hemisphereLight args={["#5fafa8", "#6a4a36", 0.9]} />
      <Haze pos={[0, 10, -24]} size={[50, 30]} color="#7fd8cc" opacity={0.5} />
      <pointLight position={[0, 22, -8]} color="#9ff0e2" intensity={150} distance={45} decay={2} />
      <Village t={t} wave={0.2} />
      <Crate p={[0, 0, 4.6]} s={0.6} />
      <Lantern pos={[0.9, 1.4, 4.9]} power={1.0} />
      <Card draw={refDraw("grom", { t, wind: 0.05, face: { mouth: mouth3(t, LN3.G08), smile: 0.2 - plead * 0.2, brow: 0.6 + plead * 0.5, sad: plead * 0.6, look: 0, blink: blink3(t, 4) }, pose: gP })} pos={[0, 0.6, 4.6]} heightM={2.55} tint="#f3e4d8" />
      <Crowd t={t} list={[[-0.28, 7.2, "grom"], [0.98, 7.0, "leva"], [-1.0, 2.6, "zina"], [-0.45, 2.0, "grom"], [0.95, 2.2, "leva"], [1.5, 2.8, "grom"], [0.35, 1.3, "zina"], [-1.5, 3.0, "leva"]]} />
      <Dust t={t} center={[0, 3, 6]} size={[10, 6, 6]} n={220} pt={0.03} />
      <Post p={{ ...GRADE, focus: 4.6, coc: 10, seed: Math.round(t * 60), fade: c01((27.85 - t) / 0.2) }} />
    </>
  );
};

// ---------------- Лёва говорит при всех; Зина; все крутят ----------------
export const Speech3: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const shot = t < 39.25 ? 0 : t < 40.15 ? 1 : t < 42.35 ? 2 : t < 43.8 ? 3 : 4;
  const wave = c01((t - EV3.lampWave[0]) / (EV3.lampWave[1] - EV3.lampWave[0])) * 1.3;
  const pedal = (i: number) => { const ph = t * 7 + i; return { lean: 0.42, hipF: -1.35 + Math.sin(ph) * 0.45, kneeF: 1.5 + Math.cos(ph) * 0.4, hipB: -1.35 - Math.sin(ph) * 0.45, kneeB: 1.5 - Math.cos(ph) * 0.4, shF: -0.9, elF: -0.4, shB: -0.9, elB: -0.4 }; };
  const common = <>
    <color attach="background" args={["#2b2338"]} /><fog attach="fog" args={["#5a5078", 6, 48]} />
    <ambientLight color="#8a7aa6" intensity={1.0 + wave * 0.2} /><hemisphereLight args={["#5fafa8", "#6a4a36", 0.9]} />
    <Haze pos={[0, 10, -24]} size={[50, 30]} color="#7fd8cc" opacity={0.5} /><pointLight position={[0, 22, -8]} color="#9ff0e2" intensity={150} distance={45} decay={2} />
    <Village t={t} wave={shot >= 3 ? wave : 0.2} />
  </>;
  if (shot === 0) {
    // Лёва залезает на ящик и говорит; дрожит
    applyShot(cam, t, 33.4, 39.25, { pos: [0.3, 1.25, 8.4], look: [0, 1.55, 4.6], fov: 40 }, { pos: [0.2, 1.3, 7.2], look: [0, 1.6, 4.6], fov: 36 });
    const up = smoother((t - EV3.climb[0]) / (EV3.climb[1] - EV3.climb[0]));
    const lP = add(add(keyPose(t, [[33.4, { ...NEUTRAL, hipF: -0.9, kneeF: 1.0 }], [33.9, { ...NEUTRAL, shF: 0.15, elF: -1.6, shB: -0.1, elB: -1.6 }], [36.0, { ...NEUTRAL, shF: -0.4, elF: -1.4, shB: -0.3, elB: -1.4 }], [37.3, { ...NEUTRAL, shF: -0.8, elF: -0.7 }]], 0.4), idle(t, 1)), tremble(t, 0.8));
    return <>{common}
      <Crate p={[0, 0, 4.6]} s={0.6} />
      <Card draw={refDraw("leva", { t, helmet: true, face: { lampOn: true, mouth: mouth3(t, LN3.L12) * 0.7, brow: 0.9, sad: 0.7, look: 0, lookY: t < 35.5 ? 0.6 : 0, blink: blink3(t, 2) }, pose: lP })} pos={[0, 0.6 * up, 4.6]} heightM={2.3} tint="#f3e8de" />
      <Card draw={refDraw("grom", { t, face: { look: 0.8, smile: 0.35, brow: 0.4, blink: blink3(t, 6) }, pose: add({ ...NEUTRAL, shB: 0.5, elB: -0.7 }, idle(t, 4)) })} pos={[-0.5, 0, 3.5]} heightM={2.55} tint="#f3e4d8" />
      <Crowd t={t} list={[[-0.3, 5.9, "grom"], [0.78, 5.7, "zina"], [-1.1, 2.4, "leva"], [1.0, 2.0, "grom"], [1.6, 2.9, "zina"], [0.4, 1.2, "leva"], [-1.6, 3.1, "grom"]]} k={0.4} />
      <Post p={{ ...GRADE, focus: track1(t, 3.2, 2.6), coc: 11, seed: Math.round(t * 60), fade: 0 }} /></>;
  }
  if (shot === 1 || shot === 2) {
    // тишина → Зина выходит из толпы и садится крутить
    const wk = c01((t - EV3.zinaWalk[0]) / (EV3.zinaWalk[1] - EV3.zinaWalk[0]));
    if (shot === 1) applyShot(cam, t, 39.25, 40.15, { pos: [0, 1.4, 11.5], look: [0, 1.4, 5], fov: 40 }, { pos: [0, 1.4, 11.2], look: [0, 1.4, 5], fov: 40 });
    else applyShot(cam, t, 40.15, 42.35, { pos: [-2.2, 1.1, 7.3], look: [-2.55, 1.0, 4.2], fov: 40 }, { pos: [-2.2, 1.1, 6.9], look: [-2.55, 1.02, 4.2], fov: 38 });
    const zP = shot === 1 ? add(NEUTRAL, walk(t * 8, 0.9)) : pedal(0);
    return <>{common}
      {shot === 1 ? <Crowd t={t} list={[[-1.0, 6.0, "grom"], [-0.35, 6.25, "leva"], [0.35, 6.05, "grom"], [1.0, 6.15, "leva"], [-0.7, 6.9, "zina"], [0.65, 6.85, "grom"]]} k={0.3} /> : null}
      <Card draw={refDraw("zina", { t, face: { mouth: mouth3(t, LN3.Z01), brow: 0.6, smile: shot === 2 ? 0.35 : 0, look: 0.2, blink: blink3(t, 9) }, pose: zP })} pos={shot === 1 ? [0.0 - wk * 1.5, 0, 5.6 - wk * 0.8] : [-2.75, -0.05, 4.2]} heightM={2.3} tint="#f3e4d8" />
      {shot === 2 ? <><DynamoBike p={[-2.75, 0, 4.1]} spin={t * 7} glow={0.5} /><Lantern pos={[-2.2, 1.9, 3.9]} power={0.5 + c01((t - 41.5) / 0.5)} /></> : null}
      <Post p={{ ...GRADE, focus: shot === 1 ? 5.5 : 2.4, coc: shot === 1 ? 7 : 11, seed: Math.round(t * 60), fade: 0 }} /></>;
  }
  if (shot === 3) {
    // все крутят, гирлянды загораются цепочкой
    applyShot(cam, t, 42.35, 43.8, { pos: [0.95, 1.3, 10.2], look: [0.05, 1.3, 2.0], fov: 46 }, { pos: [0.85, 1.35, 9.6], look: [0.05, 1.35, 2.0], fov: 45 });
    return <>{common}
      {[0, 1, 2, 3, 4, 5].map((i) => { const x = i % 2 ? 0.75 : -0.55, z = 6.2 - i * 1.5, on = c01(wave * 2.2 - i * 0.35);
        return <group key={i}>
          <DynamoBike p={[x, 0, z]} spin={t * 8 + i} glow={on} />
          <Card draw={i === 0 ? refDraw("zina", { t, face: { smile: 0.4, brow: 0.6, look: 0.3, blink: blink3(t, 9) }, pose: pedal(i) }) : crowdDraw(i % 3 === 1 ? "leva" : i % 3 === 2 ? "grom" : "zina", pedal(i), t)} pos={[x - 0.05, -0.05, z + 0.02]} heightM={2.1} tint="#ffffff" />
          <Lantern pos={[x + 0.25, 2.05, z - 0.3]} power={0.25 + on * 1.3} light={i % 2 === 0} />
        </group>; })}
      <Dust t={t} center={[0, 6, 4]} size={[20, 14, 14]} n={380} pt={0.05} />
      <Post p={{ ...GRADE, focus: 4.2, coc: 7, seed: Math.round(t * 60), fade: 0 }} /></>;
  }
  // крупно Лёва: гордая, чуть влажная улыбка
  applyShot(cam, t, 43.8, 46.6, { pos: [0.2, 1.68, 6.2], look: [0, 1.62, 4.6], fov: 36 }, { pos: [0.18, 1.68, 5.9], look: [0, 1.64, 4.6], fov: 34 });
  return <>{common}
    <Card draw={bustDraw("leva", { helmet: true, face: { lampOn: true, eyeLight: 0.9, smile: 0.6, sad: 0.3, look: 0.2, lookY: 0.1, mouth: mouth3(t, LN3.L13) * 0.4, blink: blink3(t, 3) } })} pos={[0, 1.2, 4.6]} heightM={1.0} cw={900} ch={1100} tint="#f6e6d8" />
    <Post p={{ ...GRADE, focus: 1.55, coc: 12, seed: Math.round(t * 60), fade: c01((t - 46.4) / 0.2) }} /></>;
};
const track1 = (t: number, a: number, b: number) => a + (b - a) * c01((t - 33.4) / 5.8);
export { keyNum };
