// KIT · FLYING CAMERAS — Reusable dramatic 3D camera sweeps (dolly-zooms, overhead crane drops,
// heroic low-angle pushes, orbit arcs) built to pass Rule 13 (maxTurnDeg <= 2 outside declared sweeps/cuts).
import * as THREE from "three";
import { clamp, mix, mix3, smooth } from "./character/motion";
import type { CamFrame, V3 } from "../checkers/camera_check";

export interface FlyingShotSegment {
  id: string;
  from: number;
  to: number; // inclusive
  /** Declare fast sweep sub-range if intentionally exceeding 2 deg/f (Rule 13 whip-sweep) */
  isWhipSweep?: boolean;
  evalFrame: (localT01: number, localFrame: number) => CamFrame;
}

/**
 * Dolly-Zoom (Vertigo / Hero Reveal): pushes camera toward/away from target while counter-adjusting FOV
 * so the hero stays steady in frame while the background dramatically expands or compresses.
 */
export function flyDollyZoom(opts: {
  target: V3;
  startDir: V3;
  distFrom: number;
  distTo: number;
  fovFrom?: number;
  fovTo?: number;
  heightOffset?: [number, number];
  roll?: [number, number];
}): (t01: number) => CamFrame {
  const f0 = opts.fovFrom ?? 52;
  const f1 = opts.fovTo ?? 82;
  const len = Math.hypot(opts.startDir[0], opts.startDir[1], opts.startDir[2]) || 1;
  const ux = opts.startDir[0] / len, uy = opts.startDir[1] / len, uz = opts.startDir[2] / len;
  return (t01: number) => {
    const e = smooth(clamp(t01));
    const d = mix(opts.distFrom, opts.distTo, e);
    const dy = opts.heightOffset ? mix(opts.heightOffset[0], opts.heightOffset[1], e) : 0;
    return {
      pos: [opts.target[0] + ux * d, opts.target[1] + uy * d + dy, opts.target[2] + uz * d],
      target: [...opts.target],
      fov: clamp(mix(f0, f1, e), 24, 110),
      roll: opts.roll ? clamp(mix(opts.roll[0], opts.roll[1], e), -18, 18) : 0,
    };
  };
}

/**
 * Overhead Crane Drop: swoops gracefully from high room rafters down to eye/chest level while pushing in.
 * Respects Rule 13 (<= 2 deg/frame turn rate when duration >= 28 frames).
 */
export function flyCraneDrop(opts: {
  fromPos: V3;
  toPos: V3;
  fromTarget: V3;
  toTarget: V3;
  fovFrom?: number;
  fovTo?: number;
  arcSideM?: number;
}): (t01: number) => CamFrame {
  return (t01: number) => {
    const e = smooth(clamp(t01));
    const pos = mix3(opts.fromPos, opts.toPos, e);
    if (opts.arcSideM) pos[0] += Math.sin(Math.PI * e) * opts.arcSideM;
    return {
      pos,
      target: mix3(opts.fromTarget, opts.toTarget, e),
      fov: clamp(mix(opts.fovFrom ?? 72, opts.fovTo ?? 54, e), 24, 110),
      roll: 1.4 * Math.sin(Math.PI * e),
    };
  };
}

/**
 * Heroic Low-Angle Push: low camera near floor tilting up toward the hero + gradual dutch roll for dramatic scale.
 */
export function flyHeroLowAngle(opts: {
  heroFeet: V3;
  heroHead: V3;
  yaw: number;
  distFrom?: number;
  distTo?: number;
  fovFrom?: number;
  fovTo?: number;
  rollEnd?: number;
}): (t01: number) => CamFrame {
  const fx = Math.sin(opts.yaw), fz = Math.cos(opts.yaw);
  const rx = -Math.cos(opts.yaw), rz = Math.sin(opts.yaw);
  return (t01: number) => {
    const e = clamp(t01) * (1.18 - 0.18 * clamp(t01));
    const d = mix(opts.distFrom ?? 2.35, opts.distTo ?? 1.45, e);
    const lat = mix(0.45, 0.15, e);
    return {
      pos: [opts.heroFeet[0] + fx * d + rx * lat, opts.heroFeet[1] + mix(0.42, 0.56, e), opts.heroFeet[2] + fz * d + rz * lat],
      target: [opts.heroHead[0], mix(opts.heroHead[1] - 0.16, opts.heroHead[1] - 0.04, e), opts.heroHead[2]],
      fov: clamp(mix(opts.fovFrom ?? 66, opts.fovTo ?? 54, e), 24, 110),
      roll: clamp(mix(0, opts.rollEnd ?? -4.5, smooth(t01)), -18, 18),
    };
  };
}

/** Smooth horizontal orbital sweep around a hero object or character (great for feature montage beats!). */
export function flyOrbitSweep(opts: {
  center: V3;
  radiusFrom: number;
  radiusTo: number;
  angleFromRad: number;
  angleToRad: number;
  heightFrom: number;
  heightTo: number;
  fovFrom?: number;
  fovTo?: number;
}): (t01: number) => CamFrame {
  return (t01: number) => {
    const e = smooth(clamp(t01));
    const r = mix(opts.radiusFrom, opts.radiusTo, e);
    const a = mix(opts.angleFromRad, opts.angleToRad, e);
    const y = mix(opts.heightFrom, opts.heightTo, e);
    return {
      pos: [opts.center[0] + Math.sin(a) * r, y, opts.center[2] + Math.cos(a) * r],
      target: [...opts.center],
      fov: clamp(mix(opts.fovFrom ?? 62, opts.fovTo ?? 52, e), 24, 110),
      roll: 0,
    };
  };
}

/** Composes multiple FlyingShotSegments into a pure shot(F) function + cuts + sweeps ready for checkers/camera_check.ts. */
export function composeFlyingShots(segments: FlyingShotSegment[]): {
  shot: (F: number) => CamFrame;
  cuts: number[];
  sweeps: { f0: number; f1: number }[];
} {
  const sorted = [...segments].sort((a, b) => a.from - b.from);
  const cuts: number[] = [];
  const sweeps: { f0: number; f1: number }[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0) cuts.push(sorted[i].from);
    const move = sorted[i].evalFrame;
    if (sorted[i].isWhipSweep || ("isWhipSweep" in move && move.isWhipSweep)) sweeps.push({ f0: sorted[i].from, f1: sorted[i].to });
  }
  const shot = (F: number): CamFrame => {
    const seg = sorted.find((s) => F >= s.from && F <= s.to) ?? sorted[sorted.length - 1];
    const lf = clamp(F - seg.from, 0, Math.max(0, seg.to - seg.from));
    const t01 = lf / Math.max(1, seg.to - seg.from);
    return seg.evalFrame(t01, lf);
  };
  return { shot, cuts, sweeps };
}

export interface BeatMove {
  fromPos: V3;
  toPos?: V3;
  fromTarget: V3;
  toTarget?: V3;
  fovFrom?: number;
  fovTo?: number;
  roll?: [number, number];
}

/** Pure, normalized move. The pan occupies 80% of the beat, leaving two frames to settle. */
export function flyWhipPan(o: BeatMove) {
  const end = o.toTarget ?? o.fromTarget;
  const eye = o.toPos ?? o.fromPos;
  // Project the change of view onto camera right/up, including reversed and vertical sweeps.
  const a = new THREE.Vector3(...o.fromTarget).sub(new THREE.Vector3(...o.fromPos)).normalize();
  const b = new THREE.Vector3(...end).sub(new THREE.Vector3(...eye)).normalize();
  const right = a.clone().cross(new THREE.Vector3(0,1,0)).normalize();
  const up = right.clone().cross(a);
  const dx = b.dot(right), dy = b.dot(up);
  const length = Math.hypot(dx,dy) || 1;
  const run = (t01: number): CamFrame => {
    const t = clamp(t01), u = clamp(t / .80), settle = clamp((t - .80) / .20);
    const e = 1.022 * smooth(u) - .022 * smooth(settle);
    const strength = t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI*t)**2;
    return {
      pos: mix3(o.fromPos, eye, e), target: mix3(o.fromTarget, end, e),
      fov: clamp(mix(o.fovFrom ?? 54, o.fovTo ?? o.fovFrom ?? 54, e), 22, 110),
      roll: mix(o.roll?.[0] ?? 0, o.roll?.[1] ?? 0, e) + 1.3 * strength,
      whipBlurVec: [.049 * dx / length, .028 * dy / length], whipBlurStrength: strength,
    };
  };
  return Object.assign(run, {isWhipSweep:true});
}

/** Snap the lens, with a small Dutch kick that returns exactly to the authored roll. */
export function flyPunchIn(o: BeatMove) {
  return (t01: number): CamFrame => {
    const t = clamp(t01), e = 1 - (1 - t)**3;
    const kick = t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI*t);
    return {
      pos: mix3(o.fromPos, o.toPos ?? o.fromPos, e),
      target: mix3(o.fromTarget, o.toTarget ?? o.fromTarget, e),
      fov: clamp(mix(o.fovFrom ?? 52, o.fovTo ?? (o.fovFrom ?? 52)*.66, e),22,110),
      roll: mix(o.roll?.[0] ?? 0,o.roll?.[1] ?? 0,e) + kick*(.46 + .96*Math.sin(2*Math.PI*t)),
      whipBlurVec: [.006, -.011], whipBlurStrength: .42*kick,
    };
  };
}
