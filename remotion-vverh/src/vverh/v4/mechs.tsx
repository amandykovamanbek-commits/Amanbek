// Роботы части 3: Жнец (и его варианты Кувалда / Палач), Шило, бур Тарана, ковчег «Купол», капсулы-семена.
// Всё из примитивов с плоской заливкой — в той же стилистике, что и 3D-сеты.
import React, { useMemo } from "react";
import * as THREE from "three";

const MAT = (color: string, rough = 0.7, metal = 0.25, emissive?: string, ei = 0) =>
  <meshStandardMaterial color={color} roughness={rough} metalness={metal} flatShading emissive={emissive ?? "#000000"} emissiveIntensity={ei} />;

// текстура в полоску для вращающихся буров (видно вращение)
const stripeTex = (() => { const cache: Record<string, THREE.CanvasTexture> = {}; return (a: string, b: string) => {
  const k = a + b; if (cache[k]) return cache[k]; const c = document.createElement("canvas"); c.width = 256; c.height = 256; const g = c.getContext("2d")!;
  g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.fillStyle = b;
  for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 48, 0); g.lineTo(i * 48 + 22, 0); g.lineTo(i * 48 + 22 + 128, 256); g.lineTo(i * 48 + 128, 256); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; cache[k] = t; return t; }; })();

// Бур: конус вдоль +Y, вращение spin; color — металл, stripe — винтовая кромка
export const Drill: React.FC<{ r: number; h: number; spin: number; color?: string; stripe?: string; glow?: number }> = ({ r, h, spin, color = "#b8b0a4", stripe = "#5e5852", glow = 0 }) => {
  const tex = stripeTex(color, stripe);
  return (
    <group rotation={[0, spin, 0]}>
      <mesh position={[0, h / 2, 0]}><coneGeometry args={[r, h, 24, 1]} /><meshStandardMaterial map={tex} roughness={0.45} metalness={0.35} emissive="#9fe8ff" emissiveIntensity={glow} /></mesh>
      <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[r * 1.05, r * 1.05, h * 0.08, 24]} />{MAT("#6a4a30", 0.6, 0.3)}</mesh>
    </group>
  );
};

// ---------- Жнец / Кувалда / Палач ----------
export type Limb = { x?: number; z?: number; e?: number }; // x — вперёд, z — в сторону, e — сгиб локтя
export type Leg = { h?: number; k?: number };
export type MechPose = { y?: number; lean?: number; twist?: number; hx?: number; hy?: number; aA?: Limb; aB?: Limb; lA?: Leg; lB?: Leg };
type Variant = "reaper" | "kuvalda" | "palach" | "raven";

const grinTex = (() => { let t: THREE.CanvasTexture | null = null; return () => {
  if (t) return t; const c = document.createElement("canvas"); c.width = 512; c.height = 512; const g = c.getContext("2d")!;
  g.clearRect(0, 0, 512, 512); g.strokeStyle = "#ff8a2a"; g.fillStyle = "#ff8a2a"; g.lineCap = "round";
  // нарисованные краской очки
  for (const x of [170, 342]) { g.lineWidth = 26; g.beginPath(); g.arc(x, 150, 62, 0, Math.PI * 2); g.stroke(); }
  g.lineWidth = 22; g.beginPath(); g.moveTo(232, 150); g.lineTo(280, 150); g.stroke();
  // ухмылка с зубами
  g.beginPath(); g.moveTo(70, 290); g.quadraticCurveTo(256, 520, 442, 290); g.quadraticCurveTo(256, 400, 70, 290); g.closePath(); g.fill();
  g.fillStyle = "#f4ead8"; for (let i = 0; i < 7; i++) { const x = 120 + i * 45; g.beginPath(); g.moveTo(x, 318 + Math.abs(3 - i) * -6); g.lineTo(x + 30, 322 + Math.abs(3 - i) * -6); g.lineTo(x + 15, 360 - Math.abs(3 - i) * 8); g.closePath(); g.fill(); }
  // подтёки краски
  g.fillStyle = "#ff8a2a"; for (const [x, l] of [[110, 60], [300, 90], [400, 40], [200, 70]]) { g.fillRect(x, 300, 9, l); g.beginPath(); g.arc(x + 4.5, 300 + l, 7, 0, Math.PI * 2); g.fill(); }
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }; })();

const Sickle: React.FC<{ s?: number; color: string }> = ({ s = 1, color }) => (
  <group scale={s}>
    <mesh position={[0, -0.25, 0]}><boxGeometry args={[0.16, 0.5, 0.16]} />{MAT(color, 0.5, 0.4)}</mesh>
    <mesh position={[0.05, -0.55, 0.55]} rotation={[0, Math.PI / 2, Math.PI]}><torusGeometry args={[0.62, 0.06, 4, 18, Math.PI * 0.85]} />{MAT("#cfd2d6", 0.3, 0.6)}</mesh>
  </group>
);

export const Mech: React.FC<{
  v: Variant; p: [number, number, number]; ry?: number; s?: number; pose?: MechPose; eye?: number; headless?: boolean;
  drillA?: { spin: number; glow?: number; len?: number }; grin?: number; jaw?: number; wound?: number; scythe?: boolean; children?: React.ReactNode;
  flap?: number; lamp?: number; rx?: number; rz?: number;
}> = ({ v, p, ry = 0, s = 1, pose = {}, eye = 1, headless = false, drillA, grin = v === "kuvalda" ? 1 : 0, jaw = 0, wound = 0, scythe = v === "palach", flap = 0, lamp = 0, rx = 0, rz = 0 }) => {
  const P = v === "palach", W = v === "raven";
  const body = P ? "#d8d4cc" : W ? "#1c1e2a" : "#26232c", body2 = P ? "#a9a39a" : W ? "#0e0f16" : "#15131a", trim = P ? "#8a2a2a" : v === "kuvalda" ? "#b8561c" : W ? "#3a6aa8" : "#5a1c22";
  const eyeC = v === "kuvalda" ? "#ff9a3c" : "#ff2a2a";
  const lA = pose.lA ?? {}, lB = pose.lB ?? {}, aA = pose.aA ?? {}, aB = pose.aB ?? {};
  const leg = (side: number, L: Leg) => (
    <group position={[side * 0.42, 2.6, 0]} rotation={[-(L.h ?? 0), 0, 0]}>
      <mesh position={[0, -0.7, 0]}><boxGeometry args={[0.36, 1.4, 0.42]} />{MAT(body, 0.65, 0.3)}</mesh>
      <group position={[0, -1.4, 0]} rotation={[(L.k ?? 0.15), 0, 0]}>
        <mesh><sphereGeometry args={[0.24, 8, 6]} />{MAT(body2)}</mesh>
        <mesh position={[0, -0.65, -0.05]}><boxGeometry args={[0.3, 1.3, 0.34]} />{MAT(body, 0.65, 0.3)}</mesh>
        <mesh position={[0, -1.32, 0.18]}><boxGeometry args={[0.42, 0.18, 0.85]} />{MAT(body2)}</mesh>
        <mesh position={[0, -0.2, 0.2]} rotation={[0.3, 0, 0]}><coneGeometry args={[0.12, 0.5, 4]} />{MAT(trim)}</mesh>
      </group>
    </group>
  );
  const arm = (side: number, A: Limb, isA: boolean) => (
    <group position={[side * 1.0, 4.35, 0]} rotation={[-(A.x ?? 0), 0, side * (A.z ?? 0.12)]}>
      <mesh><sphereGeometry args={[0.36, 8, 6]} />{MAT(body2)}</mesh>
      <mesh position={[0, -0.25, 0]} rotation={[0, 0, side * 0.1]}><coneGeometry args={[0.42, 0.5, 4]} />{MAT(P ? "#ece8e0" : trim, 0.6, 0.3)}</mesh>
      <mesh position={[0, -0.75, 0]}><boxGeometry args={[0.26, 1.3, 0.26]} />{MAT(body, 0.65, 0.3)}</mesh>
      <group position={[0, -1.4, 0]} rotation={[-(A.e ?? 0.2), 0, 0]}>
        <mesh><sphereGeometry args={[0.18, 8, 6]} />{MAT(body2)}</mesh>
        {isA && drillA ? <group rotation={[Math.PI, 0, 0]} position={[0, 0.2, 0]}><Drill r={0.75} h={drillA.len ?? 3.6} spin={drillA.spin} glow={drillA.glow ?? 0} /></group> : <>
          <mesh position={[0, -0.65, 0]}><boxGeometry args={[0.22, 1.3, 0.22]} />{MAT(body, 0.65, 0.3)}</mesh>
          {isA && scythe ? <group position={[0, -1.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.07, 0.07, 5.2, 8]} />{MAT("#3a3236", 0.5, 0.5)}</mesh>
            <mesh position={[0, 3.1, -0.9]} rotation={[0, Math.PI / 2, Math.PI * 0.95]}><torusGeometry args={[1.3, 0.1, 4, 24, Math.PI * 0.8]} />{MAT("#e8ecf0", 0.25, 0.7, "#ff5a4a", 0.15)}</mesh>
          </group> : <group position={[0, -1.3, 0]}><Sickle color={body2} /></group>}
        </>}
      </group>
    </group>
  );
  return (
    <group position={p} rotation={[rx, ry, rz]} scale={s}>
      <group position={[0, pose.y ?? 0, 0]}>
        {leg(1, lA)}{leg(-1, lB)}
        <group position={[0, 2.6, 0]} rotation={[pose.lean ?? 0, pose.twist ?? 0, 0]}>
          <group position={[0, -2.6, 0]}>
            {/* таз и торс */}
            <mesh position={[0, 2.65, 0]}><boxGeometry args={[1.0, 0.45, 0.6]} />{MAT(body2)}</mesh>
            <mesh position={[0, 3.25, 0]}><cylinderGeometry args={[0.42, 0.32, 0.8, 8]} />{MAT(body2)}</mesh>
            <mesh position={[0, 4.0, 0]}><cylinderGeometry args={[0.95, 0.5, 1.3, 8]} />{MAT(body, 0.6, 0.35)}</mesh>
            <mesh position={[0, 4.55, 0.05]}><boxGeometry args={[1.9, 0.3, 0.8]} />{MAT(body2)}</mesh>
            {P ? <mesh position={[0, 4.0, 0.85]} rotation={[Math.PI / 2 + 0.5, 0, 0]}><coneGeometry args={[0.32, 1.2, 4]} />{MAT("#ece8e0", 0.5, 0.3)}</mesh> : null}
            {/* пасть на груди (раскрывается у Тарана) */}
            {jaw > 0 ? <group position={[0, 3.75, 0.82]}>
              <mesh><boxGeometry args={[1.1, 0.5 * jaw, 0.1]} /><meshBasicMaterial color="#ffb25a" toneMapped={false} /></mesh>
              <pointLight color="#ff9a3c" intensity={jaw * 25} distance={8} decay={2} />
            </group> : null}
            {grin > 0 ? <mesh position={[0, 4.05, 0.93]} rotation={[-0.2, 0, 0]}><planeGeometry args={[1.35, 1.35]} /><meshStandardMaterial map={grinTex()} transparent opacity={grin} depthWrite={false} emissive="#ff8a2a" emissiveMap={grinTex()} emissiveIntensity={0.35} /></mesh> : null}
            {wound > 0 ? <mesh position={[0.2, 3.9, 0.9]} rotation={[0, 0, 0.6]}><boxGeometry args={[0.18, 1.0 * wound, 0.2]} /><meshBasicMaterial color="#ff7a3a" toneMapped={false} /></mesh> : null}
            {/* крылья Ворона */}
            {W ? [-1, 1].map((sd) => <group key={sd} position={[sd * 0.45, 4.5, -0.45]} rotation={[0.2, sd * 0.3, sd * (0.35 + flap)]}>
              {[0, 1, 2, 3, 4].map((k) => <mesh key={k} position={[sd * (0.6 + k * 0.55), 0.2 - k * 0.32, 0]} rotation={[0, 0, sd * (1.25 + k * 0.12)]}><boxGeometry args={[0.16, 3.4 - k * 0.35, 0.05]} /><meshStandardMaterial color="#20222e" roughness={0.4} metalness={0.6} emissive="#3a6aa8" emissiveIntensity={0.25} flatShading /></mesh>)}
            </group>) : null}
            {/* веер лезвий Палача */}
            {P ? [-2, -1, 0, 1, 2].map((k) => <mesh key={k} position={[k * 0.35, 5.2, -0.5]} rotation={[-0.4, 0, -k * 0.32]}><boxGeometry args={[0.12, 2.6 - Math.abs(k) * 0.3, 0.04]} />{MAT("#e8ecf0", 0.3, 0.6)}</mesh>) : null}
            {/* голова: клин с красной щелью */}
            {!headless ? <group position={[0, 4.95, 0.1]} rotation={[pose.hx ?? 0, pose.hy ?? 0, 0]}>
              <mesh rotation={[Math.PI / 2, Math.PI / 4, 0]} scale={[1, 1, 0.8]}><coneGeometry args={[0.5, 1.1, 4]} />{MAT(body, 0.55, 0.35)}</mesh>
              {W ? <><mesh position={[0, 0, 0.55]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.22, 0.28, 0.3, 16]} />{MAT("#2a2c38", 0.4, 0.6)}</mesh>
                <mesh position={[0, 0, 0.71]}><circleGeometry args={[0.2, 16]} /><meshBasicMaterial color="#e8f6ff" toneMapped={false} transparent opacity={0.3 + lamp * 0.7} /></mesh></> :
              <mesh position={[0, 0.02, 0.3]}><boxGeometry args={[0.46, 0.07, 0.3]} /><meshBasicMaterial color={eyeC} toneMapped={false} transparent opacity={0.25 + eye * 0.75} /></mesh>}
              {eye > 0.05 ? <pointLight position={[0, 0, 0.8]} color={eyeC} intensity={eye * 6} distance={4} decay={2} /> : null}
              {P ? <mesh position={[0, -0.1, 0.75]} rotation={[Math.PI / 2 + 0.25, 0, 0]}><coneGeometry args={[0.16, 0.9, 4]} />{MAT("#ece8e0")}</mesh> : null}
            </group> : null}
            {arm(1, aA, true)}{arm(-1, aB, false)}
          </group>
        </group>
      </group>
    </group>
  );
};

// ---------- Шило: робот-голова на коротких лапах ----------
export const Shilo: React.FC<{ p: [number, number, number]; ry?: number; s?: number; eyes?: number; spin?: number; bob?: number; legs?: number; tilt?: number; claw?: number; drillGlow?: number; hatch?: number }> = ({ p, ry = 0, s = 1, eyes = 1, spin = 0, bob = 0, legs = 1, tilt = 0, claw = 0, drillGlow = 0, hatch = 0 }) => (
  <group position={p} rotation={[0, ry, 0]} scale={s}>
    <group position={[0, bob, 0]} rotation={[tilt, 0, 0]}>
      {legs > 0 ? [-1, 1].map((sd) => <group key={sd} position={[sd * 0.5, 0.75, 0]}>
        <mesh position={[0, -0.35, 0]}><cylinderGeometry args={[0.16, 0.2, 0.7, 8]} />{MAT("#4a3a30", 0.6, 0.4)}</mesh>
        <mesh position={[0, -0.72, 0.12]}><boxGeometry args={[0.42, 0.14, 0.6]} />{MAT("#2e2622")}</mesh>
      </group>) : null}
      <group position={[0, 1.55, 0]}>
        <mesh scale={[1, 0.86, 0.95]}><sphereGeometry args={[1.0, 18, 14]} /><meshStandardMaterial color="#b8733a" roughness={0.45} metalness={0.35} flatShading /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.98, 0.07, 6, 28]} />{MAT("#5a3a24", 0.5, 0.4)}</mesh>
        {/* заклёпки */}
        {Array.from({ length: 10 }).map((_, i) => { const a = (i / 10) * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * 1.0, 0.0, Math.cos(a) * 0.95]}><sphereGeometry args={[0.05, 6, 4]} />{MAT("#e0b080", 0.4, 0.5)}</mesh>; })}
        {/* глаза-лампы */}
        {[-1, 1].map((sd) => <group key={sd} position={[sd * 0.36, 0.2, 0.83]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.24, 0.24, 0.12, 18]} />{MAT("#2a2420")}</mesh>
          <mesh position={[0, 0, 0.07]}><circleGeometry args={[0.18, 18]} /><meshBasicMaterial color={eyes > 0.1 ? "#7cf0a8" : "#2f3a34"} toneMapped={false} transparent opacity={0.35 + eyes * 0.65} /></mesh>
        </group>)}
        {eyes > 0.1 ? <pointLight position={[0, 0.2, 1.4]} color="#7cf0a8" intensity={eyes * 10} distance={5} decay={2} /> : null}
        {/* решётка-рот */}
        {[-2, -1, 0, 1, 2].map((k) => <mesh key={k} position={[k * 0.12, -0.32, 0.86]}><boxGeometry args={[0.05, 0.22, 0.05]} />{MAT("#3a2a20")}</mesh>)}
        {/* спиральная скважина на лбу */}
        <mesh position={[0, 0.58, 0.68]} rotation={[-0.75, 0, 0]}><torusGeometry args={[0.11, 0.025, 6, 16, Math.PI * 1.6]} /><meshBasicMaterial color={eyes > 0.1 ? "#ffd27a" : "#6a5a3a"} toneMapped={false} /></mesh>
        {/* клешни */}
        {[-1, 1].map((sd) => <group key={sd} position={[sd * 1.0, -0.25, 0.3]} rotation={[-0.4 - claw * 0.8, 0, sd * 0.4]}>
          <mesh position={[0, -0.25, 0]}><cylinderGeometry args={[0.08, 0.08, 0.5, 6]} />{MAT("#4a3a30")}</mesh>
          <mesh position={[0.06, -0.55, 0]} rotation={[0, 0, 0.4]}><coneGeometry args={[0.07, 0.3, 4]} />{MAT("#8a8580", 0.4, 0.5)}</mesh>
          <mesh position={[-0.06, -0.55, 0]} rotation={[0, 0, -0.4]}><coneGeometry args={[0.07, 0.3, 4]} />{MAT("#8a8580", 0.4, 0.5)}</mesh>
        </group>)}
        {/* люк сзади: откидывается */}
        <group position={[0, 0.55, -0.62]} rotation={[-hatch * 1.4, 0, 0]}>
          <mesh position={[0, 0, -0.08]} rotation={[0.85, 0, 0]}><cylinderGeometry args={[0.42, 0.42, 0.08, 18]} />{MAT("#8a5a30", 0.5, 0.4)}</mesh>
        </group>
        {hatch > 0.05 ? <mesh position={[0, 0.58, -0.6]} rotation={[0.85, 0, 0]}><circleGeometry args={[0.36, 18]} /><meshBasicMaterial color="#0a0c0c" /></mesh> : null}
        {/* бур на макушке */}
        <group position={[0, 0.78, 0]}><Drill r={0.42} h={1.0} spin={spin} color="#c9c2b6" stripe="#6a5a4a" glow={drillGlow} /></group>
      </group>
    </group>
  </group>
);

// ---------- Ковчег «Купол» ----------
export const Ark: React.FC<{ p: [number, number, number]; s?: number; t: number; hatch?: number; lights?: number }> = ({ p, s = 1, t, hatch = 0, lights = 1 }) => (
  <group position={p} scale={s}>
    <mesh scale={[1, 0.2, 1]}><sphereGeometry args={[40, 40, 20]} />{MAT("#2a2830", 0.75, 0.35)}</mesh>
    <mesh position={[0, 7, 0]} scale={[1, 0.55, 1]}><sphereGeometry args={[18, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#8fb8d8" roughness={0.2} metalness={0.4} emissive="#3a6a8a" emissiveIntensity={0.4} transparent opacity={0.85} /></mesh>
    {/* шпили города под куполом */}
    {[[-6, 3], [0, -4], [5, 4], [-2, 7], [8, -3]].map(([x, z], i) => <mesh key={i} position={[x, 9 + (i % 3) * 1.5, z]}><boxGeometry args={[1.4, 6 + (i % 3) * 3, 1.4]} />{MAT("#d8d4cc", 0.5, 0.3, "#ffe8b0", 0.15)}</mesh>)}
    <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[40, 0.6, 6, 120]} /><meshBasicMaterial color="#7fd8e8" toneMapped={false} transparent opacity={0.4 + lights * 0.5} /></mesh>
    {Array.from({ length: 24 }).map((_, i) => { const a = (i / 24) * Math.PI * 2 + t * 0.05; return <mesh key={i} position={[Math.cos(a) * 33, -6.5, Math.sin(a) * 33]}><sphereGeometry args={[0.8, 8, 6]} /><meshBasicMaterial color={i % 3 ? "#ff5a3a" : "#ffd27a"} toneMapped={false} transparent opacity={0.3 + lights * 0.7} /></mesh>; })}
    <mesh position={[0, -8.15, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[4.6, 32]} /><meshBasicMaterial color="#ff6a4a" toneMapped={false} transparent opacity={0.15 + hatch * 0.5} /></mesh>
    <mesh position={[0, -8.1, 0]} rotation={[Math.PI / 2, 0, 0]}><ringGeometry args={[5.2, 6.0, 40]} /><meshBasicMaterial color="#ffb070" toneMapped={false} transparent opacity={0.25 + hatch * 0.45} side={THREE.DoubleSide} /></mesh>
    {[[14, 16, "#9fe8ff"], [24, 24, "#ffffff"], [33, 32, "#ffb070"]].map(([r, n, c], ri) => Array.from({ length: n as number }).map((_, i) => { const a = (i / (n as number)) * Math.PI * 2 + ri * 0.2; const y = -8 * Math.sqrt(Math.max(0, 1 - ((r as number) / 40) ** 2)) - 0.15;
      return <mesh key={ri * 100 + i} position={[Math.cos(a) * (r as number), y, Math.sin(a) * (r as number)]}><sphereGeometry args={[0.55, 6, 4]} /><meshBasicMaterial color={c as string} toneMapped={false} transparent opacity={0.3 + lights * 0.7 * (0.7 + 0.3 * Math.sin(t * 3 + i))} /></mesh>; }))}
    {Array.from({ length: 12 }).map((_, i) => { const a = (i / 12) * Math.PI * 2; return <mesh key={"p" + i} position={[Math.cos(a) * 20, -7.0, Math.sin(a) * 20]} rotation={[0, -a, 0]}><boxGeometry args={[18, 0.25, 0.5]} /><meshStandardMaterial color="#3a3844" metalness={0.5} roughness={0.5} emissive="#7fd8e8" emissiveIntensity={0.25 * lights} /></mesh>; })}
  </group>
);

// ---------- Капсула-семя: падает и раскрывается лепестками ----------
export const Pod: React.FC<{ p: [number, number, number]; open: number; glow?: number; white?: boolean }> = ({ p, open, glow = 0, white = false }) => {
  const petal = useMemo(() => { const g = new THREE.SphereGeometry(1.3, 10, 12, Math.PI / 4, Math.PI / 2, 0, Math.PI); g.scale(1, 1.7, 1); g.translate(0, 2.2, 0); return g; }, []);
  return (
    <group position={p}>
      {[0, 1, 2, 3].map((k) => <group key={k} rotation={[0, (k * Math.PI) / 2, 0]}>
        <group rotation={[open * 1.25, 0, 0]}>
          <mesh geometry={petal}><meshStandardMaterial color={white ? "#e8ecf2" : "#1e1c24"} roughness={0.5} metalness={0.3} flatShading side={THREE.DoubleSide} emissive={white ? "#9fd8ff" : "#ff3a2a"} emissiveIntensity={glow * 0.6} /></mesh>
        </group>
      </group>)}
    </group>
  );
};
