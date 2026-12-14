// PHASE 4 · INTERACTION ANCHOR REGISTRY & COLLISION PRIMITIVES
// Shared exact coordinate source for rendering, physical interaction, and automated QA.
import type { V3 } from "../../kit/character/skeleton";
import { capsuleAir, plane, type P3, type Surface } from "../../checkers/contacts";

export type AnchorKind =
  | "floor"
  | "seat"
  | "surface"
  | "grip_primary"
  | "grip_secondary"
  | "grip_left"
  | "grip_right"
  | "door_handle"
  | "look_target";

export interface InteractionAnchor {
  id: string;
  kind: AnchorKind;
  /** World position in metres [x, y, z] */
  pos: V3;
  /** Outward surface normal or grip axis */
  normal: V3;
  /** Preferred character yaw heading when interacting with this anchor (rad) */
  heading?: number;
  /** Contact radius allowance (m) */
  radius?: number;
  /** Optional owner prop or furniture ID */
  ownerId?: string;
  /** Optional backrest Z/normal clearance info for seats */
  seatBackOffset?: V3;
  /** Optional approach stand point in metres [x, y, z] */
  approachPos?: V3;
}

export interface WorldCollider {
  id: string;
  label: string;
  kind: "aabb" | "cylinder";
  /** Center in world metres [x, y, z] */
  center: V3;
  /** aabb: [widthX, heightY, depthZ]; cylinder: [radius, height, radius] */
  size: V3;
  /** Whether camera collision avoidance should treat this as solid */
  blocksCamera?: boolean;
  /** Whether characters can step/walk through it (false = solid obstacle) */
  blocksCharacter?: boolean;
}

/** Signed distance to an axis-aligned box (m): + outside, - inside. */
export function aabbSurface(center: V3, size: V3): Surface {
  const hx = size[0] / 2, hy = size[1] / 2, hz = size[2] / 2;
  return (p: P3) => {
    const dx = Math.abs(p[0] - center[0]) - hx;
    const dy = Math.abs(p[1] - center[1]) - hy;
    const dz = Math.abs(p[2] - center[2]) - hz;
    const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
    const inside = Math.min(Math.max(dx, dy, dz), 0);
    return outside + inside;
  };
}

/** Signed distance to an upright cylinder (m): + outside, - inside. */
export function cylinderSurface(center: V3, radius: number, height: number): Surface {
  const y0 = center[1] - height / 2, y1 = center[1] + height / 2;
  return (p: P3) => {
    const rho = Math.hypot(p[0] - center[0], p[2] - center[2]) - radius;
    const dy = Math.max(y0 - p[1], p[1] - y1);
    const outside = Math.hypot(Math.max(rho, 0), Math.max(dy, 0));
    const inside = Math.min(Math.max(rho, dy), 0);
    return outside + inside;
  };
}

export function colliderToSurface(c: WorldCollider): Surface {
  return c.kind === "aabb" ? aabbSurface(c.center, c.size) : cylinderSurface(c.center, c.size[0], c.size[1]);
}

export class InteractionAnchorRegistry {
  private readonly anchors = new Map<string, InteractionAnchor>();
  private readonly colliders = new Map<string, WorldCollider>();
  private floorHeightFn: (x: number, z: number) => number = () => 0;

  setFloorResolver(fn: (x: number, z: number) => number): void {
    this.floorHeightFn = fn;
  }

  getFloorY(x: number, z: number): number {
    return this.floorHeightFn(x, z);
  }

  getFloorSurface(x = 0, z = 0): Surface {
    return plane(this.floorHeightFn(x, z));
  }

  registerAnchor(anchor: InteractionAnchor): void {
    this.anchors.set(anchor.id, { ...anchor, pos: [...anchor.pos], normal: [...anchor.normal] });
  }

  getAnchor(id: string): InteractionAnchor | undefined {
    return this.anchors.get(id);
  }

  requireAnchor(id: string): InteractionAnchor {
    const a = this.anchors.get(id);
    if (!a) throw new Error(`InteractionAnchorRegistry: missing anchor '${id}'`);
    return a;
  }

  listAnchors(kind?: AnchorKind): InteractionAnchor[] {
    const all = [...this.anchors.values()];
    return kind ? all.filter((a) => a.kind === kind) : all;
  }

  registerCollider(collider: WorldCollider): void {
    this.colliders.set(collider.id, { ...collider, center: [...collider.center], size: [...collider.size] });
  }

  getCollider(id: string): WorldCollider | undefined {
    return this.colliders.get(id);
  }

  listColliders(filter?: { blocksCamera?: boolean; blocksCharacter?: boolean }): WorldCollider[] {
    const all = [...this.colliders.values()];
    if (!filter) return all;
    return all.filter((c) => {
      if (filter.blocksCamera !== undefined && Boolean(c.blocksCamera) !== filter.blocksCamera) return false;
      if (filter.blocksCharacter !== undefined && Boolean(c.blocksCharacter) !== filter.blocksCharacter) return false;
      return true;
    });
  }

  /** Minimum clearance (m) between an upright character capsule and all solid colliders (excluding ignored IDs). */
  characterClearance(
    capsule: { x: number; z: number; y0: number; y1: number; r: number },
    ignoreIds: string[] = []
  ): { minAir: number; nearestId: string | null } {
    const ignore = new Set(ignoreIds);
    let minAir = Infinity;
    let nearestId: string | null = null;
    for (const c of this.colliders.values()) {
      if (!c.blocksCharacter || ignore.has(c.id)) continue;
      let air = Infinity;
      if (c.kind === "cylinder") {
        air = capsuleAir(capsule, {
          x: c.center[0],
          z: c.center[2],
          y0: c.center[1] - c.size[1] / 2,
          y1: c.center[1] + c.size[1] / 2,
          r: c.size[0],
        });
      } else {
        // Horizontal AABB clearance if vertical spans overlap
        const cy0 = c.center[1] - c.size[1] / 2;
        const cy1 = c.center[1] + c.size[1] / 2;
        if (!(capsule.y1 < cy0 || cy1 < capsule.y0)) {
          const dx = Math.max(Math.abs(capsule.x - c.center[0]) - c.size[0] / 2, 0);
          const dz = Math.max(Math.abs(capsule.z - c.center[2]) - c.size[2] / 2, 0);
          if (dx === 0 && dz === 0) {
            // Inside AABB horizontally
            const px = c.size[0] / 2 - Math.abs(capsule.x - c.center[0]);
            const pz = c.size[2] / 2 - Math.abs(capsule.z - c.center[2]);
            air = -Math.min(px, pz) - capsule.r;
          } else {
            air = Math.hypot(dx, dz) - capsule.r;
          }
        }
      }
      if (air < minAir) {
        minAir = air;
        nearestId = c.id;
      }
    }
    return { minAir, nearestId };
  }

  /** Adjusts a camera position if it penetrates any camera-blocking wall/furniture collider. */
  resolveCameraCollision(pos: V3, target: V3, margin = 0.22): { pos: V3; adjusted: boolean; hitId: string | null } {
    let cur: V3 = [pos[0], pos[1], pos[2]];
    let adjusted = false;
    let hitId: string | null = null;
    for (const c of this.colliders.values()) {
      if (!c.blocksCamera) continue;
      const surf = colliderToSurface(c);
      const d = surf(cur) - margin;
      if (d < 0) {
        // Pull camera smoothly along the ray toward target until outside collider
        const dx = target[0] - cur[0];
        const dy = target[1] - cur[1];
        const dz = target[2] - cur[2];
        const len = Math.hypot(dx, dy, dz) || 1;
        const step = Math.min(len * 0.65, -d + 0.05);
        cur = [cur[0] + (dx / len) * step, cur[1] + (dy / len) * step, cur[2] + (dz / len) * step];
        adjusted = true;
        hitId = c.id;
      }
    }
    return { pos: cur, adjusted, hitId };
  }
}
