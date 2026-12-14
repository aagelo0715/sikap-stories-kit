// PHASE 4 · HELD PROP TRANSFORM SOLVER & PROCEDURAL INTERACTIVE PROP BUILDERS
// Held props ALWAYS derive their world transform from the solved character hand grip(s) + grip offset,
// eliminating floating or independently animated props.
import * as THREE from "three";
import type { V3 } from "../../kit/character/skeleton";
import { inkOutline } from "../../kit/ink";
import { getProceduralPbrMaterial } from "../environment/pbr_cache";
import type { ShotPropSpec } from "../schema";

export interface EvaluatedPropTransform {
  id: string;
  assetId: string;
  pos: V3;
  rot: V3;
  scale: number;
  attachedToCharacterId: string | null;
  attachedHand: "R" | "L" | "both" | null;
  /** World coordinates of active grip point(s) derived from prop transform */
  gripWorldR?: V3;
  gripWorldL?: V3;
  /** Openable flap/cover state (0 = closed, 1 = open, e.g. notebook) */
  openAmount: number;
}

/**
 * Computes exact world prop position when attached to one or both solved hands.
 * Guarantees the prop's grip point coincides with the character's solved IK hand tip!
 */
export function solveAttachedPropTransform(opts: {
  handWorldR?: V3;
  handWorldL?: V3;
  gripOffsetR: V3;
  gripOffsetL?: V3;
  hand: "R" | "L" | "both";
  baseYaw: number;
}): { pos: V3; rot: V3; gripWorldR?: V3; gripWorldL?: V3 } {
  if (opts.hand === "both" && opts.handWorldR && opts.handWorldL && opts.gripOffsetL) {
    // Midpoint of both solved hands minus midpoint of grip offsets -> exact two-handed carry
    const midHand: V3 = [
      (opts.handWorldR[0] + opts.handWorldL[0]) * 0.5,
      (opts.handWorldR[1] + opts.handWorldL[1]) * 0.5,
      (opts.handWorldR[2] + opts.handWorldL[2]) * 0.5,
    ];
    const midOff: V3 = [
      (opts.gripOffsetR[0] + opts.gripOffsetL[0]) * 0.5,
      (opts.gripOffsetR[1] + opts.gripOffsetL[1]) * 0.5,
      (opts.gripOffsetR[2] + opts.gripOffsetL[2]) * 0.5,
    ];
    const pos: V3 = [midHand[0] - midOff[0], midHand[1] - midOff[1], midHand[2] - midOff[2]];
    const dx = opts.handWorldR[0] - opts.handWorldL[0];
    const dz = opts.handWorldR[2] - opts.handWorldL[2];
    const yaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(-dz, dx) : opts.baseYaw;
    return {
      pos,
      rot: [0, yaw, 0],
      gripWorldR: [opts.handWorldR[0], opts.handWorldR[1], opts.handWorldR[2]],
      gripWorldL: [opts.handWorldL[0], opts.handWorldL[1], opts.handWorldL[2]],
    };
  }

  if (opts.hand === "L" && opts.handWorldL && opts.gripOffsetL) {
    const pos: V3 = [
      opts.handWorldL[0] - opts.gripOffsetL[0],
      opts.handWorldL[1] - opts.gripOffsetL[1],
      opts.handWorldL[2] - opts.gripOffsetL[2],
    ];
    return { pos, rot: [0, opts.baseYaw, 0], gripWorldL: [...opts.handWorldL] };
  }

  const h = opts.handWorldR ?? [0, 0, 0];
  const pos: V3 = [
    h[0] - opts.gripOffsetR[0],
    h[1] - opts.gripOffsetR[1],
    h[2] - opts.gripOffsetR[2],
  ];
  return { pos, rot: [0, opts.baseYaw, 0], gripWorldR: [...h] };
}

export interface PropMeshHandle {
  group: THREE.Group;
  setOpenAmount: (open: number) => void;
  dispose: () => void;
}

/** Builds a lightweight PBR + inked 3D mesh for registered interactive props. */
export function buildInteractivePropMesh(spec: ShotPropSpec): PropMeshHandle {
  const group = new THREE.Group();
  group.name = `prop_${spec.id}`;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  let coverPivot: THREE.Group | null = null;

  if (spec.assetId === "composition_notebook") {
    const coverCol = spec.tint ?? "#28589C";
    const coverMat = new THREE.MeshStandardMaterial({ color: coverCol, roughness: 0.72 });
    const spineMat = new THREE.MeshStandardMaterial({ color: "#1C1D24", roughness: 0.85 });
    const pageMat = getProceduralPbrMaterial({ id: "nb_pages", baseColor: "#FBF8F0", kind: "paper_grid", size: 256, seed: 41 });
    mats.push(coverMat, spineMat);

    const backGeo = new THREE.BoxGeometry(0.22, 0.006, 0.28);
    const pagesGeo = new THREE.BoxGeometry(0.205, 0.014, 0.268);
    const spineGeo = new THREE.BoxGeometry(0.018, 0.024, 0.282);
    const frontGeo = new THREE.BoxGeometry(0.22, 0.005, 0.28);
    const labelGeo = new THREE.PlaneGeometry(0.11, 0.065);
    const labelMat = new THREE.MeshStandardMaterial({ color: "#FFFDF6", roughness: 0.85 });
    geos.push(backGeo, pagesGeo, spineGeo, frontGeo, labelGeo);
    mats.push(labelMat);

    const back = new THREE.Mesh(backGeo, coverMat);
    back.position.y = 0.003; back.castShadow = true; back.receiveShadow = true;
    const pages = new THREE.Mesh(pagesGeo, pageMat);
    pages.position.set(0.004, 0.013, 0); pages.castShadow = true; pages.receiveShadow = true;
    const spine = new THREE.Mesh(spineGeo, spineMat);
    spine.position.set(-0.104, 0.012, 0);

    // Hinged front cover pivoted along spine (-x edge)
    coverPivot = new THREE.Group();
    coverPivot.position.set(-0.105, 0.021, 0);
    const front = new THREE.Mesh(frontGeo, coverMat);
    front.position.set(0.105, 0.0025, 0); front.castShadow = true;
    const label = new THREE.Mesh(labelGeo, labelMat);
    label.rotation.x = -Math.PI / 2;
    label.position.set(0.105, 0.0058, -0.02);
    coverPivot.add(front, label);

    group.add(back, pages, spine, coverPivot);
  } else if (spec.assetId === "rice_sack_25kg") {
    const sackMat = getProceduralPbrMaterial({ id: "sako_burlap", baseColor: "#D2B78C", kind: "burlap_sako", size: 512, weathering: 0.45, seed: 52 });
    const tieMat = new THREE.MeshStandardMaterial({ color: "#8C3B2B", roughness: 0.85 });
    mats.push(tieMat);
    // Plump pillowy rice sack geometry (lathe + squashed depth)
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.18, 0.02),
      new THREE.Vector2(0.24, 0.14),
      new THREE.Vector2(0.23, 0.34),
      new THREE.Vector2(0.17, 0.46),
      new THREE.Vector2(0.10, 0.52),
      new THREE.Vector2(0.14, 0.56),
      new THREE.Vector2(0.0, 0.56),
    ];
    const sackGeo = new THREE.LatheGeometry(pts, 20);
    sackGeo.scale(1.0, 1.0, 0.72);
    const tieGeo = new THREE.TorusGeometry(0.105, 0.014, 8, 20);
    tieGeo.rotateX(Math.PI / 2);
    geos.push(sackGeo, tieGeo);
    const body = new THREE.Mesh(sackGeo, sackMat);
    body.castShadow = true; body.receiveShadow = true;
    const tie = new THREE.Mesh(tieGeo, tieMat);
    tie.position.y = 0.51;
    group.add(body, tie);
  } else if (spec.assetId === "walis_tambo") {
    const handleMat = getProceduralPbrMaterial({ id: "bamboo", baseColor: "#C9A15E", kind: "narra_wood", size: 256, seed: 61 });
    const bristleMat = new THREE.MeshStandardMaterial({ color: "#9C7E4C", roughness: 0.92 });
    const bindMat = new THREE.MeshStandardMaterial({ color: "#B83B2A", roughness: 0.8 });
    mats.push(bristleMat, bindMat);
    const handleGeo = new THREE.CylinderGeometry(0.015, 0.018, 0.82, 10);
    const fanGeo = new THREE.ConeGeometry(0.18, 0.34, 8);
    fanGeo.scale(1.0, 1.0, 0.24);
    const bindGeo = new THREE.CylinderGeometry(0.042, 0.065, 0.08, 10);
    geos.push(handleGeo, fanGeo, bindGeo);
    const h = new THREE.Mesh(handleGeo, handleMat); h.position.y = 0.71; h.castShadow = true;
    const f = new THREE.Mesh(fanGeo, bristleMat); f.position.y = 0.17; f.castShadow = true;
    const b = new THREE.Mesh(bindGeo, bindMat); b.position.y = 0.33;
    group.add(h, f, b);
  } else {
    // Generic wooden crate/prop fallback
    const mat = new THREE.MeshStandardMaterial({ color: spec.tint ?? "#B07C4A", roughness: 0.78 });
    const geo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    geos.push(geo); mats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 0.14; m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }

  inkOutline(group, { width: 0.008, min: 1.4, max: 3.5 });

  return {
    group,
    setOpenAmount: (open: number) => {
      if (coverPivot) {
        coverPivot.rotation.z = Math.max(0, Math.min(1, open)) * (Math.PI * 0.72);
      }
    },
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
