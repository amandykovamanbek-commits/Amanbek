// Часть 5 «Маяк»: все сцены. Каждая сцена: общий план (где мы) → ближе (кто и что чувствует). Камера на уровне глаз/снизу, плавно.
import React from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, refDraw, bustDraw, elderDraw2, RIM_WARM, RIM_COOL, CardDraw } from "../cards";
import { C } from "../chars";
import { Dust, FallBurst, Haze, Lantern, Shaft as Beam } from "../geo";
import { NEUTRAL, add, c01, idle, smoother, walk, run, tremble } from "../v3/anim";
import { applyShot, crowdDraw } from "../v3/ScenesA";
import { Mech, MechPose, Shilo, Ark } from "../v4/mechs";
import { Cockpit, Field, flashPlane, Sky4 } from "../v4/world4";
import { Bridge, KNEEL, Light, grade } from "../v4/Scenes4";
import { vranDraw, withTears } from "../v4/draw4";
import { Grave, SpiralTornado } from "../v5/fx5";
import { keyholeDraw } from "../v5/draw5";
import { Village } from "../v2/Village";
import { ENV6 } from "./env6";
import { EV6, LN6 } from "./timeline6";
import { ArkCity, Bolt, CloudSea, flashAt, GlowShrooms, Mist, MinePortal, PAL_ABOVE, PAL_GOLD, PAL_STORM, Rain, StormClouds, TractorBeam, Tunnel } from "./world6";

const env6 = (t: number) => ENV6[Math.max(0, Math.min(ENV6.length - 1, Math.round(t * 60)))] ?? 0;
const mouth6 = (t: number, line: readonly [number, number], k = 1) => (t >= line[0] && t <= line[1] ? Math.min(1, env6(t) * 1.35) * k : 0);
const blink6 = (t: number, seed = 0) => { const p = (t + seed * 0.77) % (2.4 + (seed % 3) * 0.7); return p < 0.075 ? 1 : 0; };
type Cam = { pos: [number, number, number]; look: [number, number, number]; fov: number };
const shot = (cam: THREE.PerspectiveCamera, t: number, t0: number, t1: number, a: Cam, b: Cam, shake = 0) => applyShot(cam, t, t0, t1, a, b, shake);
const useCam = () => useThree().camera as THREE.PerspectiveCamera;
const hex = (a: string, b: string, k: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k))).getHexString();
// крупный план бюста: камера ставится по позиции бюста
const bustCam = (bx: number, by: number, bz: number, d = 1.45, dx = -0.1): Cam => ({ pos: [bx + dx, by + 0.55, bz + d], look: [bx, by + 0.53, bz], fov: 35 });

// ---------- раскладка мира ----------
const ARK: [number, number, number] = [3, 44, 12], ARK_S = 1.15, HATCH: [number, number, number] = [3, 44 - 9.4, 12];
const TG: [number, number, number] = [-11, 0, 4];
const DOCK_Y = (lean: number) => 4.6 - 1.35 + 0.35 * lean;
const Taran: React.FC<{ p: [number, number, number]; ry: number; pose: MechPose; t: number; glow?: number; eyes?: number; spin?: number; jaw?: number }> = ({ p, ry, pose, t, glow = 0.3, eyes = 1, spin, jaw = 1 }) => <>
  <Mech v="kuvalda" p={p} ry={ry} pose={pose} headless jaw={jaw} wound={1} grin={0.55} drillA={{ spin: spin ?? t * 22, glow, len: 3.6 }} eye={eyes} />
  <group position={p} rotation={[0, ry, 0]}><Shilo p={[0, DOCK_Y(pose.lean ?? 0) + (pose.y ?? 0), 0.25]} s={0.75} eyes={eyes} spin={spin ?? t * 18} legs={0} drillGlow={glow} /></group>
</>;
const lev = (o: Record<string, unknown>) => ({ helmet: false, ...o, face: { goggles: true, ...(o.face as object) } });
// силуэт с фонарём в руке
const Walker: React.FC<{ t: number; p: [number, number, number]; who: "leva" | "grom" | "zina"; i: number; rim?: string; lamp?: boolean; light?: boolean; walking?: boolean; look?: number }> = ({ t, p, who, i, rim = "rgba(255,200,140,0.95)", lamp = true, light = false, walking = true, look = 0 }) => <>
  <Card draw={crowdDraw(who, add(walking ? add(NEUTRAL, walk(t * 6.5 + i * 1.3, 0.7)) : { ...NEUTRAL, headY: look }, { shF: -0.6, elF: -0.5 }), t, rim)} pos={p} heightM={who === "grom" ? 2.45 : 2.25} tint="#ffffff" />
  {lamp ? <Lantern pos={[p[0] + 0.3, 0.95 + Math.sin(t * 6.5 + i) * 0.03, p[2] + 0.06]} power={0.7} light={light} /> : null}
</>;

// ---------- наборы окружения ----------
const StormSet: React.FC<{ t: number; arkY?: number; hatch?: number; search?: number; rainC?: [number, number, number]; cloudY?: number; red?: number }> = ({ t, arkY = ARK[1], hatch = 1, search = 1, rainC = [4, 8, 16], cloudY = 52, red = 1 }) => {
  const fl = Math.min(1.5, flashAt(t, EV6.lightning));
  const sweep = (i: number): [number, number, number] => [ARK[0] + Math.sin(t * 0.6 + i * 2.1) * 9, 0, ARK[2] + Math.cos(t * 0.5 + i * 1.7) * 7 - 2];
  return <>
    <Sky4 pal={PAL_STORM} />
    <fog attach="fog" args={["#10131e", 18, 170]} />
    <ambientLight color="#4a5678" intensity={0.55 + fl * 0.6} />
    <hemisphereLight args={["#40507a", "#1a1416", 0.6]} />
    <directionalLight position={[-20, 60, 10]} color="#c8d8ff" intensity={0.25 + fl * 3.2} />
    <pointLight position={[HATCH[0], arkY - 12, HATCH[2]]} color="#ff4a30" intensity={red * 130} distance={60} decay={2} />
    <directionalLight position={[10, 80, -40]} color="#8aa8e0" intensity={0.6} />
    <Field t={t} tint="#2c3452" krot={false} />
    <StormClouds flash={fl} y={cloudY} glowK={red * 0.3} />
    <Ark p={[ARK[0], arkY, ARK[2]]} s={ARK_S} t={t} hatch={hatch} lights={1} />
    {search > 0 ? [0, 1, 2].map((i) => <Beam key={i} from={[ARK[0] + (i - 1) * 18, arkY - 8, ARK[2] + (i % 2) * 6]} to={sweep(i)} r0={0.6} r1={3.2} color="#e8f6ff" opacity={0.16 * search} />) : null}
    {EV6.lightning.map((lt, i) => <Bolt key={i} t={t} t0={lt} from={[(i % 2 ? 1 : -1) * (28 + i * 3), 52, -60 - i * 6]} to={[(i % 2 ? 1 : -1) * (22 + i * 2), 0, -40 - i * 4]} seed={i + 1} />)}
    <Rain t={t} c={rainC} />
  </>;
};
const CaveSet: React.FC<{ t: number; red?: number; shake?: number; wave?: number }> = ({ t, red = 0, shake = 0, wave = 1.3 }) => {
  const sx = shake ? Math.sin(t * 61) * 0.04 * shake : 0, sy = shake ? Math.sin(t * 47) * 0.04 * shake : 0;
  return <>
    <color attach="background" args={["#2b2338"]} />
    <fog attach="fog" args={["#4a4870", 6, 52]} />
    <ambientLight color="#8a7aa6" intensity={0.95} /><hemisphereLight args={["#5fafa8", "#6a4a36", 0.9]} />
    <Haze pos={[0, 10, -24]} size={[50, 30]} color="#7fd8cc" opacity={0.5} />
    <pointLight position={[0, 22, -8]} color="#9ff0e2" intensity={150} distance={45} decay={2} />
    {red > 0 ? <><pointLight position={[0, 24, 2]} color="#ff3a20" intensity={red * 220} distance={50} decay={2} /><Haze pos={[0, 22, -6]} size={[40, 18]} color="#ff4a30" opacity={red * 0.55} /></> : null}
    <group position={[sx, sy, 0]}>
      <Village t={t} wave={wave} />
      <GlowShrooms p={[-2.6, 0, 6.0]} t={t} n={7} seed={11} />
      <GlowShrooms p={[3.1, 0, 5.2]} t={t} n={8} seed={12} />
      <GlowShrooms p={[-4.2, 0, 2.5]} t={t} n={6} seed={13} s={1.4} />
      {[[-6, -3], [5, -6], [1, 1]].map(([x, z], i) => <Beam key={i} from={[x, 28, z]} to={[x + 1.5, 0, z + 2]} r0={0.25} r1={1.4} color="#bff6ee" opacity={0.08} />)}
    </group>
    <Dust t={t} center={[0, 4, 4]} size={[16, 8, 12]} n={260} pt={0.03} color="#bff6ee" />
  </>;
};

// ===================== ХУК: гроза и ковчег =====================
export const Hook6: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  shot(cam, t, 0, 6.9, { pos: [7, 1.5, 26], look: [2, 5, 0], fov: 54 }, { pos: [6.2, 1.6, 23.5], look: [3, 25, 6], fov: 55 }, 0.004);
  const arkY = 68 - smoother(t / 6.4) * 21;
  return <>
    <StormSet t={t} arkY={arkY} hatch={0.3 + smoother(t / 6) * 0.5} search={c01((t - 3) / 1)} rainC={[6, 8, 18]} red={0.15 + c01(t / 6) * 0.65} />
    <MinePortal t={t} lamp={1} />
    {[[-1.6, 3.2, "grom"], [-0.7, 3.8, "zina"], [0.4, 3.4, "leva"], [1.4, 3.9, "grom"], [2.3, 3.3, "zina"]].map(([x, z, w], i) => <Walker key={i} t={t} p={[x as number, 0, z as number]} who={w as never} i={i} walking={false} look={-12} rim="rgba(255,120,90,0.9)" light={i === 2} />)}
    {grade({ t, focus: 18, coc: 5, bloom: 1.1, bloomThr: 0.75, sat: 1.0, lift: [0.04, 0.04, 0.07], gain: [1.1, 1.08, 1.2], vignette: 0.45, fade: c01((t - 6.6) / 0.3) })}
    {flashPlane(cam, Math.min(0.5, flashAt(t, EV6.lightning) * 0.35), "#dfe8ff")}
  </>;
};

// ===================== ИСХОД на рассвете =====================
const GoldSet: React.FC<{ t: number; k?: number }> = ({ t, k = 1.1 }) => <>
  <Sky4 pal={PAL_GOLD} /><Light pal={PAL_GOLD} k={k} fog="#e8b88a" near={22} far={220} />
  <Field t={t} tint="#f0d0b0" krot={false} />
  <MinePortal t={t} lamp={0.8} />
  <group position={TG} rotation={[0, 0.5, 0]}><Taran p={[0, 0, 0]} ry={0} pose={KNEEL} t={t} glow={0} eyes={0.06} spin={0} jaw={0} /></group>
  <Grave p={[TG[0] + 2.2, 0, TG[2] + 2.0]} t={t} />
  <Mist t={t} z0={8} />
  <Dust t={t} center={[4, 2, 6]} size={[16, 4, 12]} n={180} pt={0.03} color="#ffe0b0" />
</>;
const LINE: ["leva" | "grom" | "zina", number][] = [["grom", 0], ["zina", 0.12], ["leva", 0.24], ["grom", 0.36], ["zina", 0.48], ["grom", 0.6], ["leva", 0.72]];
export const Exodus6: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < EV6.elderShot[0] ? 0 : t < EV6.elderShot[1] ? 1 : t < 17.2 ? 2 : t < 19.4 ? 3 : t < EV6.descend[0] ? 4 : 5;
  if (sh === 5) {
    shot(cam, t, 20.5, 25.0, { pos: [0.3, 1.35, -14.5], look: [0, 1.3, 0], fov: 44 }, { pos: [0.25, 1.35, -13.2], look: [0, 1.3, 0], fov: 43 });
    const w = smoother((t - 20.6) / 4.2);
    return <>
      <color attach="background" args={["#08060a"]} /><fog attach="fog" args={["#1a1210", 4, 26]} />
      <ambientLight color="#6a5a50" intensity={0.5} />
      <Tunnel t={t} />
      <Haze pos={[0, 1.4, 0.6]} size={[5.5, 4.2]} color="#ffd8a0" opacity={0.95} />
      <mesh position={[0, 1.4, 1.5]}><planeGeometry args={[6, 5]} /><meshBasicMaterial color="#ffd8a8" toneMapped={false} /></mesh>
      <pointLight position={[0, 1.6, -0.5]} color="#ffd0a0" intensity={18} distance={10} decay={2} />
      {[[-0.4, 0, "leva"], [0.45, -0.3, "soyka"]].map(([x, dz, w0], i) => { const z = -1.6 - w * 5.4 + (dz as number);
        return <group key={i}>
          <Card draw={refDraw(w0 as never, w0 === "leva" ? lev({ t, face: { lookY: 0, look: 0.3, brow: 0.4, blink: blink6(t, 2), mouth: 0 }, pose: add(NEUTRAL, walk(t * 5.5 + i, 0.6)) }) : { t, face: { look: -0.4, lookY: -0.2, eyeLight: 0.6, blink: blink6(t, 7) }, pose: add(NEUTRAL, walk(t * 5.5 + i + 1, 0.6)) }, RIM_WARM)} pos={[x as number, 0, z]} heightM={2.3} tint="#e8c8a8" />
          {i === 0 ? <Lantern pos={[(x as number) + 0.3, 0.95, z + 0.1]} power={1.0} /> : null}
        </group>; })}
      {[0, 1, 2].map((i) => <Walker key={i} t={t} p={[-0.6 + i * 0.6, 0, -0.4 + i * 0.4 - w * 2]} who={i === 1 ? "zina" : "grom"} i={i} />)}
      {grade({ t, focus: 6.5, coc: 8, bloom: 1.1, bloomThr: 0.75, sat: 1.0, vignette: 0.5 })}
    </>;
  }
  if (sh === 0) shot(cam, t, 6.9, 10.4, { pos: [15.5, 1.7, 15.5], look: [0.5, 2.3, 0.5], fov: 46 }, { pos: [13.6, 1.7, 13.6], look: [0.5, 2.4, 0.5], fov: 45 });
  else if (sh === 1) shot(cam, t, 10.4, 15.2, { pos: [1.0, 1.35, 5.6], look: [0.9, 1.6, 2.2], fov: 40 }, { pos: [1.0, 1.35, 5.15], look: [0.9, 1.62, 2.2], fov: 39 });
  else if (sh === 2) { const c = bustCam(4.2, 0.72, 5.2); shot(cam, t, 15.2, 17.2, c, { ...c, pos: [c.pos[0], c.pos[1], c.pos[2] - 0.15] }); }
  else if (sh === 3) shot(cam, t, 17.2, 19.4, { pos: [4.2, 1.4, 6.4], look: [TG[0] + 1, 2.4, TG[2]], fov: 34 }, { pos: [4.0, 1.4, 6.2], look: [TG[0] + 1, 2.5, TG[2]], fov: 29 });
  else shot(cam, t, 19.4, 20.5, { pos: [4.45, 1.3, 8.6], look: [4.35, 1.2, 5.1], fov: 40 }, { pos: [4.45, 1.3, 8.3], look: [4.35, 1.2, 5.1], fov: 39 });
  const hand = smoother((t - EV6.hand) / 0.5);
  return <>
    <GoldSet t={t} />
    {sh === 0 ? LINE.map(([w, off], i) => { const u = c01((t - 6.9) / 9 + off * 0.9 - 0.15), x = 10 - u * 8.6, z = 7.5 - u * 5.6; return <Walker key={i} t={t} p={[x, 0, z]} who={w} i={i} light={i === 2} />; }) : null}
    {sh === 1 ? <>
      <Card draw={elderDraw2({ t, thump: Math.max(0, Math.sin((t - 10.6) * 4)) * (t > 10.6 && t < 11.4 ? 1 : 0), glint: 0.3 })} pos={[0.9, 0.05, 2.2]} heightM={3.0} cw={900} ch={1300} anchorY={0} tint="#ffd8b8" />
      {[0, 1].map((i) => <Walker key={i} t={t} p={[-1.2 + i * 2.6, 0, 1.0]} who={i ? "zina" : "grom"} i={i} />)}
    </> : null}
    {sh === 2 ? <Card draw={bustDraw("leva", lev({ face: { look: -0.9, lookY: 0.1, sad: 0.7, brow: 0.6, eyeLight: 0.7, blink: blink6(t, 2), headTilt: 0.04 } }), RIM_WARM)} pos={[4.2, 0.72, 5.2]} heightM={1.0} cw={900} ch={1100} tint="#ffe0c8" /> : null}
    {sh === 4 ? <>
      <Card draw={refDraw("leva", lev({ t, face: { look: 0.6, sad: 0.6, brow: 0.5, blink: blink6(t, 2) }, pose: add(NEUTRAL, idle(t, 1)) }), RIM_WARM)} pos={[4.0, 0, 5.2]} heightM={2.3} tint="#ffe0c8" />
      <Card draw={refDraw("soyka", { t, dir: -1, face: { look: 0.6, smile: 0.3, eyeLight: 0.7, blink: blink6(t, 8) }, pose: add({ ...NEUTRAL, shF: -0.4 - hand * 0.9, elF: -0.4 + hand * 0.2 }, idle(t, 6)) }, RIM_WARM)} pos={[4.75, 0, 5.0]} heightM={2.3} tint="#ffe4d0" />
    </> : null}
    {grade({ t, focus: sh === 0 ? 14 : sh === 3 ? 15 : sh === 1 ? 3.3 : 1.45, coc: sh === 0 || sh === 3 ? 5 : 11, bloom: 1.0, bloomThr: 0.78, sat: 1.08, lift: [0.08, 0.06, 0.06], gain: [1.2, 1.08, 0.95], vignette: 0.38 })}
  </>;
};

// ===================== ПЕЩЕРА =====================
const handTouch = (k: number): CardDraw => (g, cw, ch) => {
  g.save(); g.translate(cw * (0.92 - k * 0.32), ch * (0.35 + k * 0.12)); g.rotate(0.5);
  g.fillStyle = C.soykaCloakSh; g.beginPath(); g.moveTo(40, -60); g.lineTo(600, -160); g.lineTo(620, 120); g.lineTo(60, 70); g.closePath(); g.fill();
  g.fillStyle = C.soykaShirt; g.fillRect(30, -64, 50, 140);
  g.fillStyle = C.soykaSkin; g.beginPath(); g.ellipse(-30, 0, 90, 62, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = C.soykaSkin; g.lineCap = "round"; g.lineWidth = 30; [[-170, -50], [-190, -5], [-180, 38], [-150, 70]].forEach(([x, y]) => { g.beginPath(); g.moveTo(-60, y * 0.5); g.lineTo(x, y); g.stroke(); });
  g.lineWidth = 32; g.beginPath(); g.moveTo(-20, -40); g.lineTo(-90, -100); g.stroke();
  g.restore();
};
export const Cave6: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < 30.0 ? 0 : t < 34.6 ? 1 : t < 39.2 ? 2 : t < 41.2 ? 3 : 4;
  const flare = c01((t - EV6.touch) / 0.25) * Math.exp(-Math.max(0, t - EV6.touch - 0.3) * 0.7);
  if (sh === 0) shot(cam, t, 25.0, 30.0, { pos: [0, 2.0, 20], look: [0, 3.6, -4], fov: 50 }, { pos: [0, 2.7, 12.4], look: [0, 4.8, -6], fov: 50 });
  else if (sh === 1) { const c = bustCam(0.8, 0.72, 7.0); shot(cam, t, 30.0, 34.6, c, { ...c, pos: [c.pos[0], c.pos[1], c.pos[2] - 0.2] }); }
  else if (sh === 2) { const c = bustCam(-0.5, 0.72, 7.05, 1.45, 0.12); shot(cam, t, 34.6, 39.2, c, { ...c, pos: [c.pos[0], c.pos[1], c.pos[2] - 0.2] }); }
  else if (sh === 3) shot(cam, t, 39.2, 41.2, { pos: [0.6, 0.85, 7.7], look: [0.45, 0.45, 6.2], fov: 38 }, { pos: [0.58, 0.85, 7.5], look: [0.45, 0.47, 6.2], fov: 37 });
  else shot(cam, t, 41.2, 44.5, { pos: [0.05, 1.25, 10.8], look: [0.05, 1.15, 6.7], fov: 40 }, { pos: [0.05, 1.25, 10.2], look: [0.05, 1.18, 6.7], fov: 39 });
  const sFace = { mouth: mouth6(t, LN6.S51) + mouth6(t, LN6.S52), look: sh === 1 ? -0.2 + Math.sin(t * 0.8) * 0.5 : -0.6, lookY: sh === 1 ? -0.6 : 0, smile: sh === 4 ? 0.8 : 0.4, brow: sh === 1 ? 0.6 : 0.2, eyeLight: 1, blink: blink6(t, 8) };
  return <>
    <CaveSet t={t} />
    {sh === 0 ? <>
      <mesh position={[0, 2.5, 17.4]}><torusGeometry args={[3.2, 1.4, 8, 24, Math.PI]} /><meshStandardMaterial color="#1a1412" roughness={1} flatShading /></mesh>
      {[0, 1, 2, 3, 4].map((i) => { const u = c01((t - 25) / 5 + i * 0.12), z = 14 - u * 8; return <Walker key={i} t={t} p={[-2 + i * 1.0, 0, z]} who={i % 2 ? "zina" : "grom"} i={i} rim="rgba(160,255,240,0.9)" light={i === 2} />; })}
    </> : null}
    {sh === 1 ? <Card draw={bustDraw("soyka", { face: sFace }, RIM_COOL)} pos={[0.8, 0.72, 7.0]} heightM={1.0} cw={900} ch={1100} tint="#d8f4f0" /> : null}
    {sh === 2 ? <Card draw={bustDraw("leva", lev({ face: { mouth: mouth6(t, LN6.L53, 0.8), look: 0.6, lookY: -0.2, smile: 0.45, sad: 0.2, eyeLight: 0.9, blink: blink6(t, 4) } }), RIM_COOL)} pos={[-0.5, 0.72, 7.05]} heightM={1.0} cw={900} ch={1100} tint="#d8f0ec" /> : null}
    {sh === 3 ? <>
      <GlowShrooms p={[0.4, 0, 6.2]} t={t} flare={flare} n={10} s={1.1} seed={21} />
      <Card draw={handTouch(smoother((t - 39.3) / 0.6))} pos={[0.5, 0.15, 6.55]} heightM={0.9} cw={900} ch={900} billboard={false} tint="#e8f8f4" />
    </> : null}
    {sh === 4 ? <>
      <GlowShrooms p={[0.05, 0, 6.2]} t={t} flare={flare} n={10} s={1.1} seed={21} />
      <Card draw={refDraw("leva", lev({ t, face: { look: 0.6, lookY: -0.4, smile: 0.5, eyeLight: 0.9, blink: blink6(t, 2) }, pose: add(NEUTRAL, idle(t, 1)) }), RIM_COOL)} pos={[-0.5, 0, 6.8]} heightM={2.3} tint="#d8f0ec" />
      <Card draw={refDraw("soyka", { t, dir: -1, face: sFace, pose: add({ ...NEUTRAL, shF: -0.5, elF: -0.6 }, idle(t, 6)) }, RIM_COOL)} pos={[0.55, 0, 6.7]} heightM={2.3} tint="#e0f6f2" />
    </> : null}
    {grade({ t, focus: sh === 0 ? 14 : sh === 3 ? 1.5 : sh === 4 ? 4.0 : 1.4, coc: sh === 0 ? 5 : 12, bloom: 1.05, bloomThr: 0.75, sat: 1.12, lift: [0.06, 0.07, 0.1], gain: [1.08, 1.12, 1.18], vignette: 0.42 })}
  </>;
};

// ===================== МАЯК =====================
const beaconOn = (t: number) => { const d = Math.max(0, t - EV6.beep); return Math.sin(2 * Math.PI * (1.2 * d + 0.16 * d * d)) > 0.2 ? 1 : 0; };
export const Beacon6: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < EV6.elderPoint ? 0 : t < EV6.crowdTurn[0] ? 1 : t < EV6.crowdTurn[1] ? 2 : t < 57.5 ? 3 : 4;
  const b = beaconOn(t), pulse = b * (0.6 + 0.4 * Math.min(1, (t - EV6.beep) / 8));
  if (sh === 0) shot(cam, t, 44.5, 47.5, { pos: [0.72, 1.27, 8.45], look: [0.8, 1.25, 7.0], fov: 35 }, { pos: [0.8, 1.0, 7.72], look: [0.8, 0.97, 7.0], fov: 32 });
  else if (sh === 1) shot(cam, t, 47.5, 51.5, { pos: [-0.9, 1.35, 8.2], look: [-1.0, 1.6, 4.8], fov: 40 }, { pos: [-0.9, 1.35, 7.8], look: [-1.0, 1.62, 4.8], fov: 39 });
  else if (sh === 2) shot(cam, t, 51.5, 53.1, { pos: [0.6, 1.4, 10.6], look: [-0.4, 1.3, 4.6], fov: 44 }, { pos: [0.55, 1.4, 10.3], look: [-0.4, 1.3, 4.6], fov: 44 });
  else if (sh === 3) { const c = bustCam(0.8, 0.72, 7.0); shot(cam, t, 53.1, 57.5, c, { ...c, pos: [c.pos[0], c.pos[1], c.pos[2] - 0.18] }, 0.002); }
  else shot(cam, t, 57.5, 63.0, { pos: [0.2, 1.25, 11.2], look: [0.25, 1.15, 7.0], fov: 40 }, { pos: [0.2, 1.25, 10.4], look: [0.25, 1.18, 7.0], fov: 39 });
  const redTint = (base: string) => hex(base, "#ff9a8a", pulse * 0.5);
  const step = smoother((t - EV6.stepFront) / 0.5);
  const crowdTurn = smoother((t - EV6.crowdTurn[0]) / 0.8);
  return <>
    <CaveSet t={t} wave={1.3} />
    <pointLight position={[0.8, 1.0, 7.3]} color="#ff2a1a" intensity={pulse * 9} distance={7} decay={2} />
    {sh === 0 || sh === 3 ? <Card draw={sh === 3 ? withTears(bustDraw("soyka", { beacon: b, face: { mouth: mouth6(t, LN6.S53), brow: 1, sad: 0.9, look: -0.5, lookY: 0.2, blink: blink6(t, 8) } } as never, RIM_COOL), 1, t) : bustDraw("soyka", { beacon: b, face: { look: 0, lookY: 0.9, brow: 0.7, sad: 0.4, mouth: 0.15, blink: blink6(t, 8) } } as never, RIM_COOL)} pos={[0.8, 0.72, 7.0]} heightM={1.0} cw={900} ch={1100} tint={redTint("#d8f0ee")} /> : null}
    {sh === 1 ? <>
      <Card draw={elderDraw2({ t, thump: t > 49.6 && t < 50.4 ? 0.8 : 0.2, glint: 0.4 })} pos={[-1.0, 0.05, 4.8]} heightM={3.0} cw={900} ch={1300} anchorY={0} tint={redTint("#e8d8f0")} />
      {[[-2.4, 3.6, "grom"], [0.6, 3.4, "zina"], [-1.8, 2.8, "leva"]].map(([x, z, w], i) => <Card key={i} draw={crowdDraw(w as never, add(NEUTRAL, idle(t, i, 0.4)), t, pulse > 0.5 ? "rgba(255,90,70,0.95)" : "rgba(160,255,240,0.9)")} pos={[x as number, 0, z as number]} heightM={2.3} tint="#ffffff" />)}
    </> : null}
    {sh === 2 ? [[-2.2, 4.4, "grom"], [-1.3, 5.0, "zina"], [-0.3, 4.6, "leva"], [0.7, 4.2, "grom"], [1.6, 4.9, "zina"], [-0.9, 3.6, "grom"], [0.3, 3.4, "leva"]].map(([x, z, w], i) =>
      <Card key={i} draw={crowdDraw(w as never, add({ ...NEUTRAL, headX: (1 - crowdTurn) * 8 }, idle(t, i, 0.3)), t, pulse > 0.5 ? "rgba(255,90,70,0.95)" : "rgba(160,255,240,0.9)")} pos={[x as number, 0, z as number]} heightM={2.3} tint="#ffffff" />) : null}
    {sh === 4 ? <>
      <Card draw={refDraw("soyka", { t, beacon: b, face: { brow: 1, sad: 0.9, look: -0.3, blink: blink6(t, 8) }, pose: add({ ...NEUTRAL, shF: -1.4, elF: -1.4 }, tremble(t, 0.6)) } as never, RIM_COOL)} pos={[0.75, 0, 6.5]} heightM={2.3} tint={redTint("#d8f0ee")} />
      <Card draw={refDraw("leva", lev({ t, face: { mouth: mouth6(t, LN6.L54), brow: 1, look: 0.2, eyeLight: 0.6, blink: 0 }, pose: add({ ...NEUTRAL, shF: -0.2 - step * 1.05, elF: -0.3 + step * 0.2, shB: 0.1 + step * 1.15, elB: -0.2 - step * 0.05, lean: -0.05 }, idle(t, 1, 0.5)) }), RIM_COOL)} pos={[0.25 + (1 - step) * 0.45, 0, 7.1 + step * 0.3]} heightM={2.3} tint={redTint("#e0f0ec")} />
      {[[-0.85, 8.9, "grom"], [1.3, 8.7, "zina"]].map(([x, z, w], i) => <Card key={i} draw={crowdDraw(w as never, add(NEUTRAL, idle(t, i, 0.3)), t, "rgba(255,90,70,0.9)")} pos={[x as number, 0, z as number]} heightM={2.3} tint="#ffffff" />)}
    </> : null}
    {grade({ t, focus: sh === 2 ? 6 : sh === 4 ? 3.6 : sh === 1 ? 3.3 : 1.3, coc: 11, bloom: 1.0, sat: 1.05, lift: [0.07, 0.05, 0.08], gain: [1.12 + pulse * 0.08, 1.06, 1.12], vignette: 0.5 })}
  </>;
};

// ===================== КОВЧЕГ =====================
export const Ark6: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < EV6.arkReveal[0] ? 0 : t < EV6.vranCU[0] ? 1 : t < EV6.vranCU[1] ? 2 : t < EV6.lookUp[1] ? 3 : 4;
  if (sh === 2) {
    shot(cam, t, 72.5, 76.0, { pos: [0.1, 2.72, 2.15], look: [0, 2.68, 0], fov: 35 }, { pos: [0.08, 2.72, 1.85], look: [0, 2.7, 0], fov: 33 });
    const fl = flashAt(t, EV6.lightning);
    return <>
      <Bridge t={t} />
      <pointLight position={[0, 3, 2]} color="#9fb8ff" intensity={fl * 30} distance={8} decay={2} />
      <Card draw={vranDraw({ mode: "bust", t, crack: 1, eye: 0.85 + 0.15 * Math.sin(t * 3), tilt: -0.02 })} pos={[0, 1.9, 0]} heightM={1.3} cw={900} ch={1100} tint={hex("#d8dcf0", "#ffffff", fl * 0.4)} />
      {grade({ t, focus: 2.0, coc: 10, bloom: 0.9, sat: 0.95, vignette: 0.55 })}
    </>;
  }
  if (sh === 0) {
    shot(cam, t, 63.0, 66.5, { pos: [0, 1.6, 15], look: [0, 7, -4], fov: 50 }, { pos: [0, 1.6, 14.4], look: [0, 8, -4], fov: 50 }, 0.05 * c01((t - 63) / 0.4));
    const red = smoother((t - EV6.redLight) / 1.6);
    return <>
      <CaveSet t={t} red={red} shake={1} wave={1.3 - red * 0.6} />
      {[0, 1, 2, 3].map((i) => <FallBurst key={i} t={t} t0={63.2 + i * 0.7} p0={[-6 + i * 4, 26, -4 + i]} n={90} up={0} spread={6} life={2.6} seed={60 + i} color="#8a7058" pt={0.08} />)}
      {[[-1.5, 6.5, "grom"], [-0.4, 7.0, "zina"], [0.7, 6.6, "leva"], [1.7, 7.1, "grom"]].map(([x, z, w], i) => <Card key={i} draw={crowdDraw(w as never, { ...NEUTRAL, headY: -14, shF: -0.4 }, t, "rgba(255,90,70,0.95)")} pos={[x as number, 0, z as number]} heightM={2.3} tint="#ffffff" />)}
      {grade({ t, focus: 8, coc: 6, bloom: 1.0, sat: 1.0, vignette: 0.5 })}
    </>;
  }
  if (sh === 1) shot(cam, t, 66.5, 72.5, { pos: [6, 1.3, 25], look: [3, 20, 8], fov: 56 }, { pos: [5.2, 1.35, 22.5], look: [3, 23, 8], fov: 55 }, 0.006);
  else if (sh === 3) shot(cam, t, 76.0, 79.5, { pos: [1.2, 1.35, 9.4], look: [0.6, 1.6, 3.6], fov: 42 }, { pos: [1.1, 1.35, 8.8], look: [0.6, 1.65, 3.6], fov: 41 });
  else { const c = bustCam(1.0, 0.72, 4.4); shot(cam, t, 79.5, 81.0, c, { ...c, pos: [c.pos[0], c.pos[1], c.pos[2] - 0.1] }); }
  const fl = flashAt(t, EV6.lightning), sweepK = 0.5 + 0.5 * Math.sin(t * 2.2);
  const lit = (base: string) => hex(hex(base, "#ffb0a0", 0.35), "#e8f6ff", sweepK * 0.35 + fl * 0.3);
  return <>
    <StormSet t={t} rainC={sh === 1 ? [6, 8, 18] : [1, 4, 6]} />
    <MinePortal t={t} lamp={1} red={0.6} />
    {sh === 1 ? [[-1.3, 2.6, "grom"], [-0.4, 3.2, "zina"], [0.6, 2.8, "leva"], [1.5, 3.4, "grom"], [2.3, 2.9, "zina"]].map(([x, z, w], i) => <Walker key={i} t={t} p={[x as number, 0, z as number]} who={w as never} i={i} walking={false} look={-14} rim="rgba(255,110,90,0.95)" />) : null}
    {sh === 3 ? <>
      {[[-1.4, 2.6, "grom"], [2.0, 2.4, "zina"], [-0.6, 2.0, "zina"], [1.3, 1.8, "grom"]].map(([x, z, w], i) => <Walker key={i} t={t} p={[x as number, 0, z as number]} who={w as never} i={i} walking={false} look={-14} rim="rgba(255,110,90,0.95)" lamp={i < 2} />)}
      <Card draw={refDraw("leva", lev({ t, face: { lookY: -1, brow: 0.9, sad: 0.3, mouth: 0.2, eyeLight: 0.6, blink: 0 }, pose: add(NEUTRAL, idle(t, 1)) }), RIM_COOL)} pos={[0.1, 0, 4.2]} heightM={2.3} tint={lit("#c8cce0")} />
      <Card draw={refDraw("soyka", { t, beacon: beaconOn(t), face: { lookY: -1, brow: 0.9, sad: 0.6, blink: 0 }, pose: add({ ...NEUTRAL, shF: -1.3, elF: -1.4 }, idle(t, 6)) } as never, RIM_COOL)} pos={[1.0, 0, 4.4]} heightM={2.3} tint={lit("#d0d4e8")} />
    </> : null}
    {sh === 4 ? <Card draw={bustDraw("soyka", { beacon: beaconOn(t), face: { look: -0.8, lookY: 0.2, brow: 0.7, sad: 0.8, blink: blink6(t, 8) } } as never, RIM_COOL)} pos={[1.0, 0.72, 4.4]} heightM={1.0} cw={900} ch={1100} tint={lit("#d8dcf0")} /> : null}
    {grade({ t, focus: sh === 1 ? 20 : sh === 3 ? 5.2 : 1.4, coc: sh === 1 ? 5 : 10, bloom: 1.05, bloomThr: 0.75, sat: 1.0, lift: [0.04, 0.04, 0.07], gain: [1.1, 1.06, 1.18], vignette: 0.48 })}
    {flashPlane(cam, Math.min(0.45, fl * 0.3), "#dfe8ff")}
  </>;
};

// ===================== ВЫБОР СОЙКИ =====================
const BG: [number, number, number] = [HATCH[0], 0, HATCH[2]];
const handsGrab = (k: number): CardDraw => (g, cw, ch) => {
  g.save(); g.translate(cw / 2, ch * 0.42);
  const hx = (1 - k) * 150, hy = (1 - k) * -150, lx = (1 - k) * -170, ly = (1 - k) * 170;
  // её рука сверху справа
  g.fillStyle = C.soykaCloakSh; g.beginPath(); g.moveTo(hx + 560, hy - 470); g.lineTo(hx + 640, hy - 360); g.lineTo(hx + 120, hy + 20); g.lineTo(hx + 40, hy - 90); g.closePath(); g.fill();
  g.fillStyle = C.soykaSkin; g.save(); g.translate(hx + 30, hy - 20); g.rotate(-0.75); g.beginPath(); g.ellipse(0, 0, 78, 52, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = C.soykaSkin; g.lineCap = "round"; g.lineWidth = 24; [-30, -10, 10, 30].forEach((y) => { g.beginPath(); g.moveTo(-50, y); g.lineTo(-140, y + 6); g.stroke(); }); g.restore();
  // его рука снизу слева, пальцы обхватывают её ладонь
  g.fillStyle = C.levaTunicSh; g.beginPath(); g.moveTo(lx - 560, ly + 470); g.lineTo(lx - 640, ly + 360); g.lineTo(lx - 120, ly - 10); g.lineTo(lx - 40, ly + 100); g.closePath(); g.fill();
  g.fillStyle = C.skin; g.save(); g.translate(lx - 30, ly + 30); g.rotate(-0.75); g.beginPath(); g.ellipse(0, 0, 92, 64, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = C.skin; g.lineCap = "round"; g.lineWidth = 30; [-36, -12, 12, 36].forEach((y, i) => { g.beginPath(); g.moveTo(60, y); g.quadraticCurveTo(110 + k * 30, y - 20 * k, 90 + k * 40 - i * 4, y - 60 * k); g.stroke(); });
  g.lineWidth = 34; g.beginPath(); g.moveTo(-20, -55); g.lineTo(40 + k * 40, -110 * k - 20); g.stroke();
  g.strokeStyle = "rgba(90,50,30,0.35)"; g.lineWidth = 4; [-36, -12, 12].forEach((y) => { g.beginPath(); g.moveTo(100, y - 10); g.lineTo(120, y - 18); g.stroke(); });
  g.restore();
  g.restore();
};
export const Choice6: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < EV6.grab ? 0 : t < 85.0 ? 1 : t < EV6.letGo ? 2 : t < EV6.rise[1] ? 3 : 4;
  if (sh === 0) shot(cam, t, 81.0, 84.0, { pos: [8.2, 1.4, 12.2], look: [2.0, 1.6, 8.6], fov: 44 }, { pos: [7.8, 1.4, 12.6], look: [2.4, 1.7, 9.8], fov: 43 });
  else if (sh === 1) shot(cam, t, 84.0, 85.0, { pos: [2.9, 1.05, 12.9], look: [2.9, 1.0, 11.6], fov: 36 }, { pos: [2.9, 1.05, 12.8], look: [2.9, 1.0, 11.6], fov: 36 });
  else if (sh === 2) { const c = bustCam(2.85, 0.72, 11.0); shot(cam, t, 85.0, 89.3, c, { ...c, pos: [c.pos[0], c.pos[1], c.pos[2] - 0.2] }, 0.002); }
  else if (sh === 3) shot(cam, t, 89.3, 94.0, { pos: [4.8, 0.55, 17.4], look: [3, 2.5, 12], fov: 50 }, { pos: [4.9, 0.5, 17.8], look: [3, 8.5, 12], fov: 52 });
  else { const c = bustCam(3.9, 0.72, 14.6); shot(cam, t, 94.0, 97.0, c, { ...c, pos: [c.pos[0], c.pos[1], c.pos[2] - 0.15] }, 0.004); }
  const beamK = c01((t - 80.8) / 0.8) * (1 - c01((t - 95.0) / 1.5));
  const walkK = smoother((t - EV6.walk[0]) / 3.0), riseK = smoother((t - EV6.rise[0]) / (EV6.rise[1] - EV6.rise[0]));
  const sx = 1.0 + walkK * 1.95, sz = 4.4 + walkK * 7.3;
  const beamLit = (base: string) => hex(base, "#eaf8ff", beamK * 0.5);
  return <>
    <StormSet t={t} rainC={[3.5, 5, 12]} search={0.5} />
    <MinePortal t={t} lamp={1} red={0.5} />
    <TractorBeam t={t} top={HATCH} ground={BG} k={beamK} parts={sh === 0 || sh === 3} />
    {sh === 0 ? <>
      <Card draw={refDraw("soyka", { t, beacon: beaconOn(t), dir: 1, face: { look: 0.5, lookY: -0.4, brow: 0.6, sad: 0.8, blink: blink6(t, 8) }, pose: add(NEUTRAL, walk(t * 5, 0.6)) } as never, RIM_COOL)} pos={[sx, 0, sz]} heightM={2.3} tint={beamLit("#c8d0e8")} />
      <Card draw={refDraw("leva", lev({ t, face: { look: 0.5, brow: 1, sad: 0.6, mouth: 0.3, blink: 0 }, pose: add(NEUTRAL, run(t * 10, 0.9)) }), RIM_COOL)} pos={[0.2 + walkK * 2.2, 0, 4.2 + walkK * 7.0]} heightM={2.3} tint={beamLit("#c0c8e0")} />
    </> : null}
    {sh === 1 ? <Card draw={handsGrab(smoother((t - 84.0) / 0.35))} pos={[2.9, 0.42, 11.6]} heightM={1.15} cw={900} ch={1100} billboard={false} tint={beamLit("#d8dcef")} /> : null}
    {sh === 2 ? <Card draw={withTears(bustDraw("soyka", { beacon: beaconOn(t), face: { mouth: mouth6(t, LN6.S54), look: -0.7, lookY: 0.1, brow: 0.9, sad: 1, smile: t > 87.4 ? 0.2 : 0, eyeLight: 0.8, blink: blink6(t, 8) } } as never, RIM_COOL), 1, t)} pos={[2.85, 0.72, 11.0]} heightM={1.0} cw={900} ch={1100} tint={beamLit("#d8dcf0")} /> : null}
    {sh === 3 ? <>
      <Card draw={refDraw("soyka", { t, beacon: beaconOn(t), face: { look: -0.2, lookY: 0.7, brow: 0.7, sad: 0.9, blink: blink6(t, 8) }, pose: { ...NEUTRAL, shF: -0.6 - riseK * 0.3, elF: -0.2, shB: 0.6 + riseK * 0.3, elB: -0.2, hipF: -0.15, kneeF: 0.4, bob: Math.sin(t * 1.5) * 6 } } as never, RIM_COOL)} pos={[3.0, riseK * 9.5, 12.0]} heightM={2.3} tint={beamLit("#d8dcf0")} />
      <Card draw={refDraw("leva", lev({ t, face: { lookY: -1, brow: 1, sad: 0.9, mouth: 0.4, blink: 0 }, pose: { ...NEUTRAL, shF: -2.7, elF: -0.1, shB: 0.4, elB: -0.3 } }), RIM_COOL)} pos={[3.9, 0, 14.6]} heightM={2.3} tint={beamLit("#b8c0d8")} />
    </> : null}
    {sh === 4 ? <Card draw={withTears(bustDraw("leva", lev({ face: { mouth: Math.max(mouth6(t, LN6.L55), t > 95.7 ? 0.25 : 0), brow: 1, sad: 1, look: 0, lookY: -0.7, blink: 0 } }), RIM_COOL), 1, t)} pos={[3.9, 0.72, 14.6]} heightM={1.0} cw={900} ch={1100} tint={beamLit("#c8cce0")} /> : null}
    {grade({ t, focus: sh === 0 ? 9 : sh === 3 ? 5.5 : 1.35, coc: sh === 0 ? 7 : 11, bloom: 1.15, bloomThr: 0.72, sat: 0.95, lift: [0.04, 0.05, 0.08], gain: [1.06, 1.1, 1.2], vignette: 0.48 })}
    {flashPlane(cam, Math.min(0.4, flashAt(t, EV6.lightning) * 0.28), "#dfe8ff")}
  </>;
};

// ===================== ВЗЛЁТ =====================
const STAND: MechPose = { lean: 0.05, aA: { x: 0.0, z: 0.25, e: 0.1 }, aB: { x: 0.3, z: 0.4, e: 0.6 }, lA: { h: 0.2 }, lB: { h: -0.2 } };
const blendPose = (a: MechPose, b: MechPose, k: number): MechPose => ({ y: (a.y ?? 0) * (1 - k) + (b.y ?? 0) * k, lean: (a.lean ?? 0) * (1 - k) + (b.lean ?? 0) * k, hx: (a.hx ?? 0) * (1 - k),
  lA: { h: (a.lA?.h ?? 0) * (1 - k) + (b.lA?.h ?? 0) * k, k: (a.lA?.k ?? 0) * (1 - k) + (b.lA?.k ?? 0) * k }, lB: { h: (a.lB?.h ?? 0) * (1 - k) + (b.lB?.h ?? 0) * k, k: (a.lB?.k ?? 0) * (1 - k) + (b.lB?.k ?? 0) * k },
  aA: { x: (a.aA?.x ?? 0) * (1 - k) + (b.aA?.x ?? 0) * k, z: (a.aA?.z ?? 0) * (1 - k) + (b.aA?.z ?? 0) * k, e: (a.aA?.e ?? 0) * (1 - k) + (b.aA?.e ?? 0) * k },
  aB: { x: (a.aB?.x ?? 0) * (1 - k) + (b.aB?.x ?? 0) * k, z: (a.aB?.z ?? 0) * (1 - k) + (b.aB?.z ?? 0) * k, e: (a.aB?.e ?? 0) * (1 - k) + (b.aB?.e ?? 0) * k } });
const HULL: [number, number, number] = [-6, 33.2, 6];
export const Launch6: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < 99.5 ? 0 : t < 104.5 ? 1 : t < 105.1 ? 2 : t < EV6.blast ? 3 : t < 109.5 ? 4 : 5;
  if (sh === 1) {
    shot(cam, t, 99.5, 104.5, { pos: [0, 1.62, 1.35], look: [0, 1.6, 0], fov: 36 }, { pos: [0, 1.62, 1.1], look: [0, 1.61, 0], fov: 35 }, 0.003);
    const fl = flashAt(t, EV6.lightning);
    return <>
      <color attach="background" args={["#0e0806"]} />
      <Cockpit t={t} tone="#2a1a10" light="#ffb060" power={0.55} />
      <pointLight position={[0.8, 2.2, 1.2]} color="#9fb8ff" intensity={fl * 8} distance={5} decay={2} />
      <Card draw={bustDraw("leva", lev({ face: { mouth: mouth6(t, LN6.L56), brow: 0.9, sad: 0.2, look: 0, lookY: t < 100.8 ? 0.4 : 0, eyeLight: 0.8, blink: blink6(t, 3) } }), RIM_WARM)} pos={[0, 1.08, 0]} heightM={1.0} cw={900} ch={1100} tint={hex("#ffd8b8", "#e8f0ff", fl * 0.4)} />
      {grade({ t, focus: 1.3, coc: 12, bloom: 1.0, sat: 1.05, lift: [0.07, 0.05, 0.04], gain: [1.18, 1.06, 0.95], vignette: 0.55 })}
    </>;
  }
  if (sh === 2) {
    shot(cam, t, 104.5, 105.1, { pos: [0, 1.0, 1.4], look: [0, 1.0, 0], fov: 36 }, { pos: [0, 1.0, 1.32], look: [0, 1.0, 0], fov: 35 });
    const turn = smoother((t - EV6.keyTurn) / 0.2);
    return <>
      <color attach="background" args={["#0a0606"]} />
      <Card draw={keyholeDraw({ kx: 0, ky: 0, rot: turn * 1.57, glow: turn, inserted: 1, t })} pos={[0, 0.45, 0]} heightM={1.15} cw={900} ch={1100} billboard={false} tint="#fff0e0" />
      {grade({ t, focus: 1.4, coc: 8, bloom: 1.3, bloomThr: 0.6, vignette: 0.45 })}
    </>;
  }
  const riseStand = smoother((t - 105.1) / 1.2);
  const lift = c01((t - EV6.liftoff) / (109.5 - EV6.liftoff)), ly = lift * lift * 40;
  const flyK = smoother((t - 109.5) / (EV6.pierce - 109.5));
  let tp: [number, number, number] = [TG[0], ly, TG[2]];
  if (sh === 5) tp = [TG[0] + (HULL[0] - TG[0]) * flyK, 26 + (HULL[1] - 9.3 - 26) * flyK, TG[2] + (HULL[2] - TG[2]) * flyK];
  const crouch = c01((t - EV6.blast) / 0.3) * (1 - c01((t - EV6.liftoff) / 0.4));
  const pose: MechPose = sh >= 4 ? { ...STAND, y: -0.4 * crouch, lean: 0.1, aA: sh === 5 ? { x: 3.0, z: 0.1, e: 0 } : { x: 0, z: 0.05, e: 0 }, aB: { x: -0.4, z: 0.5, e: 0.4 }, lA: { h: 0.3 + 0.4 * crouch, k: 0.6 * crouch }, lB: { h: -0.1, k: 0.5 * crouch } } : blendPose(KNEEL, STAND, riseStand);
  const blastK = sh === 4 ? c01((t - EV6.blast) / 0.4) : sh === 5 ? 1 - flyK * 0.6 : 0;
  if (sh === 0) { const rk = smoother((t - 97.0) / 2.4), lx = -4 - rk * 5.0, lz = 8.2 - rk * 2.6; const c: Cam = { pos: [lx + 4.2, 1.35, lz + 6.0], look: [-10.4, 2.2, 4.2], fov: 46 }; shot(cam, t, 97, 99.5, c, c, 0.004); }
  else if (sh === 3) shot(cam, t, 105.1, EV6.blast, { pos: [-7.2, 0.9, 10.8], look: [-11, 3.6, 4], fov: 48 }, { pos: [-7.5, 0.9, 10.2], look: [-11, 4.0, 4], fov: 48 }, 0.02);
  else if (sh === 4) { const c: Cam = { pos: [-5.5, 1.0, 15.5], look: [-11, Math.min(26, ly + 4), 4], fov: 54 }; shot(cam, t, EV6.blast, 109.5, c, c, 0.05 * (1 - lift)); }
  else shot(cam, t, 109.5, 112.0, { pos: [24, 6, 46], look: [-2, 26, 4], fov: 52 }, { pos: [23, 6.5, 44], look: [-4, 29, 5], fov: 50 }, t > EV6.pierce ? 0.08 * (1 - c01((t - EV6.pierce) / 0.6)) : 0);
  const runK = smoother((t - 97.0) / 2.4);
  return <>
    <StormSet t={t} rainC={sh === 5 ? [10, 12, 30] : [-6, 5, 10]} search={0.6} />
    <MinePortal t={t} lamp={1} red={0.5} />
    <Grave p={[TG[0] + 2.2, 0, TG[2] + 2.0]} t={t} />
    {sh === 5 ? <group position={tp} rotation={[0, 0.4, 0]}><Taran p={[0, 0, 0]} ry={0} pose={pose} t={t} glow={1} spin={t * 40} /></group>
      : <Taran p={tp} ry={0.5} pose={pose} t={t} glow={0.3 + blastK} eyes={sh === 0 ? 0.08 : 1} spin={sh >= 3 ? t * (20 + blastK * 40) : 0} jaw={sh >= 3 ? 1 : 0.3} />}
    {sh === 4 || sh === 5 ? <group position={[tp[0] + 0.85, tp[1] + 1.4 - 3.6, tp[2] + 0.4]} rotation={[Math.PI, 0, 0]}><SpiralTornado t={t} k={blastK} len={sh === 5 ? 18 : 6 + lift * 14} r0={0.6} r1={2.8} seed={7} /></group> : null}
    <FallBurst t={t} t0={EV6.liftoff} p0={[TG[0], 0.3, TG[2]]} n={260} up={7} spread={14} life={2.4} seed={66} color="#6a5a50" pt={0.16} />
    {t > EV6.liftoff ? <mesh position={[TG[0], 0.06, TG[2]]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[(t - EV6.liftoff) * 14, (t - EV6.liftoff) * 14 + 0.8, 48]} /><meshBasicMaterial color="#e8d8ff" transparent opacity={0.7 * (1 - c01((t - EV6.liftoff) / 0.9))} toneMapped={false} side={THREE.DoubleSide} /></mesh> : null}
    {t > EV6.pierce ? <><FallBurst t={t} t0={EV6.pierce} p0={HULL} n={260} up={4} spread={16} life={2.0} seed={67} color="#ffc070" pt={0.18} />
      <Haze pos={HULL} size={[16, 16]} color="#ffe0a0" opacity={0.9 * (1 - c01((t - EV6.pierce) / 0.7))} /></> : null}
    {sh === 0 ? <Card draw={refDraw("leva", lev({ t, face: { brow: 1, look: -0.5, eyeLight: 0.6, blink: 0 }, pose: add(NEUTRAL, run(t * 11, 1)) }), RIM_COOL)} pos={[-4 - runK * 5.0, 0, 8.2 - runK * 2.6]} heightM={2.3} tint="#c0c8e0" /> : null}
    {grade({ t, focus: sh === 5 ? 40 : sh === 0 ? 8 : 7, coc: 5, bloom: 1.15 + blastK * 0.3, bloomThr: 0.72, sat: 1.12, lift: [0.04, 0.04, 0.07], gain: [1.1, 1.06, 1.18], vignette: 0.45 })}
    {flashPlane(cam, Math.min(0.45, flashAt(t, EV6.lightning) * 0.3) + (t > EV6.pierce ? (1 - c01((t - EV6.pierce) / 0.35)) * 0.9 : 0) + (sh === 4 ? (1 - c01((t - EV6.liftoff) / 0.3)) * c01((t - EV6.liftoff + 0.05) / 0.05) * 0.6 : 0), "#f4ecff")}
  </>;
};

// ===================== НАД ОБЛАКАМИ =====================
export const Above6: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const close = t >= 114.9 && t < 117.5;
  if (t >= 117.5 && t < EV6.title) {
    shot(cam, t, 117.5, EV6.title, { pos: [0.1, 2.72, 2.15], look: [0, 2.68, 0], fov: 35 }, { pos: [0.08, 2.72, 1.9], look: [0, 2.7, 0], fov: 34 });
    return <>
      <Bridge t={t} />
      <pointLight position={[2, 3.5, 2.5]} color="#ffd08a" intensity={22} distance={9} decay={2} />
      <Haze pos={[1.5, 3.2, -1.5]} size={[6, 6]} color="#ffd8a0" opacity={0.5} />
      <Card draw={vranDraw({ mode: "bust", t, crack: 1, eye: 0.9, tilt: 0.02 })} pos={[0, 1.9, 0]} heightM={1.3} cw={900} ch={1100} tint="#ffe8d0" />
      {grade({ t, focus: 2.0, coc: 10, bloom: 1.0, sat: 1.0, gain: [1.15, 1.05, 0.95], vignette: 0.5 })}
    </>;
  }
  const rise = smoother((t - 112.0) / 4.5), ay = -26 + rise * 30;
  const A: [number, number, number] = [0, ay, -70], hullY = ay - 7.3 * 1.3;
  const TP: [number, number, number] = [6, hullY - 9.3, -70 + 36];
  if (close) shot(cam, t, 114.9, 117.5, { pos: [TP[0] + 9, TP[1] + 3, TP[2] + 13], look: [TP[0], TP[1] + 4.5, TP[2]], fov: 44 }, { pos: [TP[0] + 8, TP[1] + 3.5, TP[2] + 11.5], look: [TP[0], TP[1] + 5, TP[2]], fov: 43 });
  else if (t < 114.9) shot(cam, t, 112.0, 114.9, { pos: [8, 15, 80], look: [0, 5, -60], fov: 50 }, { pos: [6, 17, 72], look: [0, 9, -60], fov: 50 });
  else shot(cam, t, EV6.title, 123.5, { pos: [9, 17, 76], look: [0, 10, -60], fov: 52 }, { pos: [8, 19, 70], look: [0, 12, -60], fov: 52 });
  return <>
    <Sky4 pal={PAL_ABOVE} />
    <fog attach="fog" args={["#f6d8b8", 70, 330]} />
    <ambientLight color="#fff0e0" intensity={1.1} /><hemisphereLight args={["#bcd8ff", "#ffd8b0", 1.0]} />
    <directionalLight position={[-60, 18, -120]} color="#ffd8a0" intensity={2.4} />
    <directionalLight position={[40, 30, 60]} color="#fff0e0" intensity={1.0} />
    <CloudSea t={t} y={0} />
    <ArkCity p={A} s={1.3} t={t} hatch={0.3} lights={0.6} />
    <group position={TP} rotation={[0, -0.4, 0]}><Taran p={[0, 0, 0]} ry={0} pose={{ ...STAND, lean: 0.1, aA: { x: 3.0, z: 0.1, e: 0 }, aB: { x: -0.3, z: 0.6, e: 0.4 }, lA: { h: 0.4, k: 0.3 }, lB: { h: -0.2, k: 0.4 } }} t={t} glow={0.4} spin={0} /></group>
    {close ? <FallBurst t={t} t0={114.9} p0={[TP[0], hullY - 0.3, TP[2]]} n={120} up={1} spread={4} life={2.6} seed={88} color="#ffd080" pt={0.06} /> : null}
    <Haze pos={[-120, 40, -260]} size={[180, 120]} color="#fff0c8" opacity={0.6} />
    <Dust t={t} center={[0, 8, 30]} size={[60, 12, 60]} n={200} pt={0.06} color="#fff4e0" />
    <pointLight position={[TP[0], hullY - 1, TP[2] + 1]} color="#ffc070" intensity={close ? 60 : 0} distance={12} decay={2} />
    {grade({ t, focus: close ? 14 : 120, coc: 5, bloom: 0.9, bloomThr: 0.85, sat: 1.12, lift: [0.04, 0.04, 0.05], gain: [1.06, 1.02, 0.96], vignette: 0.32, fade: c01((112.3 - t) / 0.3) })}
  </>;
};
void Shilo; void Ark; void Mist;
