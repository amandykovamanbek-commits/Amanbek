// Часть 2, сцены B: кабина («Я не смогу» → «Бойся. Но копай»), подъём, прорыв к небу, тень и крючок.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, refDraw, bustDraw, RIM_WARM, RIM_COOL } from "../cards";
import { displace, Dust, FallBurst, Haze, Lantern, Rock, rockColors, rng, Shaft as Beam } from "../geo";
import { Post } from "../post";
import { GRADE, Krot } from "../v2/common";
import { EV3, LN3 } from "./timeline3";
import { NEUTRAL, SIT, add, c01, idle, keyPose, smoother, talkGesture, tremble, walk } from "./anim";
import { applyShot, blink3, Cabin, crowdDraw, DynamoBike, env3, mouth3 } from "./ScenesA";

// рука тянет рычаг (вставка)
const leverDraw = (k: number) => (g: CanvasRenderingContext2D, cw: number, ch: number) => {
  g.save(); g.translate(cw * 0.5, ch * 0.78);
  g.fillStyle = "#3a3236"; g.fillRect(-160, 40, 320, 60);
  g.save(); g.rotate(-0.5 + k * 1.0);
  g.fillStyle = "#8c9096"; g.fillRect(-14, -420, 28, 440); g.fillStyle = "#c8352c"; g.beginPath(); g.arc(0, -430, 44, 0, Math.PI * 2); g.fill();
  // кисть в рукаве
  g.fillStyle = "#56789a"; g.beginPath(); g.moveTo(-220, -260); g.lineTo(-40, -330); g.lineTo(-20, -250); g.lineTo(-200, -170); g.closePath(); g.fill();
  g.fillStyle = "#c9926b"; g.beginPath(); g.ellipse(-10, -330, 62, 52, 0.3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(120,70,48,0.6)"; g.lineWidth = 5; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(20, -360 + i * 26); g.lineTo(48, -352 + i * 26); g.stroke(); }
  g.restore(); g.restore();
};

export const CabinGo3: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const shot = t < 48.15 ? 0 : t < 53.95 ? 1 : t < 57.7 ? 2 : 3;
  const power = shot === 3 ? smoother((t - EV3.lever) / 0.4) : 0.15;
  if (shot === 0) applyShot(cam, t, 46.6, 48.15, { pos: [0.38, 1.08, 0.75], look: [0.38, 1.05, -0.35], fov: 36 }, { pos: [0.38, 1.08, 0.6], look: [0.38, 1.06, -0.35], fov: 35 });
  else if (shot === 1) applyShot(cam, t, 48.15, 53.95, { pos: [0, 1.0, 2.2], look: [0, 0.98, -0.3], fov: 42 }, { pos: [0, 1.02, 1.85], look: [0, 1.0, -0.3], fov: 40 });
  else if (shot === 2) applyShot(cam, t, 53.95, 57.7, { pos: [-0.42, 1.2, 0.85], look: [-0.42, 1.18, -0.35], fov: 36 }, { pos: [-0.42, 1.2, 0.68], look: [-0.42, 1.19, -0.35], fov: 35 });
  else applyShot(cam, t, 57.7, 58.4, { pos: [0, 0.9, 1.5], look: [0, 0.8, 0.4], fov: 38 }, { pos: [0, 0.9, 1.35], look: [0, 0.8, 0.4], fov: 36 }, power * 0.01);
  const e = env3(t) * (t > LN3.G09[0] && t < LN3.G09[1] ? 1 : 0);
  const hand = smoother((t - 50.9) / 0.5);
  const gP = add(add({ ...SIT, shF: -0.4 - hand * 0.7, elF: -1.2 + hand * 0.5, lean: 0.03 + hand * 0.1 }, idle(t, 2, 0.6)), talkGesture(t, e * 0.3 * (1 - hand), 2));
  const lP = add({ ...SIT, shF: -0.6, elF: -1.2, shB: -0.5, elB: -1.2 }, add(idle(t, 5, 0.6), tremble(t, 0.6 * (1 - c01((t - 54) / 2)))));
  return (
    <>
      <color attach="background" args={["#120d10"]} />
      <ambientLight color="#7a6a90" intensity={0.6 + power * 0.4} />
      <Cabin t={t} power={power} shake={power * 0.6} />
      {shot === 0 ? <Card draw={bustDraw("leva", { helmet: true, face: { lampOn: true, look: 0.2, lookY: 0.7, sad: 0.9, brow: 0.9, mouth: mouth3(t, LN3.L14) * 0.6, blink: blink3(t, 1), headTilt: Math.sin(t * 31) * 0.01 } })} pos={[0.38, 0.6, -0.35]} heightM={0.95} cw={900} ch={1100} tint="#efdfd4" /> : null}
      {shot === 1 ? <>
        <Card draw={refDraw("grom", { t, face: { mouth: mouth3(t, LN3.G09), smile: 0.6, brow: 0.3, look: 0.8, blink: blink3(t, 3) }, pose: gP })} pos={[-0.42 + hand * 0.14, 0.0, -0.35]} heightM={2.55} tint="#f0dccb" />
        <Card draw={refDraw("leva", { t, helmet: true, face: { lampOn: true, look: -0.6, lookY: 0.2 - hand * 0.3, brow: 0.7 - hand * 0.3, sad: 0.7 - hand * 0.4, smile: hand * 0.2, blink: blink3(t, 7) }, pose: lP })} pos={[0.38, 0.05, -0.35]} heightM={2.3} tint="#f0e0d6" />
      </> : null}
      {shot === 2 ? <Card draw={bustDraw("grom", { face: { mouth: mouth3(t, LN3.G10), smile: 0.45, brow: 0.6, look: 0.7, eyeLight: 0.5, blink: blink3(t, 5) } })} pos={[-0.42, 0.72, -0.35]} heightM={1.05} cw={900} ch={1100} tint="#f6dcc2" /> : null}
      {shot === 3 ? <Card draw={leverDraw(smoother((t - EV3.lever) / 0.25))} pos={[0, 0.2, 0.4]} heightM={1.2} cw={900} ch={1000} billboard={false} tint="#f3e4d8" /> : null}
      <Post p={{ ...GRADE, focus: shot === 1 ? 2.1 : 1.0, coc: shot === 1 ? 9 : 12, seed: Math.round(t * 60), fade: 0 }} />
    </>
  );
};

// ---------------- Подъём ----------------
const flashPlane = (cam: THREE.PerspectiveCamera, o: number, color = "#ffffff") => o > 0 ? <mesh position={cam.position.clone().add(cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.2))} quaternion={cam.quaternion}><planeGeometry args={[2, 2]} /><meshBasicMaterial color={color} transparent opacity={Math.min(1, o)} depthTest={false} toneMapped={false} /></mesh> : null;
const KROT_TILT = Math.PI / 2 - 0.22;
export const Drill3: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const shot = t < 60.2 ? 0 : t < 61.35 ? 1 : 2;
  const geo = useMemo(() => { const g = new THREE.CylinderGeometry(3.2, 3.2, 30, 64, 40, true); displace(g, 0.6, 0.5, 12); rockColors(g, "#4a3c3a", "#1a1416", "#5e4c48", 0.7); return g; }, []);
  const glowUp = c01((t - 61.4) / 2.8);
  if (shot === 0) {
    // разрез породы: «Крот» вгрызается вверх, камера поднимается вместе с ним
    const gy = -2.0 + (t - 58.4) * 0.9, tip = gy + 1.71;
    applyShot(cam, t, 58.4, 60.2, { pos: [7.4, -2.2, 4.6], look: [0, -1.6, 0], fov: 46 }, { pos: [7.0, -0.6, 4.3], look: [0, 0.0, 0], fov: 45 }, 0.02);
    const bursts = [58.45, 58.85, 59.25, 59.65, 60.05];
    return <>
      <color attach="background" args={["#120d10"]} /><fog attach="fog" args={["#2a1f2c", 5, 28]} />
      <ambientLight color="#8a7aa0" intensity={0.8} />
      <pointLight position={[2.2, tip + 0.6, 2.2]} color="#ffb35a" intensity={45} distance={10} decay={2} />
      <directionalLight position={[6, 2, 6]} color="#ffd2a0" intensity={1.6} />
      <pointLight position={[-2.5, tip - 2.5, 2.0]} color="#7fd8cc" intensity={16} distance={9} decay={2} />
      <Rock geo={geo} side={THREE.BackSide} />
      <group position={[0, gy, 0]} rotation={[0, 0, Math.PI / 2]}><Krot p={[0, 0, 0]} spin={t * 9} scale={0.9} /></group>
      <Haze pos={[0, tip + 0.3, 0.8]} size={[3.2, 2.2]} color="#ffb35a" opacity={0.35 + Math.abs(Math.sin(t * 23)) * 0.2} />
      {bursts.map((b, i) => <FallBurst key={i} t={t} t0={b} p0={[0, -2.0 + (b - 58.4) * 0.9 + 1.8, 0.6]} n={90} up={2.2} spread={4.5} life={1.3} seed={4 + i} color={i % 2 ? "#8a7058" : "#ffb35a"} pt={i % 2 ? 0.07 : 0.035} />)}
      <Dust t={t} center={[0, tip, 0]} size={[7, 6, 6]} n={300} pt={0.05} />
      <Post p={{ ...GRADE, focus: 5.6, coc: 6, seed: Math.round(t * 60), fade: 0 }} />
    </>;
  }
  if (shot === 1) {
    // внизу все крутят изо всех сил; Зина в упор
    applyShot(cam, t, 60.2, 61.35, { pos: [0.6, 1.05, 6.5], look: [0.05, 1.05, 4.2], fov: 42 }, { pos: [0.55, 1.05, 6.2], look: [0.05, 1.07, 4.2], fov: 41 }, 0.006);
    const pedal = (i: number) => { const ph = t * 13 + i; return { lean: 0.5, hipF: -1.35 + Math.sin(ph) * 0.5, kneeF: 1.5 + Math.cos(ph) * 0.45, hipB: -1.35 - Math.sin(ph) * 0.5, kneeB: 1.5 - Math.cos(ph) * 0.45, shF: -0.95, elF: -0.5, shB: -0.95, elB: -0.5, bob: Math.sin(ph * 2) * 3 }; };
    const fl = 0.9 + Math.sin(t * 37) * 0.1;
    return <>
      <color attach="background" args={["#2b2338"]} /><fog attach="fog" args={["#5a5078", 4, 30]} />
      <ambientLight color="#8a7aa6" intensity={0.9} />
      <hemisphereLight args={["#5fafa8", "#6a4a36", 0.8]} />
      <Haze pos={[0, 6, -12]} size={[30, 20]} color="#7fd8cc" opacity={0.4} />
      {[[0, 4.2], [0.8, 2.7], [-0.5, 1.2], [0.6, -0.3]].map(([x, z], i) => <group key={i}>
        <DynamoBike p={[x, 0, z]} spin={t * 14 + i} glow={1} />
        <Card draw={i === 0 ? refDraw("zina", { t, face: { brow: 1, mouth: 0.35 + Math.abs(Math.sin(t * 6)) * 0.2, smile: 0, look: 0.4, blink: 0 }, pose: pedal(i) }) : crowdDraw(i === 2 ? "grom" : "leva", pedal(i), t)} pos={[x - 0.05, -0.05, z + 0.02]} heightM={2.1} tint="#ffffff" />
        <Lantern pos={[x + 0.3, 1.95, z - 0.3]} power={1.4 * fl} light={i < 2} />
      </group>)}
      <Dust t={t} center={[0, 1.5, 3]} size={[4, 3, 6]} n={160} pt={0.025} />
      <Post p={{ ...GRADE, focus: 2.3, coc: 11, seed: Math.round(t * 60), fade: 0 }} />
    </>;
  }
  applyShot(cam, t, 61.35, 64.4, { pos: [0, 1.0, 2.2], look: [0, 1.0, -0.3], fov: 42 }, { pos: [0, 1.0, 1.9], look: [0, 1.05, -0.3], fov: 40 }, 0.012 + glowUp * 0.02);
  return <>
    <color attach="background" args={["#120d10"]} />
    <ambientLight color="#9a8ab0" intensity={0.7 + glowUp * 1.4} />
    <pointLight position={[0, 3.2, 0.5]} color="#e8fbff" intensity={glowUp * 40} distance={6} decay={2} />
    <Cabin t={t} power={1} shake={1} />
    <Haze pos={[0, 2.4, -0.6]} size={[3, 1.6]} color="#e8fbff" opacity={glowUp * 0.6} />
    <Card draw={refDraw("grom", { t, face: { lookY: -1, look: 0.3, smile: 0.6 + glowUp * 0.4, brow: 0.7, eyeLight: glowUp, blink: 0 }, pose: add({ ...SIT, shF: -0.35, elF: -1.3, shB: -0.3, elB: -1.3 }, tremble(t, 0.5)) })} pos={[-0.42, 0.0, -0.35]} heightM={2.55} tint="#f0dccb" />
    <Card draw={refDraw("leva", { t, helmet: true, face: { lampOn: true, lookY: -1, look: -0.2, brow: 1, mouth: Math.max(0.3, mouth3(t, LN3.L15) * 0.6), eyeLight: glowUp, blink: 0 }, pose: add({ ...SIT, shF: -0.4, elF: -1.4, shB: -0.35, elB: -1.4 }, tremble(t, 0.8)) })} pos={[0.38, 0.05, -0.35]} heightM={2.3} tint="#f0e0d6" />
    <Post p={{ ...GRADE, focus: 2.1, coc: 9, seed: Math.round(t * 60), fade: 0 }} />
    {flashPlane(cam, c01((t - EV3.flash) / 0.15))}
  </>;
};

// ---------------- Поверхность: небо, поле, горы, облака ----------------
const skyVS = `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const skyFS = `uniform vec3 top; uniform vec3 hor; uniform vec3 sun; uniform vec3 sunDir; uniform float dim; varying vec3 vP;
void main(){ float h = clamp(vP.y * 1.6, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.6));
  float s = max(dot(normalize(vP), normalize(sunDir)), 0.0); c += sun * (pow(s, 200.0) * 1.0 + pow(s, 12.0) * 0.18) * (1.0 - dim);
  vec3 storm = mix(vec3(0.46, 0.47, 0.54), vec3(0.17, 0.17, 0.22), pow(h, 0.7));
  gl_FragColor = vec4(mix(c, storm, dim), 1.0); }`;
const Cloud: React.FC<{ p: [number, number, number]; s: number; dim: number }> = ({ p, s, dim }) => {
  const parts = useMemo(() => { const r = rng(Math.round(p[0] * 7 + p[2])); return Array.from({ length: 6 }, (_, i) => [(i - 2.5) * 5 + (r() - 0.5) * 3, r() * 3, (r() - 0.5) * 4, 4 + r() * 4]); }, [p]);
  const c = new THREE.Color("#ffffff").lerp(new THREE.Color("#3a3c46"), dim);
  return <group position={p} scale={[s, s * 0.55, s]}>{parts.map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 14, 10]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.35} roughness={1} /></mesh>)}</group>;
};
const Surface: React.FC<{ t: number; dim: number; shadowZ?: number }> = ({ t, dim, shadowZ }) => {
  const { gl } = useThree(); gl.localClippingEnabled = true;
  const sky = useMemo(() => new THREE.ShaderMaterial({ vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color("#3f80cf") }, hor: { value: new THREE.Color("#f4d6b0") }, sun: { value: new THREE.Color("#fff2c8") }, sunDir: { value: new THREE.Vector3(-0.55, 0.3, -1) }, dim: { value: 0 } } }), []);
  sky.uniforms.dim.value = dim;
  const geos = useMemo(() => {
    const g = new THREE.PlaneGeometry(400, 400, 160, 160); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute; const cols = new Float32Array(p.count * 3); const a = new THREE.Color("#7fae4a"), b = new THREE.Color("#c9b45a"), c = new THREE.Color("#5d8a3a"), tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z + 3);
      const y = Math.sin(x * 0.03) * 2 + Math.cos(z * 0.025) * 2.5 + Math.max(0, -z - 80) * 0.15 - (d < 4 ? (4 - d) * 0.3 : 0); p.setY(i, y * Math.min(1, Math.max(0, (d - 14) / 30)));
      const k = (Math.sin(x * 0.3) * Math.cos(z * 0.27) + 1) / 2; tmp.copy(a).lerp(b, k * 0.6).lerp(c, Math.max(0, Math.sin(x * 0.05 + z * 0.04)) * 0.5); cols.set([tmp.r, tmp.g, tmp.b], i * 3); }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals();
    const mount = new THREE.ConeGeometry(30, 26, 7, 4); displace(mount, 3, 0.08, 4);
    const mound = new THREE.TorusGeometry(3.4, 1.0, 10, 30); mound.rotateX(Math.PI / 2); displace(mound, 0.4, 0.8, 6); rockColors(mound, "#6a4a32", "#3a2a1e", "#8a6a4a", 0.6);
    return { g, mount, mound };
  }, []);
  const clip = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), []);
  clip.constant = shadowZ ?? -1000; // видно там, где z < shadowZ
  const grass = useMemo(() => { const r = rng(5); return Array.from({ length: 200 }, () => [(r() - 0.5) * 26, (r() - 0.5) * 18 + 5, 0.3 + r() * 0.45, r() * 6]); }, []);
  return (
    <group>
      <mesh material={sky}><sphereGeometry args={[250, 32, 16]} /></mesh>
      <mesh geometry={geos.g}><meshStandardMaterial vertexColors roughness={1} flatShading /></mesh>
      {shadowZ !== undefined ? <mesh geometry={geos.g} position={[0, 0.03, 0]}><meshBasicMaterial color="#05060a" transparent opacity={0.62} depthWrite={false} clippingPlanes={[clip]} polygonOffset polygonOffsetFactor={-2} /></mesh> : null}
      {[[-90, -180, 1.0], [-20, -200, 1.3], [60, -190, 1.1], [130, -170, 0.9]].map(([x, z, s], i) => <mesh key={i} geometry={geos.mount} position={[x, 10, z]} scale={s}><meshStandardMaterial color="#7d8fb6" roughness={1} flatShading fog /></mesh>)}
      <mesh geometry={geos.mound} position={[0, 0.2, -3]}><meshStandardMaterial vertexColors flatShading roughness={1} /></mesh>
      {grass.map(([x, z, h, ph], i) => <mesh key={i} position={[x, h / 2 - 0.05, z]} rotation={[0, 0, Math.sin(t * 2.2 + ph) * 0.18 + 0.1]}><coneGeometry args={[0.03, h, 3]} /><meshStandardMaterial color={i % 3 ? "#6d9a3c" : "#9ab84e"} roughness={1} /></mesh>)}
      <Cloud p={[-50, 42, -150]} s={1.4} dim={dim} /><Cloud p={[40, 55, -170]} s={1.8} dim={dim} /><Cloud p={[95, 38, -130]} s={1.1} dim={dim} /><Cloud p={[-110, 30, -120]} s={1.0} dim={dim} />
      <Haze pos={[-130, 75, -230]} size={[70, 70]} color="#fff0c8" opacity={0.45 * (1 - dim)} />
    </group>
  );
};
const Birds: React.FC<{ t: number; scatter: number }> = ({ t, scatter }) => <>{[0, 1, 2, 3, 4, 5].map((i) => {
  const x = -14 + ((t * 2.2 + i * 5) % 30) + scatter * (i - 2.5) * 4, y = 9 + i * 0.9 + Math.sin(t * 2 + i) * 0.4 + scatter * 3, z = -18 - i * 2, f = Math.sin(t * 10 + i) * 0.5;
  return <group key={i} position={[x, y, z]}><mesh rotation={[0, 0, f]} position={[-0.3, 0, 0]}><boxGeometry args={[0.6, 0.05, 0.1]} /><meshBasicMaterial color="#2a2228" /></mesh><mesh rotation={[0, 0, -f]} position={[0.3, 0, 0]}><boxGeometry args={[0.6, 0.05, 0.1]} /><meshBasicMaterial color="#2a2228" /></mesh></group>; })}</>;
const SunLights: React.FC<{ dim: number }> = ({ dim }) => <>
  <ambientLight color="#fff4e0" intensity={1.15 - dim * 0.75} />
  <hemisphereLight args={["#bcdcff", "#7a6a3a", 1.0 - dim * 0.65]} />
  <directionalLight position={[-40, 30, -60]} color="#ffe1b0" intensity={2.0 * (1 - dim * 0.85)} />
  <directionalLight position={[20, 15, 40]} color="#ffeeda" intensity={1.4 * (1 - dim * 0.6)} />
</>;
// машина вырвалась и стоит наклонно в кратере; люди — на краю кратера (z≈0.4, y≈1)
const KrotOut: React.FC<{ gy: number; spin?: number }> = ({ gy, spin = 0 }) => <group position={[0, gy, -3]} rotation={[0, 0, KROT_TILT]}><Krot p={[0, 0, 0]} spin={spin} scale={0.9} /></group>;

export const Sky3: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const shot = t < 66.9 ? 0 : t < 70.1 ? 1 : 2;
  const rise = smoother((t - EV3.burst) / 1.1);
  const climb = smoother((t - EV3.climbRoof[0]) / (EV3.climbRoof[1] - EV3.climbRoof[0]));
  const white = 1 - c01((t - 64.4) / 0.6);
  if (shot === 0) applyShot(cam, t, 64.4, 66.9, { pos: [2.8, 1.3, 11.5], look: [0.3, 2.7, -2], fov: 50 }, { pos: [2.6, 1.3, 10.6], look: [0.4, 2.6, -2], fov: 48 }, 0.03 * (1 - c01((t - 65.6) / 0.8)));
  else if (shot === 1) applyShot(cam, t, 66.9, 70.1, { pos: [2.0, 1.25, 4.7], look: [1.0, 2.05, 0.4], fov: 42 }, { pos: [1.9, 1.3, 4.3], look: [1.0, 2.1, 0.4], fov: 41 });
  else applyShot(cam, t, 70.1, 75.5, { pos: [0.38, 1.5, 1.95], look: [0.25, 1.82, 0.5], fov: 36 }, { pos: [0.37, 1.5, 1.75], look: [0.25, 1.85, 0.5], fov: 35 });
  const laugh = Math.abs(Math.sin(t * 16));
  const gP = add(keyPose(t, [[64.9, { shF: -2.4, elF: -0.8, shB: -2.3, elB: -0.8, hipF: -0.8, kneeF: 1.0 }], [65.7, { shF: -2.5, elF: -0.2, shB: -2.4, elB: -0.2, lean: -0.06 }], [69.6, { shF: -2.5, elF: -0.2, shB: -2.4, elB: -0.2, lean: -0.06 }], [70.2, { shF: -0.5, elF: -0.4, shB: 0.3, elB: -0.3 }]], 0.35), idle(t, 2));
  const gY = -1.3 + climb * 2.3;
  return (
    <>
      <fog attach="fog" args={["#cfd9e6", 40, 260]} />
      <SunLights dim={0} />
      <Surface t={t} dim={0} />
      {shot !== 2 ? <KrotOut gy={-6.5 + rise * 8.8} spin={t * (6 - rise * 5.5)} /> : null}
      <pointLight position={[2.5, 5.5, 1.5]} color="#fff0d8" intensity={70} distance={14} decay={2} />
      <FallBurst t={t} t0={EV3.burst} p0={[0, 0.8, -3]} n={220} up={7} spread={9} life={2.4} seed={8} color="#6a4a32" pt={0.12} />
      <FallBurst t={t} t0={EV3.burst + 0.1} p0={[0, 1.2, -3]} n={120} up={5} spread={6} life={2.0} seed={9} color="#9a7a58" pt={0.07} />
      <Birds t={t} scatter={c01((t - EV3.burst) / 1.5)} />
      {shot !== 2 && t > EV3.climbRoof[0] ? <Card draw={refDraw("grom", { t, wind: 0.5 + Math.sin(t * 3) * 0.2, face: { mouth: Math.max(mouth3(t, LN3.G11), t < 65.2 ? 0 : laugh * 0.3), smile: 1, brow: 0.6, look: 0.2, lookY: -0.6, eyeLight: 0.6, blink: blink3(t, 3) }, pose: gP }, RIM_WARM)} pos={[1.0, gY, 0.35]} heightM={2.55} tint="#fff2e6" /> : null}
      {shot === 1 && t > 68.6 ? <Card draw={refDraw("leva", { t, helmet: true, face: { lampOn: false, lookY: -0.8, look: -0.3, smile: 0.5, mouth: 0.3, eyeLight: 0.6, blink: blink3(t, 6) }, pose: add({ ...NEUTRAL, shF: -2.0, elF: -1.0, shB: -0.4 }, idle(t, 5)) }, RIM_WARM)} pos={[0.2, -1.2 + smoother((t - 68.6) / 0.9) * 2.1, 0.45]} heightM={2.3} tint="#fff1e4" /> : null}
      {shot === 2 ? <Card draw={bustDraw("leva", { helmet: true, face: { lampOn: false, smile: 0.9, mouth: Math.max(0.3 + laugh * 0.3, mouth3(t, LN3.L16) * 0.5), eyeLight: 0.7, look: -0.2, lookY: -0.4, sad: 0.15, blink: blink3(t, 6) } }, RIM_WARM)} pos={[0.25, 1.1, 0.5]} heightM={1.0} cw={900} ch={1100} tint="#fff1e4" /> : null}
      <Dust t={t} center={[0.5, 2, 0]} size={[10, 5, 8]} n={200} pt={0.03} color="#fff3d0" />
      <Post p={{ ...GRADE, bloom: 0.55, bloomThr: 0.92, sat: 1.12, lift: [0.04, 0.04, 0.05], gain: [1.04, 1.02, 0.99], focus: shot === 2 ? 1.45 : shot === 1 ? 4.3 : 12, coc: shot === 2 ? 12 : shot === 1 ? 8 : 5, vignette: 0.24, seed: Math.round(t * 60), fade: 0 }} />
      {flashPlane(cam, white)}
    </>
  );
};

// ---------------- Тень и крючок ----------------
export const Shadow3: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const shot = t < 77.9 ? 0 : t < 81.6 ? 1 : 2;
  const front = smoother((t - (EV3.shadow - 0.1)) / 2.6); // фронт тени ползёт к нам
  const dim = smoother((t - (EV3.shadow + 0.9)) / 1.8);
  const step = smoother((t - EV3.step[0]) / (EV3.step[1] - EV3.step[0]));
  if (shot === 0) applyShot(cam, t, 75.5, 77.9, { pos: [1.3, 2.0, 7.2], look: [0.6, 2.0, -6], fov: 46 }, { pos: [1.2, 2.0, 6.6], look: [0.6, 2.05, -6], fov: 45 });
  else if (shot === 1) applyShot(cam, t, 77.9, 81.6, { pos: [0.5, 2.62, 2.05], look: [0.45, 2.56, 0.65], fov: 36 }, { pos: [0.5, 2.62, 1.85], look: [0.45, 2.58, 0.65], fov: 35 });
  else applyShot(cam, t, 81.6, 89.87, { pos: [1.25, 0.95, 4.9], look: [0.45, 3.4, -2], fov: 56 }, { pos: [1.15, 0.9, 4.3], look: [0.45, 3.9, -2], fov: 57 });
  const shZ = -120 + front * 128;
  const descend = smoother((t - 81.6) / 6);
  const beam = smoother((t - 84.4) / 0.7);
  const gx = 1.0 - step * 0.55, gz = 0.35 + step * 0.3;
  const gWalk = step > 0 && step < 1 ? walk(t * 9, 0.8) : {};
  const tintG = beam > 0.3 ? "#e4f6ff" : dim > 0.4 ? "#c6bcc0" : "#fff2e6", tintL = beam > 0.3 ? "#e0f4ff" : dim > 0.4 ? "#bfb8c2" : "#fff1e4";
  return (
    <>
      <fog attach="fog" args={[dim > 0.5 ? "#3a3d48" : "#cfd9e6", 30, 240]} />
      <SunLights dim={dim} />
      <Surface t={t} dim={dim} shadowZ={shZ} />
      <KrotOut gy={2.3} />
      <Birds t={t} scatter={0.4 + front} />
      {/* нечто огромное в небе: тёмное днище с огнями */}
      <group position={[0, 58 - descend * 20, -45]}>
        <mesh scale={[1, 0.16, 1]}><sphereGeometry args={[80, 48, 24]} /><meshStandardMaterial color="#1b1a21" roughness={0.9} metalness={0.3} /></mesh>
        <mesh position={[0, -6, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[66, 0.5, 6, 96]} /><meshBasicMaterial color="#7fd8e8" toneMapped={false} transparent opacity={0.55} /></mesh>
        <mesh position={[0, -10.5, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[30, 0.35, 6, 64]} /><meshBasicMaterial color="#ff7a4a" toneMapped={false} transparent opacity={0.6} /></mesh>
        {Array.from({ length: 18 }).map((_, i) => { const a = (i / 18) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 52, -9.5, Math.sin(a) * 52]}><sphereGeometry args={[1.1, 8, 6]} /><meshBasicMaterial color={i % 4 ? "#ff5a3a" : "#ffd27a"} toneMapped={false} /></mesh>; })}
        <mesh position={[0, -13.3, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[6, 32]} /><meshBasicMaterial color="#bff6ff" toneMapped={false} transparent opacity={0.3 + beam * 0.7} /></mesh>
      </group>
      {beam > 0 ? <><Beam from={[0, 58 - descend * 20 - 13.3, -45]} to={[0.6, 0.8, 0.5]} r0={4} r1={2.0} color="#bff6ff" opacity={beam * 0.4} />
        <pointLight position={[0.6, 5, 1.5]} color="#bff6ff" intensity={beam * 40} distance={12} decay={2} /></> : null}
      {shot !== 1 ? <>
        <Card draw={refDraw("leva", { t, helmet: true, face: { lampOn: false, lookY: -1, look: 0.1, brow: 1, sad: 0.4 + dim * 0.3, mouth: 0.2 + dim * 0.15, eyeLight: beam, blink: blink3(t, 6) }, pose: add({ ...NEUTRAL, shF: -0.3 - dim * 0.4, elF: -0.8, shB: 0.2 }, add(idle(t, 1), tremble(t, dim * 0.6))) }, RIM_COOL)} pos={[0.25, 0.95, 0.45]} heightM={2.3} tint={tintL} />
        <Card draw={refDraw("grom", { t, wind: 0.6, face: { lookY: -1, look: -0.1, brow: 0.9, smile: 0.5 - dim * 0.5, eyeLight: beam, mouth: mouth3(t, LN3.G12) * 0.7, blink: blink3(t, 2) }, pose: add(add({ ...NEUTRAL, shB: 0.6 * step, elB: -0.5 * step, shF: -0.3 }, gWalk), idle(t, 3)) }, RIM_COOL)} pos={[gx, 1.0, gz]} heightM={2.55} tint={tintG} />
      </> : <Card draw={bustDraw("grom", { face: { mouth: mouth3(t, LN3.G12) * 0.8, smile: 0.1, brow: 0.2, sad: 0.4, look: 0, lookY: -0.5, eyeLight: 0.3, blink: blink3(t, 5) } }, RIM_COOL)} pos={[0.45, 1.85, 0.65]} heightM={1.15} cw={900} ch={1100} tint="#d8ccc8" />}
      <Dust t={t} center={[0.5, 2.5, 0]} size={[10, 6, 8]} n={220} pt={0.03} color="#dfe6f0" />
      <Post p={{ ...GRADE, bloom: 0.75, bloomThr: 0.85, sat: 1.1 - dim * 0.3, lift: [0.05, 0.05, 0.07], gain: [1.05 - dim * 0.12, 1.02 - dim * 0.1, 1.0], focus: shot === 1 ? 1.4 : shot === 0 ? 6.5 : 7.5, coc: shot === 1 ? 12 : 6, vignette: 0.24 + dim * 0.22, seed: Math.round(t * 60), fade: 0 }} />
    </>
  );
};
void env3; void talkGesture; void SIT; void keyPose;
