// Общее для серии v2: камера по ключам, цветокоррекция, бутафория (детали локаций), машина «КРОТ-7».
import React, { useMemo } from "react";
import * as THREE from "three";
import { track, clamp } from "../toon";
import { ENV2 } from "../env2";
import { rng } from "../geo";

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const keys3 = (t: number, ks: [number, [number, number, number]][]) =>
  V(track(t, ks.map(([k, v]) => [k, v[0]])), track(t, ks.map(([k, v]) => [k, v[1]])), track(t, ks.map(([k, v]) => [k, v[2]])));
export const setCam = (cam: THREE.PerspectiveCamera, pos: THREE.Vector3, look: THREE.Vector3, fov: number, roll = 0) => {
  cam.position.copy(pos); cam.up.set(Math.sin(roll), 1, 0).normalize(); cam.lookAt(look); cam.fov = fov; cam.near = 0.05; cam.far = 300; cam.updateProjectionMatrix();
};
export const GRADE = { bloom: 0.75, bloomThr: 0.8, sat: 1.06, lift: [0.1, 0.085, 0.13] as [number, number, number], gain: [1.34, 1.26, 1.2] as [number, number, number], vignette: 0.34, grain: 0.03 };
export const mouth2 = (t: number, line: readonly [number, number]) => (t >= line[0] && t <= line[1] ? Math.min(1, (ENV2[Math.round(t * 60)] ?? 0) * 1.3) : 0);
export const blinkAt = (t: number, seed = 0) => { const p = (t + seed * 0.77) % (2.3 + (seed % 3) * 0.6); return p < 0.07 ? 1 : 0; };
// толчок камеры на ударе: знак меняется каждый кадр, затухает за 7 кадров
export const kick = (t: number, at: number, amp: number) => { const d = t - at; if (d < 0 || d > 7 / 60) return 0; return (Math.round(d * 60) % 2 ? 1 : -1) * amp * (1 - d / (7 / 60)); };

const M = (c: string, r = 0.9, m = 0.1) => <meshStandardMaterial color={c} roughness={r} metalness={m} flatShading />;

export const Crate: React.FC<{ p: [number, number, number]; s?: number; ry?: number }> = ({ p, s = 0.6, ry = 0 }) => (
  <group position={p} rotation={[0, ry, 0]}>
    <mesh position={[0, s / 2, 0]}><boxGeometry args={[s, s, s]} />{M("#7a5a3c")}</mesh>
    {[-1, 1].map((k) => <mesh key={k} position={[0, s / 2, (k * s) / 2 + k * 0.005]}><boxGeometry args={[s * 1.02, s * 0.12, 0.02]} />{M("#5a3f28")}</mesh>)}
    <mesh position={[0, s / 2, s / 2 + 0.012]} rotation={[0, 0, 0.78]}><boxGeometry args={[s * 1.3, s * 0.1, 0.02]} />{M("#5a3f28")}</mesh>
  </group>
);
export const Barrel: React.FC<{ p: [number, number, number]; c?: string }> = ({ p, c = "#6e4a34" }) => (
  <group position={p}>
    <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.3, 0.3, 0.9, 16]} />{M(c, 0.8, 0.2)}</mesh>
    {[0.15, 0.75].map((y) => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[0.31, 0.31, 0.05, 16]} />{M("#3a3a3e", 0.5, 0.6)}</mesh>)}
  </group>
);
export const Pipe: React.FC<{ a: [number, number, number]; b: [number, number, number]; r?: number; c?: string }> = ({ a, b, r = 0.06, c = "#6b6f76" }) => {
  const va = V(...a), vb = V(...b), len = va.distanceTo(vb), mid = va.clone().add(vb).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), vb.clone().sub(va).normalize());
  return <mesh position={mid} quaternion={q}><cylinderGeometry args={[r, r, len, 10]} />{M(c, 0.5, 0.6)}</mesh>;
};
export const RopeCoil: React.FC<{ p: [number, number, number] }> = ({ p }) => (
  <group position={p}>{[0, 1, 2].map((i) => <mesh key={i} position={[0, 0.04 + i * 0.045, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.22 - i * 0.03, 0.025, 6, 20]} />{M("#a07c50")}</mesh>)}</group>
);
export const ToolRack: React.FC<{ p: [number, number, number]; ry?: number }> = ({ p, ry = 0 }) => (
  <group position={p} rotation={[0, ry, 0]}>
    <mesh position={[0, 1.0, 0]}><boxGeometry args={[1.2, 0.08, 0.1]} />{M("#5a3f28")}</mesh>
    {[-0.45, -0.15, 0.15, 0.45].map((x, i) => <group key={i} position={[x, 0.55, 0.05]} rotation={[0, 0, (i - 1.5) * 0.06]}>
      <mesh><boxGeometry args={[0.04, 0.9, 0.04]} />{M("#8a6a46")}</mesh>
      <mesh position={[0, -0.45, 0]}><boxGeometry args={i % 2 ? [0.22, 0.05, 0.04] : [0.14, 0.18, 0.02]} />{M("#7a7e86", 0.4, 0.7)}</mesh>
    </group>)}
  </group>
);
// стенка-трафарет: текст на плоскости (табличка или надпись краской)
export const Decal: React.FC<{ text: string; p: [number, number, number]; r?: [number, number, number]; w?: number; h?: number; color?: string; bg?: string; font?: number }> = ({ text, p, r = [0, 0, 0], w = 1.2, h = 0.4, color = "#e8e0d0", bg, font = 120 }) => {
  const tex = useMemo(() => {
    const c = document.createElement("canvas"); c.width = 1024; c.height = Math.round((1024 * h) / w); const g = c.getContext("2d")!;
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = color; g.font = `700 ${font}px Oswald, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    text.split("\n").forEach((ln, i, arr) => g.fillText(ln, c.width / 2, c.height / 2 + (i - (arr.length - 1) / 2) * font * 1.05));
    // потёртости
    const r2 = rng(text.length * 7); g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + r2() * 0.6})`; g.beginPath(); g.arc(r2() * c.width, r2() * c.height, 1 + r2() * 6, 0, Math.PI * 2); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, [text, w, h, color, bg, font]);
  return <mesh position={p} rotation={r}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} transparent roughness={1} /></mesh>;
};

// Огромная буровая голова «КРОТ-7»: ржавый цилиндр, 6 лопастей-ножей, заклёпки, трафарет
export const Krot: React.FC<{ p: [number, number, number]; ry?: number; spin?: number; scale?: number }> = ({ p, ry = 0, spin = 0, scale = 1 }) => {
  const rivets = useMemo(() => Array.from({ length: 36 }, (_, i) => i), []);
  return (
    <group position={p} rotation={[0, ry, 0]} scale={scale}>
      {/* корпус */}
      <mesh rotation={[0, 0, Math.PI / 2]} position={[-3.2, 0, 0]}><cylinderGeometry args={[2.3, 2.5, 5.5, 28]} />{M("#7a4a2c", 0.85, 0.35)}</mesh>
      {[-5.2, -3.6, -2.0, -0.7].map((x) => <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[2.42, 2.42, 0.16, 28]} />{M("#4e3424", 0.7, 0.5)}</mesh>)}
      {rivets.map((i) => { const a = (i % 12) / 12 * Math.PI * 2, x = [-5.2, -3.6, -2.0][Math.floor(i / 12)]; return <mesh key={i} position={[x + 0.12, Math.cos(a) * 2.45, Math.sin(a) * 2.45]}><sphereGeometry args={[0.07, 6, 4]} />{M("#9a9088", 0.5, 0.6)}</mesh>; })}
      {/* голова-нож */}
      <group position={[0, 0, 0]} rotation={[spin, 0, 0]}>
        <mesh rotation={[0, 0, -Math.PI / 2]} position={[0.55, 0, 0]}><coneGeometry args={[2.2, 1.6, 6]} />{M("#5e5652", 0.7, 0.35)}</mesh>
        {[0, 1, 2, 3, 4, 5].map((k) => <group key={k} rotation={[(k * Math.PI) / 3, 0, 0]}>
          <mesh position={[0.6, 1.4, 0]} rotation={[0, 0, -0.5]}><boxGeometry args={[0.5, 2.4, 0.18]} />{M("#6f6a64", 0.6, 0.35)}</mesh>
          {[0, 1, 2].map((j) => <mesh key={j} position={[1.0 - j * 0.12, 0.6 + j * 0.8, 0]} rotation={[0, 0, -0.9]}><coneGeometry args={[0.14, 0.5, 4]} />{M("#8a8580", 0.55, 0.4)}</mesh>)}
        </group>)}
        <mesh position={[1.4, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.35, 1.0, 8]} />{M("#8a8580", 0.55, 0.4)}</mesh>
      </group>
      <Decal text="КРОТ-7" p={[-3.4, 0.6, 2.52]} w={2.6} h={0.8} color="#e9dcc2" font={300} />
      <Decal text="КРОТ-7" p={[-3.4, 0.6, -2.52]} r={[0, Math.PI, 0]} w={2.6} h={0.8} color="#e9dcc2" font={300} />
    </group>
  );
};
export { clamp };
