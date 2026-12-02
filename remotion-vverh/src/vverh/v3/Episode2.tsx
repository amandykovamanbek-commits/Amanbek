// «ВВЕРХ», часть 2 (1:29.9): 1080×1920, 60 к/с.
import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { loadFont } from "@remotion/fonts";
import type { Sub } from "../timeline";
import { SC3, SUBS3, DEPTH3, EV3 } from "./timeline3";
import { Hook3, Find3, Quake3, Power3, Speech3 } from "./ScenesA";
import { CabinGo3, Drill3, Sky3, Shadow3 } from "./ScenesB";

const FONT = "Oswald";
loadFont({ family: FONT, url: staticFile("vverh/Oswald-Bold.ttf"), weight: "700" });
const inS = (t: number, s: readonly [number, number]) => t >= s[0] && t < s[1];
const c01 = (x: number) => Math.max(0, Math.min(1, x));

const World: React.FC<{ t: number }> = ({ t }) => {
  const { width, height } = useVideoConfig();
  const S = inS(t, SC3.hook) ? <Hook3 t={t} /> : inS(t, SC3.find) ? <Find3 t={t} /> : inS(t, SC3.quake) ? <Quake3 t={t} /> : inS(t, SC3.power) ? <Power3 t={t} />
    : inS(t, SC3.speech) ? <Speech3 t={t} /> : inS(t, SC3.cabin) ? <CabinGo3 t={t} /> : inS(t, SC3.drill) ? <Drill3 t={t} /> : inS(t, SC3.sky) ? <Sky3 t={t} /> : <Shadow3 t={t} />;
  return <ThreeCanvas width={width} height={height} gl={{ preserveDrawingBuffer: true, antialias: false }} camera={{ fov: 45, near: 0.05, far: 600 }}>{S}</ThreeCanvas>;
};

const Subtitle: React.FC<{ s: Sub; t: number }> = ({ s, t }) => {
  const a = t - s.t0, b = s.t1 - t, parts = s.key ? s.text.split(s.key) : [s.text];
  return (
    <div style={{ position: "absolute", left: 70, right: 70, top: 1310, textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: 74, lineHeight: 1.08, color: "#fff", letterSpacing: 1,
      textShadow: "0 3px 0 rgba(0,0,0,0.35), 0 6px 22px rgba(0,0,0,0.65)", opacity: Math.min(1, a / 0.08, b / 0.08),
      translate: `0px ${interpolate(a, [0, 0.16], [16, 0], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) })}px`,
      scale: interpolate(a, [0, 0.16], [0.94, 1], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) }) }}>
      {parts.length > 1 ? <>{parts[0]}<span style={{ color: s.color }}>{s.key}</span>{parts[1]}</> : s.text}
    </div>
  );
};
const Subtitles: React.FC<{ t: number }> = ({ t }) => {
  if (t >= EV3.title) return null;
  const s = SUBS3.find((x) => t >= x.t0 && t < x.t1);
  return s ? <Subtitle s={s} t={t} /> : null;
};
// цифры глубины при подъёме: «40 → 30 → 10 МЕТРОВ», падают сверху с весом
const Depth: React.FC<{ t: number }> = ({ t }) => {
  if (t < DEPTH3[0].t - 0.3 || t > 64.2) return null;
  const cur = [...DEPTH3].reverse().find((d) => t >= d.t - 0.25) ?? DEPTH3[0];
  const after = t - cur.t, fall = c01((t - (cur.t - 0.25)) / 0.25), y = -700 * (1 - fall * fall);
  const sq = after > 0 ? Math.exp(-after * 9) * Math.sin(after * 40) * 0.07 : 0, out = c01((t - 63.9) / 0.3);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: 300, opacity: 1 - out }}>
      <div style={{ translate: `0px ${y}px`, scale: `${1 + sq} ${1 - sq}`, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 290, lineHeight: 0.9, color: "#f2b544", textShadow: "0 10px 40px rgba(0,0,0,0.6)" }}>{cur.text}</div>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 64, letterSpacing: 10, color: "#f4ede6", textShadow: "0 6px 26px rgba(0,0,0,0.7)" }}>МЕТРОВ ДО НЕБА</div>
      </div>
    </AbsoluteFill>
  );
};
const EndTitle: React.FC<{ t: number }> = ({ t }) => {
  if (t < EV3.title) return null;
  const a = t - EV3.title;
  const sp = interpolate(a, [0, 1.6], [70, 22], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const line = interpolate(a, [0.4, 1.2], [0, 420], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const next = c01((a - 1.0) / 0.5);
  return (
    <AbsoluteFill style={{ background: `rgba(11,8,10,${0.45 + c01(a / 0.5) * 0.4})`, alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 150, color: "#f4ede6", letterSpacing: sp, paddingLeft: sp, opacity: c01(a / 0.4), scale: interpolate(a, [0, 3.2], [1.05, 1]) }}>ВВЕРХ</div>
      <div style={{ width: line, height: 6, background: "#c8352c", marginTop: 18 }} />
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 54, color: "#cfc6bd", letterSpacing: 10, marginTop: 40, opacity: next, translate: `0px ${(1 - next) * 14}px` }}>ЧАСТЬ 3 →</div>
    </AbsoluteFill>
  );
};

export const Episode2: React.FC = () => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <World t={t} />
      <Subtitles t={t} />
      <Depth t={t} />
      <EndTitle t={t} />
      <Audio src={staticFile("vverh/mix_ep2.wav")} />
    </AbsoluteFill>
  );
};
