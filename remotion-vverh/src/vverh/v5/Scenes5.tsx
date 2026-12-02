// Часть 4 «Без Грома»: все сцены. Медленный темп, камера на уровне глаз / снизу, плавные проезды.
import React from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, refDraw, bustDraw, elderDraw2, RIM_WARM, RIM_COOL } from "../cards";
import { drawPick } from "../toon";
import { Dust, FallBurst, Haze, Shaft as Beam } from "../geo";
import { NEUTRAL, SIT, add, c01, idle, keyPose, smoother, walk, run } from "../v3/anim";
import { applyShot, crowdDraw } from "../v3/ScenesA";
import { Mech, MechPose, Pod, Shilo } from "../v4/mechs";
import { Cockpit, Field, flashPlane, PAL_DAWN, PAL_DAY, PAL_DUSK, PAL_NIGHT, Sky4, SkyPal } from "../v4/world4";
import { Bridge, KNEEL, Light, grade } from "../v4/Scenes4";
import { vranDraw, withGoggles, withTears } from "../v4/draw4";
import { ENV5 } from "./env5";
import { EV5, LN5 } from "./timeline5";
import { Bowl, Campfire, Grave, SpiralTornado, Tent } from "./fx5";
import { keyholeDraw } from "./draw5";

const env5 = (t: number) => ENV5[Math.max(0, Math.min(ENV5.length - 1, Math.round(t * 60)))] ?? 0;
const mouth5 = (t: number, line: readonly [number, number], k = 1) => (t >= line[0] && t <= line[1] ? Math.min(1, env5(t) * 1.35) * k : 0);
const blink5 = (t: number, seed = 0) => { const p = (t + seed * 0.77) % (2.4 + (seed % 3) * 0.7); return p < 0.075 ? 1 : 0; };
type Cam = { pos: [number, number, number]; look: [number, number, number]; fov: number };
const shot = (cam: THREE.PerspectiveCamera, t: number, t0: number, t1: number, a: Cam, b: Cam, shake = 0) => applyShot(cam, t, t0, t1, a, b, shake);
const useCam = () => useThree().camera as THREE.PerspectiveCamera;

// палитры и смешивание (для таймлапса трёх дней)
const PAL_GREY: SkyPal = { top: "#6a7486", hor: "#aab0ba", sun: "#c8ccd4", sunDir: [-0.4, 0.35, -1] };
const lerpPal = (a: SkyPal, b: SkyPal, k: number): SkyPal => {
  const c = (x: string, y: string) => "#" + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
  return { top: c(a.top, b.top), hor: c(a.hor, b.hor), sun: c(a.sun, b.sun), sunDir: a.sunDir.map((v, i) => v + (b.sunDir[i] - v) * k) as [number, number, number], stars: (a.stars ?? 0) + ((b.stars ?? 0) - (a.stars ?? 0)) * k };
};
const tintFor = (k: number) => "#" + new THREE.Color("#c8c8cc").lerp(new THREE.Color("#3a4a7a"), k).getHexString();

// ---------- составные юниты ----------
const DOCK_Y = (lean: number) => 4.6 - 1.35 + 0.35 * lean;
const Taran: React.FC<{ p: [number, number, number]; ry: number; pose: MechPose; t: number; glow?: number; len?: number; jaw?: number; claw?: number; spin?: number }> = ({ p, ry, pose, t, glow = 0.3, len = 3.6, jaw = 1, claw = 0, spin }) => <>
  <Mech v="kuvalda" p={p} ry={ry} pose={pose} headless jaw={jaw} wound={1} drillA={{ spin: spin ?? t * 22, glow, len }} eye={1} />
  <group position={p} rotation={[0, ry, 0]}><Shilo p={[0, DOCK_Y(pose.lean ?? 0) + (pose.y ?? 0), 0.25]} s={0.75} eyes={1} spin={t * 18} legs={0} drillGlow={0.5} claw={claw} /></group>
</>;
const Raven: React.FC<{ p: [number, number, number]; ry?: number; rx?: number; rz?: number; t: number; seed?: number; lamp?: number; beam?: boolean; s?: number }> = ({ p, ry = 0, rx = 0.35, rz = 0, t, seed = 0, lamp = 1, beam = true, s = 0.9 }) => <>
  <Mech v="raven" p={p} ry={ry} rx={rx} rz={rz} s={s} flap={Math.sin(t * 7 + seed) * 0.3} lamp={lamp} eye={0}
    pose={{ lean: 0.5, hx: 0.4, lA: { h: -0.4, k: 0.9 }, lB: { h: -0.6, k: 1.1 }, aA: { x: 0.5, z: 0.35, e: 0.4 }, aB: { x: 0.4, z: 0.35, e: 0.5 } }} />
  {beam && lamp > 0.1 ? <group position={p} rotation={[rx, ry, rz]} scale={s}><Beam from={[0, 4.9, 0.9]} to={[Math.sin(t * 0.9 + seed) * 3, -9, 11]} r0={0.25} r1={2.6} color="#e8f6ff" opacity={0.22 * lamp} /></group> : null}
</>;

// ---------- общие сеты ----------
const GRAVE: [number, number, number] = [0.4, 0, 0.4], SHILO_P: [number, number, number] = [2.5, 0, -1.3];
const GraveSet: React.FC<{ t: number; pal: SkyPal; k?: number; tint: string; fog: string; shiloEyes?: number; hatch?: number }> = ({ t, pal, k = 1, tint, fog, shiloEyes = 0.08, hatch = 0 }) => <>
  <Sky4 pal={pal} /><Light pal={pal} k={k * (pal === PAL_NIGHT ? 1.5 : 1)} fog={fog} near={30} far={280} />
  {pal === PAL_NIGHT ? <directionalLight position={[8, 10, 12]} color="#a8b8f0" intensity={0.9} /> : null}
  <Field t={t} tint={tint} krot={false} />
  <group position={[-1.6, 0, -2.2]} rotation={[0, 0.7, 0]}><Mech v="kuvalda" p={[0, 0, 0]} pose={KNEEL} headless wound={1} eye={0} drillA={{ spin: 0, len: 3.6 }} /></group>
  <Grave p={GRAVE} t={t} />
  <Shilo p={SHILO_P} ry={-0.5} eyes={shiloEyes} spin={0} hatch={hatch} />
</>;
const CampSet: React.FC<{ t: number; fireK?: number; burning?: number }> = ({ t, fireK = 1, burning = 0 }) => <>
  <Sky4 pal={PAL_NIGHT} /><Light pal={PAL_NIGHT} k={1.2} fog="#141a30" near={25} far={260} />
  <Field t={t} tint="#4a5a8a" krot={false} />
  <Campfire p={[0, 0, 0]} t={t} k={fireK} />
  {[[-3.6, -3.2, 0.4], [3.4, -3.6, -0.5], [-6, -1.2, 0.9], [6.2, -1.5, -0.8], [0.4, -6.5, 0]].map(([x, z, r], i) => <Tent key={i} p={[x, 0, z]} ry={r} color={i % 2 ? "#8a6a4a" : "#6e5a48"} glow={burning > 0 && i % 2 ? burning * 0.8 : 0.08} />)}
  {burning > 0 ? [[3.4, -3.6], [6.2, -1.5]].map(([x, z], i) => <Campfire key={i} p={[x, 1.2, z]} t={t + i} k={burning * 1.4} />) : null}
  <group position={[-12, 0, -14]} rotation={[0, 0.9, 0]}><Mech v="kuvalda" p={[0, 0, 0]} pose={KNEEL} headless wound={1} eye={0} drillA={{ spin: 0, len: 3.6 }} /></group>
</>;
const sitGround = add({ ...NEUTRAL, hipF: -1.55, kneeF: 2.45, hipB: -1.45, kneeB: 2.35, lean: 0.38, shF: -0.95, elF: -1.5, shB: -0.85, elB: -1.5 }, {});

// ===================== ХУК: торнадо из будущего =====================
const TornadoShot: React.FC<{ t: number; tl: number; hitT: number; sky?: SkyPal }> = ({ t, tl, hitT, sky = PAL_NIGHT }) => {
  const k = smoother(tl / 1.3), hit = t > hitT, after = t - hitT;
  const firePose: MechPose = { lean: 0.22, aA: { x: 1.5, z: 0.1, e: 0.05 }, aB: { x: -0.3, z: 0.45, e: 0.6 }, lA: { h: 0.5, k: 0.4 }, lB: { h: -0.45, k: 0.3 } };
  return <>
    <Sky4 pal={sky} /><Light pal={sky} k={0.9} fog="#141a30" near={30} far={260} />
    <Field t={t} tint="#3a4a7a" krot={false} />
    <Taran p={[0, 0, 0]} ry={Math.PI} pose={firePose} t={t} glow={1} />
    <pointLight position={[-3.5, 6, 4]} color="#b8c8ff" intensity={70} distance={16} decay={2} />
    <group position={[-1.0, 4.35, -4.6]} rotation={[-Math.PI / 2, 0, 0]}><SpiralTornado t={t} k={k} len={13} r0={0.7} r1={3.4} /></group>
    <Raven p={[-1.0 + (hit ? after * 2 : 0), 1.2 + (hit ? -after * after * 4 : 0), -17]} ry={0} rx={0.2} rz={hit ? after * 1.4 : 0} t={t} lamp={hit ? 0 : 1} beam={!hit} />
    {hit ? <><FallBurst t={t} t0={hitT} p0={[-1, 5.5, -16]} n={260} up={8} spread={12} life={2.6} seed={61} color="#9ff0ff" pt={0.12} />
      <FallBurst t={t} t0={hitT} p0={[-1, 5.5, -16]} n={200} up={6} spread={10} life={2.2} seed={62} color="#ff8ad8" pt={0.1} />
      <Haze pos={[-1, 5.5, -15]} size={[22, 22]} color="#ffffff" opacity={0.9 * (1 - c01(after / 1.4))} /></> : null}
    <Dust t={t} center={[-1, 3, -6]} size={[10, 8, 16]} n={300} pt={0.05} color="#c8b0ff" />
  </>;
};
export const Hook5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  shot(cam, t, 0, 6.0, { pos: [-4.8, 1.4, 7.4], look: [-1.0, 5.0, -10], fov: 52 }, { pos: [-4.4, 1.5, 6.2], look: [-1.0, 5.4, -10], fov: 50 }, t > EV5.hookHit ? 0.05 * (1 - c01((t - EV5.hookHit) / 1.0)) : 0.01);
  return <>
    <TornadoShot t={t} tl={t - 0.2} hitT={EV5.hookHit} />
    {grade({ t, focus: 8, coc: 6, bloom: 1.3, bloomThr: 0.7, sat: 1.2, lift: [0.06, 0.05, 0.1], gain: [1.15, 1.1, 1.2], vignette: 0.4, fade: c01((t - 5.9) / 0.15) })}
    {flashPlane(cam, c01((t - EV5.hookHit) / 0.05) * (1 - c01((t - EV5.hookHit - 0.05) / 0.4)))}
  </>;
};

// ===================== ДЕПРЕССИЯ: три дня у могилы =====================
const LEVA_SIT: [number, number, number] = [1.25, -0.62, 1.35];
export const Grief5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const k = c01((t - 7.5) / 14), pal = k < 0.45 ? lerpPal(PAL_GREY, PAL_DUSK, k / 0.45) : lerpPal(PAL_DUSK, PAL_NIGHT, (k - 0.45) / 0.55);
  const sh = t < 13.0 ? 0 : t < 16.6 ? 1 : 2;
  if (sh === 0) shot(cam, t, 7.5, 13.0, { pos: [6.8, 1.3, 10.8], look: [0.2, 1.7, -0.6], fov: 44 }, { pos: [5.6, 1.25, 9.2], look: [0.3, 1.6, -0.5], fov: 43 });
  else if (sh === 1) shot(cam, t, 13.0, 16.6, { pos: [2.35, 0.95, 4.4], look: [1.2, 0.7, 1.3], fov: 38 }, { pos: [2.2, 0.95, 4.0], look: [1.2, 0.72, 1.3], fov: 37 });
  else shot(cam, t, 16.6, 21.5, { pos: [3.1, 1.15, 5.4], look: [1.5, 0.85, 1.3], fov: 41 }, { pos: [3.0, 1.15, 5.1], look: [1.5, 0.87, 1.3], fov: 40 });
  const zw = smoother((t - EV5.zina[0]) / 1.4), crouch = c01((t - 18.0) / 0.4) * (1 - c01((t - 20.2) / 0.4)), leave = smoother((t - 20.3) / 1.2);
  const touch = c01((t - EV5.touch) / 0.3) * (1 - c01((t - 20.2) / 0.3));
  const zx = 3.8 - zw * 1.7 + leave * 2.2, walking = (t > 16.6 && t < 18.0) || t > 20.3;
  const zP = add(walking ? add(NEUTRAL, walk(t * 7, 0.7)) : { ...NEUTRAL, hipF: -1.0 * crouch, kneeF: 1.6 * crouch, hipB: -0.8 * crouch, kneeB: 1.4 * crouch, lean: 0.35 * crouch, shF: -0.3 - touch * 1.1, elF: -0.4, bob: crouch * 70 }, idle(t, 4, 0.6));
  return <>
    <GraveSet t={t} pal={pal} k={0.8 - k * 0.1} tint={tintFor(k)} fog={k < 0.5 ? "#9aa0aa" : "#1a2038"} />
    <Card draw={refDraw("leva", { t, helmet: false, face: { look: -0.2, lookY: 0.8, brow: 0.6, sad: 0.9, blink: blink5(t, 2) * 0.6 + 0.2 }, pose: add(sitGround, idle(t, 1, 0.3)) }, k > 0.5 ? RIM_COOL : RIM_WARM)} pos={LEVA_SIT} heightM={2.3} tint={k > 0.5 ? "#a8b0d0" : "#d8d0cc"} />
    {sh === 2 && t < 21.4 ? <Card draw={refDraw("zina", { t, face: { look: -0.6, lookY: 0.4, sad: 0.7, brow: 0.6, blink: blink5(t, 9) }, pose: zP, dir: t > 20.3 ? -1 : 1 }, RIM_COOL)} pos={[zx, 0, 1.75]} heightM={2.3} tint="#b8bcd8" /> : null}
    {t > EV5.bowl ? <Bowl p={[1.75, 0.04, 1.75]} t={t} steam={1 - c01((t - 19.5) / 2)} /> : null}
    <Dust t={t} center={[1, 1.2, 0.8]} size={[5, 2.5, 4]} n={120} pt={0.012} color="#dfe6f0" />
    {grade({ t, focus: sh === 0 ? 9 : 3.6, coc: sh === 0 ? 6 : 9, sat: 0.72, bloom: 0.6, gain: [1.15, 1.12, 1.18], lift: [0.08, 0.08, 0.11], vignette: 0.42, fade: c01((7.9 - t) / 0.4) })}
  </>;
};

// ===================== ВОСПОМИНАНИЕ =====================
export const Memory5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  if (t >= EV5.snap) {
    shot(cam, t, 30.0, 31.5, { pos: [2.2, 0.95, 4.0], look: [1.2, 0.72, 1.3], fov: 37 }, { pos: [2.15, 0.95, 3.9], look: [1.2, 0.72, 1.3], fov: 37 });
    return <>
      <GraveSet t={t} pal={PAL_NIGHT} k={0.75} tint="#3a4a7a" fog="#1a2038" />
      <Card draw={refDraw("leva", { t, helmet: false, face: { look: 0.6, lookY: 0.2, brow: 0.8, sad: 1, blink: 0 }, pose: add(sitGround, idle(t, 1, 0.3)) }, RIM_COOL)} pos={LEVA_SIT} heightM={2.3} tint="#a8b0d0" />
      {grade({ t, focus: 3.4, coc: 9, sat: 0.6, vignette: 0.5 })}
      {flashPlane(cam, 1 - c01((t - EV5.snap) / 0.25))}
    </>;
  }
  const two = t >= EV5.ruffle[0];
  if (!two) shot(cam, t, 21.5, 27.4, { pos: [2.0, 1.25, 4.8], look: [1.0, 2.05, 0.4], fov: 42 }, { pos: [1.85, 1.3, 4.3], look: [1.0, 2.1, 0.4], fov: 41 });
  else shot(cam, t, 27.4, 30.0, { pos: [0.85, 1.95, 2.7], look: [0.7, 1.85, 0.4], fov: 37 }, { pos: [0.82, 1.95, 2.55], look: [0.7, 1.86, 0.4], fov: 36 });
  const laugh = Math.abs(Math.sin(t * 15));
  const rub = two ? Math.sin(t * 14) * 0.15 : 0;
  return <>
    <Sky4 pal={PAL_DAY} /><Light pal={PAL_DAY} fog="#e8d0b0" near={40} far={280} />
    <Field t={t} tint="#ffe8c8" />
    <Card draw={refDraw("grom", { t, wind: 0.5, face: { mouth: Math.max(mouth5(t, LN5.G11m), laugh * 0.25), smile: 1, brow: 0.6, look: two ? -0.7 : 0.2, lookY: two ? 0.3 : -0.6, eyeLight: 0.6, blink: blink5(t, 3) },
      pose: add(two ? { ...NEUTRAL, shB: -2.0 + rub, elB: -0.7, shF: -0.3, elF: -0.4, lean: 0.05 } : { ...NEUTRAL, shF: -2.5, elF: -0.2, shB: -2.4, elB: -0.2, lean: -0.06 }, idle(t, 2)), dir: two ? -1 : 1 }, RIM_WARM)}
      pos={[two ? 1.05 : 1.0, 1.0, 0.35]} heightM={2.55} tint="#fff0dc" />
    <Card draw={refDraw("leva", { t, helmet: true, face: { lampOn: false, smile: 0.8, mouth: two ? 0.3 : 0.15, look: 0.7, lookY: -0.4, eyeLight: 0.6, blink: blink5(t, 6) }, pose: add({ ...NEUTRAL, headY: two ? Math.abs(rub) * 20 : 0 }, idle(t, 5)) }, RIM_WARM)} pos={[0.3, 0.95, 0.45]} heightM={2.3} tint="#fff0dc" />
    <Dust t={t} center={[0.6, 2, 0.4]} size={[6, 3, 4]} n={150} pt={0.02} color="#fff0c0" />
    {grade({ t, focus: two ? 2.3 : 4.3, coc: 12, bloom: 1.1, bloomThr: 0.75, sat: 0.85, lift: [0.13, 0.1, 0.06], gain: [1.28, 1.12, 0.86], vignette: 0.62, grain: 0.07 })}
    {flashPlane(cam, 1 - c01((t - 21.5) / 0.35), "#fff4d8")}
  </>;
};

// ===================== ПОПЫТКА ЗАВЕСТИ ШИЛО =====================
export const TryKey5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < EV5.climb[0] ? 0 : t < 37.5 ? 1 : t < 39.5 ? 2 : t < 46.0 ? 3 : 4;
  if (sh === 3) {
    shot(cam, t, 39.5, 46.0, { pos: [0, 1.0, 1.5], look: [0, 1.0, 0], fov: 36 }, { pos: [0, 1.0, 1.3], look: [0, 1.0, 0], fov: 35 });
    const ap = smoother((t - 39.5) / 0.4), slide = smoother((t - 40.7) / 0.7), tr = 1 - c01((t - 41.4) / 0.3) * 0.7;
    const tryK = t > EV5.turnTry[0] && t < EV5.turnTry[1] ? Math.sin((t - EV5.turnTry[0]) * 9) * 0.18 * Math.sin(Math.PI * (t - EV5.turnTry[0]) / (EV5.turnTry[1] - EV5.turnTry[0])) : 0;
    const kx = (1 - ap) * 300 + ap * (1 - slide) * 70 + Math.sin(t * 31) * 9 * tr, ky = (1 - ap) * -220 + ap * (1 - slide) * -95 + Math.sin(t * 27) * 7 * tr;
    return <>
      <color attach="background" args={["#060707"]} />
      <Card draw={keyholeDraw({ kx, ky, rot: tryK, glow: 0, inserted: slide, t })} pos={[0, 0.45, 0]} heightM={1.15} cw={900} ch={1100} billboard={false} tint="#c8d8d0" />
      <pointLight position={[0.6, 1.4, 1]} color="#9fb8ff" intensity={3} distance={4} decay={2} />
      {grade({ t, focus: 1.4, coc: 8, sat: 0.8, vignette: 0.55 })}
    </>;
  }
  if (sh === 2 || sh === 4) {
    const t0 = sh === 2 ? 37.5 : 46.0, t1 = sh === 2 ? 39.5 : 51.0;
    shot(cam, t, t0, t1, { pos: [0, 1.62, 1.35], look: [0, 1.6, 0], fov: 36 }, { pos: [0, 1.62, 1.12], look: [0, 1.61, 0], fov: 35 }, 0.002);
    const power = sh === 2 ? 0.05 : 0.05 * (1 - c01((t - EV5.dark) / 0.4));
    const base = bustDraw("leva", { helmet: false, face: { mouth: sh === 4 ? mouth5(t, LN5.L44, 0.8) : 0, sad: sh === 4 ? 1 : 0.7, brow: sh === 4 ? 1 : 0.6, look: 0, lookY: sh === 2 ? 0.8 : 0.4, blink: blink5(t, 4), headTilt: sh === 4 ? Math.sin(t * 25) * 0.006 : 0 } }, RIM_COOL);
    return <>
      <color attach="background" args={["#050606"]} />
      <Cockpit t={t} tone="#141c1a" light="#5a8a70" power={power} />
      <Card draw={sh === 4 ? withTears(base, 1, t) : base} pos={[0, 1.08, 0]} heightM={1.0} cw={900} ch={1100} tint={sh === 4 && t > EV5.dark ? "#7888a8" : "#9cb0c0"} />
      {grade({ t, focus: 1.3, coc: 12, sat: 0.75, vignette: 0.6 })}
    </>;
  }
  if (sh === 0) shot(cam, t, 31.5, 34.5, { pos: [6.0, 1.15, 3.4], look: [1.8, 0.95, -0.2], fov: 42 }, { pos: [5.6, 1.15, 2.9], look: [2.0, 0.95, -0.4], fov: 41 });
  else shot(cam, t, 34.5, 37.5, { pos: [4.6, 0.9, -4.0], look: [2.5, 1.5, -1.3], fov: 42 }, { pos: [4.4, 0.95, -3.7], look: [2.5, 1.6, -1.3], fov: 41 });
  const stand = smoother((t - 31.5) / 0.7), wk = smoother((t - 32.2) / 2.3);
  const lp = sh === 0 ? (t < 32.2 ? add(keyPose(t, [[31.5, sitGround], [32.2, NEUTRAL]], 0.7), {}) : add(NEUTRAL, walk(t * 6.5, 0.7))) : { ...NEUTRAL, shF: -2.4, elF: -0.5, shB: -2.2, elB: -0.6, hipF: -0.9, kneeF: 1.2 };
  const cl = smoother((t - 34.8) / 1.4), sink = smoother((t - 36.4) / 0.9);
  const lpos: [number, number, number] = sh === 0 ? [1.25 + wk * 0.95, -0.62 * (1 - stand), 1.35 - wk * 1.75] : [2.5, cl * 1.45 - sink * 1.0, -2.25 + cl * 0.35];
  return <>
    <GraveSet t={t} pal={PAL_NIGHT} k={0.8} tint="#3a4a7a" fog="#1a2038" hatch={smoother((t - 34.5) / 0.8) * (1 - smoother((t - 37.2) / 0.3))} />
    <Card draw={refDraw("leva", { t, helmet: false, face: { look: 0.5, lookY: sh === 1 ? -0.5 : 0.3, brow: 0.7, sad: 0.8, blink: blink5(t, 2) }, pose: add(lp, idle(t, 1, 0.5)) }, RIM_COOL)} pos={lpos} heightM={2.3} tint="#b0b8d8" opacity={sh === 1 ? 1 - c01((t - 37.0) / 0.4) : 1} />
    {grade({ t, focus: sh === 0 ? 4.2 : 2.6, coc: 9, sat: 0.8, vignette: 0.45 })}
  </>;
};

// ===================== СТАРЕЙШИНА у костра =====================
export const Elder5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < 54.6 ? 0 : t < 57.9 ? 1 : 2;
  if (sh === 0) shot(cam, t, 51.0, 54.6, { pos: [0.1, 1.35, 2.3], look: [0, 1.6, -1.4], fov: 40 }, { pos: [0.1, 1.35, 2.0], look: [0, 1.62, -1.4], fov: 39 });
  else if (sh === 1) shot(cam, t, 54.6, 57.9, { pos: [0.3, 1.45, 7.0], look: [0, 0.9, 0], fov: 46 }, { pos: [0.25, 1.4, 6.4], look: [0, 0.9, 0], fov: 45 });
  else shot(cam, t, 57.9, 59.0, { pos: [1.7, 1.27, 2.9], look: [1.6, 1.24, 1.5], fov: 35 }, { pos: [1.7, 1.27, 2.8], look: [1.6, 1.24, 1.5], fov: 35 });
  const fireT = "#ffc8a0";
  const ring: [number, number, "leva" | "grom" | "zina"][] = [[-1.6, -1.2, "grom"], [-0.8, -1.9, "zina"], [0.9, -1.8, "leva"], [1.7, -1.0, "grom"], [-2.2, 0.3, "leva"], [2.3, 0.5, "zina"]];
  return <>
    <CampSet t={t} />
    {sh === 0 ? <Card draw={elderDraw2({ t, thump: Math.max(0, Math.sin((t - 54.7) * 3)) * c01((t - 54.7) / 0.1) * (1 - c01((t - 56) / 0.2)), glint: 0.2 })} pos={[0, 0.05, -1.4]} heightM={3.0} cw={900} ch={1300} anchorY={0} tint={fireT} /> : null}
    {sh === 1 ? <>{ring.map(([x, z, w], i) => <Card key={i} draw={crowdDraw(w, add({ ...NEUTRAL, headY: 14, lean: 0.08 }, idle(t, i, 0.3)), t, "rgba(255,170,90,0.95)")} pos={[x, 0, z]} heightM={w === "grom" ? 2.45 : 2.25} tint="#ffffff" />)}
      <Card draw={refDraw("zina", { t, face: { lookY: 0.6, sad: 0.8, brow: 0.6, blink: blink5(t, 9) }, pose: add(NEUTRAL, idle(t, 9, 0.4)) }, RIM_WARM)} pos={[-1.2, 0, 1.1]} heightM={2.3} tint={fireT} /></> : null}
    {sh === 2 ? <Card draw={bustDraw("leva", { helmet: false, face: { look: -0.3, lookY: 0.7, sad: 0.9, brow: 0.7, blink: blink5(t, 4) } }, RIM_WARM)} pos={[1.6, 0.7, 1.5]} heightM={1.0} cw={900} ch={1100} tint={fireT} /> : null}
    {grade({ t, focus: sh === 0 ? 3.0 : sh === 1 ? 6.5 : 1.4, coc: sh === 1 ? 7 : 12, sat: 0.95, bloom: 0.9, vignette: 0.5 })}
  </>;
};

// ===================== КАПСУЛА =====================
const POD: [number, number, number] = [5, 0, 6];
export const Pod5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < EV5.podFall[1] ? 0 : t < EV5.open[0] ? 1 : t < 67.7 ? 2 : 3;
  const fall = c01((t - EV5.podFall[0]) / (EV5.podFall[1] - EV5.podFall[0])), landed = t >= EV5.podFall[1];
  const pp: [number, number, number] = landed ? POD : [POD[0] - 34 * (1 - fall), 70 * (1 - fall) * (1 - fall * 0.3), POD[2] - 30 * (1 - fall)];
  const open = smoother((t - EV5.open[0]) / (EV5.open[1] - EV5.open[0]));
  if (sh === 0) shot(cam, t, 59.0, 61.8, { pos: [-2.5, 1.2, 18], look: [1, 9, -4], fov: 54 }, { pos: [-2.3, 1.2, 17], look: [3, 4, 2], fov: 52 });
  else if (sh === 1) shot(cam, t, 61.8, 66.4, { pos: [0.4, 1.35, 13.5], look: [4.6, 1.2, 6.2], fov: 44 }, { pos: [1.5, 1.35, 11.6], look: [4.8, 1.3, 6.1], fov: 43 }, 0.03 * (1 - c01((t - 61.8) / 0.6)));
  else if (sh === 2) shot(cam, t, 66.4, 67.7, { pos: [6.6, 1.0, 9.6], look: [5.0, 1.3, 6.0], fov: 44 }, { pos: [6.5, 1.0, 9.3], look: [5.0, 1.4, 6.0], fov: 43 });
  else shot(cam, t, 67.7, 72.0, { pos: [5.05, 1.32, 7.45], look: [5.0, 1.28, 6.05], fov: 35 }, { pos: [5.05, 1.32, 7.25], look: [5.0, 1.29, 6.05], fov: 34 });
  const wk = smoother((t - EV5.approach[0]) / (EV5.approach[1] - EV5.approach[0]));
  const lpos: [number, number, number] = [1.6 + wk * 2.3, 0, 10.2 - wk * 2.4];
  const pick = (g: CanvasRenderingContext2D, h: [number, number, number]) => drawPick(g, [h[0], h[1]], h[2] + 2.6, 0.15);
  const shield = c01((t - EV5.open[0]) / 0.3);
  return <>
    <Sky4 pal={PAL_NIGHT} /><Light pal={PAL_NIGHT} k={0.85} fog="#141a30" near={25} far={260} />
    <Field t={t} tint="#3a4a7a" krot={false} />
    <group position={[-6, 0, -6]} rotation={[0, 0.9, 0]}><Mech v="kuvalda" p={[0, 0, 0]} pose={KNEEL} headless wound={1} eye={0} drillA={{ spin: 0, len: 3.6 }} /></group>
    <group scale={0.6} position={[pp[0] * 0.4, pp[1] * 0.4, pp[2] * 0.4]}><Pod p={pp} open={sh === 3 ? 1 : open} glow={landed ? 0.35 + 0.15 * Math.sin(t * 3) - open * 0.15 : 1} white /></group>
    {!landed ? <Beam from={[pp[0] - 17, pp[1] + 35, pp[2] - 15]} to={[pp[0], pp[1] + 2, pp[2]]} r0={0.2} r1={1.6} color="#bfe8ff" opacity={0.45} /> : null}
    <Haze pos={[pp[0], pp[1] + 1.4, pp[2]]} size={[landed ? 4 + open * 3 : 6, landed ? 4 + open * 3 : 6]} color="#bfe8ff" opacity={landed ? 0.3 + open * 0.25 : 0.8} />
    <pointLight position={[POD[0], 2, POD[2] + 1]} color="#bfe8ff" intensity={landed ? 8 + open * 12 : 0} distance={12} decay={2} />
    <FallBurst t={t} t0={EV5.podFall[1]} p0={[POD[0], 0.3, POD[2]]} n={200} up={5} spread={9} life={2.2} seed={71} color="#6a6070" pt={0.14} />
    {landed ? <mesh position={[POD[0], 0.05, POD[2]]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[(t - EV5.podFall[1]) * 9, (t - EV5.podFall[1]) * 9 + 0.6, 48]} /><meshBasicMaterial color="#bfe8ff" transparent opacity={0.6 * (1 - c01((t - EV5.podFall[1]) / 0.8))} toneMapped={false} side={THREE.DoubleSide} /></mesh> : null}
    {sh === 1 || sh === 2 ? <Card draw={refDraw("leva", { t, helmet: false, face: { look: 0.5, lookY: -0.1, brow: 0.9, sad: 0.2, mouth: sh === 2 ? 0.3 : 0, eyeLight: open, blink: blink5(t, 2) }, pose: add(sh === 2 ? { ...NEUTRAL, shB: -2.3 * shield, elB: -1.7 * shield, shF: -0.4, elF: -0.6 } : add(NEUTRAL, walk(t * 5, 0.55 * (wk < 1 ? 1 : 0))), idle(t, 1, 0.5)), frontProp: pick } as never, RIM_COOL)} pos={lpos} heightM={2.3} tint="#c0c8e8" /> : null}
    {sh === 3 ? <Card draw={bustDraw("soyka", { face: { mouth: mouth5(t, LN5.S41, 0.8), look: -0.3, lookY: -0.5, brow: 0.5, smile: c01((t - 70.2) / 0.8) * 0.4, eyeLight: 0.8, blink: t < EV5.wake ? 1 : t < 68.0 ? 0.6 - (t - EV5.wake) : blink5(t, 8) } }, RIM_COOL)} pos={[5.0, 0.76, 6.05]} heightM={1.0} cw={900} ch={1100} tint="#e4ecff" /> : null}
    <Dust t={t} center={[POD[0], 1.5, POD[2]]} size={[6, 3, 6]} n={160} pt={0.02} color="#cfe8ff" />
    {grade({ t, focus: sh === 0 ? 20 : sh === 3 ? 1.4 : 6, coc: sh === 3 ? 12 : 7, bloom: 1.1, bloomThr: 0.75, sat: 1.0, vignette: 0.45 })}
    {flashPlane(cam, c01((t - EV5.podFall[1]) / 0.04) * (1 - c01((t - EV5.podFall[1] - 0.05) / 0.4)), "#dff4ff")}
  </>;
};

// ===================== РАЗГОВОР С СОЙКОЙ =====================
const LV: [number, number, number] = [-0.35, 0.36, 0], SY: [number, number, number] = [0.45, 0.36, 0.05];
const TalkSet: React.FC<{ t: number }> = ({ t }) => <>
  <Sky4 pal={{ ...PAL_NIGHT, stars: 1.3 }} /><Light pal={PAL_NIGHT} k={0.8} fog="#141a30" near={25} far={260} />
  <Field t={t} tint="#3a4a7a" krot={false} />
  <mesh position={[0.05, 0.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.22, 1.9, 10]} /><meshStandardMaterial color="#4a3424" roughness={1} flatShading /></mesh>
  <Campfire p={[0.1, 0, 1.3]} t={t} k={0.45} />
  <group position={[-2.8, 0, -4.2]} rotation={[0, 0.6, 0]}><Mech v="kuvalda" p={[0, 0, 0]} pose={KNEEL} headless wound={1} eye={0} drillA={{ spin: 0, len: 3.6 }} /></group>
  <Shilo p={[1.6, 0, -3.2]} ry={-0.4} eyes={0.06} />
  <Grave p={[-0.6, 0, -2.0]} t={t} wind={0.6} />
  <Dust t={t} center={[0, 1.2, 0.5]} size={[4, 2, 3]} n={90} pt={0.012} color="#ffd8a0" />
</>;
export const Talk5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < 75.7 ? "S" : t < 81.4 ? "L" : t < 86.5 ? "two" : t < 91.3 ? "S" : t < 92.9 ? "L" : t < 97.0 ? "S" : "L";
  const segs: [number, number][] = [[72, 75.7], [75.7, 81.4], [81.4, 86.5], [86.5, 91.3], [91.3, 92.9], [92.9, 97], [97, 98.5]];
  const [t0, t1] = segs.find(([a, b]) => t >= a && t < b) ?? [97, 98.5];
  if (sh === "two") shot(cam, t, t0, t1, { pos: [0.05, 1.0, 3.7], look: [0.05, 0.95, 0], fov: 40 }, { pos: [0.05, 1.0, 3.25], look: [0.05, 0.97, 0], fov: 39 });
  else { const x = sh === "S" ? SY[0] : LV[0]; shot(cam, t, t0, t1, { pos: [x + (sh === "S" ? -0.12 : 0.12), 1.27, 1.45], look: [x, 1.25, 0], fov: 35 }, { pos: [x + (sh === "S" ? -0.1 : 0.1), 1.27, 1.28], look: [x, 1.26, 0], fov: 34 }); }
  const smileL = c01((t - EV5.smile) / 0.8);
  const sFace = { mouth: mouth5(t, LN5.S42) + mouth5(t, LN5.S43) + mouth5(t, LN5.S44), look: -0.7, lookY: t < 75.7 ? 0.5 : t > 86.5 && t < 91.3 ? -0.6 : 0, brow: t > 86.5 && t < 91.3 ? 0.5 : 0.2, smile: t > 83.4 && t < 85 ? 0.9 : t > 92.9 ? 0.8 : 0.35, eyeLight: 0.7, blink: blink5(t, 8) };
  const lFace = { mouth: mouth5(t, LN5.L45, 0.7) + mouth5(t, LN5.L46, 0.7), look: 0.7, lookY: t < 81.4 ? 0.2 : 0, brow: 0.4, sad: 0.5 - smileL * 0.5, smile: t > 76 && t < 81.4 ? 0.35 : smileL * 0.8, eyeLight: 0.4 + smileL * 0.5, blink: blink5(t, 4) };
  return <>
    <TalkSet t={t} />
    {sh === "two" ? <>
      <Card draw={refDraw("leva", { t, helmet: false, face: lFace, pose: add({ ...SIT, shF: -0.7, elF: -1.4 }, idle(t, 1, 0.5)) }, RIM_WARM)} pos={LV} heightM={2.3} tint="#f0c8b0" />
      <Card draw={refDraw("soyka", { t, face: sFace, pose: add({ ...SIT, shF: -0.3, elF: -1.3 }, idle(t, 6, 0.5)) }, RIM_COOL)} pos={SY} heightM={2.3} tint="#f0d0c0" />
    </> : sh === "S" ? <Card draw={bustDraw("soyka", { face: sFace }, RIM_COOL)} pos={[SY[0], 0.72, SY[2]]} heightM={1.0} cw={900} ch={1100} tint="#f4d8c8" />
      : <Card draw={bustDraw("leva", { helmet: false, face: lFace }, RIM_WARM)} pos={[LV[0], 0.72, LV[2]]} heightM={1.0} cw={900} ch={1100} tint="#f4d0b8" />}
    {grade({ t, focus: sh === "two" ? 3.5 : 1.35, coc: 12, bloom: 0.95, sat: 1.0, vignette: 0.45 })}
  </>;
};

// ===================== ВОРОНЫ =====================
const ravenPath = (t: number, i: number): [number, number, number] => {
  const k = smoother((t - EV5.dive[0] - i * 0.3) / 1.8);
  const st: [number, number, number][] = [[-7, 22, -12], [4, 24, -16], [10, 20, -8]], en: [number, number, number][] = [[-3.5, 6.5, -1], [2.5, 8.5, -4], [5.5, 5.5, 1]];
  return st[i].map((v, j) => v + (en[i][j] - v) * k + (j === 1 ? Math.sin(t * 1.3 + i) * 0.6 : 0)) as [number, number, number];
};
export const Ravens5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < 101.2 ? 0 : t < EV5.grab ? 1 : t < 106.0 ? 2 : 3;
  if (sh === 0) shot(cam, t, 98.5, 101.2, { pos: [0.5, 1.3, 13], look: [1, 9, -6], fov: 54 }, { pos: [0.5, 1.3, 12], look: [1, 8, -6], fov: 54 });
  else if (sh === 1) shot(cam, t, 101.2, 103.0, { pos: [0.1, 1.35, 2.3], look: [0, 1.6, -1.4], fov: 40 }, { pos: [0.1, 1.35, 2.1], look: [0, 1.62, -1.4], fov: 40 }, 0.01);
  else shot(cam, t, 106.0, 108.5, { pos: [1.7, 1.27, 2.95], look: [1.6, 1.25, 1.5], fov: 35 }, { pos: [1.7, 1.27, 2.7], look: [1.6, 1.26, 1.5], fov: 34 }, 0.003);
  const burning = c01((t - 100.5) / 1.5);
  const g = smoother((t - (EV5.grab - 1.0)) / 1.0), up = smoother((t - (EV5.grab + 0.3)) / 2.5);
  const rp: [number, number, number] = sh === 2 ? [-8 + g * 8 + up * 6, 9 - g * 5.4 + up * 8, -3 + g * 3 - up * 3] : [0, 0, 0];
  const grabbed = t > EV5.grab + 0.2;
  if (sh === 2) { const c: Cam = { pos: [rp[0] * 0.6 + 2.6, 1.4 + rp[1] * 0.25, rp[2] + 9.5], look: [rp[0] * 0.8 + 0.3, Math.max(2.2, rp[1] - 1.6), rp[2]], fov: 50 }; shot(cam, t, 103, 106, c, c, 0.01); }
  const sweep = 0.5 + 0.5 * Math.sin(t * 2.6);
  return <>
    <CampSet t={t} burning={burning} />
    {sh !== 2 ? [0, 1, 2].map((i) => <Raven key={i} p={ravenPath(t, i)} ry={Math.PI * 0.15 * (i - 1)} t={t} seed={i * 2} />) : <Raven p={rp} ry={-0.6 + up * 0.4} rx={0.5 - up * 0.6} t={t} seed={3} />}
    {sh === 1 ? <>
      <Card draw={elderDraw2({ t, thump: 0.6, glint: 0.4 })} pos={[0, 0.05, -1.4]} heightM={3.0} cw={900} ch={1300} anchorY={0} tint="#ffc0a0" />
      {[0, 1, 2].map((i) => <Card key={i} draw={crowdDraw(i === 1 ? "zina" : "grom", add(NEUTRAL, run(t * 11 + i, 0.9)), t, "rgba(255,170,90,0.95)")} pos={[-3 + ((t - 101 + i * 0.7) * 3.2) % 6, 0, -3.5 - i * 0.6]} heightM={2.3} tint="#ffffff" />)}
    </> : null}
    {sh === 2 ? <Card draw={refDraw("soyka", { t, face: { mouth: mouth5(t, LN5.S45), brow: 1, sad: 0.6, look: -0.4, lookY: grabbed ? 0.5 : -0.4, blink: 0 }, pose: grabbed ? { ...NEUTRAL, shF: -2.6, elF: -0.4, shB: -2.4, elB: -0.5, hipF: -0.4, kneeF: 0.8, hipB: 0.3, kneeB: 0.6 } : add(NEUTRAL, run(t * 10, 0.8)) }, RIM_COOL)}
      pos={grabbed ? [rp[0] + 0.2, rp[1] - 3.4, rp[2] + 0.9] : [0.8 - (t - 103) * 0.5, 0, 1.2]} heightM={2.3} tint="#e8ecff" /> : null}
    {sh === 3 ? <Card draw={withGoggles(bustDraw("leva", { helmet: false, face: { brow: 1, sad: 0.7, look: 0, lookY: -0.6, mouth: 0.25, eyeLight: sweep, blink: 0 } }, RIM_COOL), 0)} pos={[1.6, 0.7, 1.5]} heightM={1.0} cw={900} ch={1100} tint={"#" + new THREE.Color("#a8b8e8").lerp(new THREE.Color("#ffffff"), sweep * 0.6).getHexString()} /> : null}
    <Dust t={t} center={[0, 3, 0]} size={[14, 7, 12]} n={220} pt={0.04} color="#ffc090" />
    {grade({ t, focus: sh === 0 ? 14 : sh === 2 ? 8 : sh === 1 ? 3.0 : 1.3, coc: sh === 3 || sh === 1 ? 12 : 6, bloom: 1.0, sat: 1.05, vignette: 0.45 })}
  </>;
};

// ===================== РЕШЕНИЕ =====================
export const Decision5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  const sh = t < 115.0 ? 0 : t < 116.5 ? 1 : t < 118.5 ? 2 : t < 119.9 ? 3 : t < 120.6 ? 4 : 5;
  if (sh === 0 || sh === 1) {
    shot(cam, t, sh === 0 ? 108.5 : 115.0, sh === 0 ? 115.0 : 116.5, { pos: [0, 1.6, sh === 0 ? 1.25 : 1.2], look: [0, 1.6, 0], fov: sh === 0 ? 32 : 34 }, { pos: [0, 1.6, sh === 0 ? 0.95 : 1.1], look: [0, 1.61, 0], fov: sh === 0 ? 30 : 33 }, 0.002);
    const wake = smoother((t - LN5.G35m[0]) / 0.8), gog = sh === 1 ? smoother((t - EV5.goggles[0]) / 1.2) : 0;
    const ghost = c01((t - 109.2) / 0.6) * (1 - c01((t - 114.6) / 0.6));
    const base = bustDraw("leva", { helmet: false, face: { brow: 1 - wake * 0.3, sad: 0.8 - wake * 0.8, look: 0, lookY: 0.4 - wake * 0.5, eyeLight: wake, blink: 0, mouth: 0 } }, RIM_COOL);
    return <>
      <color attach="background" args={["#050508"]} />
      <Haze pos={[-0.1, 1.85, -0.55]} size={[1.8, 1.8]} color="#ffb070" opacity={0.5 * ghost} />
      {ghost > 0 ? <Card draw={bustDraw("grom", { face: { mouth: mouth5(t, LN5.G34m) + mouth5(t, LN5.G35m), smile: t > 113 ? 0.6 : 0.2, brow: t > 113 ? 0.2 : 0.9, eyeLight: 0.6, blink: 0 } }, RIM_WARM)} pos={[-0.1, 1.22, -0.45]} heightM={1.15} cw={900} ch={1100} tint="#ffc890" opacity={0.4 * ghost} /> : null}
      <Card draw={withGoggles(base, gog)} pos={[0, 1.06, 0]} heightM={1.0} cw={900} ch={1100} tint={"#" + new THREE.Color("#8090b8").lerp(new THREE.Color("#f0e8e0"), wake).getHexString()} />
      {grade({ t, focus: 1.1, coc: 12, bloom: 1.0, sat: 0.9, vignette: 0.6 })}
    </>;
  }
  if (sh === 4) {
    shot(cam, t, 119.9, 120.6, { pos: [0, 1.0, 1.4], look: [0, 1.0, 0], fov: 36 }, { pos: [0, 1.0, 1.3], look: [0, 1.0, 0], fov: 35 });
    const turn = smoother((t - EV5.turn) / 0.25);
    return <>
      <color attach="background" args={["#060707"]} />
      <Card draw={keyholeDraw({ kx: 0, ky: 0, rot: turn * 1.57, glow: turn, inserted: 1, t })} pos={[0, 0.45, 0]} heightM={1.15} cw={900} ch={1100} billboard={false} tint="#e0f0e8" />
      {grade({ t, focus: 1.4, coc: 8, bloom: 1.3, bloomThr: 0.6, vignette: 0.45 })}
      {flashPlane(cam, turn * (1 - c01((t - 120.35) / 0.25)) * 0.7, "#c8ffe0")}
    </>;
  }
  if (sh === 5) {
    shot(cam, t, 120.6, 123.5, { pos: [0, 1.62, 1.3], look: [0, 1.6, 0], fov: 36 }, { pos: [0, 1.62, 1.08], look: [0, 1.61, 0], fov: 34 }, 0.008);
    return <>
      <color attach="background" args={["#040a06"]} />
      <Cockpit t={t} tone="#163024" light="#7cf0a8" power={1} shake={0.6} sparks={0.5} />
      <Card draw={withGoggles(bustDraw("leva", { helmet: false, face: { mouth: mouth5(t, LN5.L47), brow: 1, sad: 0, look: 0, eyeLight: 1, blink: 0 } }, RIM_COOL), 1)} pos={[0, 1.08, 0]} heightM={1.0} cw={900} ch={1100} tint="#e8fff0" />
      {grade({ t, focus: 1.3, coc: 12, bloom: 1.2, bloomThr: 0.7, sat: 1.05, vignette: 0.45 })}
    </>;
  }
  if (sh === 2) { const rk0 = smoother((t - EV5.run[0]) / (EV5.run[1] - EV5.run[0])), lx = -2.6 + rk0 * 4.6, lz = 4.0 - rk0 * 4.4; const c: Cam = { pos: [lx + 3.2, 1.15, lz + 4.2], look: [lx, 1.1, lz], fov: 44 }; shot(cam, t, 116.5, 118.5, c, c, 0.006); }
  else shot(cam, t, 118.5, 119.9, { pos: [4.6, 0.95, -4.0], look: [2.5, 1.5, -1.3], fov: 42 }, { pos: [4.5, 1.0, -3.8], look: [2.5, 1.6, -1.3], fov: 42 });
  const rk = smoother((t - EV5.run[0]) / (EV5.run[1] - EV5.run[0])), cl = smoother((t - 118.6) / 0.8), sink = smoother((t - 119.3) / 0.5);
  const lpos: [number, number, number] = sh === 2 ? [-2.6 + rk * 4.6, 0, 4.0 - rk * 4.4] : [2.5, cl * 1.45 - sink * 1.0, -2.25 + cl * 0.35];
  return <>
    <GraveSet t={t} pal={PAL_NIGHT} k={0.85} tint="#3a4a7a" fog="#1a2038" hatch={sh === 3 ? 1 : smoother((t - 117.6) / 0.6)} />
    {[0, 1].map((i) => <Raven key={i} p={[-6 + i * 12 + Math.sin(t * 0.7 + i) * 2, 10 + i * 2, -10 - i * 3]} ry={i ? -0.4 : 0.4} t={t} seed={i * 3} />)}
    <Campfire p={[-7, 0.8, 3]} t={t} k={1.4} />
    <Card draw={refDraw("leva", { t, helmet: false, face: { brow: 1, look: 0.4, lookY: sh === 3 ? -0.5 : 0, eyeLight: 0.8, blink: 0 }, pose: sh === 2 ? add(NEUTRAL, run(t * 11, 1)) : { ...NEUTRAL, shF: -2.4, elF: -0.5, shB: -2.2, elB: -0.6, hipF: -0.9, kneeF: 1.2 } }, RIM_COOL)} pos={lpos} heightM={2.3} tint="#c0c8e8" opacity={sh === 3 ? 1 - c01((t - 119.6) / 0.25) : 1} />
    {grade({ t, focus: sh === 2 ? 5 : 2.6, coc: 8, bloom: 1.0, sat: 1.0, vignette: 0.45 })}
  </>;
};

// ===================== БИТВА =====================
const KN = KNEEL;
export const Battle5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  if (t >= EV5.tornado[0] && t < EV5.tornado[1]) {
    shot(cam, t, EV5.tornado[0], EV5.tornado[1], { pos: [-4.8, 1.4, 7.4], look: [-1.0, 5.0, -10], fov: 52 }, { pos: [-4.3, 1.5, 6.0], look: [-1.0, 5.4, -10], fov: 50 }, t > EV5.pierce ? 0.05 * (1 - c01((t - EV5.pierce) / 1.0)) : 0.012);
    return <>
      <TornadoShot t={t} tl={t - EV5.tornado[0]} hitT={EV5.pierce} />
      {grade({ t, focus: 8, coc: 6, bloom: 1.3, bloomThr: 0.7, sat: 1.2, lift: [0.06, 0.05, 0.1], gain: [1.15, 1.1, 1.2], vignette: 0.4 })}
      {flashPlane(cam, c01((t - EV5.pierce) / 0.05) * (1 - c01((t - EV5.pierce - 0.05) / 0.4)))}
    </>;
  }
  if (t >= 128.8 && t < 131.6) {
    shot(cam, t, 128.8, 131.6, { pos: [0, 1.62, 1.3], look: [0, 1.6, 0], fov: 36 }, { pos: [0, 1.62, 1.1], look: [0, 1.61, 0], fov: 35 }, 0.01);
    return <>
      <color attach="background" args={["#040a06"]} />
      <Cockpit t={t} tone="#163024" light="#7cf0a8" power={1} shake={1} sparks={0.8} />
      <Haze pos={[0.5, 1.9, -0.8]} size={[1.6, 1.6]} color="#ffb070" opacity={0.3} />
      <Card draw={withGoggles(bustDraw("leva", { helmet: false, face: { mouth: mouth5(t, LN5.L48), brow: 0.5, smile: 0.8, look: 0, eyeLight: 1, blink: blink5(t, 3) } }, RIM_COOL), 1)} pos={[0, 1.08, 0]} heightM={1.0} cw={900} ch={1100} tint="#e8fff0" />
      {grade({ t, focus: 1.3, coc: 12, bloom: 1.2, bloomThr: 0.7, sat: 1.05, vignette: 0.45 })}
    </>;
  }
  const sh = t < 124.8 ? 0 : t < 127.0 ? 1 : t < 133.0 ? 2 : t < EV5.tornado[0] ? 3 : 4;
  const rise = smoother((t - 123.5) / 1.1);
  const standPose: MechPose = { lean: 0.05, aA: { x: 0.25, z: 1.0, e: 0.15 }, aB: { x: 0.3, z: 0.4, e: 0.6 }, lA: { h: 0.2 }, lB: { h: -0.2 } };
  const blend = (a: MechPose, b: MechPose, k: number): MechPose => ({ y: (a.y ?? 0) * (1 - k) + (b.y ?? 0) * k, lean: (a.lean ?? 0) * (1 - k) + (b.lean ?? 0) * k, hx: (a.hx ?? 0) * (1 - k),
    lA: { h: (a.lA?.h ?? 0) * (1 - k) + (b.lA?.h ?? 0) * k, k: (a.lA?.k ?? 0) * (1 - k) + (b.lA?.k ?? 0) * k }, lB: { h: (a.lB?.h ?? 0) * (1 - k) + (b.lB?.h ?? 0) * k, k: (a.lB?.k ?? 0) * (1 - k) + (b.lB?.k ?? 0) * k },
    aA: { x: (a.aA?.x ?? 0) * (1 - k) + (b.aA?.x ?? 0) * k, z: (a.aA?.z ?? 0) * (1 - k) + (b.aA?.z ?? 0) * k, e: (a.aA?.e ?? 0) * (1 - k) + (b.aA?.e ?? 0) * k },
    aB: { x: (a.aB?.x ?? 0) * (1 - k) + (b.aB?.x ?? 0) * k, z: (a.aB?.z ?? 0) * (1 - k) + (b.aB?.z ?? 0) * k, e: (a.aB?.e ?? 0) * (1 - k) + (b.aB?.e ?? 0) * k } });
  const punch = c01((t - 131.2) / 0.2) * (1 - c01((t - 131.8) / 0.5));
  let pose = blend(KN, standPose, rise);
  if (sh >= 2) pose = { ...pose, aB: { x: 0.3 + punch * 1.3, z: 0.4, e: 0.6 - punch * 0.5 }, twist: -punch * 0.4 };
  const jump = smoother((t - EV5.jump[0]) / (EV5.jump[1] - EV5.jump[0])), docked = t >= EV5.dock;
  const spin = c01((t - EV5.spin[0]) / (EV5.spin[1] - EV5.spin[0]));
  if (sh === 0) shot(cam, t, 123.5, 124.8, { pos: [6.5, 1.2, 11.5], look: [0.8, 3.2, 0], fov: 46 }, { pos: [6.2, 1.2, 10.8], look: [0.8, 3.6, 0], fov: 46 });
  else if (sh === 1) shot(cam, t, 124.8, 127.0, { pos: [2.8, 0.9, 8.0], look: [0, 4.2, 0], fov: 46 }, { pos: [2.4, 0.9, 7.0], look: [0, 4.6, 0], fov: 45 }, 0.04 * (1 - c01((t - EV5.dock) / 0.6)));
  else if (sh === 2) shot(cam, t, 127.0, 133.0, { pos: [1.0, 1.3, 17], look: [0, 5.5, 0], fov: 54 }, { pos: [3.0, 1.4, 15], look: [0, 5.2, 0], fov: 52 }, t > 131.5 && t < 132.2 ? 0.04 : 0);
  else if (sh === 3) shot(cam, t, 133.0, EV5.tornado[0], { pos: [5.5, 2.0, 6.5], look: [0, 4.6, 0], fov: 46 }, { pos: [7.2, 2.3, 1.5], look: [0, 4.8, -0.5], fov: 45 }, 0.01 + spin * 0.02);
  else shot(cam, t, EV5.tornado[1], 142, { pos: [1.7, 4.4, 3.6], look: [0.2, 4.0, 0.3], fov: 42 }, { pos: [1.55, 4.45, 3.3], look: [0.2, 4.0, 0.3], fov: 41 });
  const orbit = (i: number): [number, number, number] => { const a = t * 0.8 + i * 2.1; return [Math.cos(a) * 9, 7 + Math.sin(t * 1.4 + i) * 1.2, Math.sin(a) * 9 - 2]; };
  const fallS = smoother((t - EV5.drop) / (EV5.catch - EV5.drop));
  return <>
    <Sky4 pal={PAL_NIGHT} /><Light pal={PAL_NIGHT} k={0.9} fog="#141a30" near={30} far={260} />
    <Field t={t} tint="#3a4a7a" krot={false} />
    <Campfire p={[-8, 0.8, -6]} t={t} k={1.4} />
    {sh <= 1 && !docked ? <>
      <Mech v="kuvalda" p={[0, 0, 0]} pose={pose} headless jaw={0} wound={1} eye={rise} drillA={{ spin: 0, len: 3.6 }} />
      <Shilo p={[2.4 * (1 - jump), jump * DOCK_Y(pose.lean ?? 0) + (pose.y ?? 0) * jump + Math.sin(jump * Math.PI) * 3, 1.2 * (1 - jump) + 0.25 * jump]} s={1 - jump * 0.25} eyes={1} spin={t * 20} tilt={-jump * 0.5} drillGlow={0.6} />
    </> : <Taran p={[0, 0, 0]} ry={sh === 4 ? 0 : 0} pose={pose} t={t} glow={0.3 + spin * 0.9} len={3.6} jaw={smoother((t - EV5.dock) / 0.6)} claw={sh === 4 ? 1 : 0} spin={t * (22 + spin * 40)} />}
    {docked ? <Haze pos={[0, 4.4, 0.6]} size={[5, 4]} color="#ffffff" opacity={0.6 * (1 - c01((t - EV5.dock) / 0.8))} /> : null}
    {sh === 3 ? <group position={[1.15, 1.6, 0.2]} rotation={[0, 0, -0.2]}><SpiralTornado t={t} k={spin * 0.35} len={3.4} r0={0.5} r1={1.6} seed={4} /></group> : null}
    {sh === 2 || sh === 3 ? [0, 1, 2].map((i) => <Raven key={i} p={orbit(i)} ry={-(t * 0.8 + i * 2.1) - Math.PI / 2} rz={0.4} t={t} seed={i} beam={i !== 1} />) : null}
    {sh === 4 ? <Card draw={refDraw("soyka", { t, face: { mouth: 0.15, smile: fallS > 0.98 ? 0.7 : 0, brow: 0.8, look: -0.5, lookY: 0.3, eyeLight: 0.6, blink: 0 }, pose: fallS < 1 ? { ...NEUTRAL, shF: -2.5, shB: -2.4, hipF: -0.5, kneeF: 0.9 } : { ...SIT, shF: -0.6, elF: -1.2 } }, RIM_COOL)} pos={[0.95, 3.75 + (1 - fallS) * 6, 1.0]} heightM={2.3} tint="#e8ecff" /> : null}
    {EV5.slashes.map((s, i) => <FallBurst key={i} t={t} t0={s} p0={[0.8, 5, 0.6]} n={90} up={4} spread={4} life={1.0} seed={80 + i} color="#ffd070" pt={0.06} />)}
    <FallBurst t={t} t0={EV5.dock} p0={[0, 4.4, 0]} n={120} up={3} spread={3} life={1.2} seed={51} color="#ffe0a0" pt={0.05} />
    <Dust t={t} center={[0, 4, 0]} size={[16, 8, 14]} n={240} pt={0.05} color="#c8b0ff" />
    {grade({ t, focus: sh === 4 ? 3.6 : sh === 2 ? 15 : 7, coc: sh === 4 ? 10 : 6, bloom: 1.0 + spin * 0.4, bloomThr: 0.8, sat: 1.1, vignette: 0.4 })}
    {flashPlane(cam, docked ? (1 - c01((t - EV5.dock) / 0.25)) * c01((t - EV5.dock + 0.02) / 0.02) * 0.8 : 0)}
  </>;
};

// ===================== КРЮЧОК =====================
export const Final5: React.FC<{ t: number }> = ({ t }) => {
  const cam = useCam();
  if (t < 146.2) {
    const push = t >= 144.2;
    shot(cam, t, push ? 144.2 : 142.0, push ? 146.2 : 144.2, push ? { pos: [0.02, 1.45, 1.35], look: [0, 1.4, 0], fov: 34 } : { pos: [0.1, 1.62, 1.45], look: [0, 1.6, 0], fov: 36 }, push ? { pos: [0.01, 1.3, 0.7], look: [0, 1.29, 0], fov: 30 } : { pos: [0.08, 1.62, 1.25], look: [0, 1.61, 0], fov: 35 });
    const beacon = t > EV5.beacon ? (Math.sin((t - EV5.beacon) * 6) > 0 ? 1 : 0.25) : 0;
    return <>
      <Sky4 pal={PAL_DAWN} /><Light pal={PAL_DAWN} fog="#c8a8a8" near={30} far={300} />
      <Field t={t} tint="#e0c0b0" krot={false} />
      <Taran p={[-3.5, 0, -6]} ry={0.5} pose={{ lean: 0.05, aA: { x: 0.2, z: 0.3, e: 0.2 }, aB: { x: 0.2, z: 0.3, e: 0.3 } }} t={t} glow={0.2} spin={0} />
      {[[-9, -12], [6, -14]].map(([x, z], i) => <group key={i}><Mech v="raven" p={[x, -1.5, z]} rz={1.2} rx={0.3} s={0.9} eye={0} lamp={0} /><Haze pos={[x, 2, z]} size={[4, 6]} color="#6a6a70" opacity={0.35} /></group>)}
      <Card draw={bustDraw("soyka", { face: { smile: 0.7, look: 0.3, lookY: -0.2, eyeLight: 0.9, blink: blink5(t, 8) }, beacon } as never, RIM_WARM)} pos={[0, 1.06, 0]} heightM={1.0} cw={900} ch={1100} tint="#fff0e4" />
      {beacon > 0.5 ? <pointLight position={[0, 0.98, 0.3]} color="#ff3020" intensity={1.5} distance={1} decay={2} /> : null}
      {grade({ t, focus: push ? 0.8 : 1.4, coc: 12, bloom: 1.0, sat: 1.1, lift: [0.05, 0.05, 0.06], gain: [1.08, 1.04, 1.0], vignette: 0.35 })}
    </>;
  }
  shot(cam, t, 146.2, 154, { pos: [0.1, 2.72, 2.2], look: [0, 2.6, 0], fov: 36 }, { pos: [0.08, 2.72, 1.8], look: [0, 2.68, 0], fov: 33 });
  const blink = Math.sin(t * 6) > 0 ? 1 : 0.3;
  return <>
    <Bridge t={t} />
    <mesh position={[0, 1.3, 0.8]} rotation={[-1.2, 0, 0]}><circleGeometry args={[0.9, 40]} /><meshBasicMaterial color="#3a8ad8" transparent opacity={0.35} toneMapped={false} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0.25, 1.33, 0.78]}><sphereGeometry args={[0.04, 10, 8]} /><meshBasicMaterial color="#ff3020" toneMapped={false} transparent opacity={blink} /></mesh>
    <Haze pos={[0.25, 1.33, 0.8]} size={[0.6, 0.6]} color="#ff3020" opacity={0.8 * blink} />
    <Card draw={vranDraw({ mode: "bust", t, crack: 1, eye: 0.7 + 0.3 * blink, tilt: -0.03 })} pos={[0, 1.9, 0]} heightM={1.3} cw={900} ch={1100} tint="#d8dcf0" />
    {grade({ t, focus: 2.0, coc: 10, bloom: 0.9, sat: 0.95, vignette: 0.5 })}
  </>;
};
