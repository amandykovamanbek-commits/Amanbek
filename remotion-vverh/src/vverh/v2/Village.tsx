// Сцена 2 (10.6–19.35 с): огромная пещера-посёлок. Камера опускается от грибов на потолке и открывает
// ярусы домиков, мосты, гирлянды. Вставки: ноги на педалях генератора (лампа разгорается) и капля в ведро.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card } from "../cards";
import { refFigure } from "../chars";
import { Crate, Barrel, Decal, RopeCoil, ToolRack } from "./common";
import { Beam, displace, Dust, Haze, Lantern, Mushrooms, Rock, rockColors, rng, Shaft } from "../geo";
import { Post } from "../post";
import { EV } from "../timeline";
import { clamp, noise1, track } from "../toon";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const keys3 = (t: number, ks: [number, [number, number, number]][]) =>
  V(track(t, ks.map(([k, v]) => [k, v[0]])), track(t, ks.map(([k, v]) => [k, v[1]])), track(t, ks.map(([k, v]) => [k, v[2]])));

// тёмный силуэт с тёплым контуром — как толпа в референсах
const silhouette = (who: "leva" | "grom", pose: Record<string, number>, t: number, rimColor = "rgba(255,226,180,0.95)") =>
  (g: CanvasRenderingContext2D, cw: number, ch: number) => { const o = { x: cw / 2, y: ch * 0.97, s: 1.25, t, pose, helmet: who === "leva", face: {} };
    g.save(); g.translate(-3, -2); refFigure(g, who, o, rimColor); g.restore(); refFigure(g, who, o, "#221a28"); };

export const House: React.FC<{ p: [number, number, number]; w: number; h: number; d: number; ry: number; color: string; lit: number; seed: number }> = ({ p, w, h, d, ry, color, lit, seed }) => {
  const r = rng(seed); const wins = Array.from({ length: 1 + Math.floor(r() * 2) }, (_, i) => ({ x: (i - 0.5) * w * 0.4 + (r() - 0.5) * 0.2, y: h * (0.45 + r() * 0.2) }));
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <mesh position={[0, h / 2, 0]}><boxGeometry args={[w, h, d]} /><meshStandardMaterial color={color} roughness={0.9} metalness={0.2} flatShading /></mesh>
      <mesh position={[0, h + 0.12, 0]} rotation={[0, 0, 0.12]}><boxGeometry args={[w + 0.35, 0.08, d + 0.35]} /><meshStandardMaterial color="#6d5a4a" roughness={0.8} metalness={0.35} flatShading /></mesh>
      {wins.map((wn, i) => (
        <mesh key={i} position={[wn.x, wn.y, d / 2 + 0.01]}><planeGeometry args={[0.32, 0.36]} /><meshStandardMaterial color="#ffd38a" emissive="#ffb050" emissiveIntensity={1.4 * lit} /></mesh>
      ))}
      <mesh position={[w * 0.28, 0.45, d / 2 + 0.01]}><planeGeometry args={[0.4, 0.9]} /><meshStandardMaterial color="#2a1d16" /></mesh>
    </group>
  );
};

// провисающая верёвка с лампочками
export const LightString: React.FC<{ a: [number, number, number]; b: [number, number, number]; sag: number; n: number; t: number; wave: number; seed: number }> = ({ a, b, sag, n, t, wave, seed }) => {
  const pts = useMemo(() => Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u] as [number, number, number]; }), [a, b, sag, n]);
  const curve = useMemo(() => new THREE.CatmullRomCurve3([V(...a), ...pts.map((p) => V(...p)), V(...b)]), [a, b, pts]);
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 40, 0.012, 4), [curve]);
  return (
    <group>
      <mesh geometry={tube}><meshStandardMaterial color="#1a1412" /></mesh>
      {pts.map((p, i) => {
        const u = i / n; const on = clamp((wave - u) * 6); const fl = 0.85 + noise1(t * 7 + i * 3 + seed) * 0.15;
        return <mesh key={i} position={p}><sphereGeometry args={[0.06, 8, 6]} /><meshStandardMaterial color="#fff1c8" emissive="#ffb35a" emissiveIntensity={(0.5 + on * 2.8) * fl} toneMapped={false} /></mesh>;
      })}
    </group>
  );
};

export const Village: React.FC<{ t: number; wave: number }> = ({ t, wave }) => {
  const geos = useMemo(() => {
    const wall = new THREE.CylinderGeometry(26, 30, 40, 110, 50, true); wall.translate(0, 14, 0); displace(wall, 3, 0.12, 21); rockColors(wall, "#4c3a36", "#201819", "#6e5648");
    const ceil = new THREE.PlaneGeometry(80, 80, 120, 120); ceil.rotateX(Math.PI / 2); ceil.translate(0, 28, 0); displace(ceil, 1.6, 0.25, 7); rockColors(ceil, "#4b3a3a", "#1d1516", "#6e5546", 0.4);
    const floor = new THREE.PlaneGeometry(80, 80, 60, 60); floor.rotateX(-Math.PI / 2); displace(floor, 0.25, 0.4, 2); rockColors(floor, "#3e2f27", "#1c1411", "#5a4234");
    // ярусы-уступы вдоль стен
    const ledges: { geo: THREE.BufferGeometry; p: [number, number, number] }[] = [];
    for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
      const g = new THREE.BoxGeometry(9, 0.8, 6, 12, 2, 8); displace(g, 0.18, 0.8, i * 3 + side); rockColors(g, "#5a463a", "#2a201b", "#7a5f4c");
      ledges.push({ geo: g, p: [side * (11 - i * 0.4), i * 4.2 + 0.4, -6 - i * 2.2] });
    }
    return { wall, ceil, floor, ledges };
  }, []);
  const houses = useMemo(() => {
    const r = rng(42); const out: { p: [number, number, number]; w: number; h: number; d: number; ry: number; color: string; seed: number }[] = [];
    const cols = ["#7a6a5c", "#5e6a70", "#8a5a42", "#6b6050", "#4f5b62"];
    geos.ledges.forEach(({ p }, li) => { for (let k = 0; k < 3; k++) out.push({ p: [p[0] - 3 + k * 2.6 + (r() - 0.5) * 0.4, p[1] + 0.4, p[2] + (r() - 0.5) * 2], w: 1.6 + r() * 0.8, h: 1.3 + r() * 0.8, d: 1.6, ry: (r() - 0.5) * 0.5 + (p[0] > 0 ? -0.35 : 0.35), color: cols[(li + k) % cols.length], seed: li * 10 + k }); });
    for (let k = 0; k < 6; k++) out.push({ p: [-7 + k * 2.8 + (r() - 0.5), 0, -14 - r() * 3], w: 1.8, h: 1.5 + r(), d: 1.8, ry: (r() - 0.5) * 0.4, color: cols[k % cols.length], seed: 90 + k });
    return out;
  }, [geos]);
  return (
    <group>
      <Rock geo={geos.wall} side={THREE.BackSide} />
      <Rock geo={geos.ceil} side={THREE.DoubleSide} />
      <Rock geo={geos.floor} />
      {geos.ledges.map((l, i) => <Rock key={i} geo={l.geo} position={l.p} />)}
      {houses.map((h, i) => <House key={i} {...h} lit={0.6 + clamp((wave - (i % 7) / 7) * 4) * 0.6} />)}
      {/* мосты между ярусами */}
      {[[4.6, 0], [8.8, 1], [13, 2]].map(([y, i]) => <group key={i}>
        <Beam a={[-7.5, y, -8 - i * 2.2]} b={[7.5, y - 0.4, -8 - i * 2.2]} w={0.05} color="#3a2a20" />
        {Array.from({ length: 22 }).map((_, k) => <mesh key={k} position={[-7 + k * 0.68, y - 0.15 - Math.sin((k / 21) * Math.PI) * 0.5, -8 - i * 2.2]}><boxGeometry args={[0.5, 0.05, 0.6]} /><meshStandardMaterial color="#6b4a32" flatShading /></mesh>)}
      </group>)}
      {/* гирлянды */}
      <LightString a={[-10, 7, -4]} b={[10, 7.5, -5]} sag={1.6} n={24} t={t} wave={wave} seed={1} />
      <LightString a={[-10, 11, -7]} b={[10, 11.5, -8]} sag={1.4} n={22} t={t} wave={wave - 0.15} seed={2} />
      <LightString a={[-9, 3.5, -1]} b={[9, 3.8, -2]} sag={1.1} n={20} t={t} wave={wave + 0.1} seed={3} />
      {/* грибные грядки на полу (матрасы) */}
      {[-4, -1.5, 1, 3.5].map((x, i) => <group key={i}>
        <mesh position={[x, 0.12, 2.2]}><boxGeometry args={[2, 0.24, 1.2]} /><meshStandardMaterial color="#6a5a6e" roughness={1} /></mesh>
        <Mushrooms pos={[x, 0.24, 2.2]} n={18} spread={0.6} down={false} seed={30 + i} glow={1.6} scale={1.2} />
      </group>)}
      <pointLight position={[0, 1.2, 2.2]} color="#3fd8c0" intensity={20} distance={8} decay={2} />
      {/* потолочные грибы */}
      {[[0, -2, 2.4], [-7, -6, 2.6], [8, -10, 3], [-3, -14, 3]].map(([x, z, s], i) => <Mushrooms key={i} pos={[x, 27.6, z]} n={30} spread={s} seed={50 + i} glow={2.0} scale={1.4} />)}
      <pointLight position={[0, 24, -2]} color="#3fd8c0" intensity={60} distance={18} decay={2} />
    </group>
  );
};

// Вставка 1: ноги крутят педали, лампа разгорается
const PedalInsert: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const lt = t - EV.pedalInsert[0];
  cam.position.set(track(lt, [[0, 1.6], [1.15, 1.3]]), 0.75, track(lt, [[0, 2.6], [1.15, 2.2]])); cam.lookAt(0.1, 0.65, 0); cam.fov = 38; cam.updateProjectionMatrix();
  const speed = 2 + lt * 9; const ph = lt * speed;
  const bright = clamp(lt / 0.9);
  const legs = silhouette("leva", { lean: 0.45, hipF: -1.35 + Math.sin(ph) * 0.45, kneeF: 1.5 + Math.cos(ph) * 0.4, hipB: -1.35 - Math.sin(ph) * 0.45, kneeB: 1.5 - Math.cos(ph) * 0.4, shF: -0.9, elF: -0.4, shB: -0.9, elB: -0.4 }, t);
  return (
    <>
      <color attach="background" args={["#1d1622"]} />
      <fog attach="fog" args={["#2c2236", 2, 12]} />
      <ambientLight color="#7a6a96" intensity={0.8} />
      <Haze pos={[0, 1, -4]} size={[10, 6]} color="#e0905a" opacity={0.25} />
      {/* колесо и рама */}
      <group position={[0.15, 0.55, 0]} rotation={[0, 0.25, 0]}>
        <mesh rotation={[0, 0, -ph * 0.5]}><torusGeometry args={[0.42, 0.035, 8, 40]} /><meshStandardMaterial color="#2a2a2e" metalness={0.6} roughness={0.4} /></mesh>
        {Array.from({ length: 8 }).map((_, i) => <mesh key={i} rotation={[0, 0, -ph * 0.5 + (i * Math.PI) / 4]}><boxGeometry args={[0.012, 0.82, 0.012]} /><meshStandardMaterial color="#8a8f96" metalness={0.8} /></mesh>)}
        <Beam a={[0, 0, 0]} b={[-0.55, 0.55, 0]} w={0.04} color="#7a2a22" />
        <Beam a={[-0.55, 0.55, 0]} b={[-0.9, 0.3, 0]} w={0.04} color="#7a2a22" />
        {/* динамо и провод к лампе */}
        <mesh position={[0.32, 0.3, 0.06]}><cylinderGeometry args={[0.05, 0.05, 0.14, 12]} /><meshStandardMaterial color="#b59a5a" metalness={0.7} /></mesh>
      </group>
      <Card draw={legs} pos={[-0.55, -0.1, 0.08]} heightM={1.7} billboard={false} rotY={0.25} tint="#ffffff" />
      <Beam a={[0.5, 0.85, 0.06]} b={[0.9, 1.6, -0.2]} w={0.01} color="#111" />
      <Lantern pos={[0.95, 1.55, -0.2]} power={0.15 + bright * 1.6} flicker={noise1(t * 30) * (1 - bright) * 0.5} />
      <Post p={{ focus: 2.3, coc: 10, bloom: 0.9, bloomThr: 0.75, sat: 1.05, lift: [0.1, 0.085, 0.13], gain: [1.34, 1.26, 1.2], vignette: 0.35, grain: 0.03, seed: Math.round(t * 60), fade: 0 }} />
    </>
  );
};

// Вставка 2: капля падает в ведро на «не ешь», круги расходятся и заполняют кадр
const BucketInsert: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const lt = t - EV.bucketInsert[0]; const dropT = EV.drop - EV.bucketInsert[0];
  cam.position.set(0.05, track(lt, [[0, 1.3], [dropT, 1.15], [2.65, 0.75]]), track(lt, [[0, 1.4], [dropT, 1.15], [2.65, 0.35]])); cam.lookAt(0, 0.45, 0); cam.fov = 40; cam.updateProjectionMatrix();
  const fallY = lt < dropT ? 0.52 + Math.max(0, 1 - Math.pow(lt / dropT, 2)) * 1.6 : -10;
  const since = lt - dropT;
  const drops = [0, 0.18, 0.4].map((d) => since - d);
  return (
    <>
      <color attach="background" args={["#161118"]} />
      <fog attach="fog" args={["#251c2c", 2, 10]} />
      <ambientLight color="#8a7aa6" intensity={1.0} />
      <pointLight position={[0.6, 1.0, 0.7]} color="#ffb35a" intensity={9} distance={4} decay={2} />
      <Lantern pos={[0.75, 0.95, -0.35]} power={0.9} />
      <pointLight position={[-0.6, 1.4, -0.5]} color="#3fd8c0" intensity={5} distance={4} decay={2} />
      <Haze pos={[0, 0.8, -3]} size={[6, 4]} color="#5fb8b0" opacity={0.22} />
      {/* ведро */}
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.32, 0.26, 0.5, 40, 1, true]} /><meshStandardMaterial color="#a9b0b8" metalness={0.3} roughness={0.45} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.32, 0.012, 8, 48]} /><meshStandardMaterial color="#b0b6bd" metalness={0.8} roughness={0.3} /></mesh>
      <mesh position={[0, 0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.31, 48]} /><meshStandardMaterial color="#1e2a36" metalness={0.3} roughness={0.1} /></mesh>
      {/* капля */}
      <mesh position={[0, fallY, 0]} scale={[1, 1.5, 1]}><sphereGeometry args={[0.022, 12, 10]} /><meshStandardMaterial color="#cfefff" emissive="#9fdfff" emissiveIntensity={1.2} /></mesh>
      {/* круги */}
      {drops.map((d, i) => d > 0 ? <mesh key={i} position={[0, 0.445, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={Math.min(30, 0.02 + d * (i === 2 ? 1.2 : 0.45) + (i === 2 ? Math.pow(Math.max(0, d - 0.3), 2) * 6 : 0))}>
        <ringGeometry args={[0.9, 1, 48]} /><meshBasicMaterial color="#cfefff" transparent opacity={Math.max(0, 0.7 - d * 0.4)} toneMapped={false} />
      </mesh> : null)}
      {/* пол и кирпичик-подставка */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[8, 8]} /><meshStandardMaterial color="#3a2c24" roughness={1} /></mesh>
      <Post p={{ focus: track(lt, [[0, 1.6], [dropT, 1.2], [2.6, 0.6]]), coc: 12, bloom: 0.8, bloomThr: 0.75, sat: 1.05, lift: [0.1, 0.085, 0.13], gain: [1.34, 1.26, 1.2], vignette: 0.4, grain: 0.03, seed: Math.round(t * 60), fade: clamp((lt - 2.35) / 0.3) }} />
    </>
  );
};

const W2 = [[15.4, 10.6], [18.35, 14.2], [19.42, 15.35], [20.5, 16.7], [21.9, 17.95], [22.9, 19.35]];
const warp2 = (t: number) => { for (let i = 0; i < W2.length - 1; i++) { const [a, oa] = W2[i], [b, ob] = W2[i + 1]; if (t <= b || i === W2.length - 2) return oa + (Math.min(t, b) - a) * (ob - oa) / (b - a); } return 19.35; };
export const VillageScene: React.FC<{ t: number }> = ({ t: tg }) => {
  const t = warp2(tg);
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  if (t >= EV.pedalInsert[0] && t < EV.pedalInsert[1]) return <PedalInsert t={t} />;
  if (t >= EV.bucketInsert[0]) return <BucketInsert t={t} />;
  // от грибов на потолке вниз — открывается посёлок
  const pos = keys3(t, [[10.6, [0.4, 25.2, 1.2]], [12.6, [0.6, 6.2, 13]], [14.2, [2.4, 4.6, 12.2]], [15.35, [1.2, 4.2, 12.6]], [16.7, [0.4, 3.8, 11.5]]]);
  const look = keys3(t, [[10.6, [0.2, 27.8, -2]], [12.6, [0, 5.0, -6]], [14.2, [1.0, 4.2, -6]], [15.35, [0.4, 5.0, -6]], [16.7, [0, 4.2, -6]]]);
  cam.position.copy(pos); cam.up.set(Math.sin(track(t, [[10.6, 0.05], [12.6, -0.02], [16.7, 0.015]])), 1, 0).normalize(); cam.lookAt(look);
  cam.fov = track(t, [[10.6, 36], [12.6, 50], [16.7, 46]]); cam.near = 0.1; cam.far = 300; cam.updateProjectionMatrix();
  const wave = clamp((t - EV.lampWave[0]) / (EV.lampWave[1] - EV.lampWave[0])) * 1.3;
  // люди-силуэты
  const peds = [0, 1, 2, 3, 4].map((i) => { const ph = t * 6 + i; return { x: -4.5 + i * 2.2, pose: { lean: 0.4, hipF: -1.35 + Math.sin(ph) * 0.45, kneeF: 1.5 + Math.cos(ph) * 0.4, hipB: -1.35 - Math.sin(ph) * 0.45, kneeB: 1.5 - Math.cos(ph) * 0.4, shF: -0.9, elF: -0.4, shB: -0.9, elB: -0.4 } }; });
  const walkers = [0, 1, 2].map((i) => { const ph = t * 5 + i * 2; return { x: -6 + ((t * 0.6 + i * 4) % 12), z: 5.5 + i * 0.8, pose: { hipF: Math.sin(ph) * 0.4, kneeF: Math.max(0, -Math.sin(ph)) * 0.6, hipB: -Math.sin(ph) * 0.4, kneeB: Math.max(0, Math.sin(ph)) * 0.6, shF: -Math.sin(ph) * 0.3, shB: Math.sin(ph) * 0.3, elF: -0.2, elB: -0.2, bob: Math.abs(Math.sin(ph)) * 6 } }; });
  return (
    <>
      <color attach="background" args={["#2b2338"]} />
      <fog attach="fog" args={["#5a5078", 6, 48]} />
      <ambientLight color="#8a7aa6" intensity={1.15} />
      <hemisphereLight args={["#5fafa8", "#6a4a36", 1.1]} />
      <Haze pos={[0, 10, -24]} size={[50, 30]} color="#7fd8cc" opacity={0.55} />
      <Haze pos={[0, 22, -14]} size={[46, 24]} color="#bff5ec" opacity={0.45} />
      <pointLight position={[0, 22, -8]} color="#9ff0e2" intensity={160} distance={45} decay={2} />
      <Haze pos={[-8, 4, -20]} size={[24, 16]} color="#e0905a" opacity={0.22} />
      <Haze pos={[0, 3, -10]} size={[40, 8]} color="#8a78b8" opacity={0.22} />
      <Shaft from={[0, 27.5, -2]} to={[0, 0, 0]} r0={1.5} r1={6} color="#9fe8dc" opacity={0.07} />
      <Shaft from={[-7, 27.5, -6]} to={[-6, 4, -6]} r0={1} r1={4} color="#9fe8dc" opacity={0.06} />
      <Village t={t} wave={wave} />
      {/* генераторы с педалями и люди */}
      {peds.map((p, i) => <group key={i}>
        <mesh position={[p.x + 0.35, 0.5, 4.2]} rotation={[0, 0, -t * 6]}><torusGeometry args={[0.38, 0.03, 6, 24]} /><meshStandardMaterial color="#2a2a2e" metalness={0.6} /></mesh>
        <Card draw={silhouette("leva", p.pose, t)} pos={[p.x - 0.2, -0.05, 4.2]} heightM={1.7} tint="#ffffff" />
        <Lantern pos={[p.x + 0.35, 1.7, 4.0]} power={0.4 + clamp(wave * 1.5 - i * 0.2) * 0.9} light={i % 2 === 0} />
      </group>)}
      {walkers.map((w, i) => <Card key={i} draw={silhouette(i === 1 ? "grom" : "leva", w.pose, t)} pos={[w.x, 0, w.z]} heightM={i === 1 ? 2.1 : 1.75} tint="#ffffff" />)}
      {/* детали на полу посёлка */}
      <Crate p={[-6.2, 0, 5.2]} s={0.6} ry={0.4} /><Crate p={[-5.6, 0, 5.8]} s={0.5} /><Barrel p={[5.8, 0, 5.0]} /><Barrel p={[6.4, 0, 5.6]} c="#5a4a3c" />
      <RopeCoil p={[3.2, 0, 6.4]} /><ToolRack p={[-7.5, 0, 3.6]} ry={0.6} />
      <Decal text="НЕ РАБОТАЕШЬ —\nНЕ ЕШЬ" p={[0, 2.6, 3.0]} w={2.2} h={0.7} color="#2a1d16" bg="#c9b48a" font={150} />
      <Decal text="ЯРУС 2" p={[-10.4, 4.9, -3.4]} r={[0, 0.5, 0]} w={1.2} h={0.4} color="#2a1d16" bg="#c9b48a" font={180} />
      <Lantern pos={[-9, 4.8, -6]} power={0.8} />
      <Lantern pos={[9, 9, -10]} power={0.8} />
      <Dust t={t} center={[0, 8, 4]} size={[20, 18, 16]} n={380} pt={0.05} />
      <Post p={{ focus: track(t, [[10.6, 2.5], [12.6, 9], [16.7, 8]]), coc: track(t, [[10.6, 12], [12.6, 5], [16.7, 6]]), bloom: 0.75, bloomThr: 0.8, sat: 1.06, lift: [0.1, 0.085, 0.13], gain: [1.34, 1.26, 1.2], vignette: 0.32, grain: 0.03, seed: Math.round(t * 60), fade: 0 }} />
    </>
  );
};
