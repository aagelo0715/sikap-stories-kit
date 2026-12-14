// PHASE 13 · BENCHMARK D — CINEMATIC ACTING (DIALOGUE, EXPRESSIONS, CALM BREATHING/BLINKING, REACTION & CAMERA CUTS)
import type { FilmSpec } from "../engine/schema";
import { SCHEMA_VERSION } from "../engine/version";

export const BENCHMARK_D_ACTING: FilmSpec = {
  schemaVersion: SCHEMA_VERSION,
  filmId: "benchmark_d_acting",
  title: "Benchmark D: Cinematic Acting & Multi-Shot Coverage",
  fps: 30,
  width: 1080,
  height: 1920,
  dScale: 0.5,
  qualityProfile: "rtx2050_4gb",
  captions: true,
  shots: [
    {
      shotId: "bench_d_01_elena_speaks",
      title: "Ma'am Elena speaks warmly to Mateo",
      durationFrames: 90,
      environment: "filipino_classroom",
      lighting: "classroom_afternoon",
      qualityProfile: "rtx2050_4gb",
      seed: 4001,
      characters: [
        { characterId: "teacher_elena", wardrobeId: "teacher_blouse_teal", startPos: [-0.65, 0, -1.75], startTurn: 0.28, gazeTarget: [0.35, 1.2, 0.14] },
        { characterId: "mateo", wardrobeId: "school_uniform_polo", startPos: [0.35, 0, 0.14], startTurn: Math.PI, startSeatAnchor: "classroom.hero_chair.seat" },
      ],
      wardrobe: { teacher_elena: "teacher_blouse_teal", mateo: "school_uniform_polo" },
      props: [],
      actions: [
        { id: "elena_nod", characterId: "teacher_elena", type: "nod", fromFrame: 56, toFrame: 78 },
      ],
      expressions: [
        { characterId: "teacher_elena", fromFrame: 0, preset: "warm_smile" },
        { characterId: "teacher_elena", fromFrame: 52, preset: "proud", transitionFrames: 8 },
      ],
      dialogue: [
        {
          characterId: "teacher_elena",
          voiceId: "ph_teacher_elena",
          words: [
            { t: "Class,", f0: 8, f1: 18 },
            { t: "open", f0: 20, f1: 30 },
            { t: "your", f0: 30, f1: 38 },
            { t: "science", f0: 38, f1: 52 },
            { t: "notebooks!", f0: 52, f1: 74 },
          ],
        },
      ],
      camera: {
        preset: "closeup",
        subjectId: "teacher_elena",
        fromPos: [0.48, 1.44, -0.42],
        toPos: [0.22, 1.42, -0.66],
        fromTarget: [-0.65, 1.28, -1.75],
        toTarget: [-0.65, 1.26, -1.75],
        fov: 46,
        fovEnd: 42,
        avoidCollisions: true,
        captionSafe: true,
      },
      vfx: [],
      audioMarkers: [{ frame: 0, event: "room_tone_start", sfxQuery: "ambience classroom", db: -24, source: "manual" }],
      dependencies: {
        assets: ["ph_narra_student_desk", "ph_classroom_chair", "chalkboard_green", "polyhaven_kloppenheim_06"],
        materials: ["weathered_narra_wood", "slate_chalkboard"],
        animations: ["idle_calm", "nod"],
        characters: ["teacher_elena", "mateo"],
      },
    },
    {
      shotId: "bench_d_02_mateo_reacts",
      title: "Mateo reacts with surprise then grin",
      durationFrames: 90,
      environment: "filipino_classroom",
      lighting: "classroom_afternoon",
      qualityProfile: "rtx2050_4gb",
      seed: 4002,
      characters: [
        { characterId: "teacher_elena", wardrobeId: "teacher_blouse_teal", startPos: [-0.65, 0, -1.75], startTurn: 0.28 },
        { characterId: "mateo", wardrobeId: "school_uniform_polo", startPos: [0.35, 0, 0.14], startTurn: Math.PI, startSeatAnchor: "classroom.hero_chair.seat", gazeTarget: [-0.65, 1.4, -1.75] },
      ],
      wardrobe: { teacher_elena: "teacher_blouse_teal", mateo: "school_uniform_polo" },
      props: [],
      actions: [
        { id: "mateo_wave", characterId: "mateo", type: "wave", fromFrame: 38, toFrame: 76, hand: "R" },
      ],
      expressions: [
        { characterId: "mateo", fromFrame: 0, preset: "surprised" },
        { characterId: "mateo", fromFrame: 32, preset: "grin", transitionFrames: 8 },
      ],
      dialogue: [
        {
          characterId: "mateo",
          voiceId: "ph_boy_mateo",
          words: [
            { t: "Ready,", f0: 26, f1: 42 },
            { t: "Ma'am", f0: 44, f1: 58 },
            { t: "Elena!", f0: 58, f1: 78 },
          ],
        },
      ],
      camera: {
        preset: "reaction",
        subjectId: "mateo",
        fromPos: [1.35, 1.24, -0.95],
        toPos: [1.18, 1.22, -0.78],
        fromTarget: [0.35, 1.06, 0.12],
        toTarget: [0.35, 1.06, 0.12],
        fov: 46,
        fovEnd: 42,
        avoidCollisions: true,
        captionSafe: true,
      },
      vfx: [
        { id: "glow_1", type: "emotional_glow", enabled: true, fromFrame: 36, toFrame: 78, targetCharacterId: "mateo", color: "#FFE27A", intensity: 0.65 },
      ],
      audioMarkers: [{ frame: 36, event: "whoosh_gesture", sfxQuery: "whoosh soft", db: -14, source: "manual" }],
      dependencies: {
        assets: ["ph_narra_student_desk", "ph_classroom_chair", "polyhaven_kloppenheim_06"],
        materials: ["weathered_narra_wood"],
        animations: ["idle_calm", "wave"],
        characters: ["teacher_elena", "mateo"],
      },
    },
  ],
};
