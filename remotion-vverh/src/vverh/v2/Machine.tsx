// Глубокий зал с машиной «КРОТ-7». Хук (0–5.9 с) и находка + крючок (73.6–86.5 с).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, refDraw, bustDraw, RIM_WARM } from "../cards";
import { displace, Dust, FallBurst, Haze, Rock, rockColors, Shaft } from "../geo";
import { Post } from "../post";
import { drawPick } from "../toon";
import { clamp, track } from "../toon";
import { EV2, LN } from "../timeline2";
import { GRADE, keys3, Krot, mouth2, setCam, kick, blinkAt, Crate, RopeCoil } from "./common";

export const Chamber: React.FC = () => {
  const geos = useMemo(() => {
    const wall = new THREE.CylinderGeometry(7, 8, 14, 80, 40, true); wall.translate(0, 5, -1); displace(wall, 0.8, 0.45, 91); rockColors(wall, "#5a4436", "#211915", "#7a5f4c", 0.6);
    const floor = new THREE.PlaneGeometry(20, 20, 60, 60); floor.rotateX(-Math.PI / 2); displace(floor, 0.18, 0.7, 4); rockColors(floor, "#43332a", "#1c1411", "#62493a");
    const shell = new THREE.SphereGeometry(2.6, 40, 30); displace(shell, 0.35, 0.9, 17); rockColors(shell, "#5a4436", "#2a201b", "#7a5f4c", 0.8);
    return { wall, floor, shell };
  }, []);
  return <group>
    <Rock geo={geos.wall} side={THREE.BackSide} /><Rock geo={geos.floor} />
    <Crate p={[2.2, 0, -2.6]} s={0.55} ry={0.4} /><RopeCoil p={[1.6, 0, -0.2]} />
  </group>;
};
// порода, закрывающая голову машины (рассыпается при раскрытии)
export const Shell: React.FC<{ open: number }> = ({ open }) => {
  const g = useMemo(() => { const s = new THREE.SphereGeometry(1.5, 36, 26); displace(s, 0.3, 1.2, 17); rockColors(s, "#5c4638", "#2a201b", "#7a5f4c", 0.8); return s; }, []);
  if (open >= 1) return null;
  return <mesh geometry={g} position={[-0.75, 2.3, -2.9]} scale={1 - open * 0.25}><meshStandardMaterial vertexColors flatShading roughness={1} transparent opacity={1 - open} depthWrite={open < 0.5} /></mesh>;
};

export const KROT_P: [number, number, number] = [-1.7, 2.3, -4.0];

export const HookScene: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  // 0–1.5 макро по лезвию в луче; 1.5–3.35 панорама по ножам; 3.35–5.9 крупно лицо Лёвы
  const close = t >= 3.35;
  if (!close) setCam(cam, keys3(t, [[0, [0.9, 2.6, 0.4]], [1.5, [1.4, 2.4, 0.9]], [3.35, [2.6, 2.2, 2.2]]]), keys3(t, [[0, [-0.45, 2.7, -2.4]], [1.5, [-0.6, 2.4, -2.6]], [3.35, [-0.9, 2.2, -3.0]]]), track(t, [[0, 38], [3.35, 48]]), 0.04);
  else setCam(cam, keys3(t, [[3.35, [0.95, 1.45, 0.6]], [5.9, [0.8, 1.44, 0.3]]]), keys3(t, [[3.35, [0.3, 1.42, -1.2]], [5.9, [0.3, 1.43, -1.2]]]), 34, 0.0);
  const sweep = Math.sin(t * 0.9) * 0.6;
  return (
    <>
      <color attach="background" args={["#0d0a0e"]} />
      <fog attach="fog" args={["#1c1520", 3, 16]} />
      <ambientLight color="#5a4a70" intensity={0.28} />
      <Chamber />
      <Krot p={KROT_P} ry={-0.9} />
      {/* луч фонаря Лёвы */}
      <pointLight position={[0.0, 2.2, -1.5]} color="#ffd59a" intensity={18} distance={6} decay={2} />
      <pointLight position={[-0.5, 4.2, -1.0]} color="#9fe8dc" intensity={10} distance={7} decay={2} />
      <Shaft from={[0.3, 1.55, -1.1]} to={[-0.6 + sweep, 2.3, -2.9]} r0={0.05} r1={0.9} color="#ffe2b0" opacity={0.22} />
      <Dust t={t} center={[0, 1.8, -1.6]} size={[3, 2.5, 3]} n={200} pt={0.018} />
      {close ? <Card draw={bustDraw("leva", { helmet: true, face: { lampOn: true, eyeLight: 0.9, look: -0.6, lookY: -0.3, brow: 0.6, mouth: mouth2(t, LN.H00) * 0.7, blink: blinkAt(t, 1) } }, RIM_WARM)} pos={[0.3, 0.85, -1.2]} heightM={1.0} cw={900} ch={1100} billboard tint="#f0dccb" /> :
        <Card draw={refDraw("leva", { helmet: true, face: { lampOn: true, look: -1 }, pose: { shF: -0.6, elF: -0.4 }, frontProp: (g: CanvasRenderingContext2D, h: number[]) => drawPick(g, h, 0.3, 0.1) })} pos={[0.3, 0, -1.1]} heightM={2.2} tint="#cbb8b0" />}
      <Post p={{ ...GRADE, focus: close ? 1.85 : track(t, [[0, 3.2], [1.5, 3.4], [3.35, 4.6]]), coc: close ? 12 : 11, seed: Math.round(t * 60), fade: clamp((t - 5.8) / 0.1) }} />
    </>
  );
};

export const DiscoveryScene: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const open = clamp((t - EV2.reveal[0]) / (EV2.reveal[1] - EV2.reveal[0]));
  const scaredShot = t >= 79.0 && t < 80.65;
  const gromShot = t >= 82.95;
  // удары киркой до звона
  const hitTimes = [73.9, 74.5, EV2.clang];
  let k = 0; for (const h of hitTimes) { const d = t - h; if (d > -0.5 && d < 0.3) k = d < -0.1 ? clamp((d + 0.5) / 0.4) : d < 0 ? 1 - (d + 0.1) / 0.1 : 0; }
  const brush = t > EV2.reveal[0] && t < 78.0 ? Math.sin(t * 9) * 0.5 : 0;
  const dirt = t > EV2.dirt[0] && t < EV2.dirt[1] ? Math.abs(Math.sin((t - EV2.dirt[0]) * 4)) : 0;
  const fear = clamp((t - 78.0) / 0.3);
  const pickAng = -1.4 - k * 2.3 + (open > 0 ? 1.2 : 0);
  if (gromShot) setCam(cam, keys3(t, [[82.95, [1.35, 1.6, 1.5]], [86.5, [1.2, 1.58, 1.15]]]), keys3(t, [[82.95, [1.4, 1.62, -0.4]], [86.5, [1.4, 1.62, -0.4]]]), 36);
  else if (scaredShot) setCam(cam, keys3(t, [[79.0, [0.95, 1.42, 0.45]], [80.65, [0.85, 1.42, 0.25]]]), V3(0.3, 1.42, -1.2), 34);
  else setCam(cam,
    keys3(t, [[73.6, [2.4, 1.55, 1.8]], [75.1, [2.1, 1.5, 1.4]], [76.1, [2.05, 1.6, 1.4]], [78.6, [3.6, 2.6, 4.2]], [80.65, [3.4, 2.4, 3.9]], [82.95, [3.2, 2.3, 3.6]]]),
    keys3(t, [[73.6, [-0.1, 1.4, -1.6]], [75.1, [-0.25, 1.6, -1.9]], [76.1, [-0.35, 1.8, -2.2]], [78.6, [-1.2, 2.2, -3.0]], [80.65, [-0.6, 1.6, -2.0]], [82.95, [-0.4, 1.6, -1.8]]]),
    track(t, [[73.6, 42], [76.1, 40], [78.6, 52], [82.95, 50]]), kick(t, EV2.clang, 0.012));
  const focus = gromShot ? 1.95 : scaredShot ? 1.75 : track(t, [[73.6, 3.6], [76.1, 3.4], [78.6, 5.5], [82.95, 5.0]]);
  const gromLight = clamp((t - EV2.gromAppear) / 0.5);
  return (
    <>
      <color attach="background" args={["#0d0a0e"]} />
      <fog attach="fog" args={["#211826", 3, 18]} />
      <ambientLight color="#6a5a80" intensity={0.45 + open * 0.3} />
      <pointLight position={[-0.5, 4.5, -0.6]} color="#9fe8dc" intensity={6 + open * 16} distance={9} decay={2} />
      <Chamber />
      <Krot p={KROT_P} ry={-0.9} />
      <Shell open={open} />
      <pointLight position={[0.45, 1.8, -0.9]} color="#ffd59a" intensity={7 + open * 6} distance={6} decay={2} />
      <Shaft from={[0.3, 1.55, -1.1]} to={[-0.5, 2.2, -2.8]} r0={0.05} r1={0.9} color="#ffe2b0" opacity={0.2} />
      {gromLight > 0 ? <pointLight position={[1.6, 1.8, 0.4]} color="#ffb35a" intensity={14 * gromLight} distance={5} decay={2} /> : null}
      <Haze pos={[-2, 3, -6.5]} size={[8, 6]} color="#6a5a90" opacity={0.25} />
      {scaredShot ? <Card draw={bustDraw("leva", { helmet: true, face: { lampOn: true, eyeLight: 0.8, look: -0.7, lookY: -0.4, brow: 1, sad: 0.8, mouth: 0.35, blink: 0 } })} pos={[0.3, 0.85, -1.2]} heightM={1.0} cw={900} ch={1100} tint="#f0dccb" />
        : <Card draw={refDraw("leva", { helmet: true, t, face: { lampOn: true, look: -1, lookY: -0.4 + fear * 0.2, brow: fear, sad: fear * 0.6, blink: blinkAt(t, 2), mouth: fear * 0.3 },
            pose: { lean: 0.1 + dirt * 0.2 - fear * 0.08, bob: k * 4, shF: dirt ? -1.4 + dirt * 0.9 : -1.15 - k * 2.0 + brush * 0.3, elF: -0.2 - k * 0.6, shB: -1.0 - k * 1.8, elB: -0.3 - k * 0.5, hipF: -0.2, kneeF: 0.25, hipB: 0.15, kneeB: -0.05 },
            frontProp: open > 0.05 || dirt ? undefined : (g: CanvasRenderingContext2D, h: number[]) => drawPick(g, h, pickAng, 0.08) }, RIM_WARM, 0.97, 1.25)}
          pos={[0.3, 0, -1.2]} heightM={2.3} billboard={false} rotY={0.6} tint="#e8d6c8" />}
      {gromShot ? <Card draw={bustDraw("grom", { face: { eyeLight: 1, look: -0.8, lookY: -0.2, brow: 0.9, mouth: mouth2(t, LN.G06), smile: clamp((t - 84.1) / 0.3), blink: 0 } })} pos={[1.4, 0.95, -0.4]} heightM={1.15} cw={900} ch={1100} tint="#f6dcc2" /> : null}
      <FallBurst t={t} t0={EV2.clang} p0={[-0.25, 1.5, -1.9]} n={40} up={1.6} spread={1.6} life={0.8} seed={5} color="#ffd08a" pt={0.02} />
      <FallBurst t={t} t0={EV2.reveal[0] + 0.6} p0={[-0.5, 2.6, -2.3]} n={80} up={0.4} spread={2.4} life={2.0} seed={8} color="#6a5040" pt={0.05} />
      <FallBurst t={t} t0={EV2.dirt[0] + 0.3} p0={[0.0, 1.2, -1.6]} n={40} up={1.2} spread={1.0} life={1.0} seed={9} color="#6a5040" pt={0.04} />
      <Dust t={t} center={[0, 2, -1.5]} size={[5, 4, 5]} n={220} pt={0.02} />
      <Post p={{ ...GRADE, focus, coc: gromShot || scaredShot ? 12 : 9, seed: Math.round(t * 60), fade: clamp((t - 86.3) / 0.3) * 0.55 }} />
    </>
  );
};
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
