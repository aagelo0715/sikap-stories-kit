// KIT · ZERO-WASM DETERMINISTIC PHYSICS PLAYBACK (O(1) per frame!)
// Reads pre-baked Rapier 3D rigid-body transforms (`physics_bake.json`) inside Remotion/Three.js
// as a pure function of `frame` — zero WASM load, zero simulation drift, bit-identical across
// arbitrary seeks, 540x960 previews, and 1080x1920 `shots_lock.json` partial renders.
import * as THREE from "three";

/** Compact baked rigid-body sample for one frame: [x, y, z, qx, qy, qz, qw] */
export type BakedTransformTuple = [number, number, number, number, number, number, number];

export interface PhysicsBakeMeta {
  version: "1.0";
  engine: "@dimforge/rapier3d-compat";
  fps: number;
  substepsPerFrame: number;
  fixedDt: number;
  frames: number;
  prerollFrames: number;
  gravity: [number, number, number];
}

export interface PhysicsBakeFile {
  meta: PhysicsBakeMeta;
  /** Map of rigid-body ID -> array of length `meta.frames`, each [x, y, z, qx, qy, qz, qw]. */
  bodies: Record<string, BakedTransformTuple[]>;
  /** Optional frame markers for recorded events (e.g. detach, impact, impulse) for SFX alignment. */
  events?: Array<{ frame: number; bodyId: string; type: string; detail?: string }>;
}

export interface BakedPose {
  pos: [number, number, number];
  quat: [number, number, number, number];
}

const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();

/**
 * Pure O(1) lookup of a baked rigid body's world transform at `frame`.
 * Supports integer frames (exact bit-identical lookup) and fractional frames (linear lerp + quaternion slerp).
 */
export function getBakedPose(bake: PhysicsBakeFile, id: string, frame: number): BakedPose {
  const track = bake.bodies[id];
  if (!track || track.length === 0) {
    throw new Error(`getBakedPose: body "${id}" not found in physics bake (available: ${Object.keys(bake.bodies).join(", ")})`);
  }
  const maxIdx = track.length - 1;
  const clamped = Math.max(0, Math.min(maxIdx, frame));
  const i0 = Math.floor(clamped);
  const alpha = clamped - i0;

  if (alpha <= 1e-6 || i0 >= maxIdx) {
    const t = track[i0];
    return {
      pos: [t[0], t[1], t[2]],
      quat: [t[3], t[4], t[5], t[6]],
    };
  }

  const a = track[i0];
  const b = track[i0 + 1];
  _qA.set(a[3], a[4], a[5], a[6]);
  _qB.set(b[3], b[4], b[5], b[6]);
  _qOut.copy(_qA).slerp(_qB, alpha);

  return {
    pos: [
      a[0] + (b[0] - a[0]) * alpha,
      a[1] + (b[1] - a[1]) * alpha,
      a[2] + (b[2] - a[2]) * alpha,
    ],
    quat: [_qOut.x, _qOut.y, _qOut.z, _qOut.w],
  };
}

/**
 * Convenience helper: writes a baked pose directly into a Three.js Object3D's position & quaternion.
 * Returns the applied `BakedPose` for chaining (e.g. contact shadows or camera focus).
 */
export function applyBakedPose(
  obj: THREE.Object3D,
  bake: PhysicsBakeFile,
  id: string,
  frame: number,
  offset?: [number, number, number]
): BakedPose {
  const pose = getBakedPose(bake, id, frame);
  if (offset) {
    obj.position.set(pose.pos[0] + offset[0], pose.pos[1] + offset[1], pose.pos[2] + offset[2]);
  } else {
    obj.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
  }
  obj.quaternion.set(pose.quat[0], pose.quat[1], pose.quat[2], pose.quat[3]);
  return pose;
}

/**
 * Returns approximate linear velocity (m/s) of a baked body at `frame` via finite difference
 * (useful for contact SFX gating or impact dust bursts).
 */
export function getBakedVelocity(bake: PhysicsBakeFile, id: string, frame: number): [number, number, number] {
  const track = bake.bodies[id];
  if (!track || track.length < 2) return [0, 0, 0];
  const maxIdx = track.length - 1;
  const i = Math.max(0, Math.min(maxIdx, Math.round(frame)));
  const i0 = Math.max(0, i - 1);
  const i1 = Math.min(maxIdx, i + 1);
  const dt = Math.max(1, i1 - i0) / (bake.meta.fps || 30);
  const a = track[i0];
  const b = track[i1];
  return [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt, (b[2] - a[2]) / dt];
}
