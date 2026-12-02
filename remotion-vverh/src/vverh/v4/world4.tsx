// Мир части 3: небо с палитрой (ночь / рассвет / день / закат), поле с кратером и «Кротом», очки в траве, кабины.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { displace, rng, rockColors } from "../geo";
import { Krot } from "../v2/common";

export type SkyPal = { top: string; hor: string; sun: string; sunDir: [number, number, number]; stars?: number; sunSize?: number };
export const PAL_NIGHT: SkyPal = { top: "#0b1022", hor: "#2a2a4a", sun: "#9fb8ff", sunDir: [0.5, 0.35, -1], stars: 1, sunSize: 0.6 };
export const PAL_DAWN: SkyPal = { top: "#3a4a7a", hor: "#ffb27a", sun: "#ffd8a0", sunDir: [-0.7, 0.08, -1], stars: 0.15 };
export const PAL_DAY: SkyPal = { top: "#4a86cf", hor: "#f2dcc0", sun: "#fff2c8", sunDir: [-0.55, 0.45, -1] };
export const PAL_DUSK: SkyPal = { top: "#2c2a5a", hor: "#ff7a4a", sun: "#ffc27a", sunDir: [0.35, 0.06, -1], stars: 0.25 };

const skyVS = `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const skyFS = `uniform vec3 top; uniform vec3 hor; uniform vec3 sun; uniform vec3 sunDir; uniform float stars; uniform float sunSize; varying vec3 vP;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){ float h = clamp(vP.y * 1.5, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.55));
  float s = max(dot(normalize(vP), normalize(sunDir)), 0.0); c += sun * (pow(s, 260.0 / sunSize) * 1.3 + pow(s, 10.0) * 0.22);
  vec2 q = vec2(atan(vP.z, vP.x) * 180.0, vP.y * 180.0); vec2 id = floor(q); float st = step(0.996, h21(id)) * smoothstep(0.05, 0.4, vP.y);
  c += vec3(st) * stars * (0.6 + 0.4 * h21(id + 3.1));
  gl_FragColor = vec4(c, 1.0); }`;
export const Sky4: React.FC<{ pal: SkyPal }> = ({ pal }) => {
  const { camera } = useThree();
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, stars: { value: 0 }, sunSize: { value: 1 } } }), []);
  mat.uniforms.top.value.set(pal.top); mat.uniforms.hor.value.set(pal.hor); mat.uniforms.sun.value.set(pal.sun);
  mat.uniforms.sunDir.value.set(...pal.sunDir); mat.uniforms.stars.value = pal.stars ?? 0; mat.uniforms.sunSize.value = pal.sunSize ?? 1;
  return <mesh material={mat} position={camera.position.clone()} renderOrder={-1}><sphereGeometry args={[270, 32, 16]} /></mesh>;
};

export const KROT_TILT = Math.PI / 2 - 0.22;
// поле: плоское у кратера, холмы и горы вдали; tint — общий тон (ночью темнее)
export const Field: React.FC<{ t: number; tint?: string; krot?: boolean; grassN?: number; mountain?: string }> = ({ t, tint = "#ffffff", krot = true, grassN = 220, mountain = "#7d8fb6" }) => {
  const geos = useMemo(() => {
    const g = new THREE.PlaneGeometry(500, 500, 160, 160); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute; const cols = new Float32Array(p.count * 3); const a = new THREE.Color("#7fae4a"), b = new THREE.Color("#c9b45a"), c = new THREE.Color("#5d8a3a"), tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z + 3);
      const y = Math.sin(x * 0.03) * 2 + Math.cos(z * 0.025) * 2.5 + Math.max(0, -z - 80) * 0.15 - (d < 4 ? (4 - d) * 0.3 : 0); p.setY(i, y * Math.min(1, Math.max(0, (d - 18) / 30)));
      const k = (Math.sin(x * 0.3) * Math.cos(z * 0.27) + 1) / 2; tmp.copy(a).lerp(b, k * 0.6).lerp(c, Math.max(0, Math.sin(x * 0.05 + z * 0.04)) * 0.5); cols.set([tmp.r, tmp.g, tmp.b], i * 3); }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals();
    const mount = new THREE.ConeGeometry(30, 26, 7, 4); displace(mount, 3, 0.08, 4);
    const mound = new THREE.TorusGeometry(3.4, 1.0, 10, 30); mound.rotateX(Math.PI / 2); displace(mound, 0.4, 0.8, 6); rockColors(mound, "#6a4a32", "#3a2a1e", "#8a6a4a", 0.6);
    return { g, mount, mound };
  }, []);
  const grass = useMemo(() => { const r = rng(7); return Array.from({ length: 400 }, () => [(r() - 0.5) * 34, (r() - 0.5) * 30 + 4, 0.3 + r() * 0.45, r() * 6]); }, []);
  return (
    <group>
      <mesh geometry={geos.g}><meshStandardMaterial vertexColors color={tint} roughness={1} flatShading /></mesh>
      {[[-110, -200, 1.0], [-30, -230, 1.3], [60, -215, 1.1], [150, -190, 0.9]].map(([x, z, s], i) => <mesh key={i} geometry={geos.mount} position={[x, 10, z]} scale={s}><meshStandardMaterial color={mountain} roughness={1} flatShading /></mesh>)}
      {krot ? <><mesh geometry={geos.mound} position={[0, 0.2, -3]}><meshStandardMaterial vertexColors flatShading roughness={1} color={tint} /></mesh>
        <group position={[0, 2.3, -3]} rotation={[0, 0, KROT_TILT]}><Krot p={[0, 0, 0]} scale={0.9} /></group></> : null}
      {grass.slice(0, grassN).map(([x, z, h, ph], i) => <mesh key={i} position={[x, h / 2 - 0.05, z]} rotation={[0, ph, Math.sin(t * 2.2 + ph) * 0.18 + 0.1]}><coneGeometry args={[0.03, h, 3]} /><meshStandardMaterial color={i % 3 ? "#6d9a3c" : "#9ab84e"} roughness={1} /></mesh>)}
    </group>
  );
};

// очки Грома, лежащие в траве
export const Goggles3D: React.FC<{ p: [number, number, number]; ry?: number; s?: number; tilt?: number; glow?: number }> = ({ p, ry = 0, s = 1, tilt = 0, glow = 0.4 }) => (
  <group position={p} rotation={[tilt, ry, 0]} scale={s}>
    {[-1, 1].map((sd) => <group key={sd} position={[sd * 0.13, 0.05, 0]}>
      <mesh><cylinderGeometry args={[0.1, 0.1, 0.06, 20]} /><meshStandardMaterial color="#d6a33a" roughness={0.35} metalness={0.6} /></mesh>
      <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.075, 20]} /><meshStandardMaterial color="#c9b9e0" roughness={0.05} metalness={0.3} emissive="#ff9a6a" emissiveIntensity={glow} /></mesh>
    </group>)}
    <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.08, 0.03, 0.03]} /><meshStandardMaterial color="#5a4630" /></mesh>
    <mesh position={[0, 0.03, -0.12]} rotation={[Math.PI / 2, 0, 0]} scale={[1.6, 1, 1]}><torusGeometry args={[0.18, 0.018, 6, 30, Math.PI]} /><meshStandardMaterial color="#2a2220" roughness={0.9} /></mesh>
  </group>
);

// кабина робота: тёмное нутро, круглый иллюминатор, лампы-приборы
export const Cockpit: React.FC<{ t: number; tone: string; light: string; power: number; shake?: number; crack?: number; sparks?: number }> = ({ t, tone, light, power, shake = 0, crack = 0, sparks = 0 }) => {
  const sp = useMemo(() => { const r = rng(3); return Array.from({ length: 30 }, () => [r() * 2 - 1, r(), r()]); }, []);
  return (
    <group position={[Math.sin(t * 53) * shake * 0.02, Math.sin(t * 41) * shake * 0.02, 0]}>
      <mesh position={[0, 1.2, -1.2]}><planeGeometry args={[6, 5]} /><meshStandardMaterial color={tone} roughness={0.85} metalness={0.3} /></mesh>
      <mesh position={[0, 1.6, -1.15]} rotation={[0, 0, 0]}><torusGeometry args={[0.9, 0.12, 8, 32]} /><meshStandardMaterial color="#5a4436" metalness={0.5} roughness={0.5} /></mesh>
      <mesh position={[0, 1.6, -1.17]}><circleGeometry args={[0.9, 32]} /><meshBasicMaterial color={light} transparent opacity={0.1 + power * 0.18} toneMapped={false} /></mesh>
      {crack > 0 ? <mesh position={[0.2, 1.7, -1.14]} rotation={[0, 0, 0.7]}><planeGeometry args={[0.015, 1.5 * crack]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.45} /></mesh> : null}
      {[-1.6, -1.1, 1.1, 1.6].map((x, i) => <mesh key={i} position={[x, 0.9 + (i % 2) * 0.35, -1.1]}><circleGeometry args={[0.13, 16]} /><meshBasicMaterial color={i % 2 ? light : "#ffcf7a"} toneMapped={false} transparent opacity={0.3 + power * 0.7 * (0.7 + 0.3 * Math.sin(t * 9 + i))} /></mesh>)}
      <pointLight position={[0, 1.6, 0.4]} color={light} intensity={1.5 + power * 3} distance={5} decay={2} />
      {sparks > 0 ? sp.map(([x, ph, sz], i) => { const k = (t * 1.7 + ph) % 1; return <mesh key={i} position={[x * 1.8, 2.6 - k * 2.4, -0.6 + sz * 0.4]}><sphereGeometry args={[0.015 + sz * 0.01, 4, 3]} /><meshBasicMaterial color="#ffc070" toneMapped={false} transparent opacity={sparks * (1 - k)} /></mesh>; }) : null}
    </group>
  );
};

export const flashPlane = (cam: THREE.PerspectiveCamera, o: number, color = "#ffffff") => o > 0.001 ? <mesh position={cam.position.clone().add(cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.2))} quaternion={cam.quaternion} renderOrder={999}><planeGeometry args={[2, 2]} /><meshBasicMaterial color={color} transparent opacity={Math.min(1, o)} depthTest={false} depthWrite={false} toneMapped={false} /></mesh> : null;
