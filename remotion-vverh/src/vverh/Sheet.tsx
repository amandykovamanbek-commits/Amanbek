import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { refBust, refFigureLit } from "./chars";

export const CharSheet: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    const bg = g.createLinearGradient(0, 0, 0, 1920); bg.addColorStop(0, "#efe2cc"); bg.addColorStop(0.55, "#d8c3a8"); bg.addColorStop(0.56, "#6a5a86"); bg.addColorStop(1, "#3d3358"); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
    refBust(g, "leva", { cx: 280, cy: 360, size: 290, helmet: true, face: { look: 0.3, sad: 0.6, lampOn: true } });
    refBust(g, "grom", { cx: 800, cy: 360, size: 290, face: { mouth: 0.5, smile: 1, brow: 0.6, look: -0.3 } });
    refFigureLit(g, "leva", { x: 290, y: 1830, s: 1.55, helmet: true, face: { look: 0.3, lampOn: true }, pose: { shF: -0.25, elF: -0.5, shB: 0.2, elB: -0.25 } });
    refFigureLit(g, "grom", { x: 770, y: 1830, s: 1.4, t: 1, fist: [0, 1], face: { mouth: 0.4, smile: 1, brow: 0.6 }, pose: { shF: -2.7, elF: 0.4, shB: 0.25, elB: -0.35, lean: -0.06 } });
  }, []);
  return <AbsoluteFill><canvas ref={ref} width={1080} height={1920} /></AbsoluteFill>;
};
