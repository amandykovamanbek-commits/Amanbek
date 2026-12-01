// «ВВЕРХ», серия 1. 1080×1920, 60 к/с. 3D-мир (three.js) + плоские персонажи + свои субтитры и звук.
import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { loadFont } from "@remotion/fonts";
import { S1 } from "./S1";
import { S2 } from "./S2";
import { S3 } from "./S3";
import { S4 } from "./S4";
import { SCENES, SUBS, Sub, RULE_CARD } from "./timeline";

const FONT = "Oswald";
loadFont({ family: FONT, url: staticFile("vverh/Oswald-Bold.ttf"), weight: "700" });

const inScene = (t: number, s: readonly [number, number]) => t >= s[0] && t < s[1];

const World3D: React.FC<{ t: number }> = ({ t }) => {
  const { width, height } = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} gl={{ preserveDrawingBuffer: true, antialias: false }} camera={{ fov: 45, near: 0.1, far: 300 }}>
      {inScene(t, SCENES.s1) ? <S1 t={t} /> : inScene(t, SCENES.s2) ? <S2 t={t} /> : inScene(t, SCENES.s3) ? <S3 t={t} /> : <S4 t={Math.min(t, SCENES.s4[1] - 0.001)} />}
    </ThreeCanvas>
  );
};

const Subtitle: React.FC<{ s: Sub; t: number }> = ({ s, t }) => {
  const a = t - s.t0, b = s.t1 - t;
  const parts = s.key ? s.text.split(s.key) : [s.text];
  return (
    <div style={{
      position: "absolute", left: 60, right: 60, top: 1150, textAlign: "center", fontFamily: FONT, fontWeight: 700,
      fontSize: 76, lineHeight: 1.08, color: "#fff", letterSpacing: 1, textTransform: "uppercase",
      textShadow: "0 3px 0 rgba(0,0,0,0.35), 0 6px 22px rgba(0,0,0,0.65)",
      opacity: Math.min(1, a / 0.08, b / 0.08),
      translate: `0px ${interpolate(a, [0, 0.16], [16, 0], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) })}px`,
      scale: interpolate(a, [0, 0.16], [0.94, 1], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) }),
    }}>
      {parts.length > 1 ? <>{parts[0]}<span style={{ color: s.color }}>{s.key}</span>{parts[1]}</> : s.text}
    </div>
  );
};

const Subtitles: React.FC<{ t: number }> = ({ t }) => {
  const s = SUBS.find((x) => t >= x.t0 && t < x.t1);
  if (!s || (t >= RULE_CARD.t0 && t < RULE_CARD.t1)) return null;
  return <Subtitle s={s} t={t} />;
};

// Карточка правила: тяжёлая красная цифра и текст падают сверху, удар, пыль
const RuleCard: React.FC<{ t: number }> = ({ t }) => {
  if (t < RULE_CARD.t0 - 0.2 || t > RULE_CARD.t1 + 0.3) return null;
  const land = 22.62; const fallT = clamp01((t - (land - 0.32)) / 0.32);
  const y = t < land ? -1100 * (1 - fallT * fallT) : 0;
  const after = t - land; const squash = after > 0 ? Math.exp(-after * 9) * Math.sin(after * 40) * 0.06 : 0;
  const out = clamp01((t - RULE_CARD.t1) / 0.25);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: 430, opacity: 1 - out }}>
      <div style={{ translate: `0px ${y}px`, scale: `${1 + squash} ${1 - squash}`, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 330, lineHeight: 0.9, color: "#c8352c", textShadow: "0 10px 40px rgba(0,0,0,0.55)" }}>1</div>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 112, lineHeight: 1.0, color: "#f4ede6", letterSpacing: 4, textShadow: "0 6px 26px rgba(0,0,0,0.7)", textAlign: "center" }}>ВВЕРХ<br />НЕ КОПАТЬ</div>
      </div>
    </AbsoluteFill>
  );
};

// Финальный титр
const EndTitle: React.FC<{ t: number }> = ({ t }) => {
  if (t < SCENES.end[0]) return null;
  const a = t - SCENES.end[0];
  const op = clamp01(a / 0.5);
  const sp = interpolate(a, [0, 1.6], [70, 22], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const line = interpolate(a, [0.5, 1.4], [0, 420], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const next = clamp01((a - 1.3) / 0.5);
  return (
    <AbsoluteFill style={{ background: "#0b080a", alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 150, color: "#f4ede6", letterSpacing: sp, opacity: op, paddingLeft: sp, scale: interpolate(a, [0, 3], [1.04, 1]) }}>ВВЕРХ</div>
      <div style={{ width: line, height: 6, background: "#c8352c", marginTop: 18 }} />
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 54, color: "#cfc6bd", letterSpacing: 10, marginTop: 40, opacity: next, translate: `0px ${(1 - next) * 14}px` }}>ЧАСТЬ 2 →</div>
    </AbsoluteFill>
  );
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export const Episode1: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <World3D t={t} />
      <Subtitles t={t} />
      <RuleCard t={t} />
      <EndTitle t={t} />
      <Audio src={staticFile("vverh/mix.wav")} />
    </AbsoluteFill>
  );
};
