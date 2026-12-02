// Эффекты части 4: цветной спиральный торнадо, костёр, шарф на ветру, могила, лагерь, миска с паром.
import React, { useMemo } from "react";
import * as THREE from "three";
import { glowTex, Haze, rng, Shaft as Beam } from "../geo";

const dotTex = (() => { let t: THREE.CanvasTexture | null = null; return () => {
  if (t) return t; const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); t = new THREE.CanvasTexture(c); return t; }; })();
const stripe = (() => { let t: THREE.CanvasTexture | null = null; return () => {
  if (t) return t; const c = document.createElement("canvas"); c.width = 256; c.height = 256; const g = c.getContext("2d")!;
  g.fillStyle = "#000"; g.fillRect(0, 0, 256, 256);
  for (let i = -6; i < 12; i++) { const gr = g.createLinearGradient(i * 32, 0, i * 32 + 96, 256); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,0.9)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 14, 0); g.lineTo(i * 32 + 110, 256); g.lineTo(i * 32 + 96, 256); g.closePath(); g.fill(); }
  t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }; })();

// Спиральный торнадо вдоль +Y (длина len), k — сила 0..1; цветные спирали, вихревые оболочки, ядро, искры
export const SpiralTornado: React.FC<{ t: number; k: number; len?: number; r0?: number; r1?: number; seed?: number }> = ({ t, k, len = 12, r0 = 0.6, r1 = 3.2, seed = 1 }) => {
  const N = 1400;
  const base = useMemo(() => { const r = rng(seed); return Array.from({ length: N }, (_, i) => ({ strand: i % 7, u: r(), off: r() * 6.28, jit: r() })); }, [seed]);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); return g; }, []);
  const pos = geo.attributes.position as THREE.BufferAttribute, col = geo.attributes.color as THREE.BufferAttribute; const c = new THREE.Color();
  base.forEach((b, i) => {
    const u = (b.u + t * 0.9) % 1, y = u * len * k, rad = (r0 + (r1 - r0) * u) * (0.75 + 0.35 * b.jit) * (0.4 + 0.6 * k);
    const a = b.strand * (Math.PI * 2 / 7) + u * 9 - t * 11 + b.off * 0.05;
    pos.setXYZ(i, Math.cos(a) * rad, y, Math.sin(a) * rad);
    c.setHSL((b.strand / 7 + u * 0.35 + t * 0.15) % 1, 1, 0.62); col.setXYZ(i, c.r, c.g, c.b);
  });
  pos.needsUpdate = true; col.needsUpdate = true;
  const shells = [{ s: 1.0, sp: 9, c: "#5ff0ff", o: 0.35 }, { s: 0.75, sp: -13, c: "#ff5ad8", o: 0.3 }, { s: 0.5, sp: 17, c: "#ffd25a", o: 0.45 }];
  if (k <= 0.001) return null;
  return (
    <group>
      <points geometry={geo}><pointsMaterial vertexColors size={0.32} map={dotTex()} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
      {shells.map((sh, i) => <mesh key={i} position={[0, len * k / 2, 0]} rotation={[0, t * sh.sp, 0]}>
        <cylinderGeometry args={[r1 * sh.s * (0.4 + 0.6 * k), r0 * sh.s, len * k, 32, 1, true]} />
        <meshBasicMaterial map={stripe()} color={sh.c} transparent opacity={sh.o * k} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>)}
      <Beam from={[0, len * k, 0]} to={[0, 0, 0]} r0={0.5 * k} r1={0.25} color="#ffffff" opacity={0.6 * k} />
      <Haze pos={[0, 0.5, 0]} size={[6 * k, 6 * k]} color="#ffffff" opacity={0.8 * k} />
      <Haze pos={[0, len * k, 0]} size={[9 * k, 9 * k]} color="#9ff0ff" opacity={0.6 * k} />
      <pointLight position={[0, len * k * 0.5, 0]} color="#c8a0ff" intensity={120 * k} distance={30} decay={2} />
    </group>
  );
};

// костёр: языки пламени, свечение, свет, искры вверх
export const Campfire: React.FC<{ p: [number, number, number]; t: number; k?: number }> = ({ p, t, k = 1 }) => {
  const sp = useMemo(() => { const r = rng(17); return Array.from({ length: 40 }, () => [r() - 0.5, r() - 0.5, r(), r()]); }, []);
  return (
    <group position={p}>
      {[0, 1, 2, 3, 4].map((i) => { const a = i * 1.26; return <mesh key={i} position={[Math.cos(a) * 0.35, 0.08, Math.sin(a) * 0.35]} rotation={[0, a, Math.PI / 2 - 0.25]}><cylinderGeometry args={[0.06, 0.07, 0.8, 6]} /><meshStandardMaterial color="#3a2618" roughness={1} /></mesh>; })}
      {[0, 1, 2, 3, 4, 5].map((i) => { const fl = 0.75 + 0.25 * Math.sin(t * (9 + i) + i * 2); const a = i * 1.05;
        return <mesh key={i} position={[Math.cos(a) * 0.12, 0.3 * fl * k + 0.1, Math.sin(a) * 0.12]} rotation={[Math.sin(t * 5 + i) * 0.15, 0, Math.cos(t * 6 + i) * 0.15]}>
          <coneGeometry args={[0.18 - i * 0.015, (0.7 - i * 0.06) * fl * k, 7]} /><meshBasicMaterial color={i % 2 ? "#ffb040" : "#ff6a20"} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>; })}
      <mesh position={[0, 0.25, 0]}><sphereGeometry args={[0.16, 10, 8]} /><meshBasicMaterial color="#fff0b0" toneMapped={false} transparent opacity={0.9 * k} /></mesh>
      <Haze pos={[0, 0.6, 0]} size={[3.2, 3.2]} color="#ff8a30" opacity={0.6 * k} />
      <pointLight position={[0, 0.8, 0]} color="#ff9a40" intensity={(14 + Math.sin(t * 13) * 2.5) * k} distance={9} decay={2} />
      {sp.map(([x, z, ph, sz], i) => { const u = (t * (0.5 + sz * 0.5) + ph) % 1; return <mesh key={i} position={[x * 0.5 + Math.sin(t * 3 + i) * 0.1 * u, 0.4 + u * 2.6, z * 0.5]}><sphereGeometry args={[0.012 + sz * 0.012, 4, 3]} /><meshBasicMaterial color="#ffc060" toneMapped={false} transparent opacity={(1 - u) * k} /></mesh>; })}
    </group>
  );
};

// шарф на ветру: лента, привязанная к верхней точке
export const Scarf: React.FC<{ p: [number, number, number]; t: number; color?: string; len?: number; wind?: number }> = ({ p, t, color = "#d9542e", len = 1.4, wind = 1 }) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(0.13, len, 1, 14), [len]);
  const pa = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pa.count; i++) { const y0 = (Math.floor(i / 2) / 14) * -len; const u = -y0 / len;
    pa.setXYZ(i, (i % 2 ? 0.065 : -0.065) + Math.sin(t * 6 - u * 5) * 0.12 * u * wind + u * 0.9 * wind, y0 * (1 - 0.35 * wind) , Math.sin(t * 4.3 - u * 4) * 0.15 * u * wind); }
  pa.needsUpdate = true; geo.computeVertexNormals();
  return <mesh geometry={geo} position={p}><meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.9} /></mesh>;
};

// могила: холм из камней, воткнутая кирка с шарфом Грома
export const Grave: React.FC<{ p: [number, number, number]; t: number; wind?: number }> = ({ p, t, wind = 1 }) => {
  const stones = useMemo(() => { const r = rng(23); return Array.from({ length: 26 }, () => [(r() - 0.5) * 1.6, r() * 0.25, (r() - 0.5) * 0.9, 0.12 + r() * 0.16, r() * 3]); }, []);
  return (
    <group position={p}>
      <mesh position={[0, 0, 0]} scale={[1, 0.35, 0.6]}><sphereGeometry args={[0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#4a3a2a" roughness={1} flatShading /></mesh>
      {stones.map(([x, y, z, s, r], i) => <mesh key={i} position={[x, y + 0.08, z]} rotation={[r, r * 2, 0]}><dodecahedronGeometry args={[s, 0]} /><meshStandardMaterial color={i % 3 ? "#7a7068" : "#5e564e"} roughness={1} flatShading /></mesh>)}
      {/* кирка */}
      <mesh position={[-0.1, 0.7, -0.1]} rotation={[0, 0, 0.08]}><cylinderGeometry args={[0.035, 0.04, 1.4, 8]} /><meshStandardMaterial color="#7a5432" roughness={0.9} /></mesh>
      <mesh position={[-0.06, 1.38, -0.1]} rotation={[0, 0, Math.PI / 2 + 0.08]}><coneGeometry args={[0.06, 0.9, 5]} /><meshStandardMaterial color="#8a8580" metalness={0.5} roughness={0.4} /></mesh>
      <Scarf p={[-0.08, 1.25, -0.06]} t={t} wind={wind} len={0.8} />
    </group>
  );
};

export const Tent: React.FC<{ p: [number, number, number]; ry?: number; s?: number; color?: string; glow?: number }> = ({ p, ry = 0, s = 1, color = "#8a6a4a", glow = 0 }) => (
  <group position={p} rotation={[0, ry, 0]} scale={s}>
    <mesh position={[0, 0.8, 0]}><coneGeometry args={[1.2, 1.6, 6]} /><meshStandardMaterial color={color} roughness={1} flatShading emissive="#ff9a40" emissiveIntensity={glow} /></mesh>
    <mesh position={[0, 0.42, 0.98]} rotation={[-0.15, 0, 0]}><planeGeometry args={[0.36, 0.7]} /><meshBasicMaterial color={glow > 0.3 ? "#ff9a40" : "#2a1a10"} /></mesh>
    <mesh position={[0, 1.7, 0]}><cylinderGeometry args={[0.03, 0.03, 0.5, 5]} /><meshStandardMaterial color="#4a3422" /></mesh>
  </group>
);

export const Bowl: React.FC<{ p: [number, number, number]; t: number; steam?: number }> = ({ p, t, steam = 1 }) => (
  <group position={p}>
    <mesh><cylinderGeometry args={[0.13, 0.08, 0.08, 14]} /><meshStandardMaterial color="#8a6a4a" roughness={0.8} /></mesh>
    <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.11, 14]} /><meshStandardMaterial color="#c89a5a" roughness={0.6} /></mesh>
    {steam > 0 ? [0, 1, 2].map((i) => { const u = (t * 0.4 + i / 3) % 1; return <mesh key={i} position={[Math.sin(t * 2 + i) * 0.04, 0.1 + u * 0.5, 0]}><planeGeometry args={[0.12 + u * 0.15, 0.12 + u * 0.15]} /><meshBasicMaterial map={glowTex()} color="#ffffff" transparent opacity={(1 - u) * 0.35 * steam} depthWrite={false} /></mesh>; }) : null}
  </group>
);
