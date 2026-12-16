// KIT · OFFLINE DETERMINISTIC RAPIER 3D PHYSICS BAKER (Node-only!)
// Powered by @dimforge/rapier3d-compat (Rust/WASM).
// ARCHITECTURE RULE: NEVER run live physics inside Remotion's useFrame loop.
// Always simulate offline in Node at fixed 1/120 s substeps (4 substeps per 30 fps frame),
// bake every rigid body's [x, y, z, qx, qy, qz, qw] into shorts/<name>/physics_bake.json,
// and read back in Three.js/Remotion via kit/physics_playback.ts (`getBakedPose`).
import * as fs from "node:fs";
import * as path from "node:path";
import RAPIER from "@dimforge/rapier3d-compat";
import type {
  BakedTransformTuple,
  PhysicsBakeFile,
} from "./physics_playback";

export type Vec3 = [number, number, number];
export type Quat4 = [number, number, number, number];

export type ColliderShapeSpec =
  | { shape: "box"; halfExtents: Vec3 }
  | { shape: "sphere"; radius: number }
  | { shape: "cylinder"; halfHeight: number; radius: number }
  | { shape: "capsule"; halfHeight: number; radius: number };

export interface KinematicPoseSample {
  pos: Vec3;
  quat?: Quat4;
}

export interface PhysicsBodySpec {
  id: string;
  type: "fixed" | "dynamic" | "kinematicPositionBased";
  /** Initial world position [x, y, z] in metres */
  pos: Vec3;
  /** Initial world quaternion [qx, qy, qz, qw] (default identity [0, 0, 0, 1]) */
  quat?: Quat4;
  collider: ColliderShapeSpec;
  /** Material & dynamics tuning */
  mass?: number;
  density?: number;
  friction?: number;
  restitution?: number;
  linearDamping?: number;
  angularDamping?: number;
  /** Initial velocities (dynamic bodies only) */
  linvel?: Vec3;
  angvel?: Vec3;
  /** Enable Continuous Collision Detection for fast moving props (e.g. train, hurled debris) */
  ccd?: boolean;
  /** Lock specific translation/rotation axes */
  lockRotations?: boolean;
  lockTranslations?: boolean;
  /**
   * Pure deterministic driver for `kinematicPositionBased` bodies (e.g. character hands/feet
   * from layout.ts / acting.ts) OR for a carried dynamic prop BEFORE `detachAtFrame`.
   * Evaluated at continuous frame time `f` (can be fractional during 1/120 s substeps!).
   */
  kinematicTrack?: (frame: number) => KinematicPoseSample;
  /**
   * Optional exact frame at which a kinematically carried body detaches into full dynamic physics,
   * inheriting its exact kinematic linear velocity from the previous substep!
   */
  detachAtFrame?: number;
  /** Optional impulse applied on the exact frame `detachAtFrame` fires */
  detachImpulse?: Vec3;
  detachTorqueImpulse?: Vec3;
  /** Include this body in the baked JSON output (default: true for dynamic/kinematic, false for fixed) */
  record?: boolean;
}

export type PhysicsJointSpec =
  | {
      id: string;
      type: "revolute";
      bodyA: string;
      bodyB: string;
      anchorA: Vec3;
      anchorB: Vec3;
      axis: Vec3;
      limits?: [number, number];
      /** Optional exact frame to sever/release this joint */
      detachAtFrame?: number;
    }
  | {
      id: string;
      type: "spherical";
      bodyA: string;
      bodyB: string;
      anchorA: Vec3;
      anchorB: Vec3;
      detachAtFrame?: number;
    }
  | {
      id: string;
      type: "spring";
      bodyA: string;
      bodyB: string;
      anchorA: Vec3;
      anchorB: Vec3;
      restLength: number;
      stiffness: number;
      damping: number;
      detachAtFrame?: number;
    }
  | {
      id: string;
      type: "rope";
      bodyA: string;
      bodyB: string;
      anchorA: Vec3;
      anchorB: Vec3;
      length: number;
      detachAtFrame?: number;
    }
  | {
      id: string;
      type: "fixed";
      bodyA: string;
      bodyB: string;
      anchorA: Vec3;
      anchorB: Vec3;
      frameA?: Quat4;
      frameB?: Quat4;
      detachAtFrame?: number;
    };

export type PhysicsEventSpec =
  | {
      frame: number;
      type: "applyImpulse";
      bodyId: string;
      impulse: Vec3;
      torqueImpulse?: Vec3;
      /** Optional world-space point for off-center impulse (tumbling / spin) */
      point?: Vec3;
    }
  | {
      frame: number;
      type: "setVelocity";
      bodyId: string;
      linvel?: Vec3;
      angvel?: Vec3;
    }
  | {
      frame: number;
      type: "detachJoint";
      jointId: string;
    };

export interface PhysicsBakeConfig {
  /** Total timeline frames to bake (0 .. frames - 1) */
  frames: number;
  /** Timeline frame rate (default 30) */
  fps?: number;
  /** Physics substeps per timeline frame (default 4 -> 1/120 s fixed substep at 30 fps!) */
  substepsPerFrame?: number;
  /** Gravity vector in m/s^2 (default [0, -9.81, 0]) */
  gravity?: Vec3;
  /** Optional pre-roll frames BEFORE f0 to settle stacked sacks, gravel, or clutter cleanly (default 0) */
  prerollFrames?: number;
  /**
   * Optional physics timeScale multiplier (constant or per-frame curve, e.g. 0.25 during slow-mo taho bucket drop!).
   * Clamped to [0.02, 4.0] so Rapier solver remains rock-solid.
   */
  timeScale?: number | ((frame: number) => number);
  bodies: PhysicsBodySpec[];
  joints?: PhysicsJointSpec[];
  events?: PhysicsEventSpec[];
}

let _rapierInitPromise: Promise<void> | null = null;
async function ensureRapier(): Promise<void> {
  if (!_rapierInitPromise) {
    _rapierInitPromise = RAPIER.init();
  }
  await _rapierInitPromise;
}

const toV = (v: Vec3) => new RAPIER.Vector3(v[0], v[1], v[2]);
const toQ = (q?: Quat4) =>
  q ? new RAPIER.Quaternion(q[0], q[1], q[2], q[3]) : new RAPIER.Quaternion(0, 0, 0, 1);

function makeColliderDesc(spec: ColliderShapeSpec): RAPIER.ColliderDesc {
  switch (spec.shape) {
    case "box":
      return RAPIER.ColliderDesc.cuboid(spec.halfExtents[0], spec.halfExtents[1], spec.halfExtents[2]);
    case "sphere":
      return RAPIER.ColliderDesc.ball(spec.radius);
    case "cylinder":
      return RAPIER.ColliderDesc.cylinder(spec.halfHeight, spec.radius);
    case "capsule":
      return RAPIER.ColliderDesc.capsule(spec.halfHeight, spec.radius);
  }
}

/**
 * Simulates a deterministic Rapier 3D world offline in Node and returns a `PhysicsBakeFile`
 * containing every recorded rigid body's [x, y, z, qx, qy, qz, qw] at each timeline frame.
 */
export async function bakePhysicsScene(cfg: PhysicsBakeConfig): Promise<PhysicsBakeFile> {
  await ensureRapier();

  const fps = cfg.fps ?? 30;
  const substeps = Math.max(1, Math.round(cfg.substepsPerFrame ?? 4));
  const baseSubDt = 1 / (fps * substeps);
  const gravity: Vec3 = cfg.gravity ?? [0, -9.81, 0];
  const preroll = Math.max(0, Math.round(cfg.prerollFrames ?? 0));
  const totalFrames = Math.max(1, Math.round(cfg.frames));

  const world = new RAPIER.World(toV(gravity));
  world.timestep = baseSubDt;
  // Tight solver iterations & small allowed linear error keep high-speed drops free of visible floor penetration
  world.integrationParameters.numSolverIterations = 8;
  world.integrationParameters.normalizedAllowedLinearError = 0.0005;

  try {
    const bodyMap = new Map<string, RAPIER.RigidBody>();
    const specMap = new Map<string, PhysicsBodySpec>();
    const jointMap = new Map<string, RAPIER.ImpulseJoint>();
    const recordedIds: string[] = [];
    const prevKinPos = new Map<string, Vec3>();
    const detachedBodies = new Set<string>();
    const eventLog: Array<{ frame: number; bodyId: string; type: string; detail?: string }> = [];

    // 1. Create rigid bodies & colliders in deterministic declaration order
    for (const spec of cfg.bodies) {
      if (bodyMap.has(spec.id)) {
        throw new Error(`bakePhysicsScene: duplicate body id "${spec.id}"`);
      }
      // If a dynamic body starts carried by a kinematicTrack until detachAtFrame, spawn as KinematicPositionBased first!
      const startsKinematic =
        spec.type === "kinematicPositionBased" ||
        (spec.type === "dynamic" && spec.kinematicTrack !== undefined && (spec.detachAtFrame ?? -1) > 0);

      let rbDesc: RAPIER.RigidBodyDesc;
      if (spec.type === "fixed") {
        rbDesc = RAPIER.RigidBodyDesc.fixed();
      } else if (startsKinematic) {
        rbDesc = RAPIER.RigidBodyDesc.kinematicPositionBased();
      } else {
        rbDesc = RAPIER.RigidBodyDesc.dynamic();
      }

      const initSample = spec.kinematicTrack ? spec.kinematicTrack(0) : null;
      const initPos = initSample ? initSample.pos : spec.pos;
      const initQuat = initSample?.quat ?? spec.quat;

      rbDesc.setTranslation(initPos[0], initPos[1], initPos[2]);
      if (initQuat) rbDesc.setRotation(toQ(initQuat));
      if (spec.linearDamping !== undefined) rbDesc.setLinearDamping(spec.linearDamping);
      if (spec.angularDamping !== undefined) rbDesc.setAngularDamping(spec.angularDamping);
      if (spec.ccd) rbDesc.setCcdEnabled(true);
      if (spec.lockRotations) rbDesc.lockRotations();
      if (spec.lockTranslations) rbDesc.lockTranslations();

      const rb = world.createRigidBody(rbDesc);

      if (!startsKinematic && spec.type === "dynamic") {
        if (spec.linvel) rb.setLinvel(toV(spec.linvel), true);
        if (spec.angvel) rb.setAngvel(toV(spec.angvel), true);
      }

      const colDesc = makeColliderDesc(spec.collider);
      if (spec.mass !== undefined) colDesc.setMass(spec.mass);
      else if (spec.density !== undefined) colDesc.setDensity(spec.density);
      if (spec.friction !== undefined) colDesc.setFriction(spec.friction);
      if (spec.restitution !== undefined) colDesc.setRestitution(spec.restitution);
      world.createCollider(colDesc, rb);

      bodyMap.set(spec.id, rb);
      specMap.set(spec.id, spec);
      prevKinPos.set(spec.id, [...initPos]);

      const shouldRecord = spec.record ?? spec.type !== "fixed";
      if (shouldRecord) recordedIds.push(spec.id);
    }

    // 2. Create joints (revolute, spherical, spring, rope, fixed)
    const jointSpecs = cfg.joints ?? [];
    for (const j of jointSpecs) {
      const bA = bodyMap.get(j.bodyA);
      const bB = bodyMap.get(j.bodyB);
      if (!bA || !bB) {
        throw new Error(`bakePhysicsScene: joint "${j.id}" references missing body (${j.bodyA}, ${j.bodyB})`);
      }
      let jd: RAPIER.JointData;
      switch (j.type) {
        case "revolute":
          jd = RAPIER.JointData.revolute(toV(j.anchorA), toV(j.anchorB), toV(j.axis));
          if (j.limits) {
            jd.limitsEnabled = true;
            jd.limits = [j.limits[0], j.limits[1]];
          }
          break;
        case "spherical":
          jd = RAPIER.JointData.spherical(toV(j.anchorA), toV(j.anchorB));
          break;
        case "spring":
          jd = RAPIER.JointData.spring(j.restLength, j.stiffness, j.damping, toV(j.anchorA), toV(j.anchorB));
          break;
        case "rope":
          jd = RAPIER.JointData.rope(j.length, toV(j.anchorA), toV(j.anchorB));
          break;
        case "fixed":
          jd = RAPIER.JointData.fixed(toV(j.anchorA), toQ(j.frameA), toV(j.anchorB), toQ(j.frameB));
          break;
      }
      const handle = world.createImpulseJoint(jd, bA, bB, true);
      jointMap.set(j.id, handle);
    }

    // Index timed events by frame
    const eventsByFrame = new Map<number, PhysicsEventSpec[]>();
    for (const ev of cfg.events ?? []) {
      const f = Math.round(ev.frame);
      if (!eventsByFrame.has(f)) eventsByFrame.set(f, []);
      eventsByFrame.get(f)!.push(ev);
    }

    const resolveTimeScale = (frame: number): number => {
      const raw = typeof cfg.timeScale === "function" ? cfg.timeScale(frame) : (cfg.timeScale ?? 1.0);
      return Math.max(0.02, Math.min(4.0, raw));
    };

    const stepSubframe = (simFrame: number, dt: number) => {
      world.timestep = dt;

      // Update kinematic position-based bodies cleanly at continuous simFrame
      for (const [id, spec] of specMap.entries()) {
        if (!spec.kinematicTrack) continue;
        if (detachedBodies.has(id)) continue;
        const rb = bodyMap.get(id)!;
        if (rb.bodyType() !== RAPIER.RigidBodyType.KinematicPositionBased) continue;
        const sample = spec.kinematicTrack(Math.max(0, simFrame));
        rb.setNextKinematicTranslation(toV(sample.pos));
        if (sample.quat) rb.setNextKinematicRotation(toQ(sample.quat));
      }

      world.step();

      // Track last kinematic positions for smooth velocity inheritance on detach
      for (const [id, spec] of specMap.entries()) {
        if (!spec.kinematicTrack || detachedBodies.has(id)) continue;
        const rb = bodyMap.get(id)!;
        const t = rb.translation();
        prevKinPos.set(id, [t.x, t.y, t.z]);
      }
    };

    // 3. Optional pre-roll settling BEFORE frame 0 (settles stacked sacks, gravel, clutter with zero clipping!)
    for (let pf = 0; pf < preroll; pf++) {
      for (let s = 0; s < substeps; s++) {
        stepSubframe(0, baseSubDt);
      }
    }

    // 4. Allocate output arrays
    const bodiesOut: Record<string, BakedTransformTuple[]> = {};
    for (const id of recordedIds) {
      bodiesOut[id] = new Array(totalFrames);
    }

    const sampleNow = (frameIdx: number) => {
      for (const id of recordedIds) {
        const rb = bodyMap.get(id)!;
        const t = rb.translation();
        const r = rb.rotation();
        bodiesOut[id][frameIdx] = [t.x, t.y, t.z, r.x, r.y, r.z, r.w];
      }
    };

    const processFrameTriggers = (f: number) => {
      // A) Body kinematic -> dynamic detachAtFrame (inherits exact kinematic velocity!)
      for (const [id, spec] of specMap.entries()) {
        if (spec.detachAtFrame !== undefined && Math.round(spec.detachAtFrame) === f && !detachedBodies.has(id)) {
          const rb = bodyMap.get(id)!;
          detachedBodies.add(id);

          // Estimate instantaneous velocity from kinematicTrack around frame f
          let vx = 0, vy = 0, vz = 0;
          if (spec.kinematicTrack) {
            const p0 = spec.kinematicTrack(Math.max(0, f - 0.25)).pos;
            const p1 = spec.kinematicTrack(f).pos;
            const dSec = 0.25 / fps;
            vx = (p1[0] - p0[0]) / dSec;
            vy = (p1[1] - p0[1]) / dSec;
            vz = (p1[2] - p0[2]) / dSec;
          }
          rb.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
          rb.setLinvel(toV([vx, vy, vz]), true);
          if (spec.detachImpulse) rb.applyImpulse(toV(spec.detachImpulse), true);
          if (spec.detachTorqueImpulse) rb.applyTorqueImpulse(toV(spec.detachTorqueImpulse), true);
          eventLog.push({ frame: f, bodyId: id, type: "detachBody", detail: `v=[${vx.toFixed(2)},${vy.toFixed(2)},${vz.toFixed(2)}]` });
        }
      }

      // B) Joint detachAtFrame
      for (const j of jointSpecs) {
        if (j.detachAtFrame !== undefined && Math.round(j.detachAtFrame) === f) {
          const handle = jointMap.get(j.id);
          if (handle) {
            world.removeImpulseJoint(handle, true);
            jointMap.delete(j.id);
            eventLog.push({ frame: f, bodyId: j.bodyB, type: "detachJoint", detail: j.id });
          }
        }
      }

      // C) Explicit timed impulse / velocity / joint-detach events
      const evs = eventsByFrame.get(f);
      if (evs) {
        for (const ev of evs) {
          if (ev.type === "detachJoint") {
            const handle = jointMap.get(ev.jointId);
            if (handle) {
              world.removeImpulseJoint(handle, true);
              jointMap.delete(ev.jointId);
              eventLog.push({ frame: f, bodyId: ev.jointId, type: "detachJoint" });
            }
          } else if (ev.type === "applyImpulse") {
            const rb = bodyMap.get(ev.bodyId);
            if (rb) {
              if (ev.point) rb.applyImpulseAtPoint(toV(ev.impulse), toV(ev.point), true);
              else rb.applyImpulse(toV(ev.impulse), true);
              if (ev.torqueImpulse) rb.applyTorqueImpulse(toV(ev.torqueImpulse), true);
              eventLog.push({ frame: f, bodyId: ev.bodyId, type: "applyImpulse" });
            }
          } else if (ev.type === "setVelocity") {
            const rb = bodyMap.get(ev.bodyId);
            if (rb) {
              if (ev.linvel) rb.setLinvel(toV(ev.linvel), true);
              if (ev.angvel) rb.setAngvel(toV(ev.angvel), true);
              eventLog.push({ frame: f, bodyId: ev.bodyId, type: "setVelocity" });
            }
          }
        }
      }
    };

    // 5. Record frame 0 (post-preroll state) then step frames 1 .. totalFrames - 1
    processFrameTriggers(0);
    sampleNow(0);

    for (let f = 1; f < totalFrames; f++) {
      processFrameTriggers(f);
      const scale = resolveTimeScale(f);
      const dt = baseSubDt * scale;
      for (let s = 0; s < substeps; s++) {
        const simF = f - 1 + (s + 1) / substeps;
        stepSubframe(simF, dt);
      }
      sampleNow(f);
    }

    return {
      meta: {
        version: "1.0",
        engine: "@dimforge/rapier3d-compat",
        fps,
        substepsPerFrame: substeps,
        fixedDt: baseSubDt,
        frames: totalFrames,
        prerollFrames: preroll,
        gravity,
      },
      bodies: bodiesOut,
      events: eventLog,
    };
  } finally {
    world.free();
  }
}

/** Writes a deterministic `PhysicsBakeFile` to disk (e.g. `shorts/<name>/physics_bake.json`). */
export function savePhysicsBake(outPath: string, bake: PhysicsBakeFile): void {
  const dir = path.dirname(outPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(bake), "utf8");
}

/** Loads a baked JSON file from disk in Node (for checks/tests; in Remotion browser import the JSON directly!). */
export function loadPhysicsBake(filePath: string): PhysicsBakeFile {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as PhysicsBakeFile;
}
