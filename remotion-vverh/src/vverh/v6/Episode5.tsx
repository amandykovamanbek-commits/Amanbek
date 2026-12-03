// «ВВЕРХ», часть 5 «Маяк» (2:03): 1080×1920, 60 к/с.
import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { loadFont } from "@remotion/fonts";
import type { Sub } from "../timeline";
import { SC6, SUBS6, NAMES6, EV6 } from "./timeline6";
import { Hook6, Exodus6, Cave6, Beacon6, Ark6, Choice6, Launch6, Above6 } from "./Scenes6";

const FONT = "Oswald";
loadFont({ family: FONT, url: staticFile("vverh/Oswald-Bold.ttf"), weight: "700" });
const inS = (t: number, s: readonly [number, number]) => t >= s[0] && t < s[1];
const c01 = (x: number) => Math.max(0, Math.min(1, x));

const World: React.FC<{ t: number }> = ({ t }) => {
  const { width, height } = useVideoConfig();
  const S = inS(t, SC6.hook) ? <Hook6 t={t} /> : inS(t, SC6.exodus) ? <Exodus6 t={t} /> : inS(t, SC6.cave) ? <Cave6 t={t} /> : inS(t, SC6.beacon) ? <Beacon6 t={t} />
    : inS(t, SC6.ark) ? <Ark6 t={t} /> : inS(t, SC6.choice) ? <Choice6 t={t} /> : inS(t, SC6.launch) ? <Launch6 t={t} /> : <Above6 t={t} />;
  return <ThreeCanvas width={width} height={height} gl={{ preserveDrawingBuffer: true, antialias: false }} camera={{ fov: 45, near: 0.05, far: 900 }}>{S}</ThreeCanvas>;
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
  if (t >= EV6.title || (t > EV6.hookCut && t < EV6.cardEnd)) return null;
  const s = SUBS6.find((x) => t >= x.t0 && t < x.t1);
  return s ? <Subtitle s={s} t={t} /> : null;
};
// плашка с именем робота/антагониста: имя крупно + подпись, вылет сбоку
const NamePlate: React.FC<{ t: number }> = ({ t }) => {
  const n = NAMES6.find((x) => t >= x.t0 && t < x.t1); if (!n) return null;
  const a = t - n.t0, b = n.t1 - t, k = Math.min(1, a / 0.25, b / 0.25), slide = interpolate(a, [0, 0.35], [-60, 0], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  return (
    <div style={{ position: "absolute", left: 70, top: 260, opacity: k, translate: `${slide}px 0px` }}>
      <div style={{ width: interpolate(a, [0.05, 0.4], [0, 120], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }), height: 6, background: n.color, marginBottom: 14 }} />
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 120, lineHeight: 0.95, color: n.color, letterSpacing: 6, textShadow: "0 6px 30px rgba(0,0,0,0.7)" }}>{n.name}</div>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 40, color: "#f4ede6", letterSpacing: 8, marginTop: 8, textShadow: "0 4px 18px rgba(0,0,0,0.8)" }}>{n.sub}</div>
    </div>
  );
};
const WeekAgo: React.FC<{ t: number }> = ({ t }) => {
  if (t < EV6.hookCut || t >= EV6.cardEnd) return null;
  const a = t - EV6.hookCut, k = Math.min(1, a / 0.2, (EV6.cardEnd - t) / 0.25);
  return (
    <AbsoluteFill style={{ background: "#050506", alignItems: "center", justifyContent: "center", opacity: Math.min(1, a / 0.12) }}>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 120, color: "#f4ede6", letterSpacing: interpolate(a, [0, 1.5], [24, 10]), opacity: k, textAlign: "center", lineHeight: 1 }}>ЗА ДЕНЬ<br />ДО ЭТОГО</div>
    </AbsoluteFill>
  );
};
const EndTitle: React.FC<{ t: number }> = ({ t }) => {
  if (t < EV6.title) return null;
  const a = t - EV6.title;
  const sp = interpolate(a, [0, 1.6], [70, 22], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const line = interpolate(a, [0.4, 1.2], [0, 420], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const next = c01((a - 1.0) / 0.5);
  return (
    <AbsoluteFill style={{ background: `rgba(11,8,10,${0.45 + c01(a / 0.5) * 0.4})`, alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 150, color: "#f4ede6", letterSpacing: sp, paddingLeft: sp, opacity: c01(a / 0.4), scale: interpolate(a, [0, 3.2], [1.05, 1]) }}>ВВЕРХ</div>
      <div style={{ width: line, height: 6, background: "#c8352c", marginTop: 18 }} />
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 54, color: "#cfc6bd", letterSpacing: 10, marginTop: 40, opacity: next, translate: `0px ${(1 - next) * 14}px` }}>ЧАСТЬ 6 →</div>
    </AbsoluteFill>
  );
};

export const Episode5: React.FC = () => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <World t={t} />
      <Subtitles t={t} />
      <NamePlate t={t} />
      <WeekAgo t={t} />
      <EndTitle t={t} />
      <Audio src={staticFile("vverh/mix_ep5.wav")} />
    </AbsoluteFill>
  );
};
