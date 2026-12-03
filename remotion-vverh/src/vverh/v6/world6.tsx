// Мир части 5: гроза (тучи, молнии, дождь), вход в шахту в склоне холма, туннель, луч-притяжение,
// море облаков и город на ковчеге, светящиеся грибы со спорами, туман.
import React, { useMemo } from "react";
import * as THREE from "three";
import { displace, glowTex, Haze, Lantern, rng, Rock, rockColors, Shaft as Beam } from "../geo";
import { Ark } from "../v4/mechs";
import type { SkyPal } from "../v4/world4";

export const PAL_GOLD: SkyPal = { top: "#46569a", hor: "#ffbf80", sun: "#ffe2aa", sunDir: [-0.8, 0.07, -1], stars: 0.05 };
export const PAL_STORM: SkyPal = { top: "#06080e", hor: "#1a1d2a", sun: "#202838", sunDir: [0.3, 0.5, -1], stars: 0, sunSize: 0.3 };
export const PAL_ABOVE: SkyPal = { top: "#4a88d8", hor: "#ffd6a8", sun: "#fff0c8", sunDir: [-0.35, 0.1, -1], sunSize: 1.6 };

// вспышка молнии: сумма затухающих импульсов с двойным мерцанием
export const flashAt = (t: number, times: number[]) => times.reduce((a, ti) => { const d = t - ti; if (d < 0 || d > 0.9) return a;
  return a + Math.exp(-d / 0.07) + 0.6 * Math.exp(-Math.max(0, d - 0.16) / 0.06) * (d > 0.16 ? 1 : 0); }, 0);

// тучи: тёмные приплюснутые клубы; вспышка подсвечивает их изнутри
export const StormClouds: React.FC<{ flash: number; y?: number; tint?: string; glow?: string; glowK?: number }> = ({ flash, y = 48, tint = "#1b1e2a", glow = "#ff5a3a", glowK = 0 }) => {
  const puffs = useMemo(() => { const r = rng(91); return Array.from({ length: 70 }, () => [(r() - 0.5) * 300, y + r() * 14, -240 + r() * 280, 14 + r() * 22, r()]); }, [y]);
  const c = new THREE.Color(tint).lerp(new THREE.Color("#a8b8e0"), Math.min(1, flash * 0.6));
  return <>{puffs.map(([x, py, z, s, k], i) => <mesh key={i} position={[x, py, z]} scale={[s, s * 0.32, s * 0.8]}><sphereGeometry args={[1, 12, 8]} />
    <meshStandardMaterial color={c} roughness={1} flatShading emissive={glowK > 0 && k > 0.5 ? glow : "#8aa0d0"} emissiveIntensity={glowK > 0 && k > 0.5 ? glowK * 0.5 : flash * 0.5} fog={false} /></mesh>)}</>;
};

// ломаная молния
export const Bolt: React.FC<{ t: number; t0: number; from: [number, number, number]; to: [number, number, number]; seed?: number }> = ({ t, t0, from, to, seed = 1 }) => {
  const pts = useMemo(() => { const r = rng(seed); const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to); const out = [a.clone()];
    for (let i = 1; i < 14; i++) { const p = a.clone().lerp(b, i / 14); p.x += (r() - 0.5) * 5; p.z += (r() - 0.5) * 3; out.push(p); } out.push(b.clone()); return out; }, [from, to, seed]);
  const d = t - t0; if (d < 0 || d > 0.3) return null; const o = d < 0.06 ? 1 : d < 0.12 ? 0.3 : d < 0.2 ? 0.9 : 0.25;
  return <>{pts.slice(1).map((p, i) => { const a = pts[i], mid = a.clone().add(p).multiplyScalar(0.5), len = a.distanceTo(p); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().sub(a).normalize());
    return <mesh key={i} position={mid} quaternion={q}><cylinderGeometry args={[0.12, 0.12, len, 4]} /><meshBasicMaterial color="#e8f0ff" toneMapped={false} transparent opacity={o} fog={false} /></mesh>; })}</>;
};

// дождь: косые штрихи в объёме вокруг центра
export const Rain: React.FC<{ t: number; c: [number, number, number]; size?: [number, number, number]; n?: number; wind?: number; opacity?: number; color?: string }> = ({ t, c, size = [30, 22, 30], n = 1600, wind = 0.25, opacity = 0.4, color = "#a8b8d0" }) => {
  const base = useMemo(() => { const r = rng(13); return Array.from({ length: n }, () => [r(), r(), r(), 0.7 + r() * 0.6]); }, [n]);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 6), 3)); return g; }, [n]);
  const pa = geo.attributes.position as THREE.BufferAttribute;
  base.forEach(([x, y, z, sp], i) => {
    const yy = ((y - t * 1.6 * sp) % 1 + 1) % 1, px = c[0] + (x - 0.5) * size[0] + (1 - yy) * wind * 4, py = c[1] + (yy - 0.5) * size[1], pz = c[2] + (z - 0.5) * size[2];
    pa.setXYZ(i * 2, px, py, pz); pa.setXYZ(i * 2 + 1, px - wind * 0.5, py - 0.65, pz);
  });
  pa.needsUpdate = true;
  return <lineSegments geometry={geo}><lineBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} /></lineSegments>;
};

// холм со входом в шахту: деревянная крепь, фонари, рельсы
export const MinePortal: React.FC<{ t: number; p?: [number, number, number]; lamp?: number; red?: number }> = ({ t, p = [0, 0, 0], lamp = 1, red = 0 }) => {
  const hill = useMemo(() => { const g = new THREE.SphereGeometry(10, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1.3, 0.55, 1); displace(g, 0.8, 0.25, 31); rockColors(g, "#5e6a3a", "#2e3220", "#7a8a4a", 0.5); return g; }, []);
  return (
    <group position={p}>
      <mesh geometry={hill} position={[0, -0.3, -8.6]}><meshStandardMaterial vertexColors flatShading roughness={1} /></mesh>
      {/* тёмный проём */}
      <mesh position={[0, 1.35, 0.05]}><planeGeometry args={[2.6, 2.7]} /><meshBasicMaterial color={red > 0 ? new THREE.Color("#050304").lerp(new THREE.Color("#ff3a20"), red * 0.5) : "#050304"} /></mesh>
      {/* крепь */}
      {[-1.4, 1.4].map((x) => <mesh key={x} position={[x, 1.45, 0.2]}><boxGeometry args={[0.28, 2.9, 0.28]} /><meshStandardMaterial color="#6a4a2e" roughness={0.9} /></mesh>)}
      <mesh position={[0, 2.95, 0.2]}><boxGeometry args={[3.4, 0.32, 0.34]} /><meshStandardMaterial color="#5a3e26" roughness={0.9} /></mesh>
      <mesh position={[0, 3.25, 0.1]} rotation={[0.1, 0, 0]}><boxGeometry args={[3.8, 0.12, 1.0]} /><meshStandardMaterial color="#4a3420" roughness={0.9} /></mesh>
      {/* рельсы */}
      {[-0.45, 0.45].map((x) => <mesh key={x} position={[x, 0.04, 4]}><boxGeometry args={[0.06, 0.06, 8]} /><meshStandardMaterial color="#6a6a70" metalness={0.6} roughness={0.4} /></mesh>)}
      {Array.from({ length: 12 }).map((_, k) => <mesh key={k} position={[0, 0.02, 0.4 + k * 0.7]}><boxGeometry args={[1.3, 0.05, 0.18]} /><meshStandardMaterial color="#4a3826" /></mesh>)}
      {/* фонари на столбах */}
      {[-1.4, 1.4].map((x, i) => <Lantern key={i} pos={[x, 2.4, 0.45]} power={lamp * (0.9 + 0.1 * Math.sin(t * 7 + i))} />)}
      <mesh position={[2.6, 0.55, 1.4]}><boxGeometry args={[1.1, 0.8, 0.8]} /><meshStandardMaterial color="#5a4a3a" roughness={0.9} /></mesh>
    </group>
  );
};

// туннель изнутри (вдоль −z), крепь каждые 2.5 м, фонари
export const Tunnel: React.FC<{ t: number; len?: number }> = ({ t, len = 22 }) => {
  const geo = useMemo(() => { const g = new THREE.CylinderGeometry(1.7, 1.7, len, 28, 30, true); g.rotateX(Math.PI / 2); g.translate(0, 1.4, -len / 2); displace(g, 0.25, 0.7, 44); rockColors(g, "#4a3a30", "#1c1410", "#6a5240", 0.6); return g; }, [len]);
  return <>
    <Rock geo={geo} side={THREE.BackSide} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -len / 2]}><planeGeometry args={[3, len]} /><meshStandardMaterial color="#2a201a" roughness={1} /></mesh>
    {Array.from({ length: Math.floor(len / 2.5) }).map((_, k) => <group key={k} position={[0, 0, -1.5 - k * 2.5]}>
      {[-1.25, 1.25].map((x) => <mesh key={x} position={[x, 1.2, 0]}><boxGeometry args={[0.16, 2.4, 0.16]} /><meshStandardMaterial color="#5a3e26" roughness={0.9} /></mesh>)}
      <mesh position={[0, 2.45, 0]}><boxGeometry args={[2.8, 0.16, 0.18]} /><meshStandardMaterial color="#4a3420" roughness={0.9} /></mesh>
      {k % 2 === 0 ? <Lantern pos={[1.05, 2.1, 0.12]} power={0.5 + 0.06 * Math.sin(t * 6 + k)} /> : null}
    </group>)}
  </>;
};

// луч-притяжение: столб света, ядро, частицы вверх, свечение на земле
export const TractorBeam: React.FC<{ t: number; top: [number, number, number]; ground: [number, number, number]; k: number; r?: number; parts?: boolean }> = ({ t, top, ground, k, r = 2.2, parts: showParts = true }) => {
  const parts = useMemo(() => { const rr = rng(57); return Array.from({ length: 160 }, () => [rr(), rr() * 6.28, rr(), rr()]); }, []);
  if (k <= 0.001) return null;
  const h = top[1] - ground[1];
  return <>
    <Beam from={top} to={ground} r0={r * 0.6} r1={r} color="#d8f4ff" opacity={0.18 * k} />
    <Beam from={top} to={ground} r0={r * 0.25} r1={r * 0.4} color="#ffffff" opacity={0.28 * k} />
    <mesh position={[ground[0], ground[1] + 0.03, ground[2]]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[r * 1.4, 40]} /><meshBasicMaterial map={glowTex()} color="#cfefff" transparent opacity={0.9 * k} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
    {showParts && parts.map(([u, a, rad, sz], i) => { const y = ((u + t * 0.18 * (0.6 + sz)) % 1) * h; const rr = r * (0.2 + rad * 0.7) * (0.6 + 0.4 * (y / h));
      return <mesh key={i} position={[ground[0] + Math.cos(a + t * 0.8) * rr, ground[1] + y, ground[2] + Math.sin(a + t * 0.8) * rr]}><sphereGeometry args={[0.03 + sz * 0.04, 4, 3]} /><meshBasicMaterial color="#e8fbff" toneMapped={false} transparent opacity={k * 0.9} /></mesh>; })}
    <pointLight position={[ground[0], ground[1] + 2, ground[2]]} color="#cfefff" intensity={40 * k} distance={14} decay={2} />
  </>;
};

// море облаков сверху (для сцены «над облаками»)
export const CloudSea: React.FC<{ t: number; y?: number }> = ({ t, y = 0 }) => {
  const puffs = useMemo(() => { const r = rng(77); return Array.from({ length: 150 }, () => [(r() - 0.5) * 420, (r() - 0.5) * 3, -320 + r() * 380, 10 + r() * 20, r()]); }, []);
  return <>{puffs.map(([x, py, z, s, k], i) => <mesh key={i} position={[x + Math.sin(t * 0.05 + i) * 1.5, y + py, z]} scale={[s, s * 0.3, s * 0.85]}><sphereGeometry args={[1, 14, 8]} />
    <meshStandardMaterial color={k > 0.7 ? "#f6e2d4" : "#ecebf2"} roughness={1} emissive="#ffc8a0" emissiveIntensity={0.03 + k * 0.04} flatShading /></mesh>)}</>;
};

// город на ковчеге: башни с окнами, золотые шпили, сады
export const ArkCity: React.FC<{ p: [number, number, number]; s?: number; t: number; hatch?: number; lights?: number }> = ({ p, s = 1, t, hatch = 0, lights = 1 }) => {
  const towers = useMemo(() => { const r = rng(5); return Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * Math.PI * 2 + r() * 0.1, rad = 20 + r() * 12; return [Math.cos(a) * rad, Math.sin(a) * rad, 4 + r() * 12, 1.6 + r() * 1.6, r()]; }); }, []);
  return (
    <group>
      <Ark p={p} s={s} t={t} hatch={hatch} lights={lights} />
      <group position={p} scale={s}>
        {towers.map(([x, z, h, w, k], i) => <group key={i} position={[x, 7 + h / 2, z]}>
          <mesh><boxGeometry args={[w, h, w]} /><meshStandardMaterial color={k > 0.5 ? "#eef0f4" : "#d8dce4"} roughness={0.5} metalness={0.2} emissive="#ffe8b0" emissiveIntensity={0.08} flatShading /></mesh>
          <mesh position={[0, h / 2 + 1.2, 0]}><coneGeometry args={[w * 0.4, 2.4, 6]} /><meshStandardMaterial color="#e8c070" metalness={0.6} roughness={0.3} /></mesh>
          {[0.2, 0.45, 0.7].map((u) => <mesh key={u} position={[0, -h / 2 + h * u, w / 2 + 0.01]}><planeGeometry args={[w * 0.7, 0.25]} /><meshBasicMaterial color="#fff2c8" toneMapped={false} transparent opacity={0.35 * lights} /></mesh>)}
        </group>)}
        {[0, 1, 2, 3, 4, 5].map((i) => { const a = i * 1.05; return <mesh key={i} position={[Math.cos(a) * 30, 7.3, Math.sin(a) * 30]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[4, 20]} /><meshStandardMaterial color="#6a9a4a" roughness={1} /></mesh>; })}
      </group>
    </group>
  );
};

// светящиеся грибы крупно: яркость flare, споры вверх
export const GlowShrooms: React.FC<{ p: [number, number, number]; t: number; flare?: number; n?: number; s?: number; seed?: number }> = ({ p, t, flare = 0, n = 9, s = 1, seed = 3 }) => {
  const items = useMemo(() => { const r = rng(seed); return Array.from({ length: n }, () => [(r() - 0.5) * 1.2, (r() - 0.5) * 0.9, 0.18 + r() * 0.3, 0.12 + r() * 0.22, (r() - 0.5) * 0.5]); }, [n, seed]);
  const spores = useMemo(() => { const r = rng(seed + 9); return Array.from({ length: 70 }, () => [(r() - 0.5) * 1.6, (r() - 0.5) * 1.2, r(), r()]); }, [seed]);
  const glow = 0.9 + flare * 2.5 + Math.sin(t * 1.7) * 0.15;
  return (
    <group position={p} scale={s}>
      {items.map(([x, z, h, r0, tilt], i) => <group key={i} position={[x, 0, z]} rotation={[tilt, 0, tilt * 0.6]}>
        <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r0 * 0.18, r0 * 0.26, h, 8]} /><meshStandardMaterial color="#d8f0e8" emissive="#5fd6c4" emissiveIntensity={0.4 + flare} roughness={0.8} /></mesh>
        <mesh position={[0, h, 0]} scale={[1, 0.5, 1]}><sphereGeometry args={[r0, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#9ff8ec" emissive="#4fe8d8" emissiveIntensity={glow} roughness={0.6} toneMapped={false} /></mesh>
      </group>)}
      <pointLight position={[0, 0.5, 0.2]} color="#7ff0e0" intensity={3 + flare * 14} distance={4} decay={2} />
      <Haze pos={[0, 0.35, 0.1]} size={[2.4, 1.4]} color="#7ff0e0" opacity={0.35 + flare * 0.4} />
      {spores.map(([x, z, ph, sz], i) => { const u = (ph + t * (0.08 + flare * 0.25)) % 1; return <mesh key={i} position={[x * (1 + u), 0.2 + u * (1.6 + flare * 1.8), z]}><sphereGeometry args={[0.012 + sz * 0.012, 4, 3]} /><meshBasicMaterial color="#c8fff6" toneMapped={false} transparent opacity={(1 - u) * (0.5 + flare * 0.5)} /></mesh>; })}
    </group>
  );
};

// низкий туман полосами
export const Mist: React.FC<{ t: number; color?: string; y?: number; z0?: number; opacity?: number }> = ({ t, color = "#ffe2c0", y = 0.6, z0 = 0, opacity = 0.35 }) => <>{[0, 1, 2, 3, 4].map((i) =>
  <Haze key={i} pos={[(i - 2) * 14 + Math.sin(t * 0.1 + i) * 2, y + (i % 2) * 0.4, z0 - i * 9]} size={[40, 3.2]} color={color} opacity={opacity} />)}</>;
