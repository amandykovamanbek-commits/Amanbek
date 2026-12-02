import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { refBust, refFigureLit } from "./chars";
import { walk, run, add, NEUTRAL } from "./v3/anim";

export const CharSheet: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    const bg = g.createLinearGradient(0, 0, 0, 1920); bg.addColorStop(0, "#efe2cc"); bg.addColorStop(0.5, "#d8c3a8"); bg.addColorStop(0.51, "#6a5a86"); bg.addColorStop(1, "#3d3358"); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
    refBust(g, "zina" as never, { cx: 280, cy: 380, size: 280, face: { smile: 0.4, brow: 0.6, mouth: 0.4 } });
    refFigureLit(g, "zina" as never, { x: 780, y: 940, s: 1.3, face: { brow: 0.5 }, pose: { shF: -0.3, elF: -1.2, shB: 0.2, elB: -1.2 } });
    refFigureLit(g, "leva", { x: 200, y: 1840, s: 1.35, helmet: true, face: { lampOn: true }, pose: add(NEUTRAL, walk(0.9)) });
    refFigureLit(g, "grom", { x: 560, y: 1840, s: 1.25, t: 1, face: { smile: 0.8 }, pose: add(NEUTRAL, run(1.2)) });
    refFigureLit(g, "leva", { x: 900, y: 1840, s: 1.35, helmet: true, face: { lampOn: true }, pose: { ...NEUTRAL, hipF: -1.45, kneeF: 1.45, hipB: -1.35, kneeB: 1.35, lean: 0.05, shF: -0.5, elF: -0.9 } });
  }, []);
  return <AbsoluteFill><canvas ref={ref} width={1080} height={1920} /></AbsoluteFill>;
};
