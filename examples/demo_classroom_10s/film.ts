// 10-SECOND DEMO SCENE — "Afternoon Science Quiz" (300 frames @ 30 fps = 10.0 s, 1080x1920)
// Showcases the upgraded v4.0 Unified Real-Time Film Engine:
//   - Realistic Filipino classroom (narra desks, chalkboard, capiz/jalousie windows, posters, 17 living elements)
//   - Persistent cartoon cast (Mateo & Ma'am Elena) with dynamic face shading & calm posture
//   - Grounded walk -> chair seat anchor -> 7-stage notebook pickup/open/place interaction (zero floating props)
//   - Real-time afternoon lighting with window slat shadows & depth-aware volumetric sunlight shafts
//   - Multi-shot cinematic camera presets (establishing -> medium -> reaction) with Rule 13 & caption-safe framing
//   - Deterministic opt-in VFX (dust motes, subtle warm glow) + semantic audio cue extraction + captions
import type { FilmSpec } from "../../engine/schema";
import { SCHEMA_VERSION } from "../../engine/version";
import { CLASSROOM_DIM } from "../../engine/environment/filipino_classroom";

export const DEMO_CLASSROOM_10S: FilmSpec = {
  schemaVersion: SCHEMA_VERSION,
  filmId: "demo_classroom_10s",
  title: "Afternoon Science Quiz — v4.0 Unified Film Engine Demo (10s)",
  fps: 30,
  width: 1080,
  height: 1920,
  dScale: 0.5,
  qualityProfile: "rtx2050_4gb",
  captions: true,
  shots: [
    {
      shotId: "shot_01_afternoon_walk_sit",
      title: "Afternoon sunlight in Filipino classroom; Mateo walks to desk and sits",
      durationFrames: 100,
      environment: "filipino_classroom",
      lighting: "classroom_afternoon",
      lightingOverrides: { sunShafts: true, exposure: 1.02 },
      qualityProfile: "rtx2050_4gb",
      seed: 4101,
      characters: [
        {
          characterId: "mateo",
          wardrobeId: "school_uniform_polo",
          startPos: [-0.95, 0, 1.38],
          startTurn: 1.55,
          gazeTarget: [CLASSROOM_DIM.heroDeskPos[0], 0.85, CLASSROOM_DIM.heroDeskPos[2]],
        },
        {
          characterId: "teacher_elena",
          wardrobeId: "teacher_blouse_teal",
          startPos: [-0.72, 0, -2.02],
          startTurn: 0.25,
          gazeTarget: [0.35, 1.0, 0.14],
        },
      ],
      wardrobe: {
        mateo: "school_uniform_polo",
        teacher_elena: "teacher_blouse_teal",
      },
      props: [
        {
          id: "science_notebook",
          assetId: "composition_notebook",
          pos: [CLASSROOM_DIM.heroDeskPos[0] + 0.04, CLASSROOM_DIM.heroDeskTopY, CLASSROOM_DIM.heroDeskPos[2] + 0.06],
          restAnchorId: "classroom.hero_desk.notebook_spot",
          tint: "#28589C",
        },
      ],
      actions: [
        {
          id: "mateo_walk",
          characterId: "mateo",
          type: "walk",
          fromFrame: 4,
          toFrame: 56,
          anchorId: "classroom.hero_chair.seat",
          targetTurn: Math.PI,
        },
        {
          id: "mateo_sit",
          characterId: "mateo",
          type: "sit",
          fromFrame: 58,
          toFrame: 80,
          anchorId: "classroom.hero_chair.seat",
        },
        {
          id: "elena_point_board",
          characterId: "teacher_elena",
          type: "point",
          fromFrame: 22,
          toFrame: 66,
          hand: "R",
        },
      ],
      expressions: [
        { characterId: "mateo", fromFrame: 0, preset: "neutral" },
        { characterId: "mateo", fromFrame: 74, preset: "warm_smile", transitionFrames: 8 },
        { characterId: "teacher_elena", fromFrame: 0, preset: "warm_smile" },
      ],
      dialogue: [
        {
          characterId: "teacher_elena",
          voiceId: "ph_teacher_elena",
          words: [
            { t: "Class,", f0: 14, f1: 24 },
            { t: "take", f0: 26, f1: 35 },
            { t: "your", f0: 35, f1: 43 },
            { t: "seats", f0: 43, f1: 56 },
            { t: "for", f0: 58, f1: 66 },
            { t: "Science!", f0: 66, f1: 86 },
          ],
        },
      ],
      camera: {
        preset: "establishing",
        subjectId: "mateo",
        secondarySubjectId: "teacher_elena",
        fromPos: [2.05, 1.58, 2.38],
        toPos: [1.38, 1.44, 1.62],
        fromTarget: [-0.25, 1.05, -0.45],
        toTarget: [0.18, 1.00, -0.35],
        fov: 62,
        fovEnd: 54,
        avoidCollisions: true,
        captionSafe: true,
      },
      vfx: [
        { id: "vfx_dust_s1", type: "dust_motes", enabled: true, fromFrame: 0, toFrame: 99, intensity: 0.85, seed: 101 },
      ],
      audioMarkers: [
        { frame: 0, event: "room_tone_start", sfxQuery: "ambience classroom", db: -24, source: "manual" },
      ],
      dependencies: {
        assets: ["ph_narra_student_desk", "ph_classroom_chair", "ph_teacher_desk", "chalkboard_green", "composition_notebook", "polyhaven_kloppenheim_06"],
        materials: ["weathered_narra_wood", "slate_chalkboard", "notebook_paper_card"],
        animations: ["walk", "sit", "point"],
        characters: ["mateo", "teacher_elena"],
      },
    },
    {
      shotId: "shot_02_notebook_pickup",
      title: "Mateo picks up, opens, reads, and places back his Science notebook",
      durationFrames: 110,
      environment: "filipino_classroom",
      lighting: "classroom_afternoon",
      lightingOverrides: { sunShafts: true, exposure: 1.02 },
      qualityProfile: "rtx2050_4gb",
      seed: 4102,
      characters: [
        {
          characterId: "mateo",
          wardrobeId: "school_uniform_polo",
          startPos: [CLASSROOM_DIM.heroChairPos[0], 0, CLASSROOM_DIM.heroChairPos[2]],
          startTurn: Math.PI,
          startSeatAnchor: "classroom.hero_chair.seat",
          gazeTarget: [CLASSROOM_DIM.heroDeskPos[0], 0.92, CLASSROOM_DIM.heroDeskPos[2]],
        },
        {
          characterId: "teacher_elena",
          wardrobeId: "teacher_blouse_teal",
          startPos: [-0.72, 0, -2.02],
          startTurn: 0.25,
        },
      ],
      wardrobe: {
        mateo: "school_uniform_polo",
        teacher_elena: "teacher_blouse_teal",
      },
      props: [
        {
          id: "science_notebook",
          assetId: "composition_notebook",
          pos: [CLASSROOM_DIM.heroDeskPos[0] + 0.04, CLASSROOM_DIM.heroDeskTopY, CLASSROOM_DIM.heroDeskPos[2] + 0.06],
          restAnchorId: "classroom.hero_desk.notebook_spot",
          tint: "#28589C",
        },
      ],
      actions: [
        {
          id: "mateo_open_nb",
          characterId: "mateo",
          type: "open_book",
          propId: "science_notebook",
          hand: "both",
          fromFrame: 12,
          toFrame: 96,
          targetPos: [CLASSROOM_DIM.heroDeskPos[0] + 0.02, CLASSROOM_DIM.heroDeskTopY + 0.22, CLASSROOM_DIM.heroDeskPos[2] + 0.24],
          weight: 0.1,
        },
      ],
      expressions: [
        { characterId: "mateo", fromFrame: 0, preset: "focused" },
        { characterId: "mateo", fromFrame: 46, preset: "grin", transitionFrames: 8 },
        { characterId: "teacher_elena", fromFrame: 0, preset: "warm_smile" },
      ],
      dialogue: [
        {
          characterId: "mateo",
          voiceId: "ph_boy_mateo",
          words: [
            { t: "Ready", f0: 36, f1: 48 },
            { t: "for", f0: 48, f1: 55 },
            { t: "the", f0: 55, f1: 62 },
            { t: "Science", f0: 62, f1: 76 },
            { t: "Quiz!", f0: 76, f1: 92 },
          ],
        },
      ],
      camera: {
        preset: "medium",
        subjectId: "mateo",
        fromPos: [1.46, 1.32, -1.28],
        toPos: [1.18, 1.24, -1.04],
        fromTarget: [0.35, 0.96, -0.05],
        toTarget: [0.35, 0.94, -0.10],
        fov: 50,
        fovEnd: 44,
        avoidCollisions: true,
        captionSafe: true,
      },
      vfx: [
        { id: "vfx_dust_s2", type: "dust_motes", enabled: true, fromFrame: 0, toFrame: 109, intensity: 0.65, seed: 102 },
      ],
      audioMarkers: [],
      dependencies: {
        assets: ["ph_narra_student_desk", "ph_classroom_chair", "composition_notebook", "polyhaven_kloppenheim_06"],
        materials: ["weathered_narra_wood", "notebook_paper_card"],
        animations: ["open_book"],
        characters: ["mateo", "teacher_elena"],
        temporalParentShotId: "shot_01_afternoon_walk_sit",
      },
    },
    {
      shotId: "shot_03_elena_proud_reaction",
      title: "Ma'am Elena reacts warmly by the chalkboard",
      durationFrames: 90,
      environment: "filipino_classroom",
      lighting: "classroom_afternoon",
      lightingOverrides: { sunShafts: true, exposure: 1.03 },
      qualityProfile: "rtx2050_4gb",
      seed: 4103,
      characters: [
        {
          characterId: "teacher_elena",
          wardrobeId: "teacher_blouse_teal",
          startPos: [-0.72, 0, -2.02],
          startTurn: 0.25,
          gazeTarget: [0.35, 1.05, 0.14],
        },
        {
          characterId: "mateo",
          wardrobeId: "school_uniform_polo",
          startPos: [CLASSROOM_DIM.heroChairPos[0], 0, CLASSROOM_DIM.heroChairPos[2]],
          startTurn: Math.PI,
          startSeatAnchor: "classroom.hero_chair.seat",
        },
      ],
      wardrobe: {
        mateo: "school_uniform_polo",
        teacher_elena: "teacher_blouse_teal",
      },
      props: [
        {
          id: "science_notebook",
          assetId: "composition_notebook",
          pos: [CLASSROOM_DIM.heroDeskPos[0] + 0.04, CLASSROOM_DIM.heroDeskTopY, CLASSROOM_DIM.heroDeskPos[2] + 0.06],
          restAnchorId: "classroom.hero_desk.notebook_spot",
          tint: "#28589C",
        },
      ],
      actions: [
        { id: "elena_nod", characterId: "teacher_elena", type: "nod", fromFrame: 12, toFrame: 34 },
        { id: "elena_wave", characterId: "teacher_elena", type: "wave", fromFrame: 36, toFrame: 76, hand: "R" },
      ],
      expressions: [
        { characterId: "teacher_elena", fromFrame: 0, preset: "warm_smile" },
        { characterId: "teacher_elena", fromFrame: 16, preset: "proud", transitionFrames: 8 },
        { characterId: "teacher_elena", fromFrame: 44, preset: "grin", transitionFrames: 8 },
      ],
      dialogue: [
        {
          characterId: "teacher_elena",
          voiceId: "ph_teacher_elena",
          words: [
            { t: "Very", f0: 14, f1: 26 },
            { t: "good,", f0: 26, f1: 42 },
            { t: "Mateo!", f0: 44, f1: 72 },
          ],
        },
      ],
      camera: {
        preset: "reaction",
        subjectId: "teacher_elena",
        fromPos: [0.42, 1.44, -0.58],
        toPos: [0.16, 1.42, -0.76],
        fromTarget: [-0.72, 1.24, -2.02],
        toTarget: [-0.72, 1.22, -2.02],
        fov: 48,
        fovEnd: 42,
        avoidCollisions: true,
        captionSafe: true,
      },
      vfx: [
        { id: "vfx_dust_s3", type: "dust_motes", enabled: true, fromFrame: 0, toFrame: 89, intensity: 0.65, seed: 103 },
      ],
      audioMarkers: [
        { frame: 36, event: "whoosh_gesture", sfxQuery: "whoosh soft", db: -14, source: "manual" },
      ],
      dependencies: {
        assets: ["ph_narra_student_desk", "ph_classroom_chair", "ph_teacher_desk", "chalkboard_green", "composition_notebook", "polyhaven_kloppenheim_06"],
        materials: ["weathered_narra_wood", "slate_chalkboard"],
        animations: ["nod", "wave"],
        characters: ["teacher_elena", "mateo"],
      },
    },
  ],
};
