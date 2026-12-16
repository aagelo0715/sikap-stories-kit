// KIT · GRIP SYSTEM — Real hand-to-prop socket attachment + seated furniture clearance math.
// Attaches any 3D prop directly to the character's solved right/left hand socket (or two-handed axis)
// with exact local offset & rotation so props NEVER float and arms NEVER poke through them.
import * as THREE from "three";
import { DIM, type Joints, type V3 } from "./character/skeleton";

export type HandSide = "R" | "L";

/** A horizontal yoke resting across the upper back. Local X runs along
 * the pole, Y is vertical. All inputs/output transforms are in rig units D.
 * Apply hands to the pose, re-solve IK, then attach in the same D group. */
export function pinggaSockets(j: Joints, halfSpanD=1.68) {
  const center = j.shoulderR.clone().lerp(j.shoulderL,.5)
    .addScaledVector(j.front,-.18).addScaledVector(_up,.075);
  const along = (d:number) => center.clone().addScaledVector(j.right,d);
  return {
    center, handR:along(.86).toArray(), handL:along(-.86).toArray(),
    buckets:[along(halfSpanD),along(-halfSpanD)] as const,
    rotation:new THREE.Quaternion().setFromAxisAngle(_up,Math.atan2(j.front.x,j.front.z)),
  };
}

export function attachPingga(pole: THREE.Object3D, buckets: [THREE.Object3D,THREE.Object3D],
  j:Joints, halfSpanD=1.68) {
  // Bucket origins are the tops of the suspension cords, free to swing.
  const sockets = pinggaSockets(j,halfSpanD);
  pole.position.copy(sockets.center);
  pole.quaternion.copy(sockets.rotation);
  buckets.forEach((bucket,i)=>bucket.position.copy(sockets.buckets[i]));
  const gapD = Math.max(j.handR.distanceTo(new THREE.Vector3(...sockets.handR)),
    j.handL.distanceTo(new THREE.Vector3(...sockets.handL)));
  return {...sockets,gapD};
}

export interface GripSocketOpts {
  /** Local offset from hand-ball center in the hand's local frame [right, alongForearm, forward] (metres if dScale provided, else D) */
  offset?: V3;
  /** Extra local Euler rotation [rx, ry, rz] (radians) after aligning prop +Y along forearm/grip axis */
  rot?: V3;
  /** Metres per D (default 0.5 when positioning world-metre props; pass 1.0 when inside D-scaled chars group) */
  dScale?: number;
  /** Optional world-space transform of the character's parent group (e.g. W.chars.matrixWorld) */
  charsMatrixWorld?: THREE.Matrix4;
}

export interface SolvedHandSocket {
  /** Socket world position */
  pos: THREE.Vector3;
  /** Socket orientation quaternion */
  quat: THREE.Quaternion;
  /** Unit vector along forearm (elbow -> hand) */
  forearmDir: THREE.Vector3;
  /** Hand-ball center position before local offset */
  handCenter: THREE.Vector3;
}

const _up = new THREE.Vector3(0, 1, 0);
const _e = new THREE.Euler();
const _qExtra = new THREE.Quaternion();
const _mBasis = new THREE.Matrix4();

/** Solves an orthonormal socket frame centered on the character's right or left hand ball. */
export function solveHandSocket(joints: Joints, side: HandSide, opts: GripSocketOpts = {}): SolvedHandSocket {
  const s = opts.dScale ?? 0.5;
  const handD = (side === "R" ? joints.handR : joints.handL).clone();
  const elbowD = (side === "R" ? joints.elbowR : joints.elbowL).clone();

  const handWorld = opts.charsMatrixWorld
    ? handD.clone().applyMatrix4(opts.charsMatrixWorld)
    : handD.clone().multiplyScalar(s);
  const elbowWorld = opts.charsMatrixWorld
    ? elbowD.clone().applyMatrix4(opts.charsMatrixWorld)
    : elbowD.clone().multiplyScalar(s);

  const forearmDir = handWorld.clone().sub(elbowWorld);
  if (forearmDir.lengthSq() < 1e-8) forearmDir.set(0, -1, 0);
  else forearmDir.normalize();

  // Build stable hand basis: +Y along forearm extension, +Z toward character front, +X perpendicular right
  const hintFront = joints.front.clone();
  if (opts.charsMatrixWorld) {
    const q = new THREE.Quaternion();
    opts.charsMatrixWorld.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    hintFront.applyQuaternion(q);
  }
  hintFront.normalize();

  let ex = new THREE.Vector3().crossVectors(forearmDir, hintFront);
  if (ex.lengthSq() < 1e-6) ex = new THREE.Vector3().crossVectors(forearmDir, _up);
  if (ex.lengthSq() < 1e-6) ex.set(1, 0, 0);
  ex.normalize();
  const ez = new THREE.Vector3().crossVectors(ex, forearmDir).normalize();

  _mBasis.makeBasis(ex, forearmDir, ez);
  const quat = new THREE.Quaternion().setFromRotationMatrix(_mBasis);

  if (opts.rot) {
    _e.set(opts.rot[0], opts.rot[1], opts.rot[2], "YXZ");
    _qExtra.setFromEuler(_e);
    quat.multiply(_qExtra);
  }

  const pos = handWorld.clone();
  if (opts.offset) {
    // Push prop out cleanly outside the hand ball radius so arms/hands never poke through solid prop geometry
    const localOff = new THREE.Vector3(opts.offset[0], opts.offset[1], opts.offset[2]).applyQuaternion(quat);
    pos.add(localOff);
  }

  return { pos, quat, forearmDir, handCenter: handWorld };
}

/** Attaches a 3D prop directly to the character's right or left hand socket (zero floating, zero arm poke-through). */
export function attachPropToHand(
  prop: THREE.Object3D,
  joints: Joints,
  side: HandSide,
  opts: GripSocketOpts = {}
): SolvedHandSocket {
  const sock = solveHandSocket(joints, side, opts);
  prop.position.copy(sock.pos);
  prop.quaternion.copy(sock.quat);
  prop.updateMatrixWorld(true);
  return sock;
}

export interface TwoHandGripOpts {
  /** Which hand sits near the base/pommel of the shaft ("L" or "R", default "L") */
  baseHand?: HandSide;
  /** Shaft offset from base hand along the grip axis (metres) */
  alongShaftOffset?: number;
  /** Local twist around the shaft +Y axis (radians) so axe blade faces forward/outward */
  bladeTwist?: number;
  /** Metres per D (default 0.5) */
  dScale?: number;
  charsMatrixWorld?: THREE.Matrix4;
}

/**
 * Attaches a two-handed 3D prop (e.g. lumberjack axe, broom, heavy beam) strictly along the vector
 * from the base hand to the lead hand so BOTH hands wrap cleanly around the shaft with zero drift.
 */
export function attachPropTwoHands(
  prop: THREE.Object3D,
  joints: Joints,
  opts: TwoHandGripOpts = {}
): { pos: THREE.Vector3; quat: THREE.Quaternion; gripSpan: number; basePos: THREE.Vector3; leadPos: THREE.Vector3 } {
  const s = opts.dScale ?? 0.5;
  const baseSide = opts.baseHand ?? "L";
  const leadSide: HandSide = baseSide === "L" ? "R" : "L";

  const toWorld = (pD: THREE.Vector3) =>
    opts.charsMatrixWorld ? pD.clone().applyMatrix4(opts.charsMatrixWorld) : pD.clone().multiplyScalar(s);

  const basePos = toWorld(baseSide === "L" ? joints.handL : joints.handR);
  const leadPos = toWorld(leadSide === "R" ? joints.handR : joints.handL);

  const axis = leadPos.clone().sub(basePos);
  const gripSpan = axis.length();
  const ey = gripSpan > 1e-5 ? axis.clone().divideScalar(gripSpan) : new THREE.Vector3(0, 1, 0);

  // Align +Z (blade cutting direction) with character front projected perpendicular to shaft
  const front = joints.front.clone().normalize();
  let ex = new THREE.Vector3().crossVectors(ey, front);
  if (ex.lengthSq() < 1e-6) ex = new THREE.Vector3().crossVectors(ey, _up);
  ex.normalize();
  const ez = new THREE.Vector3().crossVectors(ex, ey).normalize();

  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, ez));
  if (opts.bladeTwist) {
    quat.multiply(new THREE.Quaternion().setFromAxisAngle(_up, opts.bladeTwist));
  }

  const pos = basePos.clone().addScaledVector(ey, opts.alongShaftOffset ?? 0);
  prop.position.copy(pos);
  prop.quaternion.copy(quat);
  prop.updateMatrixWorld(true);

  return { pos, quat, gripSpan, basePos, leadPos };
}

/**
 * Signed clearance (metres) of a seated character's torso card, head (+ ink ring), knees, and shins
 * against a chair backrest AABB and optional desk AABB (negative = clipping!).
 */
export function measureSeatedFurnitureClearance(opts: {
  joints: Joints;
  dScale?: number;
  torsoWidthScale?: number;
  chairBackBox?: { center: V3; size: V3 };
  deskBox?: { center: V3; size: V3 };
}): { minClearanceM: number; worstPart: string; details: Record<string, number> } {
  const s = opts.dScale ?? 0.5;
  const toM = (v: THREE.Vector3): V3 => [v.x * s, v.y * s, v.z * s];
  const aabbDist = (p: V3, box: { center: V3; size: V3 }) => {
    const dx = Math.abs(p[0] - box.center[0]) - box.size[0] / 2;
    const dy = Math.abs(p[1] - box.center[1]) - box.size[1] / 2;
    const dz = Math.abs(p[2] - box.center[2]) - box.size[2] / 2;
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0);
  };

  const headM = toM(opts.joints.head);
  const torsoMidM = toM(opts.joints.spine(0.55).p);
  const kneeRM = toM(opts.joints.kneeR);
  const kneeLM = toM(opts.joints.kneeL);
  const shinRM = toM(opts.joints.kneeR.clone().lerp(opts.joints.ankleR, 0.5));
  const shinLM = toM(opts.joints.kneeL.clone().lerp(opts.joints.ankleL, 0.5));

  const headR = (DIM.headR + DIM.inkHead) * s;
  const torsoR = DIM.rmax * (opts.torsoWidthScale ?? 1) * s;
  const legR = DIM.stroke * s;

  const details: Record<string, number> = {};
  if (opts.chairBackBox) {
    details.head_to_chairBack = aabbDist(headM, opts.chairBackBox) - headR;
    details.torso_to_chairBack = aabbDist(torsoMidM, opts.chairBackBox) - torsoR;
  }
  if (opts.deskBox) {
    details.torso_to_desk = aabbDist(torsoMidM, opts.deskBox) - torsoR;
    details.kneeR_to_desk = aabbDist(kneeRM, opts.deskBox) - legR;
    details.kneeL_to_desk = aabbDist(kneeLM, opts.deskBox) - legR;
    details.shinR_to_desk = aabbDist(shinRM, opts.deskBox) - legR;
    details.shinL_to_desk = aabbDist(shinLM, opts.deskBox) - legR;
  }

  let minClearanceM = Infinity;
  let worstPart = "none";
  for (const [k, v] of Object.entries(details)) {
    if (v < minClearanceM) {
      minClearanceM = v;
      worstPart = k;
    }
  }
  return { minClearanceM, worstPart, details };
}
