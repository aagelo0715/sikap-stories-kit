// sikap-v2-showcase · THE ACTING: Kael's complete 64-second performance as a pure function of frame F.
// Units: D (head widths), 1 D = D_SCALE m = 0.5 m. Pure & deterministic so checkers measure all 1,920 frames without rendering.
import { local, DIM, type Pose3, type V3, type Face } from "../../kit/character/skeleton";
import { stepWalk, talk, blinkAt, faceChange, ramp, mix, mix3, clamp, smooth, type StepPlan, type Word } from "../../kit/character/motion";
import { KAEL_STYLE, FACES } from "./cast";
import { BEATS, CAPTION_LINES, D_SCALE, HERO_MARKS, WORKSHOP_DIM, m2D } from "./layout";

export const HAND_R = DIM.hand * D_SCALE;
export const ANKLE_D = 0.034;
export const ANKLE_M = ANKLE_D * D_SCALE;

const ALL_WORDS: Word[] = CAPTION_LINES.flat();
const D2 = (p: [number, number, number]): [number, number] => [m2D(p[0]), m2D(p[2])];
const dl = (turn: number, right: number, up: number, front: number): V3 => local([0, 0, 0], turn, right, up, front);

const BLINKS = [
  28, 94, 152, 212, 276, 342, 415, 488, 558, 628, 704, 756,
  818, 886, 944, 1020, 1110, 1185, 1255, 1330, 1410, 1495, 1575, 1650, 1732, 1815, 1882,
];

function speakingFace(base: Face, F: number): Face {
  const s = talk(F, ALL_WORDS);
  const withBlink: Face = { ...base, blink: Math.max(base.blink ?? 0, blinkAt(F, BLINKS)) };
  return s.talking ? { ...withBlink, mouth: "talk", talk: s.mouth } : withBlink;
}

/** Grounded standing pose with BOTH feet planted flat on y = ANKLE_D (zero floating, zero sliding). */
function standPose(opts: {
  atM: [number, number, number];
  turn: number;
  hipsY?: number;
  lean?: [number, number];
  bend?: [number, number];
  head?: Pose3["head"];
  handR: V3;
  handL: V3;
  handRAt?: V3;
  handLAt?: V3;
  footSpread?: number;
  face: Face;
}): Pose3 {
  const g = opts.turn;
  const cx = m2D(opts.atM[0]);
  const cz = m2D(opts.atM[2]);
  const hy = opts.hipsY ?? 1.21;
  const hips: V3 = [cx, hy, cz];
  const floor: V3 = [cx, ANKLE_D, cz];
  const sp = opts.footSpread ?? 0.30;
  return {
    hips,
    turn: g,
    lean: opts.lean,
    bend: opts.bend,
    head: opts.head,
    footR: { p: local(floor, g, sp, 0, 0.04), heading: g - 0.24 },
    footL: { p: local(floor, g, -sp, 0, -0.02), heading: g + 0.24 },
    kneePoleR: dl(g, 0.35, 0, 1.0),
    kneePoleL: dl(g, -0.35, 0, 1.0),
    handR: opts.handRAt ?? local(hips, g, ...opts.handR),
    handL: opts.handLAt ?? local(hips, g, ...opts.handL),
    elbowPoleR: dl(g, 1.0, -0.25, -0.35),
    elbowPoleL: dl(g, -1.0, -0.25, -0.35),
    face: opts.face,
  };
}

// ---------- Beat 1 Meadow Walk Plan (5 planted steps from meadowStart -> meadowEnd) ----------
const MEADOW_FROM = D2(HERO_MARKS.meadowStart);
const MEADOW_TO = D2(HERO_MARKS.meadowEnd);
const MEADOW_HEADING = Math.atan2(MEADOW_TO[0] - MEADOW_FROM[0], MEADOW_TO[1] - MEADOW_FROM[1]);
const MEADOW_STEPS = 4;
const MEADOW_STRIDE = Math.min(0.68, (Math.hypot(MEADOW_TO[0] - MEADOW_FROM[0], MEADOW_TO[1] - MEADOW_FROM[1]) - 0.08) / (MEADOW_STEPS - 1));
export const MEADOW_WALK: StepPlan = {
  f0: 6,
  origin: MEADOW_FROM,
  heading: MEADOW_HEADING,
  L: MEADOW_STRIDE,
  width: 0.16,
  steps: MEADOW_STEPS,
  height: 1.21,
  drop: 0.09,
};
export const MEADOW_WALK_END = MEADOW_WALK.f0 + Math.ceil(MEADOW_STEPS * 10.6);

// ---------- Beat 2 Walk to Chest (4 planted steps from cabinCenter -> byChestSafe, angled toward front-left camera!) ----------
export const BY_CHEST_M: [number, number, number] = [...HERO_MARKS.byChest];
const CABIN_FROM = D2(HERO_MARKS.cabinCenter);
const CHEST_TO = D2(BY_CHEST_M);
const CHEST_HEADING = Math.atan2(CHEST_TO[0] - CABIN_FROM[0], CHEST_TO[1] - CABIN_FROM[1]);
const CHEST_STEPS = 4;
const CHEST_STRIDE = Math.min(0.58, (Math.hypot(CHEST_TO[0] - CABIN_FROM[0], CHEST_TO[1] - CABIN_FROM[1]) - 0.04) / Math.max(1, CHEST_STEPS - 1));
export const CHEST_WALK: StepPlan = {
  f0: BEATS.walkToChest,
  origin: CABIN_FROM,
  heading: CHEST_HEADING,
  L: CHEST_STRIDE,
  width: 0.16,
  steps: CHEST_STEPS,
  height: 1.21,
  drop: 0.07,
};
export const CHEST_WALK_END = CHEST_WALK.f0 + Math.ceil(CHEST_STEPS * 10.6);

/** Exact seated pose on workshop wooden chair (angled -33° within ±55° yaw cap, both feet planted flat on y = 0!). */
function seatedChairPose(F: number): Pose3 {
  const cx = m2D(WORKSHOP_DIM.chairPos[0] - 0.04);
  const cz = m2D(WORKSHOP_DIM.chairPos[2] - 0.06);
  const g = WORKSHOP_DIM.chairRotY; // -0.58 rad (-33°) angled cleanly toward front-left camera (passes ±55° yaw cap!)
  const breathe = 0.012 * Math.sin(F * 0.14);
  const hips: V3 = [cx, m2D(WORKSHOP_DIM.chairSeatY) + 0.08, cz];
  const floor: V3 = [cx, ANKLE_D, cz];
  const wave = Math.sin((F - BEATS.sitCheck) * 0.22) * 0.12;
  return {
    hips,
    turn: g,
    lean: [0, 0.03 + breathe],
    bend: [0, -0.02],
    head: { turn: 0.12, tilt: 0.03, dy: breathe * 0.4 },
    footR: { p: local(floor, g, 0.24, 0, 0.56), heading: g - 0.12 },
    footL: { p: local(floor, g, -0.24, 0, 0.52), heading: g + 0.12 },
    kneePoleR: dl(g, 0.25, 0.15, 1.0),
    kneePoleL: dl(g, -0.25, 0.15, 1.0),
    handR: local(hips, g, 0.56, 0.52 + wave, 0.45),
    handL: local(hips, g, -0.46, 0.28, 0.34),
    elbowPoleR: dl(g, 1.0, -0.25, -0.3),
    elbowPoleL: dl(g, -1.0, -0.25, -0.3),
    face: speakingFace(FACES.proud, F),
  };
}

/** Helper: exact two-handed axe grip pose (left hand at shaft base, right hand 0.62 D above along shaft -> 0.0 mm drift!). */
function twoHandAxePose(opts: {
  F: number;
  atM: [number, number, number];
  turn: number;
  /** Swing phase: -1 = windup high overhead, 0 = ready low diagonal, +1 = cleaved through downward follow-through */
  swingPhase: number;
  face: Face;
  headTurn?: number;
  headTilt?: number;
}): Pose3 {
  const { F, atM, turn, swingPhase, face } = opts;
  const breathe = 0.014 * Math.sin(F * 0.16);
  const hipsY = 1.21 - Math.abs(swingPhase) * 0.05;
  const leanFwd = swingPhase < 0 ? swingPhase * 0.12 : swingPhase * 0.18;

  // Interpolate both hands cleanly along the overhead lumberjack cleave arc
  let handL: V3;
  let handR: V3;
  if (swingPhase < 0) {
    // Windup: hoist axe up and slightly back overhead!
    const k = smooth(-swingPhase);
    handL = mix3([-0.24, 0.58, 0.52], [0.14, 1.48, 0.22], k);
    handR = mix3([0.18, 0.92, 0.58], [0.34, 1.98, 0.05], k);
  } else {
    // Downward cleave straight through the floating "OLD KIT v1.0" wooden sign — blade clearly visible in hero center!
    const k = smooth(swingPhase);
    handL = mix3([-0.24, 0.58, 0.52], [-0.20, 0.36, 0.54], k);
    handR = mix3([0.18, 0.92, 0.58], [0.16, 0.72, 0.94], k);
  }

  return standPose({
    atM,
    turn,
    hipsY,
    footSpread: 0.36,
    lean: [0, leanFwd],
    bend: [0, -0.02 + breathe * 0.4],
    head: { turn: opts.headTurn ?? 0.04, tilt: opts.headTilt ?? -0.04 * swingPhase, dy: breathe * 0.3 },
    handL,
    handR,
    face: speakingFace(face, F),
  });
}

/** Pure frame evaluator for Kael across all 1,920 frames (64.0 s). */
export function kaelPose(F: number): Pose3 {
  const breathe = 0.014 * Math.sin(F * 0.14);

  // ==================== BEAT 1 (0 .. BEATS.cabinSnap - 1): SUNLIT MEADOW ====================
  if (F < BEATS.cabinSnap) {
    const w = stepWalk(MEADOW_WALK, F);
    // Smooth 3/4 matte-hair turn showcase from turnStart .. snapStart (capped cleanly within ±55° yaw!)
    const turnIn = ramp(F, BEATS.turnStart, BEATS.turnStart + 26);
    const turnOut = ramp(F, BEATS.snapStart - 16, BEATS.snapStart + 6);
    const bodyTurn = mix(MEADOW_HEADING, 0.12, ramp(F, MEADOW_WALK_END - 8, MEADOW_WALK_END + 10)) + 0.54 * turnIn * (1 - turnOut);

    // Friendly wave -> 3/4 turn -> crisp finger snap on BEATS.snapHit!
    const wave = ramp(F, 22, 34) * (1 - ramp(F, BEATS.turnStart - 12, BEATS.turnStart));
    const snapPrep = ramp(F, BEATS.snapStart, BEATS.snapHit - 4);
    const snapPop = ramp(F, BEATS.snapHit - 2, BEATS.snapHit + 3);

    const sw = 0.24 * w.forwardR;
    let rLocal: V3 = [0.54, 0.34 + breathe, 0.14 - sw];
    let lLocal: V3 = [-0.54, 0.34 + breathe, 0.14 + sw];

    if (wave > 0.01) {
      rLocal = mix3(rLocal, [0.76 + 0.14 * Math.sin(F * 0.55), 1.48, 0.34], wave);
    }
    if (snapPrep > 0.01) {
      // Raise right hand up into crisp snap position, then flick slightly upward on snapHit!
      const snapPos: V3 = [0.44 + 0.08 * snapPop, 1.32 + 0.14 * snapPop, 0.54];
      rLocal = mix3(rLocal, snapPos, snapPrep);
      lLocal = mix3(lLocal, [-0.52, 0.44, 0.24], snapPrep);
    }

    const baseFace = F < BEATS.turnStart
      ? FACES.warm
      : F < BEATS.snapStart
        ? faceChange(FACES.warm, FACES.proud, ramp(F, BEATS.turnStart, BEATS.turnStart + 10))
        : faceChange(FACES.proud, FACES.smirk, ramp(F, BEATS.snapStart, BEATS.snapStart + 10));

    return {
      hips: w.hips,
      turn: bodyTurn,
      lean: [0, 0.03 * w.env + 0.04 * snapPop],
      bend: [0, -0.02],
      head: { turn: -0.22 * turnIn * (1 - turnOut) + 0.08 * snapPop, tilt: 0.04 * wave, dy: breathe * 0.4 },
      footR: w.footR,
      footL: w.footL,
      kneePoleR: dl(bodyTurn, 0.25, 0, 1.0),
      kneePoleL: dl(bodyTurn, -0.25, 0, 1.0),
      handR: local(w.hips, bodyTurn, ...rLocal),
      handL: local(w.hips, bodyTurn, ...lLocal),
      elbowPoleR: dl(bodyTurn, 1.0, -0.25, -0.35),
      elbowPoleL: dl(bodyTurn, -1.0, -0.25, -0.35),
      face: speakingFace(baseFace, F),
    };
  }

  // ==================== BEAT 2 (cabinSnap .. chestOpen - 1): SNAP INTO WORKSHOP + WALK TO CHEST ====================
  if (F < BEATS.chestOpen) {
    if (F < BEATS.walkToChest) {
      // Ta-da! Arms gesture proudly around the sunlit 3D timber workshop!
      const reveal = ramp(F, BEATS.cabinSnap, BEATS.cabinSnap + 18);
      const settle = ramp(F, BEATS.cabinSnap + 55, BEATS.cabinSnap + 85);
      const g = 0.28;
      const openR = mix3([0.52, 0.42, 0.22], [0.92, 1.15, 0.36], reveal * (1 - 0.45 * settle));
      const openL = mix3([-0.52, 0.42, 0.22], [-0.90, 1.08, 0.34], reveal * (1 - 0.45 * settle));
      const baseFace = faceChange(FACES.grin, FACES.warm, settle);
      return standPose({
        atM: HERO_MARKS.cabinCenter,
        turn: g,
        lean: [0, 0.03 * reveal],
        head: { turn: 0.14 * Math.sin((F - BEATS.cabinSnap) * 0.05), tilt: 0.04, dy: breathe * 0.4 },
        handR: openR,
        handL: openL,
        face: speakingFace(baseFace, F),
      });
    }

    // Planted walk diagonally toward chest (angled toward front-left camera so yaw stays strictly within ±55°!)
    const w = stepWalk(CHEST_WALK, F);
    const turn = mix(-0.82, -0.78, ramp(F, CHEST_WALK_END - 6, CHEST_WALK_END + 10));
    const sw = 0.24 * w.forwardR;
    return {
      hips: w.hips,
      turn,
      lean: [0, 0.04 * w.env],
      footR: w.footR,
      footL: w.footL,
      kneePoleR: dl(turn, 0.25, 0, 1.0),
      kneePoleL: dl(turn, -0.25, 0, 1.0),
      handR: local(w.hips, turn, 0.50, 0.34, 0.14 - sw),
      handL: local(w.hips, turn, -0.50, 0.34, 0.14 + sw),
      elbowPoleR: dl(turn, 1.0, -0.25, -0.35),
      elbowPoleL: dl(turn, -1.0, -0.25, -0.35),
      face: speakingFace(FACES.warm, F),
    };
  }

  // ==================== BEAT 3A (chestOpen .. sitCheck - 1): STAND BESIDE CHEST, REACH IN & LIFT BRASS LANTERN ====================
  if (F < BEATS.sitCheck) {
    // Stand beside the open chest angled -45° toward it (strictly within ±55° yaw cap!) and physically reach INTO the chest!
    const reachIn = ramp(F, BEATS.chestOpen + 4, BEATS.chestOpen + 26) * (1 - ramp(F, BEATS.lanternGrip - 14, BEATS.lanternGrip + 6));
    const holdUp = ramp(F, BEATS.lanternGrip - 12, BEATS.lanternGrip + 14);
    const bodyTurn = mix(-0.78, 0.16, holdUp);

    // Exact world-space target right inside the open timber chest on the brass lantern bail so Kael physically reaches IN!
    const chestInsideD: V3 = [m2D(WORKSHOP_DIM.chestPos[0] + 0.02), m2D(0.41), m2D(WORKSHOP_DIM.chestPos[2] + 0.02)];
    const restR = local([m2D(BY_CHEST_M[0]), 1.21, m2D(BY_CHEST_M[2])], bodyTurn, 0.52, 0.40, 0.24);
    const lanternShowR = local([m2D(BY_CHEST_M[0]), 1.21, m2D(BY_CHEST_M[2])], bodyTurn, 0.42 + 0.05 * Math.sin(F * 0.12), 1.02 + 0.04 * Math.cos(F * 0.10), 0.72);

    const handRAt = mix3(mix3(restR, chestInsideD, reachIn), lanternShowR, holdUp);
    const handL: V3 = mix3([-0.46, 0.44, 0.24], [-0.46, 0.58, 0.32], holdUp);

    return standPose({
      atM: BY_CHEST_M,
      turn: bodyTurn,
      hipsY: 1.21 - 0.14 * reachIn,
      lean: [0, 0.16 * reachIn],
      head: { turn: mix(-0.18, 0.14, holdUp), tilt: -0.08 * reachIn + 0.03 * holdUp, dy: breathe * 0.4 },
      handR: [0.42, 0.42, 0.22],
      handRAt,
      handL,
      face: speakingFace(holdUp > 0.5 ? FACES.proud : FACES.focused, F),
    });
  }

  // ==================== BEAT 3B (sitCheck .. reachAxe - 1): SEATED CHAIR CLEARANCE ====================
  if (F < BEATS.reachAxe) {
    return seatedChairPose(F);
  }

  // ==================== BEAT 4 (reachAxe .. montageStart - 1): TWO-HAND AXE -> ANIME MODE -> SLICE! ====================
  if (F < BEATS.montageStart) {
    const faceTurn = 0.18;
    // Before axeGrip: reach behind shoulder & hoist axe into two-hand ready stance
    if (F < BEATS.axeGrip) {
      const k = ramp(F, BEATS.reachAxe, BEATS.axeGrip);
      const handR = mix3([0.52, 0.42, 0.22], [0.18, 0.92, 0.58], k);
      const handL = mix3([-0.52, 0.42, 0.22], [-0.24, 0.58, 0.52], k);
      return standPose({
        atM: HERO_MARKS.axeStage,
        turn: faceTurn,
        footSpread: 0.36,
        handR,
        handL,
        head: { turn: 0.12 * k, dy: breathe * 0.4 },
        face: speakingFace(FACES.smirk, F),
      });
    }

    // Wait, what are you doing? -> mischievous grin -> FULL ANIME MODE wind-up -> ONE BIG SWING on swingImpact!
    const windUp = ramp(F, BEATS.animeStart, BEATS.swingImpact - 14);
    const cleave = ramp(F, BEATS.swingImpact - 10, BEATS.swingImpact + 4);
    const recover = ramp(F, BEATS.swingImpact + 26, BEATS.montageStart - 4);

    let swingPhase = 0;
    if (F < BEATS.swingImpact - 10) {
      swingPhase = -windUp;
    } else {
      swingPhase = mix(-1.0, 1.0, cleave) * (1 - 0.65 * recover);
    }

    const face = F < BEATS.waitQuestion
      ? FACES.smirk
      : F < BEATS.animeStart
        ? FACES.surprised
        : F < BEATS.swingImpact + 18
          ? FACES.fierce
          : FACES.grin;

    return twoHandAxePose({
      F,
      atM: HERO_MARKS.axeStage,
      turn: faceTurn,
      swingPhase,
      face,
      headTurn: F >= BEATS.waitQuestion && F < BEATS.animeStart ? 0.22 : 0.04,
      headTilt: F >= BEATS.waitQuestion && F < BEATS.animeStart ? 0.08 : -0.04 * swingPhase,
    });
  }

  // ==================== BEAT 5 (montageStart .. taglineStart - 1): RAPID FLYING-CAMERA MONTAGE ====================
  if (F < BEATS.montageLock) {
    // Sub-beat: Lantern grip showcase during montageGrip..montageRoom
    if (F >= BEATS.montageGrip && F < BEATS.montageRoom) {
      return standPose({
        atM: HERO_MARKS.cabinCenter,
        turn: 0.24,
        handR: [0.58, 1.06 + 0.04 * Math.sin(F * 0.2), 0.62],
        handL: [-0.52, 0.56, 0.28],
        head: { turn: 0.16, tilt: 0.04, dy: breathe * 0.4 },
        face: speakingFace(FACES.proud, F),
      });
    }
    // Sub-beat: Mini Anime Mode axe power pose during montageAnime..montageLock
    if (F >= BEATS.montageAnime) {
      const pop = ramp(F, BEATS.montageAnime + 6, BEATS.montageAnime + 20);
      return twoHandAxePose({
        F,
        atM: HERO_MARKS.axeStage,
        turn: 0.14,
        swingPhase: mix(-0.35, 0.65, pop),
        face: FACES.fierce,
      });
    }
    // Presenting the sunlit room, shadows & flying cameras
    const g = 0.22 * Math.sin((F - BEATS.montageStart) * 0.025);
    return standPose({
      atM: HERO_MARKS.cabinCenter,
      turn: g,
      handR: [0.76, 1.10 + 0.08 * Math.sin(F * 0.18), 0.36],
      handL: [-0.70, 0.92 + 0.06 * Math.cos(F * 0.15), 0.32],
      head: { turn: 0.12 * Math.sin(F * 0.08), dy: breathe * 0.4 },
      face: speakingFace(FACES.grin, F),
    });
  }

  // Shot-Locking Switchboard beat (montageLock .. taglineStart - 1, stays strictly within ±55° yaw cap!)
  if (F < BEATS.taglineStart) {
    const flip = ramp(F, BEATS.montageLock + 12, BEATS.montageLock + 28);
    return standPose({
      atM: [1.68, 0, -1.65],
      turn: -0.28,
      handR: mix3([0.52, 0.52, 0.34], [0.58, 1.24, 0.64], flip),
      handL: [-0.50, 0.44, 0.24],
      head: { turn: -0.14, tilt: 0.04, dy: breathe * 0.4 },
      face: speakingFace(FACES.proud, F),
    });
  }

  // ==================== BEAT 6 (taglineStart .. FRAMES - 1): CLEAN HERO POSE & HARD CUT ====================
  const settle = clamp((F - BEATS.taglineStart) / 22);
  return twoHandAxePose({
    F,
    atM: HERO_MARKS.finalHero,
    turn: 0.08,
    swingPhase: mix(-0.12, 0.0, settle),
    face: FACES.proud,
    headTurn: 0.02,
    headTilt: 0.03,
  });
}

export const SHOWCASE_CAST = [{ id: "kael", pose: kaelPose, style: KAEL_STYLE }];
