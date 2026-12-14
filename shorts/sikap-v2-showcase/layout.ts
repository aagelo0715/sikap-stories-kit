// sikap-v2-showcase · LAYOUT: single numeric source of truth (no three.js, no DOM) shared by scenes & checkers.
// Units: world metres. Characters work in D (head width): 1 D = D_SCALE m = 0.5 m.
import wordsData from "./words_en.json";
import { composeFlyingShots, flyCraneDrop, flyDollyZoom, flyHeroLowAngle, flyOrbitSweep } from "../../kit/camera_moves";
import type { AnimeModeCue } from "../../kit/anime_mode";
import type { CamFrame, V3 } from "../../checkers/camera_check";
import type { Word } from "../../kit/character/motion";

export const FPS = 30;
export const FRAMES = 1920; // 64.00 s (voice ends at 63.80 s -> crisp 0.20 s dead cut!)
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const D_SCALE = 0.5;
export const m2D = (m: number) => m / D_SCALE;

export interface TimedWord { w: string; a: number; b: number }
export const RAW_WORDS: TimedWord[] = wordsData as TimedWord[];

/** All word-by-word captions grouped into short 1-3 word centered cards for kit/Captions.tsx. */
export const CAPTION_LINES: Word[][] = (() => {
  const lines: Word[][] = [];
  let cur: Word[] = [];
  for (const item of RAW_WORDS) {
    const f0 = Math.round(item.a * FPS);
    const f1 = Math.max(f0 + 2, Math.round(item.b * FPS));
    cur.push({ t: item.w, f0, f1 });
    const endsSentence = /[.!?,]$/.test(item.w);
    const singlePunch = /^(Boom,|Wait,|PC\.|half!|LOCKED)$/i.test(item.w);
    if (singlePunch || endsSentence || cur.length >= 2) {
      lines.push(cur);
      cur = [];
    }
  }
  if (cur.length) lines.push(cur);
  return lines;
})();

/** Helper: look up the exact frame of a word occurrence in words_en.json (never hardcode timestamps!). */
export function wordFrame(needle: string, occurrence = 0): number {
  const target = needle.toLowerCase().replace(/[^a-z0-9]/g, "");
  let seen = 0;
  for (const w of RAW_WORDS) {
    const clean = w.w.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (clean === target) {
      if (seen === occurrence) return Math.round(w.a * FPS);
      seen++;
    }
  }
  return 0;
}

// ---------- Exact Beat Frames Derived Directly from Voiceover Word Clock ----------
export const BEATS = {
  // Beat 1 (0–8.1 s): Sunlit Summer Meadow
  meadowStart: 0,
  turnStart: wordFrame("Matte"),
  snapStart: wordFrame("Watch"),
  snapHit: wordFrame("fingers"),
  // Beat 2 (8.1–16.6 s): Snap into Sunlit 3D Timber Workshop
  cabinSnap: wordFrame("Boom"),           // ~f243 (8.10 s)
  walkToChest: wordFrame("No"),           // ~f402 (13.40 s)
  // Beat 3 (16.6–25.8 s): Open Chest -> Brass Lantern Grip -> Chair Clearance
  chestOpen: wordFrame("flips"),          // ~f510
  lanternGrip: wordFrame("locks"),        // ~f606
  sitCheck: wordFrame("chairs"),          // ~f735
  // Beat 4 (25.8–40.3 s): Two-Hand Axe -> "Wait, what are you doing?" -> Anime Mode -> Slice OLD KIT v1.0!
  reachAxe: wordFrame("Hold"),            // ~f774
  axeGrip: wordFrame("twohanded"),        // ~f850
  waitQuestion: wordFrame("Wait", 0),     // ~f924
  animeStart: wordFrame("Full"),          // ~f963
  swingImpact: wordFrame("slices"),       // ~f1142
  animeEnd: wordFrame("Now") - 2,         // ~f1208
  // Beat 5 (40.3–62.3 s): Rapid Flying-Camera Showcase Montage
  montageStart: wordFrame("Now"),         // ~f1210
  montageGrip: wordFrame("Real"),         // ~f1293
  montageRoom: wordFrame("Livedin"),      // ~f1386
  montageSun: wordFrame("Golden"),        // ~f1484
  montageCam: wordFrame("Flying"),        // ~f1593
  montageAnime: wordFrame("Anime", 1),    // ~f1674
  montageLock: wordFrame("Approve"),      // ~f1750
  // Beat 6 (62.3–64.0 s): Tagline & Hard Cut
  taglineStart: wordFrame("All"),         // ~f1869
};

// ---------- Exact World Coordinates (Metres) Shared by Scene & Automated Checkers ----------
export const WORKSHOP_DIM = {
  width: 6.8,
  height: 3.4,
  depth: 7.2,
  halfW: 3.4,
  halfD: 3.6,
  /** Heavy iron-banded timber chest in center-left foreground (angled cleanly toward Kael & camera, clear of axe stance!) */
  chestPos: [-0.62, 0, 0.06] as V3,
  chestSize: [0.78, 0.44, 0.48] as V3,
  /** Solid timber workbench on right side */
  workbenchPos: [1.35, 0, -0.65] as V3,
  workbenchSize: [1.36, 0.78, 0.62] as V3,
  /** Wooden workshop chair/stool tucked cleanly beside workbench (angled 33° toward front-left camera for ±55° yaw cap!) */
  chairPos: [1.15, 0, 0.16] as V3,
  chairRotY: -0.58,
  chairSeatY: 0.44,
  chairBackBox: { center: [1.30, 0.64, 0.38] as V3, size: [0.40, 0.38, 0.12] as V3 },
  deskBox: { center: [1.35, 0.39, -0.65] as V3, size: [1.36, 0.78, 0.62] as V3 },
  /** Hanging split-able "OLD KIT v1.0" wooden sign DIRECTLY IN FRONT of Kael's forward +z axe swing arc! */
  oldSignPos: [0.22, 1.06, 0.56] as V3,
  /** "SHOT LOCKED" wall switchboard on right-back wall */
  lockBoardPos: [2.25, 1.48, -2.15] as V3,
};

export const HERO_MARKS = {
  meadowStart: [0.0, 0, -0.78] as V3,
  meadowEnd: [0.0, 0, -0.05] as V3,
  cabinCenter: [0.44, 0, -0.34] as V3,
  byChest: [0.02, 0, -0.14] as V3,
  byChair: [1.15, 0, 0.12] as V3,
  axeStage: [0.02, 0, -0.14] as V3,
  lockStage: [1.75, 0, -1.35] as V3,
  finalHero: [0.0, 0, 0.35] as V3,
};

// ---------- Anime Mode Climax Cue (Beat 4 + Mini Montage Pop in Beat 5) ----------
export const ANIME_CLIMAX_CUE: AnimeModeCue = {
  enabled: true,
  fromFrame: BEATS.animeStart,
  toFrame: BEATS.animeEnd,
  impactFrame: BEATS.swingImpact,
  flashFrames: 3,
  intensity: 1.0,
  accentColor: "#FFE066",
  rimColor: "#FF5E36",
};

export const ANIME_MINI_CUE: AnimeModeCue = {
  enabled: true,
  fromFrame: BEATS.montageAnime + 6,
  toFrame: BEATS.montageAnime + 40,
  impactFrame: BEATS.montageAnime + 18,
  flashFrames: 2,
  intensity: 0.85,
  accentColor: "#FFE066",
  rimColor: "#FF6A3D",
};

// ---------- Flying 3D Camera Path (Passes Rule 13: maxTurnDeg <= 2 outside cuts & sweeps!) ----------
export const CAMERA_PLAN = composeFlyingShots([
  // Beat 1A: Meadow establish -> medium push (frames BOTH Kael and full "V2 ENGINE" signpost cleanly!)
  {
    id: "s01_meadow_establish",
    from: 0,
    to: Math.max(40, BEATS.turnStart - 1),
    evalFrame: flyCraneDrop({
      fromPos: [0.85, 1.52, 3.15],
      toPos: [0.58, 1.24, 2.38],
      fromTarget: [0.16, 0.98, -0.20],
      toTarget: [0.22, 1.00, -0.25],
      fovFrom: 82,
      fovTo: 76,
    }),
  },
  // Beat 1B: Matte sculpted hair & 3/4 turn showcase orbit (decisive cut from s01, stays strictly within ±55° yaw cap!)
  {
    id: "s02_meadow_turn",
    from: Math.max(41, BEATS.turnStart),
    to: BEATS.snapStart - 1,
    evalFrame: flyOrbitSweep({
      center: [0.0, 1.12, -0.05],
      radiusFrom: 1.55,
      radiusTo: 1.38,
      angleFromRad: -0.35,
      angleToRad: 0.34,
      heightFrom: 1.16,
      heightTo: 1.14,
      fovFrom: 74,
      fovTo: 70,
    }),
  },
  // Beat 2A: Finger snap close-up (decisive reverse angle cut, stays within ±55° yaw cap!)
  {
    id: "s03_meadow_snap",
    from: BEATS.snapStart,
    to: BEATS.cabinSnap - 1,
    evalFrame: flyDollyZoom({
      target: [0.16, 1.08, 0.08],
      startDir: [-0.46, 0.08, 0.88],
      distFrom: 1.55,
      distTo: 1.08,
      fovFrom: 76,
      fovTo: 70,
    }),
  },
  // Beat 2B: Boom! Overhead crane drop into sunlit 3D timber workshop (clearly showcases sealed left windows + glass!)
  {
    id: "s04_cabin_crane_reveal",
    from: BEATS.cabinSnap,
    to: BEATS.walkToChest - 1,
    evalFrame: flyCraneDrop({
      fromPos: [2.25, 2.38, 2.55],
      toPos: [1.35, 1.44, 2.05],
      fromTarget: [-0.55, 1.24, -0.55],
      toTarget: [-0.45, 1.18, -0.40],
      fovFrom: 86,
      fovTo: 76,
      arcSideM: 0.25,
    }),
  },
  // Beat 2C: Low floor shadow tracking glide as Kael walks diagonally toward open chest (stays within ±55° yaw cap!)
  {
    id: "s05_cabin_floor_shadows",
    from: BEATS.walkToChest,
    to: BEATS.chestOpen - 1,
    evalFrame: flyCraneDrop({
      fromPos: [-1.45, 0.94, 1.85],
      toPos: [-1.02, 1.02, 1.55],
      fromTarget: [0.12, 0.80, -0.20],
      toTarget: [-0.14, 0.86, -0.06],
      fovFrom: 78,
      fovTo: 74,
    }),
  },
  // Beat 3A: Chest flip & brass lantern grip socket showcase (decisive front-right cut: Kael reaches straight INTO chest!)
  {
    id: "s06_chest_lantern_grip",
    from: BEATS.chestOpen,
    to: BEATS.sitCheck - 1,
    evalFrame: flyOrbitSweep({
      center: [-0.14, 0.88, -0.02],
      radiusFrom: 2.18,
      radiusTo: 1.88,
      angleFromRad: -0.02,
      angleToRad: 0.24,
      heightFrom: 1.24,
      heightTo: 1.12,
      fovFrom: 80,
      fovTo: 74,
    }),
  },
  // Beat 3B: Seated chair clearance profile (angled cleanly toward Kael within ±55° yaw cap & showing feet on y=0!)
  {
    id: "s07_chair_clearance",
    from: BEATS.sitCheck,
    to: BEATS.reachAxe - 1,
    evalFrame: flyCraneDrop({
      fromPos: [0.16, 1.08, 1.56],
      toPos: [0.32, 1.04, 1.32],
      fromTarget: [1.08, 0.84, 0.08],
      toTarget: [1.10, 0.84, 0.06],
      fovFrom: 76,
      fovTo: 72,
    }),
  },
  // Beat 4A: Reach back for two-handed axe + "Wait, what are you doing?" (frames Kael + hanging OLD KIT v1.0 IN FRONT!)
  {
    id: "s08_axe_grab_question",
    from: BEATS.reachAxe,
    to: BEATS.animeStart - 1,
    evalFrame: flyHeroLowAngle({
      heroFeet: [0.10, 0, 0.12],
      heroHead: [0.10, 1.32, 0.12],
      yaw: -0.22,
      distFrom: 2.35,
      distTo: 1.88,
      fovFrom: 78,
      fovTo: 72,
      rollEnd: -1.5,
    }),
  },
  // Beat 4B: FULL ANIME MODE — decisive 40° reverse cut to heroic right-front 3/4 dolly-zoom showing Kael cleaving OLD KIT v1.0 IN FRONT!
  {
    id: "s09_anime_mode_climax",
    from: BEATS.animeStart,
    to: BEATS.montageStart - 1,
    evalFrame: flyDollyZoom({
      target: [0.12, 1.04, 0.22],
      startDir: [0.54, -0.09, 0.84],
      distFrom: 2.95,
      distTo: 2.36,
      fovFrom: 76,
      fovTo: 86,
      roll: [-1.0, -4.0],
    }),
  },
  // Beat 5A-1: Flying camera montage — sweep room & lived-in workshop (hands empty -> clean cut to lantern grip!)
  {
    id: "s10a_montage_fly_intro",
    from: BEATS.montageStart,
    to: BEATS.montageGrip - 1,
    evalFrame: flyCraneDrop({
      fromPos: [-1.85, 2.25, 2.35],
      toPos: [-0.85, 1.72, 2.15],
      fromTarget: [0.15, 1.02, -0.25],
      toTarget: [0.18, 1.02, -0.25],
      fovFrom: 84,
      fovTo: 78,
      arcSideM: 0.22,
    }),
  },
  // Beat 5A-2: Clean cut for Brass Lantern Grip recap (ZERO mid-shot prop pop-in!)
  {
    id: "s10b_montage_grip_cut",
    from: BEATS.montageGrip,
    to: BEATS.montageRoom - 1,
    evalFrame: flyOrbitSweep({
      center: [0.18, 0.96, -0.10],
      radiusFrom: 1.95,
      radiusTo: 1.65,
      angleFromRad: 0.35,
      angleToRad: -0.08,
      heightFrom: 1.18,
      heightTo: 1.12,
      fovFrom: 76,
      fovTo: 72,
    }),
  },
  // Beat 5A-3: Clean cut for Lived-in Room & Timber clutter recap (lantern cleanly absent on cut!)
  {
    id: "s10c_montage_room_cut",
    from: BEATS.montageRoom,
    to: BEATS.montageSun - 1,
    evalFrame: flyCraneDrop({
      fromPos: [1.85, 1.68, 1.95],
      toPos: [1.25, 1.36, 1.75],
      fromTarget: [-0.25, 1.08, -0.45],
      toTarget: [-0.15, 1.06, -0.35],
      fovFrom: 80,
      fovTo: 74,
    }),
  },
  // Beat 5B-1: Golden sunlight, window shadows & flying crane (hands empty -> clean cut to mini anime!)
  {
    id: "s11a_montage_sun_crane",
    from: BEATS.montageSun,
    to: BEATS.montageAnime - 1,
    evalFrame: flyOrbitSweep({
      center: [0.22, 1.10, -0.22],
      radiusFrom: 2.25,
      radiusTo: 1.75,
      angleFromRad: -0.68,
      angleToRad: 0.08,
      heightFrom: 1.85,
      heightTo: 1.24,
      fovFrom: 82,
      fovTo: 76,
    }),
  },
  // Beat 5B-2: Clean decisive reverse cut for Mini Anime Mode axe power pose (ZERO mid-shot axe pop-in!)
  {
    id: "s11b_montage_anime_cut",
    from: BEATS.montageAnime,
    to: BEATS.montageLock - 1,
    evalFrame: flyDollyZoom({
      target: [0.06, 1.08, -0.05],
      startDir: [0.64, -0.10, 0.76],
      distFrom: 2.35,
      distTo: 1.78,
      fovFrom: 76,
      fovTo: 82,
      roll: [-0.5, -3.0],
    }),
  },
  // Beat 5C: Shot-locking switchboard & dead-center captions (decisive cut across workshop to switchboard!)
  {
    id: "s12_montage_shot_lock",
    from: BEATS.montageLock,
    to: BEATS.taglineStart - 1,
    evalFrame: flyDollyZoom({
      target: [2.05, 1.32, -1.85],
      startDir: [-0.72, 0.10, 0.68],
      distFrom: 2.05,
      distTo: 1.48,
      fovFrom: 76,
      fovTo: 72,
    }),
  },
  // Beat 6: Clean hero pose + "All rendered right on your own PC."
  {
    id: "s13_tagline_hero",
    from: BEATS.taglineStart,
    to: FRAMES - 1,
    evalFrame: flyHeroLowAngle({
      heroFeet: HERO_MARKS.finalHero,
      heroHead: [HERO_MARKS.finalHero[0], 1.44, HERO_MARKS.finalHero[2]],
      yaw: 0.08,
      distFrom: 1.95,
      distTo: 1.65,
      fovFrom: 78,
      fovTo: 74,
      rollEnd: 0,
    }),
  },
]);

export const showcaseCam = (F: number): CamFrame => CAMERA_PLAN.shot(F);
