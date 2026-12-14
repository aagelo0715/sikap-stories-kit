import React from "react";
import { Composition } from "remotion";
import { SikapV2Showcase } from "./Showcase";
import { FPS, FRAMES, HEIGHT, WIDTH } from "./layout";

export const Root: React.FC = () => (
  <>
    <Composition
      id="SikapV2Showcase"
      component={SikapV2Showcase}
      durationInFrames={FRAMES}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ captions: true, skeleton: false, audio: true }}
    />
    <Composition
      id="SikapV2ShowcaseClean"
      component={SikapV2Showcase}
      durationInFrames={FRAMES}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ captions: false, skeleton: false, audio: false }}
    />
    <Composition
      id="SikapV2ShowcaseSkeleton"
      component={SikapV2Showcase}
      durationInFrames={FRAMES}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ captions: false, skeleton: true, audio: false }}
    />
  </>
);
