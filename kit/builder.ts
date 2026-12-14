// KIT · BUILDER: merges many pieces (rounded boxes, cylinders, balls, any geometry) into ONE mesh per material:
// hundreds of pieces with their own shadow cost what 6-8 meshes do. `at(p, r, s, fn)` builds a placed sub-assembly (wheel, window…).
//   const A = new Builder(); A.box(...); A.cyl(...); A.at([x, y, z], [0, ry, 0], 1, () => { A.box(...) }); parent.add(A.done());
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { roundedBox } from "./materials";

type T3 = [number, number, number];

export interface ArchitecturalOpeningMeta {
  kind: "window" | "door";
  lintelSealed: boolean;
  openingTopY: number;
  lintelBottomY: number;
  ceilingY: number;
  casingSides: number;
  hasBacking: boolean;
  backingType: "glass" | "shutter" | "glass_and_louvers" | "door_panel";
}

/**
 * Builds a guaranteed-sealed 4-sided recessed wooden window casing + sill + lintel header
 * + reflective translucent glass pane (Upgrade 3: Zero architectural gaps/voids!).
 * Returns a tagged Group ready for `checkers/realism_gate.ts` (`5_architectural_integrity`).
 */
export function buildSealedWindowUnit(opts: {
  width: number;
  sillY: number;
  topY: number;
  ceilingY: number;
  wallThickness?: number;
  casingMat: THREE.Material;
  lintelMat: THREE.Material;
  slats?: number;
  withGlass?: boolean;
  name?: string;
}): THREE.Group {
  const { width, sillY, topY, ceilingY, casingMat, lintelMat } = opts;
  const wallT = opts.wallThickness ?? 0.22;
  const openH = topY - sillY;
  const midY = sillY + openH / 2;
  const b = new Builder();

  // 1) Sealed solid lintel wall from topY - 0.02 all the way up to ceilingY + 0.04 (0 mm void!)
  const lintelBottomY = topY - 0.02;
  const lintelH = Math.max(0.08, ceilingY + 0.04 - lintelBottomY);
  b.box(wallT, lintelH, width + 0.24, lintelMat, 0, lintelBottomY + lintelH / 2, 0, 0.008);

  // 2) Full 4-sided recessed wooden casing + protruding beveled sill & apron
  const frameT = 0.085;
  const frameD = wallT + 0.08;
  b.box(frameD + 0.06, 0.075, width + frameT * 2 + 0.08, casingMat, 0.06, sillY, 0, 0.014); // sill
  b.box(frameD, 0.055, width + frameT * 2, casingMat, 0.04, sillY - 0.055, 0, 0.008); // apron
  b.box(frameD, 0.095, width + frameT * 2 + 0.04, casingMat, 0.04, topY, 0, 0.014); // top header casing
  b.box(frameD, openH + 0.04, frameT, casingMat, 0.04, midY, -(width / 2 + frameT / 2 - 0.01), 0.012); // left jamb
  b.box(frameD, openH + 0.04, frameT, casingMat, 0.04, midY, width / 2 + frameT / 2 - 0.01, 0.012); // right jamb
  b.box(0.085, openH - 0.04, 0.068, casingMat, 0.0, midY, 0, 0.010); // center vertical mullion

  const nSlats = opts.slats ?? 5;
  for (let s = 0; s < nSlats; s++) {
    const sy = sillY + 0.18 + (s / Math.max(1, nSlats - 1)) * (openH - 0.36);
    b.box(0.11, 0.032, width - 0.04, casingMat, 0.015, sy, 0, 0.006, [0, 0, 0.28]);
  }

  const group = b.done(true);
  group.name = opts.name ?? "sealed_window_unit";

  // 3) Subtle reflective translucent glass pane behind the wooden slats (castShadow=false so sunbeams stay razor-sharp!)
  if (opts.withGlass !== false) {
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: "#E8F4FF",
      transparent: true,
      opacity: 0.20,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(width, openH), glassMat);
    glass.name = "window_glass_pane";
    glass.rotation.y = Math.PI / 2;
    glass.position.set(-wallT * 0.26, midY, 0);
    glass.castShadow = false;
    glass.receiveShadow = false;
    glass.userData.noInk = true;
    group.add(glass);
  }

  const meta: ArchitecturalOpeningMeta = {
    kind: "window",
    lintelSealed: lintelBottomY <= topY + 0.005 && lintelBottomY + lintelH >= ceilingY,
    openingTopY: topY,
    lintelBottomY,
    ceilingY,
    casingSides: 4,
    hasBacking: opts.withGlass !== false || nSlats > 0,
    backingType: opts.withGlass !== false ? "glass_and_louvers" : "shutter",
  };
  group.userData.architecturalOpening = meta;
  return group;
}

export class Builder {
  private batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private T = new THREE.Object3D();
  private base = new THREE.Matrix4();
  put(g: THREE.BufferGeometry, m: THREE.Material, p: T3 = [0, 0, 0], r: T3 = [0, 0, 0], s: number | T3 = 1) {
    const T = this.T; T.position.set(...p); T.rotation.set(...r); if (typeof s === "number") T.scale.setScalar(s); else T.scale.set(...s); T.updateMatrix();
    const q = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(q.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") q.deleteAttribute(k);
    if (!q.attributes.normal) q.computeVertexNormals();
    if (!q.attributes.uv) q.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
    q.clearGroups(); q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(this.base, T.matrix));
    const l = this.batches.get(m); if (l) l.push(q); else this.batches.set(m, [q]);
    return this;
  }
  at(p: T3, r: T3, s: number | T3, fn: () => void) {
    const T = this.T, prev = this.base.clone(); T.position.set(...p); T.rotation.set(...r); if (typeof s === "number") T.scale.setScalar(s); else T.scale.set(...s); T.updateMatrix();
    this.base = prev.clone().multiply(T.matrix); fn(); this.base = prev; return this;
  }
  /** box with rounded edges (r = 0: plain box, for small or far pieces) */
  box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, r = 0.02, rot: T3 = [0, 0, 0]) {
    return this.put(r > 0 ? roundedBox(w, h, d, r) : new THREE.BoxGeometry(w, h, d), m, [x, y, z], rot); }
  /** cylinder along Y (turn it with rot: [0,0,PI/2] = X axis, [PI/2,0,0] = Z axis); r2 = top radius */
  cyl(r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, rot: T3 = [0, 0, 0], n = 16, r2?: number) {
    return this.put(new THREE.CylinderGeometry(r2 ?? r, r, h, n), m, [x, y, z], rot); }
  ball(r: number, m: THREE.Material, x = 0, y = 0, z = 0, s: T3 = [1, 1, 1]) { return this.put(new THREE.SphereGeometry(r, 14, 10), m, [x, y, z], [0, 0, 0], s); }
  done(shadow = true) {
    const g = new THREE.Group();
    this.batches.forEach((gs, m) => { const me = new THREE.Mesh(mergeGeometries(gs, false), m); me.castShadow = shadow; me.receiveShadow = true; g.add(me); });
    this.batches.clear();
    return g;
  }
}
