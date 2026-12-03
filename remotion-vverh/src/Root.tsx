import { Composition } from "remotion";
import { MyComposition } from "./Composition";
import { GlTest } from "./test/GlTest";
import { Episode1 } from "./vverh/Episode1";
import { Still } from "remotion";
import { CharSheet } from "./vverh/Sheet";
import { Episode1v2 } from "./vverh/v2/Episode1v2";
import { Episode2 } from "./vverh/v3/Episode2";
import { DURATION3 } from "./vverh/v3/timeline3";
import { Episode3 } from "./vverh/v4/Episode3";
import { DURATION4 } from "./vverh/v4/timeline4";
import { Episode4 } from "./vverh/v5/Episode4";
import { DURATION5 } from "./vverh/v5/timeline5";
import { Episode5 } from "./vverh/v6/Episode5";
import { DURATION6 } from "./vverh/v6/timeline6";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <MyComposition />
      <Composition id="GlTest" component={GlTest} durationInFrames={120} fps={60} width={1080} height={1920} />
      <Composition id="Vverh1" component={Episode1} durationInFrames={42 * 60} fps={60} width={1080} height={1920} />
      <Composition id="Vverh1v2" component={Episode1v2} durationInFrames={Math.round(89.32 * 60)} fps={60} width={1080} height={1920} />
      <Composition id="Vverh2" component={Episode2} durationInFrames={Math.round(DURATION3 * 60)} fps={60} width={1080} height={1920} />
      <Composition id="Vverh3" component={Episode3} durationInFrames={Math.round(DURATION4 * 60)} fps={60} width={1080} height={1920} />
      <Composition id="Vverh4" component={Episode4} durationInFrames={Math.round(DURATION5 * 60)} fps={60} width={1080} height={1920} />
      <Composition id="Vverh5" component={Episode5} durationInFrames={Math.round(DURATION6 * 60)} fps={60} width={1080} height={1920} />
      <Still id="CharSheet" component={CharSheet} width={1080} height={1920} />
    </>
  );
};
