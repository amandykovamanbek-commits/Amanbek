import { Composition } from "remotion";
import { MyComposition } from "./Composition";
import { GlTest } from "./test/GlTest";
import { Episode1 } from "./vverh/Episode1";
import { Still } from "remotion";
import { CharSheet } from "./vverh/Sheet";
import { Episode1v2 } from "./vverh/v2/Episode1v2";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <MyComposition />
      <Composition id="GlTest" component={GlTest} durationInFrames={120} fps={60} width={1080} height={1920} />
      <Composition id="Vverh1" component={Episode1} durationInFrames={42 * 60} fps={60} width={1080} height={1920} />
      <Composition id="Vverh1v2" component={Episode1v2} durationInFrames={Math.round(89.32 * 60)} fps={60} width={1080} height={1920} />
      <Still id="CharSheet" component={CharSheet} width={1080} height={1920} />
    </>
  );
};
