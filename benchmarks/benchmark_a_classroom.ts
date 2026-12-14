// PHASE 13 · BENCHMARK A — ENVIRONMENT REALISM (FILIPINO CLASSROOM)
// Tests textured narra desks, chalkboard, capiz/jalousie windows, posters, ceiling fan, afternoon sunlight shafts & natural shadows.
import type { FilmSpec } from "../engine/schema";
import { SCHEMA_VERSION } from "../engine/version";
import { CLASSROOM_DIM } from "../engine/environment/filipino_classroom";

export const BENCHMARK_A_CLASSROOM: FilmSpec = {
  schemaVersion: SCHEMA_VERSION,
  filmId: "benchmark_a_classroom",
  title: "Benchmark A: Filipino Classroom Realism",
  fps: 30,
  width: 1080,
  height: 1920,
  dScale: 0.5,
  qualityProfile: "rtx2050_4gb",
  captions: false,
  shots: [
    {
      shotId: "bench_a_01_afternoon_pan",
      title: "Afternoon sunlight across Filipino classroom",
      durationFrames: 90,
      environment: "filipino_classroom",
      lighting: "classroom_afternoon",
      lightingOverrides: { sunShafts: true, exposure: 1.02 },
      qualityProfile: "rtx2050_4gb",
      seed: 1001,
      characters: [
        { characterId: "teacher_elena", wardrobeId: "teacher_blouse_teal", startPos: [-0.85, 0, -2.05], startTurn: 0.18 },
      ],
      wardrobe: { teacher_elena: "teacher_blouse_teal" },
      props: [
        { id: "desk_notebook", assetId: "composition_notebook", pos: [CLASSROOM_DIM.heroDeskPos[0] + 0.04, CLASSROOM_DIM.heroDeskTopY, CLASSROOM_DIM.heroDeskPos[2] + 0.06], restAnchorId: "classroom.hero_desk.notebook_spot" },
      ],
      actions: [
        { id: "elena_point", characterId: "teacher_elena", type: "point", fromFrame: 24, toFrame: 62, hand: "R" },
      ],
      expressions: [
        { characterId: "teacher_elena", fromFrame: 0, preset: "warm_smile" },
      ],
      camera: {
        preset: "establishing",
        subjectId: "teacher_elena",
        fromPos: [2.15, 1.65, 2.35],
        toPos: [1.35, 1.52, 1.65],
        fromTarget: [-0.45, 1.15, -1.55],
        toTarget: [-0.15, 1.08, -1.25],
        fov: 62,
        fovEnd: 56,
        avoidCollisions: true,
        captionSafe: true,
      },
      vfx: [
        { id: "dust_1", type: "dust_motes", enabled: true, fromFrame: 0, toFrame: 89, intensity: 0.85, seed: 11 },
      ],
      audioMarkers: [
        { frame: 0, event: "room_tone_start", sfxQuery: "ambience classroom", db: -24, source: "manual" },
      ],
      dependencies: {
        assets: ["ph_narra_student_desk", "ph_classroom_chair", "ph_teacher_desk", "chalkboard_green", "composition_notebook", "polyhaven_kloppenheim_06"],
        materials: ["weathered_narra_wood", "slate_chalkboard"],
        animations: ["idle_calm", "point"],
        characters: ["teacher_elena"],
      },
    },
  ],
};
