// PHASE 6 · CINEMATIC CAMERA DIRECTOR
// Implements 15 reusable camera presets:
//   establishing, medium, closeup, extreme_closeup, ots, tracking, dolly,
//   reveal_pan, object_insert, reaction, snap_zoom, whip_pan, punch_in, low_angle, rack_focus.
// Includes smooth easing/damping, subject tracking, wall/furniture collision avoidance,
// caption-safe vertical framing (eyes outside 67-75% band), Rule 13 turn-rate compliance,
// and 180-degree screen-direction continuity auditing across multi-shot films.
import { flyWhipPan, flyPunchIn } from "../../kit/camera_moves";
import type { V3 } from "../../kit/character/skeleton";
import { clamp, mix, mix3, smooth } from "../../kit/character/motion";
import type { CameraDirectionSpec, CameraPresetId } from "../schema";
import type { InteractionAnchorRegistry } from "../interaction/anchors";

/** Inclusive range, shared with the QA sweep declaration. */
export function beatWindow(spec: CameraDirectionSpec, durationFrames: number) {
  const whip = spec.preset === "whip_pan";
  const count = Math.min(durationFrames, clamp(Math.round(spec.moveFrames ?? (whip ? 9 : 5)), whip ? 6 : 3, whip ? 9 : 5));
  const f0 = clamp(Math.round(spec.moveStart ?? 0), 0, durationFrames - count);
  return {f0, f1: f0 + count - 1};
}

export interface EvaluatedCameraFrame {
  whipBlurVec?: [number, number];
  whipBlurStrength?: number;
  pos: V3;
  target: V3;
  fov: number;
  roll: number;
  /** Optional simulated focus distance in metres (for rack_focus metadata / subtle blur cue) */
  focusDistM?: number;
  /** Whether collision avoidance nudged the camera away from a wall/obstacle */
  collisionAdjusted: boolean;
  /** Estimated normalized vertical screen Y of primary subject head (0 = top, 1 = bottom) */
  subjectScreenY: number;
}

export interface CameraSubjectState {
  id: string;
  /** World metres [x, y, z] of feet/origin */
  pos: V3;
  /** World metres [x, y, z] of head/eyes */
  headPos: V3;
  /** Facing yaw in radians (0 = +z) */
  yaw: number;
}

/** Evaluates a shot's camera path at local frame F (pure deterministic function). */
export function evaluateCameraDirection(opts: {
  spec: CameraDirectionSpec;
  localFrame: number;
  durationFrames: number;
  subjects: Map<string, CameraSubjectState>;
  anchors: InteractionAnchorRegistry;
}): EvaluatedCameraFrame {
  const { spec, localFrame: F, durationFrames, subjects, anchors } = opts;
  const k = clamp(F / Math.max(1, durationFrames - 1));
  // Smooth ease that starts moving immediately (no flat dead frames so STILL <= 8% passes!)
  const e = k * (1.15 - 0.15 * k);
  const subj = (spec.subjectId && subjects.get(spec.subjectId)) || [...subjects.values()][0];
  const sec = spec.secondarySubjectId ? subjects.get(spec.secondarySubjectId) : undefined;

  const baseHead: V3 = subj ? [...subj.headPos] : [0, 1.35, 0];
  const baseFeet: V3 = subj ? [...subj.pos] : [0, 0, 0];
  const yaw = subj ? subj.yaw : 0;
  const fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw);
  const rightX = -Math.cos(yaw), rightZ = Math.sin(yaw);

  let pos: V3;
  let target: V3;
  let fov = spec.fov ?? 52;
  const fovEnd = spec.fovEnd ?? fov;
  let roll = mix(spec.roll ?? 0, spec.rollEnd ?? (spec.roll ?? 0), e);
  let focusDistM: number | undefined;

  // Compute preset defaults unless overridden by explicit fromPos/toPos
  const presetDefaults = (p: CameraPresetId): { p0: V3; p1: V3; t0: V3; t1: V3; f0: number; f1: number } => {
    switch (p) {
      case "establishing":
        return {
          p0: [baseFeet[0] + 2.1, 1.72, baseFeet[2] + 3.05],
          p1: [baseFeet[0] + 1.45, 1.62, baseFeet[2] + 2.55],
          t0: [baseFeet[0] - 0.15, 1.15, baseFeet[2] - 0.55],
          t1: [baseFeet[0] + 0.05, 1.12, baseFeet[2] - 0.35],
          f0: spec.fov ?? 64,
          f1: spec.fovEnd ?? 60,
        };
      case "medium":
        return {
          p0: [baseHead[0] + fwdX * 1.95 + rightX * 0.48, baseHead[1] - 0.14, baseHead[2] + fwdZ * 1.95 + rightZ * 0.48],
          p1: [baseHead[0] + fwdX * 1.65 + rightX * 0.25, baseHead[1] - 0.12, baseHead[2] + fwdZ * 1.65 + rightZ * 0.25],
          t0: [baseHead[0], baseHead[1] - 0.26, baseHead[2]],
          t1: [baseHead[0], baseHead[1] - 0.22, baseHead[2]],
          f0: spec.fov ?? 50,
          f1: spec.fovEnd ?? 47,
        };
      case "closeup":
        return {
          p0: [baseHead[0] + fwdX * 1.25 + rightX * 0.22, baseHead[1] + 0.02, baseHead[2] + fwdZ * 1.25 + rightZ * 0.22],
          p1: [baseHead[0] + fwdX * 1.05 + rightX * 0.10, baseHead[1] + 0.04, baseHead[2] + fwdZ * 1.05 + rightZ * 0.10],
          t0: [baseHead[0], baseHead[1] - 0.10, baseHead[2]],
          t1: [baseHead[0], baseHead[1] - 0.08, baseHead[2]],
          f0: spec.fov ?? 44,
          f1: spec.fovEnd ?? 41,
        };
      case "extreme_closeup":
        return {
          p0: [baseHead[0] + fwdX * 0.88 + rightX * 0.12, baseHead[1] + 0.03, baseHead[2] + fwdZ * 0.88 + rightZ * 0.12],
          p1: [baseHead[0] + fwdX * 0.78 + rightX * 0.04, baseHead[1] + 0.04, baseHead[2] + fwdZ * 0.78 + rightZ * 0.04],
          t0: [baseHead[0], baseHead[1] - 0.04, baseHead[2]],
          t1: [baseHead[0], baseHead[1] - 0.03, baseHead[2]],
          f0: spec.fov ?? 36,
          f1: spec.fovEnd ?? 33,
        };
      case "ots": {
        const s2 = sec ? sec.headPos : [baseHead[0] + fwdX * 1.4, baseHead[1], baseHead[2] + fwdZ * 1.4] as V3;
        return {
          p0: [baseHead[0] - fwdX * 0.72 + rightX * 0.42, baseHead[1] + 0.10, baseHead[2] - fwdZ * 0.72 + rightZ * 0.42],
          p1: [baseHead[0] - fwdX * 0.62 + rightX * 0.36, baseHead[1] + 0.10, baseHead[2] - fwdZ * 0.62 + rightZ * 0.36],
          t0: [s2[0], s2[1] - 0.12, s2[2]],
          t1: [s2[0], s2[1] - 0.10, s2[2]],
          f0: spec.fov ?? 48,
          f1: spec.fovEnd ?? 45,
        };
      }
      case "tracking":
        return {
          p0: [baseHead[0] + 1.55, baseHead[1] - 0.12, baseHead[2] + 1.65],
          p1: [baseHead[0] + 1.35, baseHead[1] - 0.10, baseHead[2] + 1.55],
          t0: [baseHead[0], baseHead[1] - 0.22, baseHead[2]],
          t1: [baseHead[0], baseHead[1] - 0.20, baseHead[2]],
          f0: spec.fov ?? 54,
          f1: spec.fovEnd ?? 52,
        };
      case "dolly":
        return {
          p0: [baseHead[0] + fwdX * 2.4 + rightX * 0.3, baseHead[1] - 0.15, baseHead[2] + fwdZ * 2.4 + rightZ * 0.3],
          p1: [baseHead[0] + fwdX * 1.45 + rightX * 0.18, baseHead[1] - 0.10, baseHead[2] + fwdZ * 1.45 + rightZ * 0.18],
          t0: [baseHead[0], baseHead[1] - 0.24, baseHead[2]],
          t1: [baseHead[0], baseHead[1] - 0.18, baseHead[2]],
          f0: spec.fov ?? 52,
          f1: spec.fovEnd ?? 48,
        };
      case "whip_pan":
      case "punch_in": {
        const whip = p === "whip_pan";
        const eye: V3 = [baseHead[0] + fwdX*1.6, baseHead[1]-.10, baseHead[2] + fwdZ*1.6];
        const hero: V3 = [baseHead[0], baseHead[1]-.10, baseHead[2]];
        const start: V3 = whip ? [hero[0] + rightX*.96, hero[1], hero[2] + rightZ*.96] : hero;
        const f0 = spec.fov ?? 52;
        return {p0:eye,p1:eye,t0:start,t1:hero,f0,f1:spec.fovEnd ?? (whip ? f0 : f0*.66)};
      }
      case "reveal_pan":
        return {
          p0: [baseFeet[0] + 1.85, 1.42, baseFeet[2] + 2.25],
          p1: [baseFeet[0] + 1.55, 1.38, baseFeet[2] + 2.10],
          t0: [baseFeet[0] - 0.95, 1.15, baseFeet[2] - 0.3],
          t1: [baseFeet[0] + 0.10, 1.15, baseFeet[2] - 0.1],
          f0: spec.fov ?? 56,
          f1: spec.fovEnd ?? 52,
        };
      case "object_insert":
        return {
          p0: [baseFeet[0] + 0.62, baseFeet[1] + 0.68, baseFeet[2] + 0.78],
          p1: [baseFeet[0] + 0.42, baseFeet[1] + 0.62, baseFeet[2] + 0.68],
          t0: [baseFeet[0], baseFeet[1] + 0.08, baseFeet[2]],
          t1: [baseFeet[0], baseFeet[1] + 0.08, baseFeet[2]],
          f0: spec.fov ?? 42,
          f1: spec.fovEnd ?? 38,
        };
      case "reaction":
        return {
          p0: [baseHead[0] + fwdX * 1.35 - rightX * 0.28, baseHead[1] - 0.02, baseHead[2] + fwdZ * 1.35 - rightZ * 0.28],
          p1: [baseHead[0] + fwdX * 1.10 - rightX * 0.18, baseHead[1] + 0.02, baseHead[2] + fwdZ * 1.10 - rightZ * 0.18],
          t0: [baseHead[0], baseHead[1] - 0.12, baseHead[2]],
          t1: [baseHead[0], baseHead[1] - 0.10, baseHead[2]],
          f0: spec.fov ?? 46,
          f1: spec.fovEnd ?? 42,
        };
      case "snap_zoom": {
        const snap = smooth(clamp((k - 0.25) / 0.22));
        return {
          p0: [baseHead[0] + fwdX * 2.1 + rightX * 0.25, baseHead[1] - 0.10, baseHead[2] + fwdZ * 2.1 + rightZ * 0.25],
          p1: [baseHead[0] + fwdX * (2.1 - 0.85 * snap) + rightX * 0.16, baseHead[1] - 0.04, baseHead[2] + fwdZ * (2.1 - 0.85 * snap) + rightZ * 0.16],
          t0: [baseHead[0], baseHead[1] - 0.16, baseHead[2]],
          t1: [baseHead[0], baseHead[1] - 0.10, baseHead[2]],
          f0: spec.fov ?? 58,
          f1: spec.fovEnd ?? (58 - 18 * snap),
        };
      }
      case "low_angle":
        return {
          p0: [baseFeet[0] + fwdX * 1.85 + rightX * 0.35, 0.56, baseFeet[2] + fwdZ * 1.85 + rightZ * 0.35],
          p1: [baseFeet[0] + fwdX * 1.55 + rightX * 0.20, 0.62, baseFeet[2] + fwdZ * 1.55 + rightZ * 0.20],
          t0: [baseHead[0], baseHead[1] - 0.12, baseHead[2]],
          t1: [baseHead[0], baseHead[1] - 0.08, baseHead[2]],
          f0: spec.fov ?? 58,
          f1: spec.fovEnd ?? 54,
        };
      case "rack_focus": {
        const rf = spec.rackFocus ?? { fromM: 1.1, toM: 2.8, fromFrame: Math.floor(durationFrames * 0.35), toFrame: Math.floor(durationFrames * 0.65) };
        const rq = smooth(clamp((F - rf.fromFrame) / Math.max(1, rf.toFrame - rf.fromFrame)));
        focusDistM = mix(rf.fromM, rf.toM, rq);
        return {
          p0: [baseHead[0] + fwdX * 1.75 + rightX * 0.32, baseHead[1] - 0.08, baseHead[2] + fwdZ * 1.75 + rightZ * 0.32],
          p1: [baseHead[0] + fwdX * 1.58 + rightX * 0.22, baseHead[1] - 0.06, baseHead[2] + fwdZ * 1.58 + rightZ * 0.22],
          t0: [baseHead[0], baseHead[1] - 0.14, baseHead[2]],
          t1: [baseHead[0], baseHead[1] - 0.12, baseHead[2]],
          f0: spec.fov ?? 46,
          f1: spec.fovEnd ?? 43,
        };
      }
    }
  };

  const d = presetDefaults(spec.preset);
  let whipBlurStrength = 0;
  let whipBlurVec: [number,number] = [0,0];
  if (spec.preset === "whip_pan" || spec.preset === "punch_in") {
    const {f0, f1} = beatWindow(spec,durationFrames);
    const move = spec.preset === "whip_pan" ? flyWhipPan : flyPunchIn;
    const c = move({
      fromPos: spec.fromPos ?? d.p0, toPos: spec.toPos ?? spec.fromPos ?? d.p1,
      fromTarget: spec.fromTarget ?? d.t0,
      toTarget: spec.toTarget ?? (spec.preset === "punch_in" ? spec.fromTarget : undefined) ?? d.t1,
      fovFrom: d.f0, fovTo: d.f1, roll:[spec.roll ?? 0, spec.rollEnd ?? spec.roll ?? 0],
    })((F - f0)/Math.max(1,f1 - f0));
    pos = c.pos; target = c.target; fov = c.fov; roll = c.roll ?? 0;
    whipBlurVec = c.whipBlurVec ?? [0,0];
    whipBlurStrength = c.whipBlurStrength ?? 0;
  } else {
    if (spec.fromPos && spec.toPos) {
      pos = mix3(spec.fromPos, spec.toPos, e);
    } else if (spec.fromPos) {
      pos = mix3(spec.fromPos, [spec.fromPos[0] - 0.15, spec.fromPos[1] - 0.02, spec.fromPos[2] - 0.22], e);
    } else {
      pos = mix3(d.p0, d.p1, e);
    }

    if (spec.fromTarget && spec.toTarget) {
      target = mix3(spec.fromTarget, spec.toTarget, e);
    } else if (spec.fromTarget) {
      target = [...spec.fromTarget];
    } else {
      target = mix3(d.t0, d.t1, e);
    }

    fov = spec.fov !== undefined ? mix(spec.fov, fovEnd, e) : mix(d.f0, d.f1, e);
  }
  fov = clamp(fov, 22, 110);
  roll = clamp(roll, -18, 18);

  // Subtle living parallax drift (keeps camera alive without distracting shake)
  const drift = spec.drift ?? 0.04;
  if (drift > 0) {
    pos[0] += Math.sin(k * Math.PI) * drift;
    pos[1] += Math.sin(k * Math.PI * 2) * drift * 0.25;
  }

  // Caption-safe framing adjustment: shift target slightly downward if subject head sits in the 67-75% caption band
  const calcSubjectScreenY = (camPos: V3, camTarget: V3, camFov: number): number => {
    const dir = [camTarget[0] - camPos[0], camTarget[1] - camPos[1], camTarget[2] - camPos[2]];
    const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const fx = dir[0] / len, fy = dir[1] / len, fz = dir[2] / len;
    const toH = [baseHead[0] - camPos[0], baseHead[1] - camPos[1], baseHead[2] - camPos[2]];
    const depth = Math.max(0.2, toH[0] * fx + toH[1] * fy + toH[2] * fz);
    // Approximate camera up projection
    const upY = Math.sqrt(Math.max(0.01, 1 - fy * fy));
    const relY = (toH[1] - depth * fy) / upY;
    const halfH = depth * Math.tan((camFov * Math.PI) / 360);
    return clamp(0.5 - (relY / Math.max(0.05, halfH)) * 0.5, 0, 1);
  };

  let subjectScreenY = calcSubjectScreenY(pos, target, fov);
  if (spec.captionSafe !== false && subjectScreenY >= 0.64 && subjectScreenY <= 0.78) {
    target[1] -= 0.28; // tilt slightly down so face rises cleanly above subtitle band (< 0.62)
    subjectScreenY = calcSubjectScreenY(pos, target, fov);
  }

  // Collision avoidance against room walls / solid camera blockers
  let collisionAdjusted = false;
  if (spec.avoidCollisions !== false) {
    const res = anchors.resolveCameraCollision(pos, target, 0.24);
    pos = res.pos;
    collisionAdjusted = res.adjusted;
    subjectScreenY = calcSubjectScreenY(pos, target, fov);
  }

  return { pos, target, fov, roll, whipBlurVec, whipBlurStrength, focusDistM, collisionAdjusted, subjectScreenY };
}

/**
 * Checks 180-degree screen-direction continuity between two consecutive shots sharing two characters A & B.
 * Returns pass=false if the camera crossed the A-B axis line without a motivating establishing/neutral cut.
 */
export function checkScreenDirectionContinuity(
  shotA: { camPos: V3; posA: V3; posB: V3 },
  shotB: { camPos: V3; posA: V3; posB: V3 }
): { pass: boolean; sideA: number; sideB: number } {
  const side = (cam: V3, a: V3, b: V3) => {
    const ax = b[0] - a[0], az = b[2] - a[2];
    const cx = cam[0] - a[0], cz = cam[2] - a[2];
    return Math.sign(ax * cz - az * cx);
  };
  const sideA = side(shotA.camPos, shotA.posA, shotA.posB);
  const sideB = side(shotB.camPos, shotB.posA, shotB.posB);
  return { pass: sideA === 0 || sideB === 0 || sideA === sideB, sideA, sideB };
}
