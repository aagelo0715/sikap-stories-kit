// PHASE 13 · BENCHMARK B — CHARACTER INTERACTION (WALK -> SIT -> PICK UP NOTEBOOK -> OPEN -> PLACE BACK)
// Exercises grounded walk, seat anchor alignment, 7-stage interaction state machine, and bound prop transform.
import type { FilmSpec } from "../engine/schema";
import { SCHEMA_VERSION } from "../engine/version";
import { CLASSROOM_DIM } from "../engine/environment/filipino_classroom";

export const BENCHMARK_B_DESK_NOTEBOOK: FilmSpec = {
  schemaVersion: SCHEMA_VERSION,
  filmId: "benchmark_b_desk_notebook",
  title: "Benchmark B: Walk, Sit & Notebook Interaction",
  fps: 30,
  width: 1080,
  height: 1920,
  dScale: 0.5,
  qualityProfile: "rtx2050_4gb",
  captions: false,
  shots: [
    {
      shotId: "bench_b_01_walk_sit_notebook",
      title: "Mateo walks to desk, sits, opens notebook, places it back",
      durationFrames: 180,
      environment: "filipino_classroom",
      lighting: "classroom_afternoon",
      lightingOverrides: { sunShafts: true },
      qualityProfile: "rtx2050_4gb",
      seed: 2002,
      characters: [
        { characterId: "mateo", wardrobeId: "school_uniform_polo", startPos: [-0.95, 0, 1.35], startTurn: 1.55 },
      ],
      wardrobe: { mateo: "school_uniform_polo" },
      props: [
        {
          id: "mateo_notebook",
          assetId: "composition_notebook",
          pos: [CLASSROOM_DIM.heroDeskPos[0] + 0.04, CLASSROOM_DIM.heroDeskTopY, CLASSROOM_DIM.heroDeskPos[2] + 0.06],
          restAnchorId: "classroom.hero_desk.notebook_spot",
          tint: "#28589C",
        },
      ],
      actions: [
        { id: "walk_to_chair", characterId: "mateo", type: "walk", fromFrame: 4, toFrame: 46, anchorId: "classroom.hero_chair.seat", targetTurn: Math.PI },
        { id: "sit_down", characterId: "mateo", type: "sit", fromFrame: 48, toFrame: 66, anchorId: "classroom.hero_chair.seat" },
        {
          id: "pickup_open_notebook",
          characterId: "mateo",
          type: "open_book",
          propId: "mateo_notebook",
          hand: "both",
          fromFrame: 76,
          toFrame: 162,
          targetPos: [CLASSROOM_DIM.heroDeskPos[0] + 0.02, CLASSROOM_DIM.heroDeskTopY + 0.22, CLASSROOM_DIM.heroDeskPos[2] + 0.24],
          weight: 0.1,
        },
      ],
      expressions: [
        { characterId: "mateo", fromFrame: 0, preset: "neutral" },
        { characterId: "mateo", fromFrame: 86, preset: "focused", transitionFrames: 8 },
        { characterId: "mateo", fromFrame: 126, preset: "warm_smile", transitionFrames: 8 },
      ],
      camera: {
        preset: "medium",
        subjectId: "mateo",
        fromPos: [1.65, 1.38, 1.85],
        toPos: [1.22, 1.24, 1.15],
        fromTarget: [-0.15, 0.92, 0.35],
        toTarget: [0.35, 0.88, -0.35],
        fov: 54,
        fovEnd: 46,
        avoidCollisions: true,
        captionSafe: true,
      },
      vfx: [],
      audioMarkers: [
        { frame: 0, event: "room_tone_start", sfxQuery: "ambience classroom", db: -24, source: "manual" },
      ],
      dependencies: {
        assets: ["ph_narra_student_desk", "ph_classroom_chair", "composition_notebook", "polyhaven_kloppenheim_06"],
        materials: ["weathered_narra_wood", "notebook_paper_card"],
        animations: ["walk", "sit", "open_book"],
        characters: ["mateo"],
      },
    },
  ],
};
