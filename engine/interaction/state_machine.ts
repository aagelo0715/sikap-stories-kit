// PHASE 4 · PHYSICAL INTERACTION STATE MACHINE, REACH VALIDATION & JOINT LIMITS
// Implements the mandatory 7-stage interaction lifecycle:
//   Approach -> Reach -> Contact -> Grip -> Manipulate -> Release -> Recover
// Deterministic pure evaluation per frame (no stateful physics drift under Remotion random-access rendering).
import * as THREE from "three";
import { DIM, ik2, type V3 } from "../../kit/character/skeleton";
import { clamp, mix, mix3, smooth } from "../../kit/character/motion";

export type InteractionStage =
  | "idle"
  | "approach"
  | "reach"
  | "contact"
  | "grip"
  | "manipulate"
  | "release"
  | "recover";

export interface InteractionSequenceSpec {
  id: string;
  characterId: string;
  propId: string;
  hand: "R" | "L" | "both";
  /** Frame boundaries for the 7 stages (monotonic) */
  frames: {
    approachStart: number;
    reachStart: number;
    contactFrame: number;
    gripFrame: number;
    manipulateStart: number;
    releaseFrame: number;
    recoverEnd: number;
  };
  /** World positions (metres) */
  restPos: V3;
  manipulatedPos: V3;
  placePos?: V3;
  /** Local grip offset from prop origin to hand ball center (metres) */
  gripOffsetR: V3;
  gripOffsetL?: V3;
  /** Weight 0..1 for CoM lean and lift effort */
  weight?: number;
}

export interface EvaluatedInteraction {
  stage: InteractionStage;
  stageProgress: number; // 0..1 inside current stage
  /** Whether the prop is strictly parented to the hand grip(s) this frame */
  propAttached: boolean;
  /** Desired world prop position (metres) when resting or being manipulated */
  propWorldPos: V3;
  /** Desired hand target(s) in world metres */
  handTargetR?: V3;
  handTargetL?: V3;
  /** Blend factor 0..1 for hand overriding normal idle/walk arm pose */
  handBlend: number;
  /** Center-of-mass torso lean [leanX, leanZ] in radians for believable weight & balance */
  balanceLean: [number, number];
  /** Hip squat/bend offset (metres, negative = crouch for lifting/reaching low) */
  hipDropM: number;
  /** Book/lid open factor 0..1 during manipulate stage */
  openAmount: number;
}

export interface ReachValidation {
  reachable: boolean;
  requestedDistD: number;
  maxReachD: number;
  clampedTargetD: V3;
  elbowAngleDeg: number;
}

/** Validates arm reach & enforces physiological joint limits (prevents hyperextension or impossible snapping). */
export function validateArmReach(shoulderD: V3, targetD: V3, poleD: V3): ReachValidation {
  const l1 = DIM.upperArm, l2 = DIM.forearm;
  const maxReachD = (l1 + l2) * 0.985;
  const minReachD = Math.abs(l1 - l2) + 0.04;
  const s = new THREE.Vector3(...shoulderD);
  const t = new THREE.Vector3(...targetD);
  const p = new THREE.Vector3(...poleD);
  const delta = t.clone().sub(s);
  const requestedDistD = delta.length();
  const reachable = requestedDistD <= maxReachD + 0.02 && requestedDistD >= minReachD;
  const solved = ik2(s, t, l1, l2, p);
  // Compute elbow bend angle
  const u1 = s.clone().sub(solved.joint).normalize();
  const u2 = solved.tip.clone().sub(solved.joint).normalize();
  const elbowAngleDeg = (Math.acos(clamp(u1.dot(u2), -1, 1)) * 180) / Math.PI;
  return {
    reachable,
    requestedDistD,
    maxReachD,
    clampedTargetD: [solved.tip.x, solved.tip.y, solved.tip.z],
    elbowAngleDeg,
  };
}

/** Evaluates the 7-stage interaction state machine at frame F. */
export function evaluateInteractionSequence(spec: InteractionSequenceSpec, F: number): EvaluatedInteraction {
  const fr = spec.frames;
  const weight = spec.weight ?? 0.15;
  const placePos = spec.placePos ?? spec.restPos;

  const gripAt = (propPos: V3, offset: V3): V3 => [
    propPos[0] + offset[0],
    propPos[1] + offset[1],
    propPos[2] + offset[2],
  ];

  // Before approach
  if (F < fr.approachStart) {
    return {
      stage: "idle",
      stageProgress: 0,
      propAttached: false,
      propWorldPos: [...spec.restPos],
      handBlend: 0,
      balanceLean: [0, 0],
      hipDropM: 0,
      openAmount: 0,
    };
  }

  // Stage 1: Approach
  if (F < fr.reachStart) {
    const q = smooth((F - fr.approachStart) / Math.max(1, fr.reachStart - fr.approachStart));
    return {
      stage: "approach",
      stageProgress: q,
      propAttached: false,
      propWorldPos: [...spec.restPos],
      handBlend: 0,
      balanceLean: [0, 0.03 * q],
      hipDropM: 0,
      openAmount: 0,
    };
  }

  // Stage 2: Reach (hand moves from rest toward prop grip anchor; subtle anticipation + forward lean / squat for floor props)
  if (F < fr.contactFrame) {
    const q = smooth((F - fr.reachStart) / Math.max(1, fr.contactFrame - fr.reachStart));
    const lowLift = spec.restPos[1] < 0.35 ? -0.28 * q : -0.03 * q;
    return {
      stage: "reach",
      stageProgress: q,
      propAttached: false,
      propWorldPos: [...spec.restPos],
      handTargetR: spec.hand !== "L" ? gripAt(spec.restPos, spec.gripOffsetR) : undefined,
      handTargetL: spec.hand !== "R" && spec.gripOffsetL ? gripAt(spec.restPos, spec.gripOffsetL) : undefined,
      handBlend: q,
      balanceLean: [0, (0.14 + 0.14 * weight) * q],
      hipDropM: lowLift,
      openAmount: 0,
    };
  }

  // Stage 3: Contact (hand touches grip anchor cleanly before clamping)
  if (F < fr.gripFrame) {
    const q = smooth((F - fr.contactFrame) / Math.max(1, fr.gripFrame - fr.contactFrame));
    const lowLift = spec.restPos[1] < 0.35 ? -0.28 : -0.03;
    return {
      stage: "contact",
      stageProgress: q,
      propAttached: false,
      propWorldPos: [...spec.restPos],
      handTargetR: spec.hand !== "L" ? gripAt(spec.restPos, spec.gripOffsetR) : undefined,
      handTargetL: spec.hand !== "R" && spec.gripOffsetL ? gripAt(spec.restPos, spec.gripOffsetL) : undefined,
      handBlend: 1,
      balanceLean: [0, 0.16 + 0.14 * weight],
      hipDropM: lowLift,
      openAmount: 0,
    };
  }

  // Stage 4: Grip (firm attachment & initial lift)
  if (F < fr.manipulateStart) {
    const q = smooth((F - fr.gripFrame) / Math.max(1, fr.manipulateStart - fr.gripFrame));
    const propPos = mix3(spec.restPos, spec.manipulatedPos, q);
    // Slight arc upward during lift
    propPos[1] += Math.sin(Math.PI * q) * (0.04 + 0.04 * (1 - weight));
    const lowLift = spec.restPos[1] < 0.35 ? mix(-0.28, -0.05 * weight, q) : -0.02 * weight;
    // Heavy weight shifts torso slightly BACKWARD to counterbalance front load!
    const counterLean = mix(0.16 + 0.14 * weight, -0.10 * weight, q);
    return {
      stage: "grip",
      stageProgress: q,
      propAttached: true,
      propWorldPos: propPos,
      handTargetR: spec.hand !== "L" ? gripAt(propPos, spec.gripOffsetR) : undefined,
      handTargetL: spec.hand !== "R" && spec.gripOffsetL ? gripAt(propPos, spec.gripOffsetL) : undefined,
      handBlend: 1,
      balanceLean: [0, counterLean],
      hipDropM: lowLift,
      openAmount: 0,
    };
  }

  // Stage 5: Manipulate (hold, inspect/open book, carry, or lower back to placePos)
  if (F < fr.releaseFrame) {
    const dur = Math.max(1, fr.releaseFrame - fr.manipulateStart);
    const u = clamp((F - fr.manipulateStart) / dur);
    // First 70% hold/manipulate at manipulatedPos, last 30% smoothly lower onto placePos
    const lowerQ = u > 0.72 ? smooth((u - 0.72) / 0.28) : 0;
    const propPos = mix3(spec.manipulatedPos, placePos, lowerQ);
    // Open amount rises smoothly during inspection and closes before placing back
    const openAmount = u < 0.2 ? smooth(u / 0.2) : u < 0.65 ? 1 : 1 - smooth((u - 0.65) / 0.18);
    const hipDropM = placePos[1] < 0.35 ? mix(-0.04 * weight, -0.14, lowerQ) : -0.02 * weight;
    const counterLean = mix(-0.12 * weight, 0.07 + 0.10 * weight, lowerQ);
    return {
      stage: "manipulate",
      stageProgress: u,
      propAttached: true,
      propWorldPos: propPos,
      handTargetR: spec.hand !== "L" ? gripAt(propPos, spec.gripOffsetR) : undefined,
      handTargetL: spec.hand !== "R" && spec.gripOffsetL ? gripAt(propPos, spec.gripOffsetL) : undefined,
      handBlend: 1,
      balanceLean: [0, counterLean],
      hipDropM,
      openAmount: clamp(openAmount),
    };
  }

  // Stage 6: Release (hand detaches smoothly while prop sits firmly on placePos)
  const releaseSpan = Math.max(4, Math.round((fr.recoverEnd - fr.releaseFrame) * 0.45));
  if (F < fr.releaseFrame + releaseSpan) {
    const q = smooth((F - fr.releaseFrame) / releaseSpan);
    const liftOff: V3 = [spec.gripOffsetR[0], spec.gripOffsetR[1] + 0.06 * q, spec.gripOffsetR[2]];
    const liftOffL: V3 | undefined = spec.gripOffsetL
      ? [spec.gripOffsetL[0], spec.gripOffsetL[1] + 0.06 * q, spec.gripOffsetL[2]]
      : undefined;
    return {
      stage: "release",
      stageProgress: q,
      propAttached: false,
      propWorldPos: [...placePos],
      handTargetR: spec.hand !== "L" ? gripAt(placePos, liftOff) : undefined,
      handTargetL: spec.hand !== "R" && liftOffL ? gripAt(placePos, liftOffL) : undefined,
      handBlend: 1 - q * 0.5,
      balanceLean: [0, mix(0.06, 0, q)],
      hipDropM: placePos[1] < 0.35 ? mix(-0.14, -0.06, q) : 0,
      openAmount: 0,
    };
  }

  // Stage 7: Recover (return to calm neutral posture)
  if (F <= fr.recoverEnd) {
    const q = smooth((F - (fr.releaseFrame + releaseSpan)) / Math.max(1, fr.recoverEnd - (fr.releaseFrame + releaseSpan)));
    return {
      stage: "recover",
      stageProgress: q,
      propAttached: false,
      propWorldPos: [...placePos],
      handTargetR: spec.hand !== "L" ? gripAt(placePos, [spec.gripOffsetR[0], spec.gripOffsetR[1] + 0.08, spec.gripOffsetR[2]]) : undefined,
      handTargetL: spec.hand !== "R" && spec.gripOffsetL ? gripAt(placePos, [spec.gripOffsetL[0], spec.gripOffsetL[1] + 0.08, spec.gripOffsetL[2]]) : undefined,
      handBlend: 0.5 * (1 - q),
      balanceLean: [0, 0],
      hipDropM: placePos[1] < 0.35 ? mix(-0.06, 0, q) : 0,
      openAmount: 0,
    };
  }

  // Completed: prop rests cleanly at placePos
  return {
    stage: "idle",
    stageProgress: 1,
    propAttached: false,
    propWorldPos: [...placePos],
    handBlend: 0,
    balanceLean: [0, 0],
    hipDropM: 0,
    openAmount: 0,
  };
}
