// Строительные блоки мира: камень с неровностями, леса, светящиеся грибы, фонари, пыль.
import React, { useMemo } from "react";
import * as THREE from "three";

export const hash3 = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export const vnoise = (x: number, y: number, z: number) => {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = (t: number) => t * t * (3 - 2 * t); const ux = u(fx), uy = u(fy), uz = u(fz);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), ux), L(c(0, 1, 0), c(1, 1, 0), ux), uy), L(L(c(0, 0, 1), c(1, 0, 1), ux), L(c(0, 1, 1), c(1, 1, 1), ux), uy), uz) * 2 - 1;
};
export const fbm = (x: number, y: number, z: number) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.12;

export const rng = (seed: number) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let q = Math.imul(seed ^ seed >>> 15, 1 | seed); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };

// Смещает вершины вдоль нормали шумом — «камень»
export const displace = (geo: THREE.BufferGeometry, amp: number, freq: number, seed = 0) => {
  const p = geo.attributes.position as THREE.BufferAttribute; geo.computeVertexNormals(); const n = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const d = fbm(x * freq + seed, y * freq, z * freq) * amp;
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  geo.computeVertexNormals(); return geo;
};

// Вершинные цвета: светлее на выступах, темнее в нишах, лёгкие полосы породы
export const rockColors = (geo: THREE.BufferGeometry, base: string, dark: string, light: string, freq = 0.4) => {
  const p = geo.attributes.position as THREE.BufferAttribute; const cols = new Float32Array(p.count * 3);
  const a = new THREE.Color(base), b = new THREE.Color(dark), c = new THREE.Color(light), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = fbm(x * freq, y * freq * 2.5, z * freq) * 0.5 + 0.5;
    const strata = Math.sin(y * 3.1 + fbm(x * 0.3, y * 0.3, z * 0.3) * 2) * 0.5 + 0.5;
    t.copy(b).lerp(a, k).lerp(c, Math.max(0, strata - 0.7) * 0.8); cols.set([t.r, t.g, t.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3)); return geo;
};

export const Rock: React.FC<{ geo: THREE.BufferGeometry; side?: THREE.Side; position?: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number] }> = ({ geo, side = THREE.FrontSide, ...rest }) => (
  <mesh geometry={geo} {...rest}>
    <meshStandardMaterial vertexColors flatShading roughness={1} metalness={0} side={side} />
  </mesh>
);

// Брусок
export const Beam: React.FC<{ a: [number, number, number]; b: [number, number, number]; w?: number; color?: string }> = ({ a, b, w = 0.12, color = "#6b4a32" }) => {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b); const len = va.distanceTo(vb); const mid = va.clone().add(vb).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return (
    <mesh position={mid} quaternion={q}>
      <boxGeometry args={[w, len, w]} />
      <meshStandardMaterial color={color} roughness={0.95} flatShading />
    </mesh>
  );
};

// Строительные леса: квадратная башня с перекладинами, раскосами, площадкой, лестницей
export const Scaffold: React.FC<{ x: number; z: number; h: number; size?: number; detail?: boolean; color?: string }> = ({ x, z, h, size = 1.6, detail = true, color = "#6b4a32" }) => {
  const s = size / 2; const levels = Math.round(h / 1.25);
  const parts = useMemo(() => {
    const out: React.ReactElement[] = []; let k = 0;
    const corners: [number, number][] = [[-s, -s], [s, -s], [s, s], [-s, s]];
    for (const [cx, cz] of corners) out.push(<Beam key={k++} a={[x + cx, 0, z + cz]} b={[x + cx, h + 0.01, z + cz]} w={0.14} color={color} />);
    for (let i = 1; i <= levels; i++) {
      const y = (i * h) / levels;
      for (let j = 0; j < 4; j++) { const [ax, az] = corners[j], [bx, bz] = corners[(j + 1) % 4]; out.push(<Beam key={k++} a={[x + ax, y, z + az]} b={[x + bx, y, z + bz]} w={0.1} color={color} />); }
      if (detail) {
        const y0 = ((i - 1) * h) / levels; const side = i % 2 ? 1 : -1;
        out.push(<Beam key={k++} a={[x - s, y0, z + s * side]} b={[x + s, y, z + s * side]} w={0.07} color={color} />);
        out.push(<Beam key={k++} a={[x + s * side, y0, z - s]} b={[x + s * side, y, z + s]} w={0.07} color={color} />);
      }
    }
    // площадка сверху
    out.push(<mesh key={k++} position={[x, h + 0.02, z]}><boxGeometry args={[size + 0.5, 0.08, size + 0.3]} /><meshStandardMaterial color="#5a3d29" roughness={1} flatShading /></mesh>);
    if (detail) { // лестница сбоку
      const lx = x - s - 0.25;
      out.push(<Beam key={k++} a={[lx, 0, z - 0.22]} b={[lx, h, z - 0.22]} w={0.05} color={color} />);
      out.push(<Beam key={k++} a={[lx, 0, z + 0.22]} b={[lx, h, z + 0.22]} w={0.05} color={color} />);
      for (let y = 0.3; y < h; y += 0.35) out.push(<Beam key={k++} a={[lx, y, z - 0.22]} b={[lx, y, z + 0.22]} w={0.035} color="#7a5a40" />);
    }
    return out;
  }, [x, z, h, s, size, levels, detail, color]);
  return <group>{parts}</group>;
};

// Светящиеся грибы (растут вниз с потолка или вверх с пола)
export const Mushrooms: React.FC<{ pos: [number, number, number]; n?: number; spread?: number; down?: boolean; seed?: number; glow?: number; scale?: number }> = ({ pos, n = 14, spread = 0.8, down = true, seed = 1, glow = 2.4, scale = 1 }) => {
  const items = useMemo(() => {
    const r = rng(seed); const out: { p: [number, number, number]; s: number; h: number; tilt: number }[] = [];
    for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * spread; out.push({ p: [Math.cos(a) * d, 0, Math.sin(a) * d], s: (0.06 + r() * 0.12) * scale, h: (0.04 + r() * 0.12) * scale, tilt: (r() - 0.5) * 0.6 }); }
    return out;
  }, [n, spread, seed, scale]);
  const dir = down ? -1 : 1;
  return (
    <group position={pos}>
      {items.map((m, i) => (
        <group key={i} position={m.p} rotation={[m.tilt, 0, m.tilt * 0.7]}>
          <mesh position={[0, (dir * m.h) / 2, 0]}><cylinderGeometry args={[m.s * 0.18, m.s * 0.25, m.h, 6]} /><meshStandardMaterial color="#cfe9df" emissive="#5fd6c4" emissiveIntensity={0.35} roughness={0.8} /></mesh>
          <mesh position={[0, dir * m.h, 0]} scale={[1, 0.55, 1]} rotation={[down ? Math.PI : 0, 0, 0]}>
            <sphereGeometry args={[m.s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#6fe0cc" emissive="#3fd8c0" emissiveIntensity={glow} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// Фонарь: светящаяся колба в рамке + точечный свет
export const Lantern: React.FC<{ pos: [number, number, number]; power?: number; flicker?: number; color?: string; light?: boolean }> = ({ pos, power = 1, flicker = 0, color = "#ffb35a", light = true }) => {
  const k = power * (1 + flicker);
  return (
    <group position={pos}>
      <mesh><sphereGeometry args={[0.09, 12, 10]} /><meshStandardMaterial color="#fff1c8" emissive={color} emissiveIntensity={3.2 * k} toneMapped={false} /></mesh>
      <mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.06, 0.08, 0.05, 8]} /><meshStandardMaterial color="#2c2520" /></mesh>
      {light ? <pointLight color={color} intensity={14 * k} distance={11} decay={2} /> : null}
    </group>
  );
};

// Пыль в воздухе: детерминированные частицы, дрейф по времени
export const Dust: React.FC<{ t: number; center: [number, number, number]; size: [number, number, number]; n?: number; color?: string; pt?: number; seed?: number; opacity?: number }> = ({ t, center, size, n = 260, color = "#ffd9a0", pt = 0.035, seed = 7, opacity = 0.7 }) => {
  const base = useMemo(() => { const r = rng(seed); return Array.from({ length: n }, () => [r(), r(), r(), r() * 6.28, 0.3 + r() * 0.7]); }, [n, seed]);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const arr = new Float32Array(n * 3);
  base.forEach(([a, b, c, ph, sp], i) => {
    const x = center[0] + (a - 0.5) * size[0] + Math.sin(t * 0.3 * sp + ph) * 0.25;
    const y = center[1] + ((b + t * 0.012 * sp) % 1 - 0.5) * size[1];
    const z = center[2] + (c - 0.5) * size[2] + Math.cos(t * 0.25 * sp + ph) * 0.25;
    arr.set([x, y, z], i * 3);
  });
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  return (
    <points geometry={geo}>
      <pointsMaterial color={color} size={pt} sizeAttenuation transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
};

// Падающие частицы (пыль из-под удара): от точки p0, старт в t0
export const FallBurst: React.FC<{ t: number; t0: number; p0: [number, number, number]; n?: number; seed?: number; color?: string; up?: number; life?: number; spread?: number; pt?: number }> = ({ t, t0, p0, n = 40, seed = 3, color = "#d8c3a5", up = 0, life = 1.8, spread = 1.2, pt = 0.03 }) => {
  const base = useMemo(() => { const r = rng(seed); return Array.from({ length: n }, () => [(r() - 0.5) * spread, r() * up, (r() - 0.5) * spread, 0.5 + r()]); }, [n, seed, up, spread]);
  const dt = t - t0; const geo = useMemo(() => new THREE.BufferGeometry(), []);
  if (dt < 0 || dt > life) return null;
  const arr = new Float32Array(n * 3);
  base.forEach(([vx, vy, vz, m], i) => { arr.set([p0[0] + vx * dt, p0[1] + vy * dt - 4.9 * dt * dt * m * 0.6, p0[2] + vz * dt], i * 3); });
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  return (
    <points geometry={geo}>
      <pointsMaterial color={color} size={pt} sizeAttenuation transparent opacity={Math.max(0, 1 - dt / life)} depthWrite={false} />
    </points>
  );
};

// Мягкое световое пятно (дымка, сияние вдали): плоскость с радиальным градиентом, аддитивно
export const glowTex = (() => { let t: THREE.CanvasTexture | null = null; return () => {
  if (t) return t; const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); t = new THREE.CanvasTexture(c); return t; }; })();
export const Haze: React.FC<{ pos: [number, number, number]; size: [number, number]; color: string; opacity?: number; face?: [number, number, number] }> = ({ pos, size, color, opacity = 0.35, face }) => (
  <mesh position={pos} rotation={face ?? [0, 0, 0]}>
    <planeGeometry args={size} />
    <meshBasicMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
  </mesh>
);

// Луч света (объёмный): усечённый конус, прозрачность падает к концу
const shaftTex = (() => { let t: THREE.CanvasTexture | null = null; return () => {
  if (t) return t; const c = document.createElement("canvas"); c.width = 64; c.height = 256; const g = c.getContext("2d")!;
  const gy = g.createLinearGradient(0, 0, 0, 256); gy.addColorStop(0, "rgba(255,255,255,0.9)"); gy.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gy; g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = "destination-in"; const gx = g.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, "rgba(0,0,0,0)"); gx.addColorStop(0.5, "rgba(0,0,0,1)"); gx.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gx; g.fillRect(0, 0, 64, 256);
  t = new THREE.CanvasTexture(c); return t; }; })();
export const Shaft: React.FC<{ from: [number, number, number]; to: [number, number, number]; r0?: number; r1?: number; color?: string; opacity?: number }> = ({ from, to, r0 = 0.2, r1 = 1.2, color = "#ffd8a0", opacity = 0.18 }) => {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to); const len = a.distanceTo(b); const mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.clone().sub(a).normalize());
  return (
    <mesh position={mid} quaternion={q}>
      <cylinderGeometry args={[r0, r1, len, 24, 1, true]} />
      <meshBasicMaterial map={shaftTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} fog={false} />
    </mesh>
  );
};
