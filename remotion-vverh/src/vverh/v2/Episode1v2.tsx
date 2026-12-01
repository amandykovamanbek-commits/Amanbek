// «ВВЕРХ», серия 1, версия 2 (1:29): 1080×1920, 60 к/с.
import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { loadFont } from "@remotion/fonts";
import { SC, SUBS2, CARDS2 } from "../timeline2";
import type { Sub } from "../timeline";
import { HookScene, DiscoveryScene } from "./Machine";
import { ScaffoldScene } from "./Scaffold";
import { VillageScene } from "./Village";
import { ElderScene } from "./Elder";
import { ShaftScene } from "./Shaft";
import { WallScene, PitScene } from "./WallPit";

const FONT = "Oswald";
loadFont({ family: FONT, url: staticFile("vverh/Oswald-Bold.ttf"), weight: "700" });
const inS = (t: number, s: readonly [number, number]) => t >= s[0] && t < s[1];
const c01 = (x: number) => Math.max(0, Math.min(1, x));

const World: React.FC<{ t: number }> = ({ t }) => {
  const { width, height } = useVideoConfig();
  const S = inS(t, SC.hook) ? <HookScene t={t} /> : inS(t, SC.s1) ? <ScaffoldScene t={t} /> : inS(t, SC.s2) ? <VillageScene t={t} /> : inS(t, SC.s3) ? <ElderScene t={t} />
    : inS(t, SC.s4) || inS(t, SC.s5) ? <ShaftScene t={t} /> : inS(t, SC.s6) ? <WallScene t={t} /> : inS(t, SC.s7) ? <PitScene t={t} /> : <DiscoveryScene t={Math.min(t, 86.49)} />;
  return <ThreeCanvas width={width} height={height} gl={{ preserveDrawingBuffer: true, antialias: false }} camera={{ fov: 45, near: 0.05, far: 300 }}>{S}</ThreeCanvas>;
};

const Subtitle: React.FC<{ s: Sub; t: number }> = ({ s, t }) => {
  const a = t - s.t0, b = s.t1 - t, parts = s.key ? s.text.split(s.key) : [s.text];
  return (
    <div style={{ position: "absolute", left: 70, right: 70, top: 1150, textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: 74, lineHeight: 1.08, color: "#fff", letterSpacing: 1,
      textShadow: "0 3px 0 rgba(0,0,0,0.35), 0 6px 22px rgba(0,0,0,0.65)", opacity: Math.min(1, a / 0.08, b / 0.08),
      translate: `0px ${interpolate(a, [0, 0.16], [16, 0], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) })}px`,
      scale: interpolate(a, [0, 0.16], [0.94, 1], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) }) }}>
      {parts.length > 1 ? <>{parts[0]}<span style={{ color: s.color }}>{s.key}</span>{parts[1]}</> : s.text}
    </div>
  );
};
const Subtitles: React.FC<{ t: number }> = ({ t }) => {
  if (CARDS2.some((c) => t >= c.t0 && t < c.t1)) return null;
  const s = SUBS2.find((x) => t >= x.t0 && t < x.t1);
  return s ? <Subtitle s={s} t={t} /> : null;
};
// большой плакат: цифра падает сверху с весом
const BigCard: React.FC<{ t: number }> = ({ t }) => {
  const c = CARDS2.find((x) => t >= x.t0 - 0.35 && t < x.t1 + 0.3); if (!c) return null;
  const fallT = c01((t - (c.land - 0.32)) / 0.32), y = t < c.land ? -1100 * (1 - fallT * fallT) : 0;
  const after = t - c.land, sq = after > 0 ? Math.exp(-after * 9) * Math.sin(after * 40) * 0.06 : 0, out = c01((t - c.t1) / 0.25);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: 420, opacity: 1 - out }}>
      <div style={{ translate: `0px ${y}px`, scale: `${1 + sq} ${1 - sq}`, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: c.big.length > 1 ? 300 : 330, lineHeight: 0.9, color: "#c8352c", textShadow: "0 10px 40px rgba(0,0,0,0.55)" }}>{c.big}</div>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 110, lineHeight: 1.0, color: "#f4ede6", letterSpacing: 6, textShadow: "0 6px 26px rgba(0,0,0,0.7)", textAlign: "center", whiteSpace: "pre-line" }}>{c.text}</div>
      </div>
    </AbsoluteFill>
  );
};
const EndTitle: React.FC<{ t: number }> = ({ t }) => {
  if (t < SC.end[0]) return null;
  const a = t - SC.end[0];
  const sp = interpolate(a, [0, 1.6], [70, 22], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const line = interpolate(a, [0.4, 1.2], [0, 420], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const next = c01((a - 1.0) / 0.5);
  return (
    <AbsoluteFill style={{ background: `rgba(11,8,10,${0.55 + c01(a / 0.4) * 0.35})`, alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 150, color: "#f4ede6", letterSpacing: sp, paddingLeft: sp, opacity: c01(a / 0.4), scale: interpolate(a, [0, 2.8], [1.05, 1]) }}>ВВЕРХ</div>
      <div style={{ width: line, height: 6, background: "#c8352c", marginTop: 18 }} />
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 54, color: "#cfc6bd", letterSpacing: 10, marginTop: 40, opacity: next, translate: `0px ${(1 - next) * 14}px` }}>ЧАСТЬ 2 →</div>
    </AbsoluteFill>
  );
};

export const Episode1v2: React.FC = () => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <World t={t} />
      <Subtitles t={t} />
      <BigCard t={t} />
      <EndTitle t={t} />
      <Audio src={staticFile("vverh/mix_v2.wav")} />
    </AbsoluteFill>
  );
};
