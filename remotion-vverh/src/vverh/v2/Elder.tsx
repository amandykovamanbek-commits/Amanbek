// Сцена 3 (19.35–25.7 с): старейшина снизу. Удар посоха — пыль кольцом, камера медленно наезжает на слепые глаза.
// Падает карточка правила (HTML поверх). В конце камера ныряет вниз — переход в штольню Лёвы.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Card, elderDraw2 } from "../cards";
import { Decal, ToolRack, Barrel } from "./common";
import { displace, Dust, FallBurst, Haze, Lantern, Rock, rockColors, Shaft } from "../geo";
import { Post } from "../post";
import { EV2 } from "../timeline2";
import { clamp, track } from "../toon";

export const ElderScene: React.FC<{ t: number }> = ({ t: tg }) => {
  const t = tg - 3.55; // старая раскадровка 19.35–25.7 → 22.9–28.9
  const EV = { staffThump: EV2.thump - 3.55, cardLand: EV2.cardLand - 3.55, dive: [EV2.dive[0] - 3.55, EV2.dive[1] - 3.55] };
  const { camera } = useThree(); const cam = camera as THREE.PerspectiveCamera;
  const geos = useMemo(() => {
    const wall = new THREE.PlaneGeometry(30, 20, 90, 60); wall.translate(0, 8, -4); displace(wall, 0.9, 0.35, 77); rockColors(wall, "#4a3a3a", "#1c1516", "#6a5246", 0.5);
    const floor = new THREE.PlaneGeometry(30, 30, 50, 50); floor.rotateX(-Math.PI / 2); displace(floor, 0.15, 0.6, 8); rockColors(floor, "#3e2f27", "#1c1411", "#5a4234");
    return { wall, floor };
  }, []);
  const thumpK = Math.exp(-Math.pow((t - EV.staffThump) / 0.08, 2));
  const lift = clamp((EV.staffThump - t) / 0.25) * clamp((t - 19.2) / 0.1); // посох приподнят перед ударом
  const shake = t > EV.staffThump && t < EV.staffThump + 0.12 ? (Math.round((t - EV.staffThump) * 60) % 2 ? 1 : -1) * (1 - (t - EV.staffThump) / 0.12) * 0.04 : 0;
  const landShake = t > EV.cardLand && t < EV.cardLand + 0.12 ? (Math.round((t - EV.cardLand) * 60) % 2 ? 1 : -1) * (1 - (t - EV.cardLand) / 0.12) * 0.025 : 0;
  const dive = clamp((t - EV.dive[0]) / (EV.dive[1] - EV.dive[0]));
  const dv = dive * dive;
  const z = track(t, [[19.35, 4.6], [22.5, 3.2], [24.95, 3.0]]);
  cam.position.set(0.15 + shake, track(t, [[19.35, 0.6], [22.5, 0.95], [24.95, 1.0]]) - dv * 0.4 + landShake, z - dv * 0.6);
  cam.lookAt(0.05, track(t, [[19.35, 1.9], [22.5, 2.05], [24.95, 2.0]]) - dv * 3.2, 0);
  cam.fov = track(t, [[19.35, 44], [22.5, 36], [24.95, 34]]) + dv * 25; cam.near = 0.1; cam.far = 200; cam.updateProjectionMatrix();
  const glint = clamp((tg - 25.3) / 0.15) * clamp((26.5 - tg) / 0.4);
  const dim = clamp((t - EV.cardLand + 0.1) / 0.3) * 0.5;
  return (
    <>
      <color attach="background" args={["#1d1622"]} />
      <fog attach="fog" args={["#3a3048", 4, 20]} />
      <ambientLight color="#7a6a96" intensity={0.65 - dim} />
      <pointLight position={[-1.4, 0.4, 1.4]} color="#ffa955" intensity={10} distance={6} decay={2} />
      <pointLight position={[1.6, 3.4, -1.2]} color="#3fd8c0" intensity={14} distance={8} decay={2} />
      <Rock geo={geos.wall} />
      <Rock geo={geos.floor} />
      <Haze pos={[1.5, 3, -3.6]} size={[8, 8]} color="#3fb8a6" opacity={0.25} />
      <Haze pos={[-2, 1, -3.6]} size={[6, 5]} color="#e0905a" opacity={0.2} />
      <Shaft from={[2.5, 9, -3]} to={[0.6, 0, -1]} r0={0.3} r1={1.5} color="#9fe8dc" opacity={0.12} />
      <Lantern pos={[-1.4, 0.35, 1.2]} power={0.9} light={false} />
      <Card draw={elderDraw2({ t, thump: lift - thumpK * 0.1, glint })} pos={[0, 0.15, 0]} heightM={3.0} cw={900} ch={1300} anchorY={0} tint={dim > 0 ? "#a89c96" : "#f3e6dc"} />
      <ToolRack p={[-2.2, 0, -2.6]} ry={0.3} /><Barrel p={[2.0, 0, -2.2]} />
      <Decal text="ВНИЗ" p={[-2.4, 2.4, -3.3]} w={1.0} h={0.36} color="#c8352c" font={200} />
      <FallBurst t={t} t0={EV.staffThump} p0={[0.75, 0.05, 0.3]} n={60} up={1.6} spread={2.2} life={1.4} seed={31} color="#cbb49a" pt={0.03} />
      <Dust t={t} center={[0, 2, 1]} size={[6, 5, 5]} n={160} pt={0.025} />
      <Post p={{ focus: Math.max(0.5, z - 0.1), coc: 10, bloom: 0.7, bloomThr: 0.8, sat: 1.04, lift: [0.09, 0.075, 0.12], gain: [1.3, 1.22, 1.18], vignette: 0.45, grain: 0.03, seed: Math.round(t * 60), fade: clamp((tg - 28.55) / 0.35) }} />
    </>
  );
};
