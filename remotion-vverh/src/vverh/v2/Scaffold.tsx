// Сцена 1 (0–10.6 с): пещера, высокие леса до потолка. Внизу Лёва (спиной, смотрит вверх),
// наверху Гром стучит в потолок: «Эй, небо! Подожди ещё чуть-чуть. Я уже иду!». Камера — кран вверх.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, levaBackDraw, refDraw } from "../cards";
import { Crate, Barrel, Pipe, RopeCoil, ToolRack, Decal } from "./common";
import { LN, EV2 } from "../timeline2";
import { displace, Dust, FallBurst, Haze, Lantern, Mushrooms, Rock, rockColors, Scaffold, Shaft } from "../geo";
import { Post } from "../post";
import { clamp, noise1, track } from "../toon";
import { mouth2 } from "./common";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const keys3 = (t: number, ks: [number, [number, number, number]][]) =>
  V(track(t, ks.map(([k, v]) => [k, v[0]])), track(t, ks.map(([k, v]) => [k, v[1]])), track(t, ks.map(([k, v]) => [k, v[2]])));

const CEIL = 12.25;

const World: React.FC = () => {
  const geos = useMemo(() => {
    const wall = new THREE.CylinderGeometry(22, 24, 26, 96, 40, true); wall.translate(0, 9, 0); displace(wall, 2.2, 0.16, 3); rockColors(wall, "#4a362c", "#1f1714", "#6a4f3e");
    const ceil = new THREE.PlaneGeometry(60, 60, 140, 140); ceil.rotateX(Math.PI / 2); ceil.translate(0, CEIL + 0.9, 0);
    { const p = ceil.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i);
      const d = Math.hypot(x - 0.2, z + 0.1); const local = Math.min(1, d / 2.2); // над Громом потолок ровнее и ниже
      p.setY(i, p.getY(i) + (Math.sin(x * 0.7) * 0.3 + Math.cos(z * 0.6) * 0.3) * local - (1 - local) * 0.9 + Math.max(0, d - 6) * 0.08); } }
    displace(ceil, 0.35, 0.9, 11); rockColors(ceil, "#4b3a33", "#1d1513", "#6e5546", 0.6);
    const floor = new THREE.PlaneGeometry(60, 60, 80, 80); floor.rotateX(-Math.PI / 2); displace(floor, 0.25, 0.5, 5); rockColors(floor, "#3b2b23", "#1a1310", "#5a4234");
    const stal: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 40; i++) { const g = new THREE.ConeGeometry(0.12 + (i % 5) * 0.06, 0.6 + ((i * 7) % 11) * 0.12, 6); g.rotateX(Math.PI); displace(g, 0.04, 3, i); rockColors(g, "#4b3a33", "#231a16", "#6e5546", 1.2); stal.push(g); }
    return { wall, ceil, floor, stal };
  }, []);
  return (
    <group>
      <Rock geo={geos.wall} side={THREE.BackSide} />
      <Rock geo={geos.ceil} side={THREE.DoubleSide} />
      <Rock geo={geos.floor} />
      {geos.stal.map((g, i) => { const a = i * 2.4, d = 2.2 + (i % 9) * 1.6; return <Rock key={i} geo={g} position={[Math.cos(a) * d, CEIL + 0.45 - (i % 3) * 0.1, Math.sin(a) * d - 1]} />; })}
    </group>
  );
};

export const ScaffoldScene: React.FC<{ t: number }> = ({ t: tg }) => {
  // локальное время сцены (старая раскадровка 0–10.6 с) из глобального 5.9–15.4
  const t = 0.14 + (tg - 5.9) * (10.46 / 9.5);
  const EV = { knocks: EV2.knocks.map((k) => 0.14 + (k - 5.9) * (10.46 / 9.5)), laugh: EV2.laugh.map((k) => 0.14 + (k - 5.9) * (10.46 / 9.5)) };
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  // --- камера: от шлема Лёвы краном вверх к Грому, затем в светящиеся грибы на потолке
  const pos = keys3(t, [[0, [1.7, 0.78, 6.5]], [0.9, [1.75, 1.2, 6.4]], [3.3, [2.5, 10.55, 4.4]], [6.2, [2.0, 10.85, 3.5]], [9.5, [1.55, 11.15, 2.75]], [10.6, [1.25, 11.85, 0.9]]]);
  const look = keys3(t, [[0, [0.4, 5.6, 0]], [0.9, [0.35, 6.4, 0]], [3.3, [0.15, 11.05, 0.1]], [6.2, [0.2, 11.2, 0.1]], [9.5, [0.45, 11.55, 0]], [10.6, [2.15, 12.3, -0.9]]]);
  cam.fov = track(t, [[0, 56], [3.3, 44], [9.5, 40], [10.6, 34]]); cam.near = 0.1; cam.far = 300;
  cam.position.copy(pos); cam.up.set(Math.sin(track(t, [[0, -0.03], [3.3, 0.025], [6.2, 0], [10.6, 0.04]])), 1, 0).normalize(); cam.lookAt(look); cam.updateProjectionMatrix();

  // --- Гром: стук, крик, смех, «иду!», ладонь на потолке
  const knock = EV.knocks.reduce((acc, k) => acc + Math.exp(-Math.pow((t - k + 0.06) / 0.07, 2)), 0);
  const talk = mouth2(tg, LN.G01);
  const laugh = clamp((t - EV.laugh[0]) / 0.1) * clamp((EV.laugh[1] - t) / 0.1);
  const pump = clamp((t - 3.85) / 0.25) * clamp((5.8 - t) / 0.5);
  const palm = clamp((t - 6.4) / 0.8);
  const shout = clamp((t - 0.8) / 0.15) * clamp((1.8 - t) / 0.2);
  const grom = refDraw("grom", {
    t, wind: 0.05 + Math.sin(t * 0.8) * 0.04,
    fist: [0, palm < 0.5 ? 1 : 0],
    face: { mouth: Math.max(talk, laugh * (0.5 + 0.5 * Math.abs(Math.sin(t * 22)))), smile: 0.55 + pump * 0.4 + laugh * 0.4 + palm * 0.3, brow: 0.4 + shout * 0.5, headTilt: -0.3 - laugh * 0.15 + palm * 0.1, look: 0.4, lookY: -1, blink: (t % 3.1 < 0.07 ? 1 : 0) + palm * 0.25 },
    pose: {
      lean: -0.08 - laugh * 0.06 + palm * 0.05, bob: laugh * Math.sin(t * 25) * 4,
      shF: -2.72 + knock * 0.22 - pump * 0.3 + palm * 0.25, elF: 0.42 - knock * 0.25 - pump * 0.35 - palm * 0.3,
      shB: 0.25 - shout * 1.9 + laugh * 0.3, elB: -0.4 - shout * 1.3,
      hipF: -0.18, kneeF: 0.22, hipB: 0.2, kneeB: -0.08,
    },
  }, { dx: -3, dy: 2, color: "rgba(255,214,160,0.95)" }, 0.97, 1.25);

  // --- фокус: сначала на Лёве (передний план), потом на Громе
  const focus = track(t, [[0, 1.9], [0.9, 2.0], [2.2, 6.5], [3.3, 4.6], [6.2, 3.6], [9.5, 2.9], [10.6, 1.2]]);
  const coc = track(t, [[0, 11], [2.4, 7], [6.2, 9], [10.6, 12]]);
  const fade = clamp((t - 10.3) / 0.3) * 0.0;
  const lampFlick = (i: number) => noise1(t * 6 + i * 13) * 0.08;

  return (
    <>
      <color attach="background" args={["#2b2338"]} />
      <fog attach="fog" args={["#4a3f62", 5, 32]} />
      <ambientLight color="#7a6a96" intensity={0.95} />
      <hemisphereLight args={["#3f8f88", "#5a3a26", 0.9]} />
      {/* дымка и сияние вдали — как воздух в референсах */}
      <Haze pos={[-4, 6, -16]} size={[26, 18]} color="#5fb8b0" opacity={0.28} />
      <Haze pos={[7, 4, -15]} size={[18, 14]} color="#e0905a" opacity={0.22} />
      <Haze pos={[0, 2, -12]} size={[30, 10]} color="#8a78b8" opacity={0.25} />
      <Shaft from={[-2.5, CEIL + 0.5, -3]} to={[-1.0, 0, -1.5]} r0={0.25} r1={1.6} color="#9fe8dc" opacity={0.12} />
      <Shaft from={[3.6, CEIL + 0.5, -5]} to={[2.6, 0, -3]} r0={0.2} r1={1.4} color="#9fe8dc" opacity={0.1} />
      <Shaft from={[0.6, 10.6, -0.6]} to={[0.6, 0.2, -0.6]} r0={0.3} r1={1.8} color="#ffcf90" opacity={0.08} />
      <World />
      {/* главные леса */}
      <Scaffold x={0} z={0} h={10} />
      <Lantern pos={[0.95, 3.0, 0.75]} flicker={lampFlick(1)} />
      <Lantern pos={[-0.95, 6.4, 0.75]} flicker={lampFlick(2)} />
      <Lantern pos={[-0.65, 10.5, -0.55]} power={1.25} flicker={lampFlick(3)} />
      {/* детали: ящики, бочки, верёвки, трубы, табличка */}
      <Crate p={[1.6, 0, 1.6]} s={0.6} ry={0.3} /><Crate p={[2.25, 0, 1.3]} s={0.5} ry={-0.2} /><Crate p={[1.85, 0.6, 1.5]} s={0.42} ry={0.6} />
      <Barrel p={[-1.6, 0, 1.4]} /><Barrel p={[-2.2, 0, 0.9]} c="#5a4a3c" /><RopeCoil p={[0.9, 0, 2.6]} />
      <ToolRack p={[-2.6, 0, -1.6]} ry={0.5} />
      <Pipe a={[-6, 0.4, -4]} b={[-6, 9, -6]} r={0.09} /><Pipe a={[-5.6, 0.4, -4]} b={[-5.6, 7, -5.5]} r={0.06} />
      <Decal text="ЯРУС 1" p={[0.82, 1.6, 0.83]} r={[0, 0.2, 0]} w={0.7} h={0.26} color="#2a1d16" bg="#c9b48a" font={170} />
      {/* дальние леса и огни */}
      <Scaffold x={-7} z={-9} h={8} detail={false} color="#4a3424" />
      <Scaffold x={6.5} z={-11} h={9} detail={false} color="#4a3424" />
      <Scaffold x={-11} z={-3} h={6} detail={false} color="#4a3424" />
      <Lantern pos={[-7, 4, -8.2]} power={0.8} light={false} />
      <Lantern pos={[6.5, 7, -10.2]} power={0.8} light={false} />
      <Lantern pos={[-11, 3, -2.2]} power={0.7} light={false} />
      <pointLight position={[-7, 4, -8]} color="#ffb35a" intensity={10} distance={9} decay={2} />
      <pointLight position={[6.5, 7, -10]} color="#ffb35a" intensity={10} distance={9} decay={2} />
      {/* грибы на потолке и стенах */}
      <Mushrooms pos={[2.2, CEIL + 0.15, -0.9]} n={26} spread={0.9} seed={4} glow={1.9} scale={1.1} />
      <pointLight position={[2.1, CEIL - 0.6, -0.8]} color="#3fd8c0" intensity={18} distance={7} decay={2} />
      <Mushrooms pos={[-3.5, CEIL + 0.4, -3]} n={16} spread={1.4} seed={9} />
      <Mushrooms pos={[5, CEIL + 0.6, -6]} n={18} spread={1.8} seed={12} />
      <Mushrooms pos={[-8, CEIL + 0.2, -10]} n={20} spread={2.2} seed={15} />
      <pointLight position={[-3.5, CEIL - 0.8, -3]} color="#3fd8c0" intensity={12} distance={8} decay={2} />
      <pointLight position={[5, CEIL - 0.8, -6]} color="#3fd8c0" intensity={12} distance={8} decay={2} />
      {/* Гром на площадке */}
      <Card draw={grom} pos={[0.15, 10.06, 0.15]} heightM={2.55} tint="#f3e4d8" />
      {/* Лёва со спины — передний план внизу */}
      <Card draw={levaBackDraw(1, t)} pos={[1.42, 0.3, 5.45]} heightM={1.4} cw={520} ch={760} anchorY={0} tint="#d9cfe0" />
      {/* пыль в воздухе и пыль из-под стука */}
      <Dust t={t} center={[0.5, 6, 1]} size={[8, 14, 7]} n={320} />
      {EV.knocks.map((k, i) => <FallBurst key={i} t={t} t0={k} p0={[0.55, CEIL - 0.05, 0.15]} seed={i + 1} n={36} life={2.2} />)}
      <Post p={{ focus, coc, bloom: 0.7, bloomThr: 0.8, sat: 1.05, lift: [0.1, 0.085, 0.13], gain: [1.34, 1.26, 1.2], vignette: 0.32, grain: 0.03, seed: Math.round(t * 60), fade }} />
    </>
  );
};
