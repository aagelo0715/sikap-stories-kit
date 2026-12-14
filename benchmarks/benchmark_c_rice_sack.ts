// PHASE 13 · BENCHMARK C — COMPLEX OBJECT HANDLING (TWO-HANDED RICE SACK LIFT, HEAVY CARRY, PLACE & RELEASE)
// Tests two-handed grip attachment, hip squat, counterbalance lean, weighted stride, and zero floating prop.
import type { FilmSpec } from "../engine/schema";
import { SCHEMA_VERSION } from "../engine/version";

export const BENCHMARK_C_RICE_SACK: FilmSpec = {
  schemaVersion: SCHEMA_VERSION,
  filmId: "benchmark_c_rice_sack",
  title: "Benchmark C: Two-Handed Rice Sack Lift & Carry",
  fps: 30,
  width: 1080,
  height: 1920,
  dScale: 0.5,
  qualityProfile: "rtx2050_4gb",
  captions: false,
  shots: [
    {
      shotId: "bench_c_01_sack_carry",
      title: "Kuya Danilo lifts 25kg rice sack, carries across room, sets down and releases",
      durationFrames: 180,
      environment: "filipino_classroom",
      lighting: "classroom_morning",
      lightingOverrides: { sunShafts: true },
      qualityProfile: "rtx2050_4gb",
      seed: 3003,
      characters: [
        { characterId: "kuya_danilo", wardrobeId: "work_shirt_brick", startPos: [-1.05, 0, 1.55], startTurn: Math.PI / 2 },
      ],
      wardrobe: { kuya_danilo: "work_shirt_brick" },
      props: [
        { id: "bigas_sack", assetId: "rice_sack_25kg", pos: [-0.88, 0, 1.55] },
      ],
      actions: [
        {
          id: "lift_sack",
          characterId: "kuya_danilo",
          type: "lift",
          propId: "bigas_sack",
          hand: "both",
          fromFrame: 12,
          toFrame: 158,
          weight: 0.88,
        },
        {
          id: "carry_sack",
          characterId: "kuya_danilo",
          type: "carry",
          propId: "bigas_sack",
          fromFrame: 42,
          toFrame: 124,
          targetPos: [0.95, 0, 1.55],
          targetTurn: Math.PI / 2,
          weight: 0.88,
        },
        {
          id: "place_sack",
          characterId: "kuya_danilo",
          type: "place_prop",
          propId: "bigas_sack",
          hand: "both",
          fromFrame: 124,
          toFrame: 158,
          targetPos: [1.22, 0, 1.55],
          weight: 0.88,
        },
      ],
      expressions: [
        { characterId: "kuya_danilo", fromFrame: 0, preset: "focused" },
        { characterId: "kuya_danilo", fromFrame: 22, preset: "determined", transitionFrames: 6 },
        { characterId: "kuya_danilo", fromFrame: 148, preset: "proud", transitionFrames: 8 },
      ],
      camera: {
        preset: "tracking",
        subjectId: "kuya_danilo",
        fromPos: [-0.55, 1.25, 3.45],
        toPos: [1.15, 1.22, 3.35],
        fromTarget: [-0.85, 0.82, 1.55],
        toTarget: [0.95, 0.78, 1.55],
        fov: 54,
        fovEnd: 50,
        avoidCollisions: true,
        captionSafe: true,
      },
      vfx: [],
      audioMarkers: [
        { frame: 0, event: "room_tone_start", sfxQuery: "ambience classroom", db: -24, source: "manual" },
      ],
      dependencies: {
        assets: ["rice_sack_25kg", "ph_narra_student_desk", "polyhaven_spruit_sunrise"],
        materials: ["woven_burlap_sako", "weathered_narra_wood"],
        animations: ["lift", "carry", "place_prop"],
        characters: ["kuya_danilo"],
      },
    },
  ],
};
