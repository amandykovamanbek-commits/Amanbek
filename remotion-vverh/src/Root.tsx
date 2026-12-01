import { Composition } from "remotion";
import { MyComposition } from "./Composition";
import { GlTest } from "./test/GlTest";
import { Episode1 } from "./vverh/Episode1";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <MyComposition />
      <Composition id="GlTest" component={GlTest} durationInFrames={120} fps={60} width={1080} height={1920} />
      <Composition id="Vverh1" component={Episode1} durationInFrames={42 * 60} fps={60} width={1080} height={1920} />
    </>
  );
};
