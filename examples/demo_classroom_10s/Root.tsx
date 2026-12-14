import React from "react";
import { Composition } from "remotion";
import { FilmStage } from "../../engine/FilmStage";
import { totalFilmFrames } from "../../engine/schema";
import { DEMO_CLASSROOM_10S } from "./film";

const FRAMES = totalFilmFrames(DEMO_CLASSROOM_10S);

export const Root: React.FC = () => (
  <>
    <Composition
      id="DemoClassroom10s"
      component={FilmStage}
      durationInFrames={FRAMES}
      fps={DEMO_CLASSROOM_10S.fps}
      width={DEMO_CLASSROOM_10S.width}
      height={DEMO_CLASSROOM_10S.height}
      defaultProps={{ film: DEMO_CLASSROOM_10S, captions: true, skeleton: false }}
    />
    <Composition
      id="DemoClassroom10sClean"
      component={FilmStage}
      durationInFrames={FRAMES}
      fps={DEMO_CLASSROOM_10S.fps}
      width={DEMO_CLASSROOM_10S.width}
      height={DEMO_CLASSROOM_10S.height}
      defaultProps={{ film: DEMO_CLASSROOM_10S, captions: false, skeleton: false }}
    />
  </>
);
