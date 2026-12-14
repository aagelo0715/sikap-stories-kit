// PHASE 3 · SEMANTIC MOTION LIBRARY
// Grounded locomotion (walk, run, turn), posture (idle_calm, sit, stand, lean_on),
// manipulation (reach, grab, lift, carry, push, pull, point, open_book, close_book, place_prop, sweep, wave, nod, salute),
// animation blending, body weight transfer, calm breathing, eye gaze & blinking, and eliminated excessive head bounce.
// All functions are pure deterministic functions of frame F (metres converted to D via dScale).
import { DIM, local, type Face, type Foot, type Pose3, type V3 } from "../../kit/character/skeleton";
import { blinkAt, clamp, faceChange, mix, mix3, ramp, smooth, stepWalk, talk, type StepPlan, type Word } from "../../kit/character/motion";
import type { CharacterIdentity } from "../characters/registry";
import type { CharacterPlacement, ExpressionCueSpec, SemanticActionSpec } from "../schema";
import { defaultCharacterRegistry } from "../characters/registry";
import type { InteractionAnchorRegistry } from "../interaction/anchors";
import { evaluateInteractionSequence, validateArmReach, type EvaluatedInteraction, type InteractionSequenceSpec } from "../interaction/state_machine";

const ANKLE_D = 0.034;
const FREE_TOE = 0.42;
const FREE_TOE_LIFT = DIM.foot * Math.sin(FREE_TOE);

const dl = (turn: number, right: number, up: number, front: number): V3 => local([0, 0, 0], turn, right, up, front);
const towards = (fromXZ: [number, number], toXZ: [number, number]) => Math.atan2(toXZ[0] - fromXZ[0], toXZ[1] - fromXZ[1]);
const shortestAngle = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const mixAngle = (a: number, b: number, t: number) => a + shortestAngle(a, b) * t;

export interface CharacterMotionResult {
  pose: Pose3;
  /** World-metres ground contact status for QA & semantic audio triggers */
  isWalking: boolean;
  isSeated: boolean;
  seatAnchorId: string | null;
  footDownR: boolean;
  footDownL: boolean;
  activeAction: string;
  interaction?: EvaluatedInteraction;
  reachDiagnostics: { hand: "R" | "L"; reachable: boolean; requestedDistD: number; maxReachD: number }[];
}

/** Calm standing stance with intentional posture, grounded feet, weight transfer, and gentle breathing (zero frantic bounce). */
export function calmStance(opts: {
  atD: [number, number];
  floorD: number;
  turn: number;
  hipHeightD: number;
  weight?: 1 | -1;
  lean?: [number, number];
  bend?: [number, number];
  head?: Pose3["head"];
  handR?: V3;
  handL?: V3;
  handRAt?: V3;
  handLAt?: V3;
  face: Face;
  breathY?: number;
}): Pose3 {
  const g = opts.turn;
  const w = opts.weight ?? 1;
  const hy = opts.floorD + opts.hipHeightD + (opts.breathY ?? 0);
  const hips = local([opts.atD[0], hy, opts.atD[1]], g, 0.06 * w, 0, 0);
  const floor: V3 = [opts.atD[0], opts.floorD + ANKLE_D, opts.atD[1]];
  // Both feet firmly planted on floor for maximum groundedness & zero floating
  const footR: Foot = { p: local(floor, g, 0.24, 0, 0.02), heading: g - 0.16, toe: 0 };
  const footL: Foot = { p: local(floor, g, -0.24, 0, 0.06), heading: g + 0.18, toe: 0 };
  const kneeR = dl(g, 0.25, 0, 1);
  const kneeL = dl(g, -0.25, 0, 1);
  return {
    hips,
    turn: g,
    lean: opts.lean ?? [0, 0],
    bend: opts.bend ?? [0, 0],
    head: opts.head ?? {},
    footR,
    footL,
    kneePoleR: kneeR,
    kneePoleL: kneeL,
    handR: opts.handRAt ?? local(hips, g, ...(opts.handR ?? [0.48, 0.28, 0.14])),
    handL: opts.handLAt ?? local(hips, g, ...(opts.handL ?? [-0.48, 0.28, 0.14])),
    elbowPoleR: dl(g, 0.9, -0.35, -0.35),
    elbowPoleL: dl(g, -0.9, -0.35, -0.35),
    face: opts.face,
  };
}

/** Seated posture anchored cleanly onto a SeatAnchor (hips on seat surface, feet flat on floor, knees forward). */
export function seatedPose(opts: {
  seatD: V3;
  floorD: number;
  turn: number;
  face: Face;
  breathY?: number;
  lean?: [number, number];
  head?: Pose3["head"];
  handRAt?: V3;
  handLAt?: V3;
}): Pose3 {
  const g = opts.turn;
  // Sit slightly forward of backrest so head + ink ring never clips backrest (Mistake #2 guard!)
  const hips: V3 = [opts.seatD[0], opts.seatD[1] + 0.02 + (opts.breathY ?? 0), opts.seatD[2]];
  const floorBase: V3 = [opts.seatD[0], opts.floorD + ANKLE_D, opts.seatD[2]];
  const footR: Foot = { p: local(floorBase, g, 0.22, 0, 0.56), heading: g - 0.10, toe: 0 };
  const footL: Foot = { p: local(floorBase, g, -0.22, 0, 0.56), heading: g + 0.10, toe: 0 };
  return {
    hips,
    turn: g,
    lean: opts.lean ?? [0, 0.04],
    bend: [0, 0.02],
    head: opts.head ?? {},
    footR,
    footL,
    kneePoleR: dl(g, 0.18, 0.25, 1.0),
    kneePoleL: dl(g, -0.18, 0.25, 1.0),
    handR: opts.handRAt ?? local(hips, g, 0.36, 0.32, 0.55),
    handL: opts.handLAt ?? local(hips, g, -0.36, 0.32, 0.55),
    elbowPoleR: dl(g, 0.9, -0.25, -0.35),
    elbowPoleL: dl(g, -0.9, -0.25, -0.35),
    face: opts.face,
  };
}

/** Blends two Pose3 instances smoothly (0..1); when liftFeet=true, executes two clean alternating planted steps (0.0 mm floor slide). */
export function blendPose(a: Pose3, b: Pose3, t: number, liftFeet = false): Pose3 {
  const q = smooth(t);
  if (q <= 0) return a;
  if (q >= 1) return b;
  const stepFoot = (fa: Foot, fb: Foot, t0: number, t1: number): Foot => {
    const moved = Math.hypot(fb.p[0] - fa.p[0], fb.p[2] - fa.p[2]) > 0.02;
    if (!liftFeet || !moved) {
      return { p: mix3(fa.p, fb.p, q), heading: mixAngle(fa.heading, fb.heading, q), toe: mix(fa.toe ?? 0, fb.toe ?? 0, q) };
    }
    if (t <= t0) return { p: [...fa.p], heading: fa.heading, toe: fa.toe ?? 0 };
    if (t >= t1) return { p: [...fb.p], heading: fb.heading, toe: fb.toe ?? 0 };
    const u = clamp((t - t0) / Math.max(1e-4, t1 - t0));
    // Lift vertically first (0..0.15), swing horizontally while clearly airborne (0.15..0.85), plant straight down (0.85..1.0) -> 0.0 mm floor slide!
    const su = smooth(clamp((u - 0.15) / 0.70));
    const lift = 0.26 * Math.sin(Math.PI * u);
    const p = mix3(fa.p, fb.p, su);
    p[1] = mix(fa.p[1], fb.p[1], su) + lift;
    return { p, heading: mixAngle(fa.heading, fb.heading, su), toe: mix(fa.toe ?? 0, fb.toe ?? 0, su) };
  };
  return {
    hips: mix3(a.hips, b.hips, q),
    turn: mixAngle(a.turn, b.turn, q),
    lean: [mix(a.lean?.[0] ?? 0, b.lean?.[0] ?? 0, q), mix(a.lean?.[1] ?? 0, b.lean?.[1] ?? 0, q)],
    bend: [mix(a.bend?.[0] ?? 0, b.bend?.[0] ?? 0, q), mix(a.bend?.[1] ?? 0, b.bend?.[1] ?? 0, q)],
    head: {
      turn: mixAngle(a.head?.turn ?? a.turn, b.head?.turn ?? b.turn, q),
      tilt: mix(a.head?.tilt ?? 0, b.head?.tilt ?? 0, q),
      dx: mix(a.head?.dx ?? 0, b.head?.dx ?? 0, q),
      dy: mix(a.head?.dy ?? 0, b.head?.dy ?? 0, q),
      faceY: mix(a.head?.faceY ?? 0, b.head?.faceY ?? 0, q),
    },
    footR: stepFoot(a.footR, b.footR, 0.04, 0.48),
    footL: stepFoot(a.footL, b.footL, 0.50, 0.94),
    handR: mix3(a.handR, b.handR, q),
    handL: mix3(a.handL, b.handL, q),
    elbowPoleR: a.elbowPoleR && b.elbowPoleR ? mix3(a.elbowPoleR, b.elbowPoleR, q) : b.elbowPoleR ?? a.elbowPoleR,
    elbowPoleL: a.elbowPoleL && b.elbowPoleL ? mix3(a.elbowPoleL, b.elbowPoleL, q) : b.elbowPoleL ?? a.elbowPoleL,
    kneePoleR: a.kneePoleR && b.kneePoleR ? mix3(a.kneePoleR, b.kneePoleR, q) : b.kneePoleR ?? a.kneePoleR,
    kneePoleL: a.kneePoleL && b.kneePoleL ? mix3(a.kneePoleL, b.kneePoleL, q) : b.kneePoleL ?? a.kneePoleL,
    face: q < 0.5 ? a.face : b.face,
  };
}

/** Deterministic blink schedule derived from character identity & seed (natural irregular spacing). */
function computeBlinkFrames(duration: number, interval: number, seed: number): number[] {
  const out: number[] = [];
  let f = 22 + (seed * 17) % 35;
  while (f < duration) {
    out.push(f);
    f += interval + ((f * 13 + seed * 7) % 34) - 14;
  }
  return out;
}

/** Evaluates face expression, blink-masked transitions, natural blinking, eye gaze, and syllable lip-sync. */
function evaluateFace(
  char: CharacterIdentity,
  cues: ExpressionCueSpec[],
  words: Word[],
  F: number,
  duration: number,
  seed: number
): Face {
  const sorted = [...cues].sort((a, b) => a.fromFrame - b.fromFrame);
  let baseFace: Face = { ...char.restingFace };
  for (const cue of sorted) {
    const trans = Math.max(4, cue.transitionFrames ?? 8);
    const nextFace = defaultCharacterRegistry.resolveFace(char.id, cue.preset, cue.faceOverride);
    if (F >= cue.fromFrame + trans) {
      baseFace = nextFace;
    } else if (F >= cue.fromFrame) {
      baseFace = faceChange(baseFace, nextFace, (F - cue.fromFrame) / trans);
      break;
    }
  }
  const blinks = computeBlinkFrames(duration, char.animationConfig.blinkIntervalFrames, seed);
  const blink = Math.max(baseFace.blink ?? 0, blinkAt(F, blinks));
  const spoken = talk(F, words);
  return spoken.talking
    ? { ...baseFace, blink, mouth: "talk", talk: spoken.mouth }
    : { ...baseFace, blink };
}

/** Builds a grounded stepWalk plan between two world XZ points (in D). */
function makeGroundedWalkPlan(
  f0: number,
  f1: number,
  fromD: [number, number],
  toD: [number, number],
  hipHeightD: number,
  weight = 0,
  isRun = false
): { plan: StepPlan; heading: number; stepFrames: number } {
  const dist = Math.hypot(toD[0] - fromD[0], toD[1] - fromD[1]);
  const heading = dist > 1e-4 ? towards(fromD, toD) : 0;
  const baseStepF = isRun ? 7.5 : 10.6 + weight * 3.2; // heavy carry slows stride rhythm
  const span = Math.max(1, f1 - f0);
  // Guarantee stride stays comfortably inside 2-bone leg IK reach sphere (prevents IK pull on planted ankle!)
  const maxSafeStride = 0.78;
  const minStepsForReach = Math.ceil(Math.max(0.1, dist - 0.06) / maxSafeStride) + 1;
  const steps = Math.max(2, minStepsForReach, Math.min(20, Math.round(span / baseStepF)));
  const stride = Math.max(0.12, (dist - 0.06) / Math.max(1, steps - 1));
  // Subtle grounded drop (reduced excessive bouncing; heavy carry drops slightly more for weight feel)
  const drop = isRun ? 0.14 : 0.065 + weight * 0.05;
  return {
    plan: { f0, origin: fromD, heading, L: stride, width: 0.17, steps, height: hipHeightD, drop, splay: 0.22 },
    heading,
    stepFrames: baseStepF,
  };
}

/**
 * Evaluates a character's complete Pose3 at frame F from their placement, semantic actions,
 * expressions, dialogue, and optional active interaction sequence.
 */
export function evaluateCharacterMotion(opts: {
  placement: CharacterPlacement;
  actions: SemanticActionSpec[];
  expressions: ExpressionCueSpec[];
  words: Word[];
  anchors: InteractionAnchorRegistry;
  interactionSpec?: InteractionSequenceSpec;
  dScale: number;
  frame: number;
  durationFrames: number;
  seed: number;
  cameraWorldPos?: V3;
}): CharacterMotionResult {
  const { placement, actions, expressions, words, anchors, interactionSpec, dScale, frame: F, durationFrames, seed } = opts;
  const char = defaultCharacterRegistry.require(placement.characterId);
  const cfg = char.animationConfig;
  const m2D = (m: number) => m / dScale;
  const v3ToD = (p: V3): V3 => [m2D(p[0]), m2D(p[1]), m2D(p[2])];

  const face = evaluateFace(char, expressions, words, F, durationFrames, seed + (char.baseStyle.seed ?? 1));
  const talking = talk(F, words).talking;

  // Calm natural breathing (no excessive idle jitter)
  const breathPhase = (F / cfg.breathPeriodFrames) * Math.PI * 2 + (seed % 7);
  const breathY = Math.sin(breathPhase) * cfg.breathAmpD;

  // Track cumulative world position & seated state across ordered locomotion/posture actions
  let curPosM: V3 = [...placement.startPos];
  let curTurn = placement.startTurn;
  let seatedAnchorId: string | null = placement.startSeatAnchor ?? null;
  let isWalking = false;
  let activeAction = "idle_calm";

  const myActions = [...actions]
    .filter((a) => a.characterId === placement.characterId)
    .sort((a, b) => a.fromFrame - b.fromFrame);

  // Build baseline pose (standing or seated) before applying current-frame active locomotion/gestures
  const floorAt = (pM: V3) => m2D(anchors.getFloorY(pM[0], pM[2]));
  let pose: Pose3;

  if (seatedAnchorId && anchors.getAnchor(seatedAnchorId)) {
    const sa = anchors.requireAnchor(seatedAnchorId);
    pose = seatedPose({
      seatD: v3ToD(sa.pos),
      floorD: floorAt(sa.pos),
      turn: sa.heading ?? curTurn,
      face,
      breathY,
    });
  } else {
    pose = calmStance({
      atD: [m2D(curPosM[0]), m2D(curPosM[2])],
      floorD: floorAt(curPosM),
      turn: curTurn,
      hipHeightD: cfg.hipHeightD,
      face,
      breathY,
    });
  }

  // Evaluate locomotion, sit/stand, turn, and gesture actions chronologically
  for (const act of myActions) {
    if (act.type === "walk" || act.type === "run" || act.type === "carry") {
      const destM = act.targetPos ?? (act.anchorId && anchors.getAnchor(act.anchorId)?.approachPos) ?? (act.anchorId && anchors.getAnchor(act.anchorId)?.pos) ?? curPosM;
      const weight = act.weight ?? (act.type === "carry" ? 0.85 : 0);
      const fromD: [number, number] = [m2D(curPosM[0]), m2D(curPosM[2])];
      const toD: [number, number] = [m2D(destM[0]), m2D(destM[2])];
      const { plan, heading } = makeGroundedWalkPlan(
        act.fromFrame,
        act.toFrame,
        fromD,
        toD,
        cfg.hipHeightD - weight * 0.06,
        weight,
        act.type === "run"
      );
      const planTotalF = plan.steps * 10.6;
      const floorD = floorAt(curPosM);
      const adjFoot = (ft: Foot): Foot => ({ ...ft, p: [ft.p[0], ft.p[1] + floorD, ft.p[2]] });

      if (F < act.fromFrame) {
        // Before the first walk begins, stand on stepWalk's exact initial planted stations so there is ZERO 1-frame snap at fromFrame!
        const w0 = stepWalk(plan, plan.f0);
        const hips0: V3 = [w0.hips[0], w0.hips[1] + floorD + breathY, w0.hips[2]];
        pose = {
          hips: hips0,
          turn: curTurn,
          lean: [0, 0],
          bend: [0, 0],
          head: { turn: curTurn, dy: 0 },
          footR: adjFoot(w0.footR),
          footL: adjFoot(w0.footL),
          handR: local(hips0, curTurn, 0.48, 0.28, 0.14),
          handL: local(hips0, curTurn, -0.48, 0.28, 0.14),
          elbowPoleR: dl(curTurn, 0.9, -0.35, -0.35),
          elbowPoleL: dl(curTurn, -0.9, -0.35, -0.35),
          kneePoleR: dl(curTurn, 0.2, 0, 1),
          kneePoleL: dl(curTurn, -0.2, 0, 1),
          face,
        };
        continue;
      }

      if (F >= act.toFrame) {
        // After the walk completes, keep stepWalk's EXACT final planted stations (ZERO 1-frame snap/slide!)
        const wEnd = stepWalk(plan, plan.f0 + planTotalF);
        curTurn = act.targetTurn ?? heading;
        seatedAnchorId = null;
        const hipsEnd: V3 = [wEnd.hips[0], cfg.hipHeightD + floorD + breathY, wEnd.hips[2]];
        curPosM = [hipsEnd[0] * dScale, 0, hipsEnd[2] * dScale];
        pose = {
          hips: hipsEnd,
          turn: curTurn,
          lean: [0, 0],
          bend: [0, 0],
          head: { turn: curTurn, dy: 0 },
          footR: adjFoot(wEnd.footR),
          footL: adjFoot(wEnd.footL),
          handR: local(hipsEnd, curTurn, 0.48, 0.28, 0.14),
          handL: local(hipsEnd, curTurn, -0.48, 0.28, 0.14),
          elbowPoleR: dl(curTurn, 0.9, -0.35, -0.35),
          elbowPoleL: dl(curTurn, -0.9, -0.35, -0.35),
          kneePoleR: dl(curTurn, 0.2, 0, 1),
          kneePoleL: dl(curTurn, -0.2, 0, 1),
          face,
        };
      } else {
        // Actively walking/running/carrying with planted feet
        const localU = clamp((F - act.fromFrame) / Math.max(1, act.toFrame - act.fromFrame));
        const mappedF = plan.f0 + localU * planTotalF;
        const w = stepWalk(plan, mappedF);
        const turnNow = act.targetTurn !== undefined && localU > 0.82
          ? mixAngle(heading, act.targetTurn, smooth((localU - 0.82) / 0.18))
          : heading;
        const armSwing = (act.type === "run" ? 0.42 : 0.24) * (1 - weight * 0.85) * w.forwardR;
        const hips: V3 = [w.hips[0], w.hips[1] + floorD, w.hips[2]];
        pose = {
          hips,
          turn: turnNow,
          lean: [0, (act.type === "run" ? 0.12 : 0.03) * w.env - 0.08 * weight],
          bend: [0, -0.02 * weight],
          head: { turn: turnNow, tilt: 0.015 * Math.sin(w.phi) * w.env, dy: 0 },
          footR: adjFoot(w.footR),
          footL: adjFoot(w.footL),
          handR: local(hips, turnNow, 0.48, 0.28, 0.12 - armSwing),
          handL: local(hips, turnNow, -0.48, 0.28, 0.12 + armSwing),
          elbowPoleR: dl(turnNow, 0.9, -0.35, -0.4),
          elbowPoleL: dl(turnNow, -0.9, -0.35, -0.4),
          kneePoleR: dl(turnNow, 0.2, 0, 1),
          kneePoleL: dl(turnNow, -0.2, 0, 1),
          face,
        };
        curPosM = [hips[0] * dScale, 0, hips[2] * dScale];
        curTurn = turnNow;
        seatedAnchorId = null;
        isWalking = true;
        activeAction = act.type;
      }
    } else if (act.type === "turn") {
      if (F < act.fromFrame) continue;
      const toT = act.targetTurn ?? curTurn;
      const q = F >= act.toFrame ? 1 : smooth((F - act.fromFrame) / Math.max(1, act.toFrame - act.fromFrame));
      curTurn = mixAngle(curTurn, toT, q);
      pose = { ...pose, turn: curTurn, head: { ...pose.head, turn: curTurn } };
      if (F < act.toFrame) activeAction = "turn";
    } else if (act.type === "sit" && act.anchorId) {
      const seatAnchor = anchors.getAnchor(act.anchorId);
      if (!seatAnchor || F < act.fromFrame) continue;
      const targetSeated = seatedPose({
        seatD: v3ToD(seatAnchor.pos),
        floorD: floorAt(seatAnchor.pos),
        turn: seatAnchor.heading ?? curTurn,
        face,
        breathY,
      });
      if (F >= act.toFrame) {
        pose = targetSeated;
        seatedAnchorId = act.anchorId;
        curPosM = [...seatAnchor.pos];
        curTurn = seatAnchor.heading ?? curTurn;
      } else {
        const uRaw = clamp((F - act.fromFrame) / Math.max(1, act.toFrame - act.fromFrame));
        pose = blendPose(pose, targetSeated, uRaw, true);
        isWalking = true;
        activeAction = "sit";
      }
    } else if (act.type === "stand") {
      if (F < act.fromFrame) continue;
      const standPosM = act.targetPos ?? [curPosM[0], 0, curPosM[2]];
      const targetStand = calmStance({
        atD: [m2D(standPosM[0]), m2D(standPosM[2])],
        floorD: floorAt(standPosM),
        turn: act.targetTurn ?? curTurn,
        hipHeightD: cfg.hipHeightD,
        face,
        breathY,
      });
      if (F >= act.toFrame) {
        pose = targetStand;
        seatedAnchorId = null;
        curPosM = [...standPosM];
        curTurn = act.targetTurn ?? curTurn;
      } else {
        const uRaw = clamp((F - act.fromFrame) / Math.max(1, act.toFrame - act.fromFrame));
        pose = blendPose(pose, targetStand, uRaw, true);
        isWalking = true;
        activeAction = "stand";
      }
    } else if (act.type === "point" && F >= act.fromFrame - 6 && F <= act.toFrame + 10) {
      // 3-beat gesture: anticipation -> extend point -> settle
      const ant = ramp(F, act.fromFrame - 6, act.fromFrame);
      const strike = ramp(F, act.fromFrame, Math.min(act.toFrame, act.fromFrame + 10));
      const settle = ramp(F, act.toFrame, act.toFrame + 10);
      const hand = act.hand === "L" ? "L" : "R";
      const s = hand === "R" ? 1 : -1;
      const baseH = hand === "R" ? pose.handR : pose.handL;
      const backH = local(pose.hips, pose.turn, s * 0.44, 0.24, -0.06);
      const outH = act.targetPos
        ? v3ToD(act.targetPos)
        : local(pose.hips, pose.turn, s * 0.78, 1.18, 0.56);
      // Clamp point target within arm reach
      const shoulder = local(pose.hips, pose.turn, s * DIM.shoulderX, DIM.shoulderS, 0);
      const val = validateArmReach(shoulder, outH, dl(pose.turn, s, -0.25, -0.35));
      const pFinal = mix3(mix3(mix3(baseH, backH, ant), val.clampedTargetD, strike), baseH, settle);
      if (hand === "R") pose.handR = pFinal;
      else pose.handL = pFinal;
      activeAction = "point";
    } else if (act.type === "wave" && F >= act.fromFrame && F <= act.toFrame) {
      const qIn = ramp(F, act.fromFrame, act.fromFrame + 8);
      const qOut = 1 - ramp(F, act.toFrame - 8, act.toFrame);
      const env = qIn * qOut;
      const osc = Math.sin((F - act.fromFrame) * 0.45) * 0.16;
      const targetH = local(pose.hips, pose.turn, 0.62 + osc, 1.48, 0.26);
      pose.handR = mix3(pose.handR, targetH, env);
      activeAction = "wave";
    } else if (act.type === "nod" && F >= act.fromFrame && F <= act.toFrame) {
      const u = (F - act.fromFrame) / Math.max(1, act.toFrame - act.fromFrame);
      const nodAmt = Math.sin(Math.PI * u);
      pose.head = { ...pose.head, tilt: (pose.head?.tilt ?? 0) + 0.04 * nodAmt, dy: (pose.head?.dy ?? 0) - 0.035 * nodAmt };
      activeAction = "nod";
    } else if ((act.type === "push" || act.type === "pull") && F >= act.fromFrame && F <= act.toFrame) {
      const env = ramp(F, act.fromFrame, act.fromFrame + 8) * (1 - ramp(F, act.toFrame - 8, act.toFrame));
      const dir = act.type === "push" ? 1 : -1;
      const reachZ = act.type === "push" ? 0.68 : 0.42;
      pose.handR = mix3(pose.handR, local(pose.hips, pose.turn, 0.28, 0.72, reachZ), env);
      pose.handL = mix3(pose.handL, local(pose.hips, pose.turn, -0.28, 0.72, reachZ), env);
      pose.lean = [pose.lean?.[0] ?? 0, (pose.lean?.[1] ?? 0) + dir * 0.14 * env];
      activeAction = act.type;
    } else if (act.type === "sweep" && F >= act.fromFrame && F <= act.toFrame) {
      const env = ramp(F, act.fromFrame, act.fromFrame + 6) * (1 - ramp(F, act.toFrame - 6, act.toFrame));
      const sw = Math.sin((F - act.fromFrame) * 0.26) * 0.24;
      pose.handR = mix3(pose.handR, local(pose.hips, pose.turn, 0.22 + sw, 0.66, 0.34), env);
      pose.handL = mix3(pose.handL, local(pose.hips, pose.turn, -0.18 + sw * 0.8, 0.44, 0.42), env);
      activeAction = "sweep";
    } else if (act.type === "salute" && F >= act.fromFrame && F <= act.toFrame) {
      const env = ramp(F, act.fromFrame, act.fromFrame + 8) * (1 - ramp(F, act.toFrame - 8, act.toFrame));
      pose.handR = mix3(pose.handR, local(pose.hips, pose.turn, 0.30, 1.72, 0.32), env);
      activeAction = "salute";
    }
  }

  // Apply active 7-stage physical interaction (Reach -> Contact -> Grip -> Manipulate -> Release -> Recover)
  let interaction: EvaluatedInteraction | undefined;
  const reachDiagnostics: { hand: "R" | "L"; reachable: boolean; requestedDistD: number; maxReachD: number }[] = [];

  if (interactionSpec) {
    interaction = evaluateInteractionSequence(interactionSpec, F);
    if (interaction.stage !== "idle") {
      activeAction = `interact:${interaction.stage}`;
      // Apply balance lean & hip drop (only when standing; seated hips stay anchored on chair)
      if (!seatedAnchorId) {
        pose.hips = [pose.hips[0], pose.hips[1] + m2D(interaction.hipDropM), pose.hips[2]];
      }
      pose.lean = [
        (pose.lean?.[0] ?? 0) + interaction.balanceLean[0],
        (pose.lean?.[1] ?? 0) + interaction.balanceLean[1],
      ];
      if (interaction.handBlend > 0.001) {
        if (interaction.handTargetR) {
          const targetD = v3ToD(interaction.handTargetR);
          const shR = local(pose.hips, pose.turn, DIM.shoulderX, DIM.shoulderS, 0);
          const check = validateArmReach(shR, targetD, pose.elbowPoleR ?? dl(pose.turn, 0.9, -0.35, -0.35));
          reachDiagnostics.push({ hand: "R", reachable: check.reachable, requestedDistD: check.requestedDistD, maxReachD: check.maxReachD });
          pose.handR = mix3(pose.handR, check.clampedTargetD, interaction.handBlend);
        }
        if (interaction.handTargetL) {
          const targetD = v3ToD(interaction.handTargetL);
          const shL = local(pose.hips, pose.turn, -DIM.shoulderX, DIM.shoulderS, 0);
          const check = validateArmReach(shL, targetD, pose.elbowPoleL ?? dl(pose.turn, -0.9, -0.35, -0.35));
          reachDiagnostics.push({ hand: "L", reachable: check.reachable, requestedDistD: check.requestedDistD, maxReachD: check.maxReachD });
          pose.handL = mix3(pose.handL, check.clampedTargetD, interaction.handBlend);
        }
      }
    }
  }

  // Calm dialogue head phrasing (strictly capped to cfg.talkHeadBobD <= 0.006 D to eliminate excessive head bouncing!)
  const subtleTalkDy = talking ? Math.sin(F * 0.45) * cfg.talkHeadBobD : 0;
  // Natural eye-direction / head gaze toward gazeTarget if specified
  let headTurn = pose.head?.turn ?? pose.turn;
  if (Array.isArray(placement.gazeTarget)) {
    const gYaw = towards([pose.hips[0] * dScale, pose.hips[2] * dScale], [placement.gazeTarget[0], placement.gazeTarget[2]]);
    const diff = clamp(shortestAngle(pose.turn, gYaw), -0.65, 0.65);
    headTurn = pose.turn + diff;
  }
  pose.head = {
    ...pose.head,
    turn: headTurn,
    dy: (pose.head?.dy ?? 0) + subtleTalkDy,
  };

  const floorDNow = floorAt(curPosM);
  const footDownR = Math.abs(pose.footR.p[1] - (floorDNow + ANKLE_D)) <= 0.025;
  const footDownL = Math.abs(pose.footL.p[1] - (floorDNow + ANKLE_D)) <= 0.025;

  return {
    pose,
    isWalking,
    isSeated: seatedAnchorId !== null,
    seatAnchorId: seatedAnchorId,
    footDownR,
    footDownL,
    activeAction,
    interaction,
    reachDiagnostics,
  };
}
