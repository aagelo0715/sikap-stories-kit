import React from "react";
import { Composition } from "remotion";
import { FilmStage } from "../engine/FilmStage";
import { totalFilmFrames } from "../engine/schema";
import { BENCHMARK_A_CLASSROOM } from "./benchmark_a_classroom";
import { BENCHMARK_B_DESK_NOTEBOOK } from "./benchmark_b_desk_notebook";
import { BENCHMARK_C_RICE_SACK } from "./benchmark_c_rice_sack";
import { BENCHMARK_D_ACTING } from "./benchmark_d_acting";
import { DEMO_CLASSROOM_10S } from "../examples/demo_classroom_10s/film";

export const Root: React.FC = () => (
  <>
    <Composition
      id="BenchmarkA"
      component={FilmStage}
      durationInFrames={totalFilmFrames(BENCHMARK_A_CLASSROOM)}
      fps={BENCHMARK_A_CLASSROOM.fps}
      width={BENCHMARK_A_CLASSROOM.width}
      height={BENCHMARK_A_CLASSROOM.height}
      defaultProps={{ film: BENCHMARK_A_CLASSROOM, captions: false }}
    />
    <Composition
      id="BenchmarkB"
      component={FilmStage}
      durationInFrames={totalFilmFrames(BENCHMARK_B_DESK_NOTEBOOK)}
      fps={BENCHMARK_B_DESK_NOTEBOOK.fps}
      width={BENCHMARK_B_DESK_NOTEBOOK.width}
      height={BENCHMARK_B_DESK_NOTEBOOK.height}
      defaultProps={{ film: BENCHMARK_B_DESK_NOTEBOOK, captions: false }}
    />
    <Composition
      id="BenchmarkC"
      component={FilmStage}
      durationInFrames={totalFilmFrames(BENCHMARK_C_RICE_SACK)}
      fps={BENCHMARK_C_RICE_SACK.fps}
      width={BENCHMARK_C_RICE_SACK.width}
      height={BENCHMARK_C_RICE_SACK.height}
      defaultProps={{ film: BENCHMARK_C_RICE_SACK, captions: false }}
    />
    <Composition
      id="BenchmarkD"
      component={FilmStage}
      durationInFrames={totalFilmFrames(BENCHMARK_D_ACTING)}
      fps={BENCHMARK_D_ACTING.fps}
      width={BENCHMARK_D_ACTING.width}
      height={BENCHMARK_D_ACTING.height}
      defaultProps={{ film: BENCHMARK_D_ACTING, captions: true }}
    />
    <Composition
      id="DemoClassroom10s"
      component={FilmStage}
      durationInFrames={totalFilmFrames(DEMO_CLASSROOM_10S)}
      fps={DEMO_CLASSROOM_10S.fps}
      width={DEMO_CLASSROOM_10S.width}
      height={DEMO_CLASSROOM_10S.height}
      defaultProps={{ film: DEMO_CLASSROOM_10S, captions: true }}
    />
  </>
);
