// Штольня (28.9–55.3 с): Лёва копает один → прохожий сверху (прячет лицо) → трещина «мама с папой» → «молчу» →
// по верёвке спускается Гром → «Мелкий! 8 метров!» → «Спасибо, Гром…» → «Не Гром, блин. Братан!» → «братья по духу».
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, refDraw, bustDraw, RIM_WARM } from "../cards";
import { refFigure } from "../chars";
import { drawPick, clamp, track } from "../toon";
import { displace, Dust, FallBurst, Haze, Lantern, Rock, rockColors, Shaft as Beam } from "../geo";
import { Post } from "../post";
import { EV2, LN } from "../timeline2";
import { GRADE, keys3, mouth2, setCam, kick, blinkAt, Crate, RopeCoil, Pipe, Decal, V } from "./common";

const swingAt = (t: number, hits: number[]) => {
  let best = 1e9, h0 = 0; for (const h of hits) { const d = t - h; if (Math.abs(d) < Math.abs(best)) { best = d; h0 = h; } }
  const d = t - h0;
  if (d < -0.55 || d > 0.4) return { k: 0, impact: 0 };
  if (d < -0.12) return { k: clamp((d + 0.55) / 0.43), impact: 0 };
  if (d < 0) return { k: 1 - clamp((d + 0.12) / 0.12), impact: 0 };
  return { k: -0.05 * Math.exp(-d * 10), impact: Math.exp(-d * 14) };
};
const Crack: React.FC<{ pos: [number, number, number] }> = ({ pos }) => {
  const tex = useMemo(() => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 320; const g = c.getContext("2d")!; g.strokeStyle = "#0d0909"; g.lineCap = "round"; g.lineJoin = "round";
    const pts: [number, number][] = [[128, 0], [118, 50], [140, 90], [112, 150], [132, 200], [104, 260], [120, 320]];
    g.lineWidth = 10; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(140, 90); g.lineTo(190, 120); g.lineTo(215, 170); g.moveTo(112, 150); g.lineTo(70, 175); g.lineTo(40, 230); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  return <mesh position={pos} rotation={[0, -1.05, 0]}><planeGeometry args={[0.7, 0.9]} /><meshBasicMaterial map={tex} transparent depthWrite={false} /></mesh>;
};

export const ShaftScene: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const geos = useMemo(() => {
    const shaft = new THREE.CylinderGeometry(2.0, 2.3, 24, 64, 60, true); shaft.translate(0, 10, 0); displace(shaft, 0.45, 0.6, 51); rockColors(shaft, "#5e4838", "#241b16", "#7e624e", 0.7);
    const floor = new THREE.CircleGeometry(2.4, 40); floor.rotateX(-Math.PI / 2); displace(floor, 0.08, 1.5, 3); rockColors(floor, "#43332a", "#1c1411", "#62493a");
    const ledge = new THREE.BoxGeometry(3.6, 0.35, 1.4, 12, 2, 6); displace(ledge, 0.1, 1.2, 9); rockColors(ledge, "#5e4838", "#2a201b", "#7e624e");
    return { shaft, floor, ledge };
  }, []);
  const solo = t < 39.6;
  // ---- Лёва ----
  const sw = swingAt(t, EV2.hits);
  const pause = clamp((t - EV2.passer[0] - 0.1) / 0.3) * clamp((EV2.passer[1] - t) / 0.3);
  const rest = clamp((t - 37.3) / 0.5) * (1 - clamp((t - 39.5) / 0.4));
  const lookUp = clamp((t - EV2.rope - 0.2) / 0.4) * (1 - clamp((t - 40.2) / 0.5));
  const shy = clamp((t - 46.5) / 0.4) * (1 - clamp((t - 48.4) / 0.4));
  const k = solo ? sw.k * (1 - pause) * (1 - rest) : 0;
  const shF = solo ? -1.15 - k * 2.0 - pause * 0.2 + rest * 0.55 : -0.3, elF = solo ? -0.15 - k * 0.7 + rest * 0.1 : -0.5;
  const pickAng = -1.45 - k * 2.35 + pause * 0.55 + rest * 1.35;
  const hugT = clamp((t - EV2.hug) / 0.5);
  const leva = refDraw("leva", {
    helmet: true, t,
    face: { lampOn: true, blink: blinkAt(t, 3) + pause * 0.6 + rest * 0.35, look: solo ? 0.7 - pause * 1.4 : -0.6, lookY: -lookUp + rest * 0.6 + shy * 0.6, headTilt: 0.1 + pause * 0.25 + rest * 0.15 - lookUp * 0.35 + shy * 0.15, brow: lookUp * 0.6, sad: rest * 0.6 + shy * 0.3, smile: hugT * 0.6 + shy * 0.3, eyeLight: lookUp * 0.8, helmetDown: pause },
    pose: { lean: solo ? 0.12 - k * 0.08 + pause * 0.18 + rest * 0.12 - lookUp * 0.1 : 0.04 + shy * 0.08, bob: sw.impact * 6, shF, elF, shB: shF + 0.15, elB: elF - 0.1, hipF: -0.22, kneeF: 0.28, hipB: 0.16, kneeB: -0.05 },
    frontProp: solo ? (g: CanvasRenderingContext2D, h: number[]) => drawPick(g, h, pickAng, 0.08) : undefined,
  }, RIM_WARM, 0.97, 1.25);
  // ---- Гром: спуск по верёвке, приземление, разговор ----
  const rt = t - EV2.rope;
  const ropeEnd = rt < 0 ? 14 : Math.max(0.1, 14 - (rt < 0.4 ? 4.9 * rt * rt * 3.2 : 13.9));
  const descent = clamp((t - (EV2.land - 0.75)) / 0.75);
  const gromY = t < EV2.land ? 6 - 6 * descent * descent : 0;
  const landSq = t > EV2.land ? Math.exp(-(t - EV2.land) * 8) * Math.sin((t - EV2.land) * 30) : 0;
  const talk = Math.max(mouth2(t, LN.G02), mouth2(t, LN.G04));
  const laugh = t > 48.4 && t < 50.4 ? 0.6 : 0;
  const grom = refDraw("grom", {
    t, wind: 0.08,
    face: { mouth: Math.max(talk, laugh * Math.abs(Math.sin(t * 20))), smile: 0.8, brow: 0.5, look: 0.8, blink: blinkAt(t, 5) },
    pose: t < EV2.land ? { shF: -3.0, elF: 0, shB: -2.9, elB: 0, hipF: -0.3, kneeF: 0.4, hipB: 0.2, kneeB: 0.2 }
      : { lean: -0.04 - landSq * 0.06, bob: landSq * 12, shF: -0.6 - hugT * 0.9, elF: -0.4 + hugT * 0.2, shB: 0.4 - (t > 41 && t < 43.5 ? 1.6 : 0), elB: -1.0, hipF: -0.18, kneeF: 0.2, hipB: 0.2, kneeB: -0.06 },
  }, RIM_WARM, 0.97, 1.25);
  // ---- монтаж ----
  const gromCU = t >= 40.9 && t < 46.55, levaCU = t >= 46.55 && t < 48.4, wide = t >= 51.55;
  if (solo) {
    setCam(cam,
      keys3(t, [[28.9, [0.2, 9.5, 2.2]], [29.8, [0.45, 2.5, 2.7]], [31.5, [0.5, 1.45, 2.5]], [32.0, [0.3, 1.9, 2.9]], [33.6, [0.25, 2.0, 2.8]], [34.3, [0.9, 1.9, 2.2]], [35.4, [0.85, 1.85, 2.15]], [36.0, [0.5, 1.35, 2.5]], [38.6, [0.4, 1.3, 2.3]], [39.6, [0.3, 1.7, 3.2]]]),
      keys3(t, [[28.9, [0, 0.5, 0]], [29.8, [0.1, 0.95, 0]], [31.5, [0.25, 1.0, 0]], [32.0, [0.2, 2.6, -0.4]], [33.6, [0.25, 2.2, -0.3]], [34.3, [1.55, 1.6, -0.6]], [35.4, [1.55, 1.55, -0.6]], [36.0, [0.25, 0.95, 0]], [38.6, [0.2, 0.9, 0]], [39.6, [-0.2, 2.6, 0]]]),
      track(t, [[28.9, 60], [29.8, 46], [31.5, 44], [34.3, 34], [35.4, 32], [36.0, 42], [39.6, 46]]), kick(t, EV2.hits[0], 0.006));
  } else if (gromCU) setCam(cam, keys3(t, [[40.9, [-0.15, 1.58, 2.1]], [46.55, [-0.25, 1.56, 1.75]]]), V(-0.55, 1.58, 0.2), 36, 0.02);
  else if (levaCU) setCam(cam, keys3(t, [[46.55, [0.75, 1.38, 1.65]], [48.4, [0.65, 1.38, 1.4]]]), V(0.25, 1.36, 0), 34, -0.02);
  else if (!wide) setCam(cam, keys3(t, [[39.6, [0.0, 1.5, 3.4]], [40.9, [-0.05, 1.45, 3.1]], [48.4, [0.0, 1.4, 3.2]], [51.55, [0.0, 1.3, 2.8]]]), keys3(t, [[39.6, [-0.2, 1.5, 0]], [40.9, [-0.15, 1.2, 0]], [48.4, [-0.15, 1.15, 0]], [51.55, [-0.15, 1.1, 0]]]), 44, kick(t, EV2.land, 0.01));
  else setCam(cam, keys3(t, [[51.55, [0.0, 1.3, 2.8]], [55.3, [0.15, 3.6, 3.4]]]), keys3(t, [[51.55, [-0.15, 1.1, 0]], [55.3, [-0.15, 0.9, 0]]]), track(t, [[51.55, 44], [55.3, 50]]));
  const focus = solo ? track(t, [[28.9, 8], [29.8, 2.7], [31.5, 2.5], [33.6, 2.8], [34.3, 1.35], [35.4, 1.35], [36.0, 2.5], [38.6, 2.3], [39.6, 3.0]])
    : gromCU || levaCU ? 1.9 : wide ? track(t, [[51.55, 3.0], [55.3, 4.3]]) : 3.2;
  const coc = solo ? track(t, [[28.9, 4], [29.8, 9], [34.3, 14], [35.4, 14], [36.0, 10]]) : gromCU || levaCU ? 13 : wide ? track(t, [[51.55, 10], [55.3, 4]]) : 10;
  const pp = clamp((t - EV2.passer[0]) / (EV2.passer[1] - EV2.passer[0])); const ph = t * 5;
  const passer = (g: CanvasRenderingContext2D, cw: number, ch: number) => { const o = { x: cw / 2, y: ch * 0.97, s: 1.25, t, pose: { hipF: Math.sin(ph) * 0.4, kneeF: Math.max(0, -Math.sin(ph)) * 0.6, hipB: -Math.sin(ph) * 0.4, kneeB: Math.max(0, Math.sin(ph)) * 0.6, shF: -Math.sin(ph) * 0.3, shB: Math.sin(ph) * 0.3, bob: Math.abs(Math.sin(ph)) * 6 }, face: {} };
    g.save(); g.translate(-3, -2); refFigure(g, "grom", o, "rgba(255,226,180,0.95)"); g.restore(); refFigure(g, "grom", o, "#221a28"); };
  const ropeCurve = new THREE.CatmullRomCurve3([V(-0.6, 16, -0.2), V(-0.6, (16 + ropeEnd) / 2, -0.2), V(-0.6, ropeEnd, -0.2)]);
  const ropeGeo = new THREE.TubeGeometry(ropeCurve, 30, 0.025, 6);
  return (
    <>
      <color attach="background" args={["#1d1622"]} />
      <fog attach="fog" args={["#3d3350", 4, 24]} />
      <ambientLight color="#8a7aa6" intensity={1.1} />
      <hemisphereLight args={["#5fafa8", "#6a4a36", 0.9]} />
      <pointLight position={[0, 7, 0.5]} color="#bff0e8" intensity={40} distance={14} decay={2} />
      <pointLight position={[-0.9, 1.7, 1.4]} color="#ffc98a" intensity={7} distance={4} decay={2} />
      <Rock geo={geos.shaft} side={THREE.BackSide} /><Rock geo={geos.floor} /><Rock geo={geos.ledge} position={[-0.4, 3.6, -1.5]} />
      <Haze pos={[0, 18, -1]} size={[8, 8]} color="#9fe8dc" opacity={0.35} face={[Math.PI / 2, 0, 0]} />
      <Beam from={[0.2, 20, -0.6]} to={[0.1, 0, 0]} r0={0.6} r1={1.8} color="#bff0e8" opacity={0.14} />
      <pointLight position={[0.45, 1.5, 0.6]} color="#ffd59a" intensity={6} distance={4.5} decay={2} />
      <Lantern pos={[-1.5, 0.35, -0.6]} power={0.9} />
      {/* детали */}
      <Crate p={[-1.35, 0, 0.6]} s={0.45} ry={0.5} /><RopeCoil p={[1.3, 0, 0.9]} /><Pipe a={[1.7, 0.2, -0.9]} b={[1.6, 6, -1.2]} r={0.05} />
      <Decal text="ШТОЛЬНЯ 14" p={[-1.5, 2.2, -1.45]} r={[0, 0.7, 0]} w={0.8} h={0.28} color="#2a1d16" bg="#c9b48a" font={150} />
      {pp > 0 && pp < 1 ? <><Card draw={passer} pos={[-1.8 + pp * 2.9, 3.78, -1.4]} heightM={2.1} tint="#ffffff" /><pointLight position={[-1.6 + pp * 2.9, 4.7, -1.2]} color="#ffb35a" intensity={8} distance={5} decay={2} /></> : null}
      <Crack pos={[1.62, 1.58, -0.62]} />
      {levaCU ? <Card draw={bustDraw("leva", { helmet: true, face: { lampOn: true, look: -0.5, lookY: 0.7, sad: 0.4, smile: 0.35, blink: blinkAt(t, 6), mouth: mouth2(t, LN.L06) * 0.5, headTilt: 0.12 } })} pos={[0.25, 0.85, 0]} heightM={1.0} cw={900} ch={1100} tint="#f3e2d4" />
        : <Card draw={leva} pos={[0.25, 0, 0]} heightM={2.3} billboard={solo ? false : true} rotY={0.25} tint="#f3e8de" />}
      {!solo || rt > 0.5 ? (gromCU ? <Card draw={bustDraw("grom", { face: { mouth: mouth2(t, LN.G02), smile: 0.9, brow: 0.6 + (t > 42.4 && t < 43.4 ? 0.5 : 0), look: 0.6, blink: blinkAt(t, 7) } })} pos={[-0.55, 0.95, 0.2]} heightM={1.15} cw={900} ch={1100} tint="#f6dcc2" />
        : <Card draw={grom} pos={[-0.62, gromY, 0.2]} heightM={2.55} tint="#f3e4d8" />) : null}
      {EV2.hits.map((h, i) => <FallBurst key={i} t={t} t0={h} p0={[1.05, 1.05, -0.2]} n={26} up={1.3} spread={1.4} life={0.7} seed={60 + i} color="#ffd08a" pt={0.02} />)}
      <FallBurst t={t} t0={EV2.land} p0={[-0.6, 0.05, 0.2]} n={50} up={1.0} spread={2.2} life={1.0} seed={44} color="#8a7058" pt={0.03} />
      {rt > 0 ? <mesh geometry={ropeGeo}><meshStandardMaterial color="#9a7a4e" roughness={1} /></mesh> : null}
      <Dust t={t} center={[0, 3, 0]} size={[3.5, 8, 3.5]} n={200} pt={0.022} />
      <Post p={{ ...GRADE, focus, coc, seed: Math.round(t * 60), fade: clamp((29.15 - t) / 0.25) + clamp((t - 55.05) / 0.25) }} />
    </>
  );
};
