// Часть 3 «Ключ»: все сцены. Камера — на уровне глаз или снизу (роботы огромные), плавные проезды внутри плана.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, refDraw, bustDraw, RIM_WARM, RIM_COOL } from "../cards";
import { Dust, FallBurst, Haze, Lantern, Shaft as Beam } from "../geo";
import { Post } from "../post";
import { GRADE } from "../v2/common";
import { NEUTRAL, SIT, add, c01, idle, keyNum, smoother, talkGesture, tremble, run } from "../v3/anim";
import { applyShot } from "../v3/ScenesA";
import { ENV4 } from "./env4";
import { EV4, LN4 } from "./timeline4";
import { Ark, Mech, MechPose, Pod, Shilo } from "./mechs";
import { Cockpit, Field, flashPlane, Goggles3D, PAL_DAWN, PAL_DAY, PAL_DUSK, PAL_NIGHT, Sky4, SkyPal } from "./world4";
import { keyHandsDraw, vranDraw, withBlood, withGoggles, withTears } from "./draw4";

const env4 = (t: number) => ENV4[Math.max(0, Math.min(ENV4.length - 1, Math.round(t * 60)))] ?? 0;
const mouth4 = (t: number, line: readonly [number, number], k = 1) => (t >= line[0] && t <= line[1] ? Math.min(1, env4(t) * 1.35) * k : 0);
const blink4 = (t: number, seed = 0) => { const p = (t + seed * 0.77) % (2.4 + (seed % 3) * 0.7); return p < 0.075 ? 1 : 0; };
const seed = (t: number) => Math.round(t * 60);
type Cam = { pos: [number, number, number]; look: [number, number, number]; fov: number };
const shot = (cam: THREE.PerspectiveCamera, t: number, t0: number, t1: number, a: Cam, b: Cam, shake = 0) => applyShot(cam, t, t0, t1, a, b, shake);

// освещение и туман под палитру неба
export const Light: React.FC<{ pal: SkyPal; k?: number; fog?: string; near?: number; far?: number }> = ({ pal, k = 1, fog, near = 30, far = 260 }) => {
  const night = pal === PAL_NIGHT;
  const sd = new THREE.Vector3(...pal.sunDir).normalize().multiplyScalar(60);
  return <>
    {fog ? <fog attach="fog" args={[fog, near, far]} /> : null}
    <ambientLight color={night ? "#5a6a9a" : "#fff0e0"} intensity={(night ? 0.65 : 1.05) * k} />
    <hemisphereLight args={[night ? "#3a4a7a" : "#bcd0ff", night ? "#1a1a24" : "#6a4a2a", (night ? 0.6 : 1.0) * k]} />
    <directionalLight position={[sd.x, Math.max(8, sd.y), sd.z]} color={pal.sun} intensity={(night ? 0.9 : 2.2) * k} />
    <directionalLight position={[-sd.x * 0.5, 12, 40]} color={night ? "#8090c0" : "#ffe6cc"} intensity={(night ? 0.45 : 1.6) * k} />
  </>;
};
export const grade = (o: Partial<typeof GRADE> & { focus: number; coc: number; t: number; fade?: number }) =>
  <Post p={{ ...GRADE, ...o, seed: seed(o.t), fade: o.fade ?? 0 } as never} />;
// слой травы вплотную у камеры для крупных планов у земли
export const NearGrass: React.FC<{ c: [number, number, number]; t: number; n?: number; r?: number; tint?: string }> = ({ c, t, n = 70, r = 0.9, tint = "#7aa046" }) => {
  const g = useMemo(() => Array.from({ length: n }, (_, i) => { const a = i * 2.39996, d = Math.sqrt((i + 0.5) / n) * r; const x = c[0] + Math.cos(a) * d, z = c[2] + Math.sin(a) * d; return [x, z, (0.05 + ((i * 37) % 11) / 70) * (z > c[2] + 0.1 && Math.abs(x - c[0]) < 0.45 ? 0 : 1), i]; }).filter((v) => v[2] > 0), [c, n, r]);
  return <>{g.map(([x, z, h, i]) => <mesh key={i} position={[x, h / 2, z]} rotation={[0, i, Math.sin(t * 2 + i) * 0.15]}><coneGeometry args={[0.012, h, 3]} /><meshStandardMaterial color={i % 3 ? tint : "#a8bc5a"} roughness={1} /></mesh>)}</>;
};
const GOG: [number, number, number] = [0.55, 0.02, 1.45];

// ============ ХУК: очки в траве ============
export const Hook4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  shot(cam, t, 0, 3, { pos: [GOG[0] + 0.55, 0.42, GOG[2] + 1.55], look: [GOG[0], 0.1, GOG[2]], fov: 36 }, { pos: [GOG[0] + 0.48, 0.38, GOG[2] + 1.3], look: [GOG[0], 0.1, GOG[2]], fov: 34 });
  return <>
    <Sky4 pal={PAL_DUSK} /><Light pal={PAL_DUSK} fog="#c88870" />
    <Field t={t} tint="#e0a888" krot={false} />
    <NearGrass c={GOG} t={t} n={90} r={0.8} tint="#8aa046" />
    <Goggles3D p={GOG} ry={0.4} glow={0.6} />
    <Mech v="kuvalda" p={[-3, -1.2, -3.5]} ry={0.6} pose={{ lean: 0.35, hx: 0.5, lA: { h: 1.5, k: 2.3 }, lB: { h: 0.4, k: 2.0 }, aA: { x: 0.2, e: 0.3 }, aB: { x: 0.3 } }} eye={0.15} />
    <Dust t={t} center={[GOG[0], 0.4, GOG[2]]} size={[1.5, 0.8, 1.5]} n={80} pt={0.008} color="#ffd8a0" />
    {grade({ t, focus: 0.62, coc: 14, bloom: 0.8, vignette: 0.4, fade: c01((t - EV4.hookCut) / 0.2) })}
  </>;
};

// ============ ВРАН: ковчег, рубка, Палач ============
export const Bridge: React.FC<{ t: number }> = ({ t }) => <>
  <color attach="background" args={["#07080c"]} />
  <mesh position={[0, 2.5, -3]}><planeGeometry args={[14, 7]} /><meshBasicMaterial color="#1a2440" /></mesh>
  <Haze pos={[0, 1.2, -2.9]} size={[14, 3]} color="#4a6aa0" opacity={0.5} />
  {[-5, -2.5, 0, 2.5, 5].map((x) => <mesh key={x} position={[x, 2.5, -2.85]}><boxGeometry args={[0.18, 7, 0.1]} /><meshStandardMaterial color="#1a1820" /></mesh>)}
  {[-3.6, 3.6].map((x) => <mesh key={x} position={[x, 0.05, -1]}><boxGeometry args={[0.08, 0.04, 6]} /><meshBasicMaterial color="#c8302a" toneMapped={false} /></mesh>)}
  <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[14, 12]} /><meshStandardMaterial color="#14131a" roughness={0.3} metalness={0.6} /></mesh>
  <ambientLight color="#4a5a8a" intensity={0.6} /><pointLight position={[0, 3, 2]} color="#ff4a3a" intensity={6} distance={8} decay={2} />
  <Dust t={t} center={[0, 1.5, 0]} size={[5, 3, 4]} n={120} pt={0.01} color="#9fb8ff" />
</>;
export const Vran4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < 5.0 ? 0 : t < 6.6 ? 1 : t < 7.8 ? 2 : 3;
  if (sh === 0) {
    shot(cam, t, 3.0, 5.0, { pos: [6, 1.4, 34], look: [0, 22, -70], fov: 52 }, { pos: [5.5, 1.3, 31], look: [0, 24, -70], fov: 50 });
    return <>
      <Sky4 pal={PAL_NIGHT} /><Light pal={PAL_NIGHT} fog="#141a30" near={60} far={380} />
      <Field t={t} tint="#3a4a7a" mountain="#2a3458" />
      <Ark p={[0, 58, -95]} s={1.3} t={t} hatch={0.3} />
      <Haze pos={[0, 40, -94]} size={[160, 30]} color="#6a7aa8" opacity={0.25} />
      {grade({ t, focus: 40, coc: 3, bloom: 0.9, sat: 1.0, fade: c01((3.15 - t) / 0.15) })}
    </>;
  }
  if (sh === 1) shot(cam, t, 5.0, 6.6, { pos: [0.4, 1.1, 5.2], look: [0, 1.9, 0], fov: 44 }, { pos: [0.35, 1.12, 4.6], look: [0, 1.95, 0], fov: 42 });
  else if (sh === 2) shot(cam, t, 6.6, 7.8, { pos: [0.1, 2.72, 2.05], look: [0, 2.74, 0], fov: 34 }, { pos: [0.08, 2.72, 1.85], look: [0, 2.75, 0], fov: 33 });
  else {
    shot(cam, t, 7.8, 9.1, { pos: [2.2, 4.5, 9.5], look: [0, 9.0, 0], fov: 46 }, { pos: [2.0, 4.6, 8.8], look: [0, 9.2, 0], fov: 45 });
    const eye = smoother((t - EV4.palachEye) / 0.35);
    return <>
      <color attach="background" args={["#06060a"]} /><fog attach="fog" args={["#120a10", 6, 40]} />
      <ambientLight color="#3a3050" intensity={0.7} /><directionalLight position={[-6, 4, 10]} color="#9fb8ff" intensity={1.2} /><pointLight position={[4, 3, 5]} color="#ff3a2a" intensity={20 + eye * 30} distance={18} decay={2} />
      <Mech v="palach" p={[0, 0, 0]} s={1.9} eye={eye} pose={{ aA: { x: 0.05, z: 0.15, e: 0.3 }, aB: { z: 0.1 } }} />
      <Haze pos={[0, 6, -3]} size={[16, 10]} color="#6a2a3a" opacity={0.35} />
      <Dust t={t} center={[0, 6, 2]} size={[8, 8, 6]} n={200} pt={0.03} color="#ff9a8a" />
      {grade({ t, focus: 9, coc: 6, bloom: 1.0, sat: 1.0 })}
    </>;
  }
  return <>
    <Bridge t={t} />
    {sh === 1 ? <Card draw={vranDraw({ mode: "full", t, eye: 0.7 })} pos={[0, 0, 0]} heightM={3.2} cw={900} ch={1300} tint="#d8dcec" />
      : <Card draw={vranDraw({ mode: "bust", t, eye: 0.6 + 0.4 * Math.abs(Math.sin(t * 2)), tilt: Math.sin(t * 0.7) * 0.03 })} pos={[0, 1.9, 0]} heightM={1.3} cw={900} ch={1100} tint="#dfe2ee" />}
    {grade({ t, focus: sh === 1 ? 4.8 : 1.5, coc: sh === 1 ? 7 : 12, bloom: 0.8, sat: 0.95, vignette: 0.45 })}
  </>;
};

// ============ НОЧЬ на краю кратера ============
const NightSet: React.FC<{ t: number }> = ({ t }) => <>
  <Sky4 pal={PAL_NIGHT} /><Light pal={PAL_NIGHT} fog="#141a30" near={40} far={300} />
  <Field t={t} tint="#3a4a7a" mountain="#2a3458" />
  <Ark p={[30, 48, -160]} s={0.8} t={t} lights={1} />
  <Lantern pos={[0.62, 1.2, 0.7]} power={1.1} />
  <Dust t={t} center={[0.6, 1.6, 0.5]} size={[3, 2, 2]} n={90} pt={0.012} color="#ffd8a0" />
</>;
export const Night4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < 12.0 ? 0 : t < 16.4 ? 1 : t < 17.8 ? 2 : 3;
  const gP = add({ ...SIT, shF: -0.3, elF: -0.9 }, idle(t, 2, 0.7)), lP = add({ ...SIT, shF: -0.7, elF: -1.4, shB: -0.6, elB: -1.4, lean: 0.12 }, add(idle(t, 5, 0.6), tremble(t, 0.3)));
  if (sh === 0) shot(cam, t, 9.1, 12.0, { pos: [1.4, 1.45, 4.4], look: [0.65, 1.5, 0.4], fov: 40 }, { pos: [1.35, 1.45, 4.0], look: [0.65, 1.52, 0.4], fov: 39 });
  else if (sh === 2) shot(cam, t, 16.4, 17.8, { pos: [0.28, 2.0, 1.75], look: [0.2, 1.98, 0.45], fov: 34 }, { pos: [0.27, 2.0, 1.65], look: [0.2, 1.99, 0.45], fov: 34 });
  else shot(cam, t, sh === 1 ? 12.0 : 17.8, sh === 1 ? 16.4 : 20.4, { pos: [1.15, 2.2, 1.85], look: [1.05, 2.17, 0.35], fov: 35 }, { pos: [1.14, 2.2, 1.68], look: [1.05, 2.18, 0.35], fov: 34 });
  const gFace = { mouth: mouth4(t, LN4.G31), smile: 0.75, brow: 0.3, look: -0.3, lookY: sh === 3 ? -0.4 : 0, eyeLight: 0.5, blink: blink4(t, 3) };
  return <>
    <NightSet t={t} />
    {sh === 0 ? <>
      <Card draw={refDraw("leva", { t, helmet: false, face: { mouth: mouth4(t, LN4.L31) * 0.6, look: 0.7, lookY: 0.2, brow: 0.8, sad: 0.5, blink: blink4(t, 1) }, pose: lP }, RIM_COOL)} pos={[0.2, 0.95, 0.45]} heightM={2.3} tint="#c8cce6" />
      <Card draw={refDraw("grom", { t, face: { ...gFace, look: -0.7 }, pose: gP }, RIM_WARM)} pos={[1.1, 0.95, 0.35]} heightM={2.55} tint="#d8d0e0" />
    </> : sh === 2 ? <Card draw={bustDraw("leva", { helmet: false, face: { look: 0.7, lookY: 0.3, brow: 0.6, sad: 0.4, smile: 0.1, eyeLight: 0.5, blink: blink4(t, 6) } }, RIM_COOL)} pos={[0.2, 1.5, 0.45]} heightM={1.0} cw={900} ch={1100} tint="#d0d4ec" />
      : <Card draw={bustDraw("grom", { face: gFace }, RIM_WARM)} pos={[1.05, 1.55, 0.35]} heightM={1.1} cw={900} ch={1100} tint="#e8d6d0" />}
    {grade({ t, focus: sh === 0 ? 3.9 : 1.45, coc: sh === 0 ? 9 : 12, bloom: 0.8, sat: 1.0, vignette: 0.4 })}
  </>;
};

// ============ КЛЮЧ ============
export const Key4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < 21.5 ? 0 : t < 25.3 ? 1 : t < 27.2 ? 2 : 3;
  if (sh === 1) {
    shot(cam, t, 21.5, 25.3, { pos: [0, 1.0, 1.55], look: [0, 1.0, 0], fov: 36 }, { pos: [0, 1.0, 1.35], look: [0, 1.0, 0], fov: 35 });
    const k = smoother((t - EV4.keyGive) / (EV4.keyClose - EV4.keyGive)), gl = Math.max(0, Math.sin((t - 23.8) * 3)) * c01((t - 23.6) / 0.2) * (1 - c01((t - 24.9) / 0.2));
    return <>
      <color attach="background" args={["#0e0f1c"]} />
      <Haze pos={[0.5, 1.4, -1]} size={[3, 3]} color="#ffb35a" opacity={0.35} />
      <Card draw={keyHandsDraw(k, t, gl)} pos={[0, 0.45, 0]} heightM={1.15} cw={900} ch={1100} billboard={false} tint="#f0d6c4" />
      <Dust t={t} center={[0, 1, 0.2]} size={[1.4, 1, 0.6]} n={70} pt={0.006} color="#ffd8a0" />
      {grade({ t, focus: 1.4, coc: 10, bloom: 0.9, vignette: 0.45 })}
    </>;
  }
  if (sh === 0) shot(cam, t, 20.4, 21.5, { pos: [1.3, 1.45, 3.4], look: [0.65, 1.55, 0.4], fov: 38 }, { pos: [1.28, 1.45, 3.2], look: [0.65, 1.56, 0.4], fov: 37 });
  else if (sh === 2) shot(cam, t, 25.3, 27.2, { pos: [0.28, 1.95, 1.7], look: [0.2, 1.92, 0.45], fov: 34 }, { pos: [0.27, 1.95, 1.55], look: [0.2, 1.93, 0.45], fov: 33 });
  else shot(cam, t, 27.2, 29.0, { pos: [0.9, 1.0, 5.8], look: [0.6, 3.2, -6], fov: 50 }, { pos: [0.9, 0.95, 5.4], look: [0.6, 3.6, -6], fov: 50 });
  const give = keyNum(t, [[20.4, 0], [21.2, 1]], 0.5);
  return <>
    <NightSet t={t} />
    {sh === 2 ? <Card draw={bustDraw("leva", { helmet: false, face: { look: 0.1, lookY: 0.8, brow: 0.5, sad: 0.25, smile: 0.25, eyeLight: 0.9, blink: blink4(t, 2) } }, RIM_WARM)} pos={[0.2, 1.48, 0.45]} heightM={1.0} cw={900} ch={1100} tint="#e8dcd8" /> : <>
      <Card draw={refDraw("leva", { t, helmet: false, face: { look: 0.7, lookY: 0.4, brow: 0.6, sad: 0.3, smile: sh === 3 ? 0.3 : 0, blink: blink4(t, 1) }, pose: add({ ...SIT, shF: -0.8, elF: -1.3, shB: -0.7, elB: -1.3 }, idle(t, 5, 0.6)) }, RIM_COOL)} pos={[0.2, 0.95, 0.45]} heightM={2.3} tint="#c8cce6" />
      <Card draw={refDraw("grom", { t, face: { mouth: mouth4(t, LN4.G32), smile: 0.6, look: -0.7, brow: 0.3, blink: blink4(t, 3) }, pose: add({ ...SIT, shF: -0.4 - give * 0.5, elF: -0.9 - give * 0.3, lean: 0.06 }, idle(t, 2, 0.6)) }, RIM_WARM)} pos={[1.1, 0.95, 0.35]} heightM={2.55} tint="#d8d0e0" />
    </>}
    {grade({ t, focus: sh === 2 ? 1.3 : sh === 3 ? 5.3 : 3.0, coc: sh === 3 ? 7 : 11, bloom: 0.85, vignette: 0.4 })}
  </>;
};

// ============ УТРО: капсулы, Жнецы, Шило ============
const PODS: [number, number, number][] = [[-9, 0, 20], [4, 0, 26], [12, 0, 16]];
const reaperRise = (t: number, i: number) => smoother((t - (EV4.pods[i] + EV4.podLand + 0.35)) / 1.2);
const ReaperSquad: React.FC<{ t: number; except?: number }> = ({ t, except = -1 }) => <>{PODS.map((p, i) => {
  if (i === except) return null;
  const land = EV4.pods[i] + EV4.podLand, fall = c01((t - EV4.pods[i]) / EV4.podLand), open = smoother((t - land - 0.1) / 0.6), r = reaperRise(t, i);
  const y = t < land ? 120 * (1 - fall) * (1 - fall) : 0;
  return <group key={i}>
    {t < land + 2.5 ? <Pod p={[p[0], y, p[2]]} open={open} glow={t < land ? 0.35 : 0.15} /> : null}
    {t < land && t > EV4.pods[i] ? <Beam from={[p[0], y + 30, p[2]]} to={[p[0], y + 1, p[2]]} r0={0.2} r1={1.6} color="#ff8a4a" opacity={0.35} /> : null}
    <FallBurst t={t} t0={land} p0={[p[0], 0.3, p[2]]} n={140} up={6} spread={8} life={2} seed={20 + i} color="#6a5040" pt={0.16} />
    {t > land ? <Mech v="reaper" p={[p[0], -2.6 * (1 - r), p[2]]} ry={Math.PI + (i - 1) * 0.3} pose={{ lean: 0.6 * (1 - r) + 0.12, hx: 0.3 * (1 - r), lA: { h: 1.2 * (1 - r), k: 2 * (1 - r) }, lB: { h: 1.0 * (1 - r), k: 1.8 * (1 - r) }, aA: { x: 0.3, z: 0.25, e: 0.6 }, aB: { x: 0.2, z: 0.2, e: 0.5 } }} eye={r} /> : null}
  </group>; })}</>;
export const Morning4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < 31.6 ? 0 : t < 33.6 ? 1 : 2;
  if (sh === 1) {
    shot(cam, t, 31.6, 33.6, { pos: [1.3, 1.55, 5.0], look: [0.35, 1.45, 0], fov: 42 }, { pos: [1.2, 1.55, 4.5], look: [0.35, 1.47, 0], fov: 41 });
    const on = smoother((t - EV4.shiloWake) / 0.25), turn = c01((t - EV4.keyTurn) / 0.3);
    return <>
      <color attach="background" args={["#0d0a0c"]} /><fog attach="fog" args={["#1a1418", 3, 14]} />
      <ambientLight color="#6a5a70" intensity={0.7} /><pointLight position={[1.5, 3, 2.5]} color="#ffb35a" intensity={16} distance={8} decay={2} /><directionalLight position={[3, 3, 6]} color="#ffd8b0" intensity={0.9} />
      <mesh position={[0, 2, -2.5]}><planeGeometry args={[9, 6]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} metalness={0.4} /></mesh>
      {[-2.5, -1, 0.5, 2].map((x) => <mesh key={x} position={[x, 2, -2.4]}><boxGeometry args={[0.12, 6, 0.1]} /><meshStandardMaterial color="#2a1e18" metalness={0.5} /></mesh>)}
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[9, 8]} /><meshStandardMaterial color="#2a221e" /></mesh>
      <Shilo p={[0, 0, 0]} eyes={on} spin={on * t * 14} drillGlow={turn * 0.4} />
      <Card draw={refDraw("leva", { t, helmet: true, face: { lampOn: true, look: -0.6, lookY: -0.3, brow: 0.7, smile: on * 0.5, eyeLight: on, blink: blink4(t, 4) }, pose: add({ ...NEUTRAL, shF: -2.0, elF: -0.9 - turn * 0.4, lean: 0.05 }, idle(t, 1)) }, RIM_WARM)} pos={[0.8, 0, 0.95]} heightM={2.3} tint="#f0e0d6" />
      <FallBurst t={t} t0={EV4.shiloWake} p0={[0, 3.5, 0]} n={80} up={0} spread={3} life={2} seed={6} color="#cbb49a" pt={0.03} />
      {grade({ t, focus: 2.9, coc: 9, bloom: 1.0 })}
      {flashPlane(cam, (1 - c01((t - EV4.shiloWake) / 0.25)) * c01((t - (EV4.shiloWake - 0.05)) / 0.05) * 0.6, "#b8ffd0")}
    </>;
  }
  if (sh === 0) shot(cam, t, 29.0, 31.6, { pos: [2, 1.5, 44], look: [2, 9, 10], fov: 52 }, { pos: [2, 1.5, 41], look: [2, 7.5, 12], fov: 50 }, t > 30.3 ? 0.02 * (1 - c01((t - 31.0) / 0.6)) : 0);
  else shot(cam, t, 33.6, 35.2, { pos: [5.5, 1.0, 12.5], look: [1.5, 2.0, 6], fov: 46 }, { pos: [5.0, 1.0, 11.6], look: [1.0, 2.2, 5], fov: 45 });
  const hop = Math.abs(Math.sin(t * 7)) * 0.35;
  return <>
    <Sky4 pal={PAL_DAWN} /><Light pal={PAL_DAWN} fog="#c8a8a8" near={40} far={320} />
    <Field t={t} tint="#e0c0b0" mountain="#8a7aa0" />
    <Ark p={[10, 70, -120]} s={1.1} t={t} hatch={1} />
    <ReaperSquad t={t} />
    {sh === 2 ? <Shilo p={[3.6 - (t - 33.6) * 1.6, hop, 7.2 - (t - 33.6) * 1.2]} ry={-0.6} eyes={1} spin={t * 14} tilt={0.15} /> : null}
    <Dust t={t} center={[2, 3, 14]} size={[24, 8, 16]} n={260} pt={0.05} color="#ffd8b0" />
    {grade({ t, focus: sh === 0 ? 20 : 6, coc: 5, bloom: 0.8, sat: 1.05, vignette: 0.3 })}
  </>;
};

// ============ КУВАЛДА ============
export const Kuvalda4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < 36.6 ? 0 : t < 37.6 ? 1 : 2;
  const fallK = smoother((t - EV4.ram) / 0.45), up = smoother((t - (EV4.paint + 0.2)) / 0.8);
  const kneel: MechPose = { y: -1.3 * fallK * (1 - up), lean: 0.45 * fallK * (1 - up), lA: { h: 1.4 * fallK * (1 - up), k: 2.3 * fallK * (1 - up) }, lB: { h: 0.3, k: 1.6 * fallK * (1 - up) }, hx: 0.3 * fallK * (1 - up) };
  const grab = smoother((t - EV4.grab) / 0.4);
  const pose: MechPose = { ...kneel, aA: { x: 0.4 + grab * 0.9 * (1 - fallK), z: 0.2, e: 0.6 }, aB: { x: 0.3, z: 0.2, e: 0.5 } };
  const isK = t > EV4.eyeOrange;
  if (sh === 0) shot(cam, t, 35.2, 36.6, { pos: [7.5, 1.4, 21], look: [0.5, 3.2, 14], fov: 46 }, { pos: [7.0, 1.4, 20.2], look: [0.5, 3.0, 14], fov: 45 }, t > EV4.ram ? 0.03 * (1 - c01((t - EV4.ram - 0.2) / 0.5)) : 0);
  else if (sh === 1) shot(cam, t, 36.6, 37.6, { pos: [2.2, 2.2, 19.5], look: [0, 3.5, 14], fov: 42 }, { pos: [2.0, 2.4, 19], look: [0, 3.6, 14], fov: 42 });
  else shot(cam, t, 37.6, 40.4, { pos: [3.2, 1.1, 22.5], look: [0, 4.4, 14], fov: 46 }, { pos: [2.6, 1.1, 21.2], look: [0, 4.7, 14], fov: 45 });
  const shX = 3.5 - c01((t - 35.3) / 0.6) * 2.8, gJump = smoother((t - EV4.gromIn) / 0.7);
  return <>
    <Sky4 pal={PAL_DAWN} /><Light pal={PAL_DAWN} fog="#c8a8a8" near={40} far={320} />
    <Field t={t} tint="#e0c0b0" mountain="#8a7aa0" />
    <Ark p={[10, 70, -120]} s={1.1} t={t} />
    <Mech v={isK ? "kuvalda" : "reaper"} p={[0, 0, 14]} ry={0.25} pose={pose} grin={smoother((t - EV4.paint) / 0.6)} eye={isK ? 1 : 1 - c01((t - EV4.gromIn) / 0.3) * 0.8} />
    {sh < 2 ? <Shilo p={[shX, Math.abs(Math.sin(t * 8)) * 0.3, 16.2]} ry={-1.2} eyes={1} spin={t * 14} tilt={0.3} /> : null}
    {sh < 2 && t < EV4.gromIn + 0.7 ? <Card draw={refDraw("grom", { t, wind: 0.5, face: { mouth: 0.4, smile: 0.9, brow: 0.6, look: -0.4, lookY: -0.6, blink: 0 }, pose: gJump > 0 ? { ...NEUTRAL, shF: -2.4, elF: -0.4, shB: -2.2, hipF: -1.0, kneeF: 1.4 } : add(NEUTRAL, run(t * 11, 0.8)) }, RIM_WARM)} pos={[1.6 - gJump * 1.4, gJump * 3.4 - Math.max(0, gJump - 0.9) * 0, 16.0 - gJump * 1.3]} heightM={2.55} tint="#fff0e0" /> : null}
    <FallBurst t={t} t0={EV4.ram} p0={[0.5, 1.2, 15]} n={90} up={4} spread={5} life={1.4} seed={31} color="#ffb070" pt={0.06} />
    <FallBurst t={t} t0={EV4.ram + 0.4} p0={[0, 0.2, 14]} n={120} up={3} spread={7} life={1.8} seed={32} color="#6a5040" pt={0.14} />
    <ReaperSquad t={t} except={1} />
    <Dust t={t} center={[0, 3, 14]} size={[14, 6, 10]} n={200} pt={0.05} color="#ffd8b0" />
    {grade({ t, focus: sh === 2 ? 8.5 : 7, coc: 6, bloom: 0.8, sat: 1.05 })}
  </>;
};

// ============ УДАР ПАЛАЧА ============
export const Strike4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < 41.35 ? 0 : 1;
  const land = smoother((t - EV4.palachLand) / 0.35), swing = smoother((t - EV4.swing) / 0.4);
  const step = smoother((t - 40.7) / 0.55);
  const shake = t > EV4.pierce ? 0.06 * (1 - c01((t - EV4.pierce) / 1.2)) : t > EV4.palachLand + 0.3 ? 0.03 * (1 - c01((t - EV4.palachLand - 0.3) / 0.6)) : 0;
  if (sh === 0) shot(cam, t, 40.4, 41.35, { pos: [-9, 1.3, 32], look: [0, 7, 12], fov: 50 }, { pos: [-8.5, 1.3, 31], look: [0, 7.5, 12], fov: 50 }, shake);
  else shot(cam, t, 41.35, 43.0, { pos: [3.6, 3.2, 21.5], look: [1.2, 4.0, 15.5], fov: 40 }, { pos: [3.3, 3.3, 20.8], look: [1.2, 4.1, 15.5], fov: 39 }, shake);
  const red = c01((t - EV4.pierce) / 0.05) * (1 - c01((t - EV4.pierce - 0.05) / 0.35));
  return <>
    <Sky4 pal={PAL_DAWN} /><Light pal={PAL_DAWN} fog="#c8a8a8" near={40} far={320} />
    <Field t={t} tint="#e0c0b0" mountain="#8a7aa0" />
    <Ark p={[10, 70, -120]} s={1.1} t={t} />
    <Mech v="palach" p={[-1.5, 40 * (1 - land) * (1 - land), 8]} ry={0.15} s={1.9} pose={{ lean: 0.1 + 0.15 * swing, twist: 0.5 - swing * 1.1, aA: { x: 1.9 - swing * 2.6, z: 0.4, e: 0.3 + swing * 0.5 }, aB: { x: 0.2, z: 0.2 }, lA: { h: 0.3 * (1 - land) }, lB: { h: -0.2 } }} />
    <Mech v="kuvalda" p={[-1.2 + step * 2.4, 0, 14.5 - step * 0.3]} ry={-0.6} pose={{ lean: 0.1, aA: { x: 0.9, z: 0.4, e: 0.8 }, aB: { x: 0.9, z: 0.3, e: 0.7 }, lA: { h: Math.sin(step * Math.PI) * 0.6 }, lB: { h: -Math.sin(step * Math.PI) * 0.4 } }} wound={c01((t - EV4.pierce) / 0.1)} eye={t > EV4.pierce ? 0.6 + Math.sin(t * 40) * 0.4 : 1} />
    <Shilo p={[3.0, 0, 16.4]} ry={-0.8} eyes={1} spin={t * 10} />
    <FallBurst t={t} t0={EV4.palachLand + 0.05} p0={[-1.5, 0.3, 8]} n={200} up={5} spread={14} life={2.2} seed={41} color="#6a5040" pt={0.16} />
    <FallBurst t={t} t0={EV4.pierce} p0={[1.2, 4.0, 15]} n={160} up={5} spread={4} life={1.2} seed={42} color="#ffc070" pt={0.05} />
    <Dust t={t} center={[0, 4, 12]} size={[16, 8, 12]} n={220} pt={0.05} color="#ffd8b0" />
    {grade({ t, focus: sh === 0 ? 20 : 6.5, coc: 6, bloom: 0.9, sat: 1.05 })}
    {flashPlane(cam, red * 0.55, "#ff2a1a")}
  </>;
};

// ============ «Я НЕ МОГУ» ============
export const Broken4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const power = 1 - smoother((t - 44.0) / 2.5) * 0.85;
  if (t < 46.0) {
    shot(cam, t, 43.0, 46.0, { pos: [0, 1.62, 1.35], look: [0, 1.58, 0], fov: 36 }, { pos: [0, 1.62, 1.15], look: [0, 1.6, 0], fov: 35 }, 0.004);
    const base = bustDraw("leva", { helmet: true, face: { lampOn: true, mouth: mouth4(t, LN4.L34) * 0.8, sad: 1, brow: 1, look: 0, lookY: 0.5, headTilt: Math.sin(t * 30) * 0.008, blink: blink4(t, 4) } }, RIM_COOL);
    return <>
      <color attach="background" args={["#060a0a"]} />
      <Cockpit t={t} tone="#1a2a28" light="#7cf0a8" power={power} shake={0.4} />
      <Card draw={withTears(base, 1, t)} pos={[0, 1.08, 0]} heightM={1.0} cw={900} ch={1100} tint="#c8e8dc" />
      {grade({ t, focus: 1.35, coc: 12, bloom: 0.9, sat: 0.9, vignette: 0.5 })}
    </>;
  }
  shot(cam, t, 46.0, 48.5, { pos: [4.2, 0.6, 23.5], look: [2.4, 4.0, 14], fov: 50 }, { pos: [4.0, 0.6, 22.8], look: [2.2, 4.4, 14], fov: 50 });
  const raise = smoother((t - 46.0) / 2.4);
  return <>
    <Sky4 pal={PAL_DAWN} /><Light pal={PAL_DAWN} k={0.8} fog="#a88890" near={30} far={300} />
    <Field t={t} tint="#c8a8a0" mountain="#7a6a90" />
    <Mech v="palach" p={[-1.5, 0, 8]} ry={0.3} s={1.9} pose={{ twist: -0.3 + raise * 0.6, aA: { x: 0.2 + raise * 2.0, z: 0.4, e: 0.6 }, aB: { x: 0.2 } }} />
    <Mech v="kuvalda" p={[1.2, -1.0, 14.2]} ry={-0.6} pose={{ lean: 0.4, hx: 0.5, lA: { h: 1.3, k: 2.2 }, lB: { h: 0.3, k: 1.5 }, aA: { x: 0.3, e: 0.4 }, aB: { x: 0.2 } }} wound={1} eye={0.4 + Math.sin(t * 30) * 0.2} />
    <Shilo p={[3.0, -0.25, 16.4]} ry={-0.5} eyes={power} spin={t * 3 * power} tilt={0.25} />
    <Dust t={t} center={[1, 3, 14]} size={[12, 6, 10]} n={200} pt={0.05} color="#e8c8b0" />
    {grade({ t, focus: 9, coc: 6, bloom: 0.8, sat: 0.85, vignette: 0.45 })}
  </>;
};

// ============ РЕЧЬ ГРОМА ============
export const Speech4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < 51.45 ? 0 : t < 52.4 ? 1 : t < 54.85 ? 0 : t < 60.5 ? 2 : 3;
  if (sh === 1 || sh === 3) {
    const t0 = sh === 1 ? 51.45 : 60.5, t1 = sh === 1 ? 52.4 : 62.3;
    shot(cam, t, t0, t1, { pos: [0, 1.62, 1.3], look: [0, 1.6, 0], fov: 36 }, { pos: [0, 1.62, sh === 3 ? 1.0 : 1.2], look: [0, 1.61, 0], fov: 35 });
    const det = sh === 3 ? smoother((t - 60.6) / 1.0) : 0, turn = sh === 3 ? c01((t - EV4.turnKey) / 0.2) : 0;
    const base = bustDraw("leva", { helmet: true, face: { lampOn: true, sad: 0.8 - det * 0.8, brow: 1 - det * 0.3, look: 0, lookY: sh === 1 ? -0.5 : 0, eyeLight: det, smile: 0, blink: blink4(t, 4), mouth: 0 } }, RIM_COOL);
    return <>
      <color attach="background" args={["#060a0a"]} />
      <Cockpit t={t} tone="#1a2a28" light="#7cf0a8" power={0.15 + det * 0.85} />
      <Card draw={withTears(base, 1 - det * 0.8, t)} pos={[0, 1.08, 0]} heightM={1.0} cw={900} ch={1100} tint={det > 0.5 ? "#e0fff0" : "#c8e8dc"} />
      {grade({ t, focus: 1.3, coc: 12, bloom: 0.9 + det * 0.4, sat: 0.95, vignette: 0.45 })}
      {flashPlane(cam, turn * 0.85, "#c8ffe0")}
    </>;
  }
  const warm = sh === 2;
  const t0 = sh === 0 ? (t < 51.45 ? 48.5 : 52.4) : 54.85, t1 = sh === 0 ? (t < 51.45 ? 51.45 : 54.85) : 60.5;
  shot(cam, t, t0, t1, { pos: [0, 1.72, warm ? 1.5 : 1.35], look: [0, 1.7, 0], fov: 36 }, { pos: [0, 1.72, warm ? 1.2 : 1.15], look: [0, 1.71, 0], fov: 34 }, warm ? 0.002 : 0.006);
  const line = warm ? LN4.G35 : LN4.G34, e = env4(t);
  const face = warm ? { mouth: mouth4(t, line), smile: 0.65, brow: 0.2, sad: 0.25, look: 0, lookY: 0.1, eyeLight: 0.6, blink: blink4(t, 5) }
    : { mouth: mouth4(t, line), smile: 0, brow: 1, sad: 0, look: 0, eyeLight: 0.3, blink: blink4(t, 5), headTilt: Math.sin(t * 6) * e * 0.04 };
  return <>
    <color attach="background" args={["#0e0606"]} />
    <Cockpit t={t} tone="#3a1a12" light="#ff9a3c" power={0.5} shake={warm ? 0.1 : 0.5} crack={1} sparks={warm ? 0.3 : 1} />
    <Card draw={withBlood(bustDraw("grom", { face }, RIM_WARM), 1)} pos={[0, 1.15, 0]} heightM={1.1} cw={900} ch={1100} tint={warm ? "#ffe6d0" : "#ffd8c0"} />
    {grade({ t, focus: 1.3, coc: 12, bloom: 0.9, sat: 1.05, vignette: 0.45 })}
  </>;
};
void talkGesture;

// ============ ТАРАН ============
export const Combine4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < EV4.dock ? 0 : t < EV4.charge ? 1 : t < EV4.hit ? 2 : t < EV4.arkLeave ? 3 : 4;
  const KP: [number, number, number] = [1.2, 0, 14.2];
  const jump = smoother((t - EV4.jump) / (EV4.dock - EV4.jump));
  const docked = t >= EV4.dock;
  const drillLen = smoother((t - EV4.drillOn) / 0.6) * 3.8, jaw = smoother((t - (EV4.dock + 0.1)) / 0.5);
  const charge = smoother((t - EV4.charge) / (EV4.hit - EV4.charge));
  const tz = KP[2] - charge * 4.2, tx = KP[0] - charge * 2.4;
  const boom = c01((t - EV4.explode) / 0.08) * (1 - c01((t - EV4.explode - 0.1) / 0.6));
  const fallP = smoother((t - EV4.explode) / 1.6);
  const shake = sh === 2 ? 0.02 : sh === 3 ? 0.08 * (1 - c01((t - EV4.hit) / 0.8)) : sh === 1 ? 0.03 * (1 - c01((t - EV4.dock) / 0.5)) : 0;
  if (sh === 0) shot(cam, t, 62.3, EV4.dock, { pos: [7, 1.2, 25], look: [2.0, 3.6, 15], fov: 48 }, { pos: [6.6, 1.2, 24], look: [1.6, 4.4, 14.5], fov: 47 });
  else if (sh === 1) shot(cam, t, EV4.dock, EV4.charge, { pos: [3.2, 1.0, 21.5], look: [1.2, 5.0, 14.2], fov: 46 }, { pos: [2.7, 1.0, 20.2], look: [1.2, 5.4, 14.2], fov: 45 }, shake);
  else if (sh === 2) shot(cam, t, EV4.charge, EV4.hit, { pos: [13, 2.6, 15], look: [0, 5, 12.5], fov: 46 }, { pos: [11.5, 2.8, 12.5], look: [-0.8, 5.5, 10.5], fov: 44 }, shake);
  else if (sh === 3) shot(cam, t, EV4.hit, EV4.arkLeave, { pos: [9, 3, 18], look: [-1, 7, 9], fov: 50 }, { pos: [9.5, 3, 19], look: [-1, 7, 9], fov: 51 }, shake);
  else shot(cam, t, EV4.arkLeave, 68.5, { pos: [6, 1.2, 30], look: [-1, 14, -20], fov: 52 }, { pos: [6, 1.2, 31], look: [-1, 18, -30], fov: 52 });
  const arkY = 70 + smoother((t - EV4.arkLeave) / 2) * 60;
  const pose: MechPose = sh >= 2 ? { lean: 0.25 + charge * 0.2, aA: { x: 1.5, z: 0.15, e: 0.05 }, aB: { x: -0.4, z: 0.3, e: 0.5 }, lA: { h: 0.6 * Math.sin(charge * 9), k: 0.5 }, lB: { h: -0.6 * Math.sin(charge * 9), k: 0.5 } }
    : { lean: 0.05, aA: { x: 0.25, z: 0.4 + jaw * 1.0, e: 0.15 }, aB: { x: 0.3, z: 0.4, e: 0.6 }, lA: { h: 0.2 }, lB: { h: -0.2 } };
  const headY = KP[1] + 4.6;
  return <>
    <Sky4 pal={PAL_DAY} /><Light pal={PAL_DAY} fog="#c8d0e0" near={40} far={320} />
    <Field t={t} tint="#ffffff" />
    <Ark p={[10, arkY, -120]} s={1.1} t={t} />
    <Mech v="palach" p={[-1.2, -fallP * 3, 8]} ry={0.3 + fallP * 0.4} s={1.9} pose={{ lean: -fallP * 0.5, aA: { x: 1.2 - fallP, z: 0.4, e: 0.6 }, aB: { x: 0.3 } }} eye={1 - fallP} wound={c01((t - EV4.hit) / 0.1)} />
    <group>
      <Mech v="kuvalda" p={[tx, 0, tz]} ry={sh >= 2 ? -2.4 : -0.6} pose={pose} headless={docked} jaw={jaw} wound={1} drillA={docked ? { spin: t * 22, glow: 0.3 + charge * 0.7, len: drillLen } : undefined} eye={1} />
      {docked ? <group position={[tx, 0, tz]} rotation={[0, sh >= 2 ? -2.4 : -0.6, 0]}><Shilo p={[0, headY - 1.35 + 0.35 * (pose.lean ?? 0), 0.25]} s={0.75} eyes={1} spin={t * 18} legs={0} drillGlow={0.5} /></group>
        : <Shilo p={[3.0 + (KP[0] - 3.0) * jump, jump * (headY - 1.0) + Math.sin(jump * Math.PI) * 3.5, 16.4 + (KP[2] + 0.25 - 16.4) * jump]} ry={-0.6} s={1 - jump * 0.25} eyes={1} spin={t * 20} tilt={-jump * 0.6} drillGlow={0.6} />}
    </group>
    {docked ? <Haze pos={[KP[0], headY, KP[2] + 0.5]} size={[6, 4]} color="#ffffff" opacity={0.6 * (1 - c01((t - EV4.dock) / 0.8))} /> : null}
    <FallBurst t={t} t0={EV4.dock} p0={[KP[0], headY, KP[2]]} n={120} up={3} spread={3} life={1.2} seed={51} color="#ffe0a0" pt={0.05} />
    <FallBurst t={t} t0={EV4.hit} p0={[-1, 7, 9.5]} n={260} up={8} spread={10} life={2.4} seed={52} color="#ffb060" pt={0.09} />
    <FallBurst t={t} t0={EV4.explode} p0={[-1, 6, 8.5]} n={220} up={6} spread={14} life={2.6} seed={53} color="#5a4a40" pt={0.18} />
    {t > EV4.explode ? <><pointLight position={[-1, 7, 10]} color="#ffb060" intensity={(1 - c01((t - EV4.explode) / 2)) * 400} distance={40} decay={2} />
      <Haze pos={[-1, 7, 9]} size={[18, 18]} color="#ffb060" opacity={0.8 * (1 - c01((t - EV4.explode) / 2.2))} /></> : null}
    <Dust t={t} center={[0, 3, 12]} size={[16, 8, 12]} n={240} pt={0.05} color="#fff0d0" />
    {grade({ t, focus: sh === 4 ? 25 : sh === 2 ? 11 : 8, coc: 5, bloom: 0.9 + charge * 0.4, bloomThr: 0.85, sat: 1.12, lift: [0.05, 0.05, 0.06], gain: [1.06, 1.03, 1.0], vignette: 0.28 })}
    {flashPlane(cam, boom + (1 - c01((t - EV4.dock) / 0.2)) * c01((t - EV4.dock + 0.02) / 0.02) * 0.8 + (t < 62.5 ? 1 - c01((t - 62.3) / 0.2) : 0) * 0.85, t < 62.6 ? "#c8ffe0" : "#ffffff")}
  </>;
};

// ============ ПОСЛЕ БОЯ: закат, прощание ============
export const KNEEL: MechPose = { y: -1.25, lean: 0.4, hx: 0.6, lA: { h: 1.5, k: 2.35 }, lB: { h: 0.35, k: 1.7 }, aA: { x: 0.15, z: 0.1, e: 0.2 }, aB: { x: 0.35, z: 0.2, e: 0.3 } };
const DuskSet: React.FC<{ t: number }> = ({ t }) => <>
  <Sky4 pal={PAL_DUSK} /><Light pal={PAL_DUSK} fog="#c88870" near={30} far={300} />
  <Field t={t} tint="#e0a888" krot={false} />
  <group position={[-1.6, 0, -2.2]} rotation={[0, 0.7, 0]}>
    <Mech v="kuvalda" p={[0, 0, 0]} pose={KNEEL} headless jaw={0} wound={1} eye={0} drillA={{ spin: 0, len: 3.6 }} />
    <Shilo p={[0, 4.6 - 1.35 - 1.25 + 0.15, 0.6]} s={0.75} eyes={0.25} legs={0} />
  </group>
  <Dust t={t} center={[0.4, 1, 1]} size={[5, 2, 4]} n={120} pt={0.012} color="#ffd8a0" />
</>;
export const After4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < 73.0 ? 0 : t < 76.5 ? 1 : t < 81.7 ? 2 : 3;
  if (sh === 0) {
    shot(cam, t, 68.5, 73.0, { pos: [0, 1.72, 1.35], look: [0, 1.7, 0], fov: 36 }, { pos: [0, 1.72, 1.15], look: [0, 1.71, 0], fov: 35 });
    return <>
      <color attach="background" args={["#120806"]} />
      <Cockpit t={t} tone="#3a1a12" light="#ffb070" power={0.3} crack={1} sparks={0.2} />
      <Card draw={withBlood(bustDraw("grom", { face: { mouth: mouth4(t, LN4.G37), smile: 0.8, brow: 0.1, sad: 0.3, eyeLight: 0.5, blink: Math.max(0.35, blink4(t, 2)) } }, RIM_WARM), 1)} pos={[0, 1.15, 0]} heightM={1.1} cw={900} ch={1100} tint="#ffe0c8" />
      {grade({ t, focus: 1.3, coc: 12, bloom: 0.9, sat: 1.0, vignette: 0.45 })}
    </>;
  }
  if (sh === 1) shot(cam, t, 73.0, 76.5, { pos: [3.6, 1.2, 7.2], look: [0.4, 1.2, 0.8], fov: 44 }, { pos: [3.3, 1.2, 6.6], look: [0.4, 1.25, 0.8], fov: 43 });
  else if (sh === 2) shot(cam, t, 76.5, 81.7, { pos: [0.42, 1.08, 2.0], look: [0.3, 1.18, 0.75], fov: 35 }, { pos: [0.41, 1.08, 1.8], look: [0.3, 1.19, 0.75], fov: 34 });
  else shot(cam, t, 81.7, 83.4, { pos: [GOG[0] + 0.6, 0.45, GOG[2] + 1.5], look: [GOG[0], 0.18, GOG[2]], fov: 36 }, { pos: [GOG[0] + 0.55, 0.42, GOG[2] + 1.35], look: [GOG[0], 0.16, GOG[2]], fov: 35 });
  const arrive = smoother((t - 73.0) / 1.3), close = smoother((t - 80.6) / 2.2);
  const gSit = add({ ...SIT, shF: 0.25, elF: -0.4, shB: -0.4, elB: -1.4, lean: -0.08 }, idle(t, 2, 0.3));
  const gFace = { mouth: mouth4(t, LN4.G38, 0.7), smile: 0.6, brow: 0.1, sad: 0.3, look: 0.1, lookY: -0.7, eyeLight: 0.7, blink: Math.max(close, blink4(t, 3) * (1 - close)) };
  const lP = t < 74.3 ? add(NEUTRAL, run(t * 10, 0.8)) : add({ ...NEUTRAL, hipF: -1.2, kneeF: 2.0, hipB: 0.6, kneeB: 1.8, lean: 0.25, shF: -1.0, elF: -0.8 }, tremble(t, 0.6));
  const drop = smoother((t - EV4.handDrop) / 0.35), gfall = smoother((t - EV4.gogglesFall) / 0.3);
  return <>
    <DuskSet t={t} />
    <Goggles3D p={[GOG[0], sh === 3 ? 0.02 + (1 - gfall) * 0.45 : 0.02, GOG[2]]} ry={0.4} tilt={sh === 3 ? (1 - gfall) * 0.8 : 0} glow={0.6} />
    {sh === 3 ? <NearGrass c={GOG} t={t} n={70} r={0.7} tint="#8aa046" /> : null}
    {sh === 1 ? <>
      <Card draw={refDraw("grom", { t, face: { ...gFace, blink: blink4(t, 3), lookY: 0.2, look: 0.6 }, pose: gSit }, RIM_WARM)} pos={[0.2, -0.05, 0.75]} heightM={2.55} tint="#ffd8c0" />
      <Card draw={refDraw("leva", { t, helmet: true, face: { lampOn: false, mouth: mouth4(t, LN4.L36), brow: 1, sad: 0.8, look: -0.7, blink: blink4(t, 4) }, pose: lP }, RIM_WARM)} pos={[3.2 - arrive * 2.1, 0, 1.6 - arrive * 0.3]} heightM={2.3} tint="#ffe0cc" />
    </> : null}
    {sh === 2 ? <Card draw={withBlood(bustDraw("grom", { face: gFace }, RIM_WARM), 1)} pos={[0.3, 0.62, 0.75]} heightM={1.1} cw={900} ch={1100} tint="#ffd8c0" /> : null}
    {sh === 3 ? <Card draw={refDraw("grom", { t, face: { blink: 1, smile: 0.5 }, pose: { ...gSit, shF: 0.25 - drop * 0.1, elF: -0.4 + drop * 0.4 } }, RIM_WARM)} pos={[0.2, -0.05, 0.75]} heightM={2.55} tint="#ffd0b8" /> : null}
    {grade({ t, focus: sh === 1 ? 6.4 : sh === 3 ? 0.95 : 1.3, coc: sh === 1 ? 8 : 13, bloom: 0.9, sat: 1.05, vignette: 0.4 })}
  </>;
};

// ============ «БРАТАН!!!» ============
export const Grief4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  if (t < 85.45) {
    shot(cam, t, 83.4, 85.45, { pos: [7, 1.1, 16], look: [0, 1.6, 0], fov: 40 }, { pos: [7.6, 1.1, 17.6], look: [0, 1.7, 0], fov: 40 });
    return <>
      <DuskSet t={t} />
      <Goggles3D p={GOG} ry={0.4} glow={0.6} />
      <Card draw={refDraw("grom", { t, face: { blink: 1, smile: 0.5 }, pose: add({ ...SIT, shF: 0.15, elF: 0, shB: -0.4, elB: -1.4, lean: -0.08 }, {}) }, RIM_WARM)} pos={[0.2, -0.05, 0.75]} heightM={2.55} tint="#ffd0b8" />
      <Card draw={refDraw("leva", { t, helmet: true, face: { lampOn: false, mouth: mouth4(t, LN4.L37, 0.6), brow: 1, sad: 1, look: -0.8, blink: 0 }, pose: { ...NEUTRAL, hipF: -1.2, kneeF: 2.0, hipB: 0.6, kneeB: 1.8, lean: 0.3, shF: -1.1, elF: -0.6 } }, RIM_WARM)} pos={[1.1, 0, 1.25]} heightM={2.3} tint="#ffe0cc" />
      {grade({ t, focus: 17, coc: 5, bloom: 0.9, vignette: 0.45 })}
    </>;
  }
  shot(cam, t, 85.45, 87.6, { pos: [1.15, 1.0, 2.6], look: [1.1, 1.0, 1.25], fov: 36 }, { pos: [1.15, 1.0, 2.45], look: [1.1, 1.0, 1.25], fov: 35 }, 0.006);
  return <>
    <DuskSet t={t} />
    <Card draw={withTears(bustDraw("leva", { helmet: false, face: { mouth: Math.max(0.5, mouth4(t, LN4.L37)), brow: 1, sad: 1, look: -0.4, lookY: 0.3, blink: 0, headTilt: -0.08 } }, RIM_WARM), 1, t)} pos={[1.1, 0.45, 1.25]} heightM={1.0} cw={900} ch={1100} tint="#ffe0cc" />
    {grade({ t, focus: 1.35, coc: 13, bloom: 0.9, vignette: 0.5 })}
  </>;
};

// ============ ФИНАЛ ============
const Fleet: React.FC<{ t: number; k: number }> = ({ t, k }) => <>{[[-60, 60, -200, 0.5], [20, 80, -240, 0.7], [90, 55, -210, 0.45], [-120, 45, -260, 0.4], [140, 70, -280, 0.55], [-20, 50, -170, 0.35], [60, 40, -150, 0.3]].map(([x, y, z, s], i) =>
  <Ark key={i} p={[x, y + (1 - k) * 60 + Math.sin(t * 0.3 + i) * 2, z]} s={s} t={t} lights={k} />)}</>;
export const Final4: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const sh = t < 91.6 ? 0 : t < 92.3 ? 1 : t < 94.6 ? 2 : 1;
  if (sh === 0) {
    shot(cam, t, 87.6, 91.6, { pos: [1.15, 1.02, 2.5], look: [1.1, 1.05, 1.25], fov: 36 }, { pos: [1.15, 1.02, 2.2], look: [1.1, 1.06, 1.25], fov: 34 });
    const wear = smoother((t - EV4.wear[0]) / (EV4.wear[1] - EV4.wear[0])), det = smoother((t - 89.0) / 1.5);
    const base = bustDraw("leva", { helmet: false, face: { mouth: mouth4(t, LN4.L38, 0.7), brow: 0.8 - det * 0.2, sad: 0.6 - det * 0.6, smile: det * 0.15, look: 0, lookY: -0.3 * det, eyeLight: 0.4 + det * 0.6, blink: blink4(t, 7) } }, RIM_WARM);
    return <>
      <DuskSet t={t} />
      <Card draw={withGoggles(withTears(base, 0.5 * (1 - det), t), wear)} pos={[1.1, 0.48, 1.25]} heightM={1.0} cw={900} ch={1100} tint="#ffe0cc" />
      {grade({ t, focus: 1.3, coc: 12, bloom: 0.9, vignette: 0.45 })}
    </>;
  }
  if (sh === 2) {
    shot(cam, t, 92.3, 94.6, { pos: [0.1, 2.72, 2.0], look: [0, 2.74, 0], fov: 34 }, { pos: [0.08, 2.72, 1.75], look: [0, 2.75, 0], fov: 32 });
    return <>
      <Bridge t={t} />
      <Card draw={vranDraw({ mode: "bust", t, crack: 1, eye: 0.8 + 0.2 * Math.sin(t * 3), tilt: -0.04 })} pos={[0, 1.9, 0]} heightM={1.3} cw={900} ch={1100} tint="#dfe2ee" />
      {grade({ t, focus: 1.5, coc: 12, bloom: 0.8, sat: 0.95, vignette: 0.5 })}
    </>;
  }
  shot(cam, t, 91.6, 98, { pos: [3.5, 0.9, 9], look: [0, 12, -60], fov: 54 }, { pos: [3.5, 0.9, 7.5], look: [0, 16, -60], fov: 54 });
  const k = smoother((t - EV4.ships) / 1.4);
  return <>
    <Sky4 pal={{ ...PAL_DUSK, top: "#1c1a3a", hor: "#c8603a" }} /><Light pal={PAL_DUSK} k={0.8} fog="#8a5a50" near={60} far={380} />
    <Field t={t} tint="#c08878" krot={false} />
    <group position={[-1.6, 0, -2.2]} rotation={[0, 0.7, 0]}><Mech v="kuvalda" p={[0, 0, 0]} pose={KNEEL} headless wound={1} eye={0} drillA={{ spin: 0, len: 3.6 }} /></group>
    <Card draw={refDraw("leva", { t, helmet: false, face: { lookY: -1, brow: 0.8, blink: 0 }, pose: add({ ...NEUTRAL, shB: 0.1 }, idle(t, 3)) }, RIM_WARM)} pos={[1.6, 0, 2.2]} heightM={2.3} tint="#e8b8a0" />
    <Fleet t={t} k={k} />
    {grade({ t, focus: 7, coc: 5, bloom: 0.9, sat: 1.0, vignette: 0.45 })}
  </>;
};
