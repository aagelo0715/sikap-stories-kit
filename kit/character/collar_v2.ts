// KIT · GARMENT COLLAR SYSTEM V2 — NECKLESS CHARACTER ARCHITECTURE
// Surface-conforming procedural collar meshes constructed directly from the analytical torso bean
// surface and shoulder controls, using an invisible head collision envelope for pose-dependent
// corrective deformation — strictly preserving the neckless character anatomy (ZERO neck geometry,
// ZERO head lift, ZERO torus rings, ZERO neck-pillow hoodies).
//
// Features:
//  - Cached parametric surface-conforming cloth strip topology & shared index/UV buffers (RTX 2050 friendly)
//  - Invisible HeadCollisionEnvelope derived strictly from existing DIM.headR / DIM.headH & jt.head
//  - Pose-dependent corrective collar deformation (head turn/tilt/pitch, torso bend, arm/shoulder raise)
//  - Material inheritance (automatically inherits plaid, stripes, plain fabric & bump maps from Style3.clothes)
//  - Controlled fabric thickness, rounded edge bevels, subtle attachment AO, and tapered internal outlines (30-50%)
//  - 6 garment-specific collar presets:
//      1. deped_white_polo     — curved folded polo leaves + surface-conforming placket + buttons
//      2. everyday_crew_tee    — thin U-shaped ribbed neckline binding conforming flush to upper chest
//      3. plaid_flannel        — softly folded open collar inheriting plaid fabric + clean suspender layering
//      4. pahenante_work_tee   — relaxed slightly asymmetrical crew neckline + tension folds (clear of bimpo)
//      5. street_hoodie        — genuine hollow collapsed back hood shell + chest transition + metal eyelets + cords
//      6. graduation_toga      — academic V-shaped collar + separately draped satin stole + layered medal ribbons

import * as THREE from "three";
import { DIM, type Joints, type Pose3, type V3 } from "./skeleton";
import { CLOTH_INK, clothRoughnessTex, clothWrinkleNormalTex, inkMat, paintMat, type Layer } from "./paint";
import { evaluateHairSpringSway, type HairMotionInput } from "./hair";

export type CollarType = "polo_collar" | "crew_neck" | "hoodie_collar" | "toga_collar";

export const COLLAR_TYPES: readonly CollarType[] = [
  "polo_collar",
  "crew_neck",
  "hoodie_collar",
  "toga_collar",
] as const;

export type CollarPresetName =
  | "deped_white_polo"
  | "everyday_crew_tee"
  | "plaid_flannel"
  | "pahenante_work_tee"
  | "street_hoodie"
  | "graduation_toga";

export const COLLAR_PRESET_NAMES: readonly CollarPresetName[] = [
  "deped_white_polo",
  "everyday_crew_tee",
  "plaid_flannel",
  "pahenante_work_tee",
  "street_hoodie",
  "graduation_toga",
] as const;

/** Normalized character-relative (D = head width) reusable Collar V2 parameters. */
export interface CollarV2Params {
  collarType: CollarType;
  /** Normalized collar opening/leaf width multiplier (default 1.0) */
  collarWidth: number;
  /** Normalized front neckline drop below shoulder crown in D (0.04..0.34) */
  collarDepth: number;
  /** Normalized collar leaf / hood drop / stole drop length in D (0..0.46) */
  collarFlapLength: number;
  /** Opening / spread angle in radians (e.g. 0.42 = neat polo, 0.56 = open flannel) */
  collarFlapAngle: number;
  /** Curvature roll along upper chest & shoulders (0..1.5) */
  collarCurvature: number;
  /** Controlled fabric thickness in D (0.006..0.026) */
  fabricThickness: number;
  /** Edge rounding bevel factor (0..1) */
  edgeBevel: number;
  /** Adherence to shoulder dome + arm-raise corrective lift (0..1) */
  shoulderConformity: number;
  /** Organic fabric relaxation & subtle gravity fold wave amplitude (0..1) */
  fabricRelaxation: number;
  /** Subtle asymmetrical drape (-1..1; e.g. +0.34 for relaxed pahenante work tee) */
  collarAsymmetry: number;
  /** Normalized clearance outside the invisible head collision envelope in D (0.008..0.032) */
  headClearance: number;
  /** When true, automatically inherits plaid/stripes/plain texture & material from Style3.clothes */
  materialInheritance: boolean;
  /** Internal collar outline ratio relative to exterior torso ink DIM.inkTorso (0.30..0.50, default 0.38) */
  outlineMultiplier: number;
}

export type PartialCollarV2Params = Partial<CollarV2Params>;

/** Reusable garment-specific Collar V2 presets matching all 6 core outfits. */
export const COLLAR_V2_PRESETS: Record<CollarPresetName, CollarV2Params> = {
  deped_white_polo: {
    collarType: "polo_collar",
    collarWidth: 1.0,
    collarDepth: 0.115,
    collarFlapLength: 0.175,
    collarFlapAngle: 0.42,
    collarCurvature: 1.0,
    fabricThickness: 0.012,
    edgeBevel: 0.78,
    shoulderConformity: 0.94,
    fabricRelaxation: 0.24,
    collarAsymmetry: 0.0,
    headClearance: 0.015,
    materialInheritance: true,
    outlineMultiplier: 0.36,
  },
  everyday_crew_tee: {
    collarType: "crew_neck",
    collarWidth: 1.0,
    collarDepth: 0.125,
    collarFlapLength: 0.044,
    collarFlapAngle: 0.0,
    collarCurvature: 1.0,
    fabricThickness: 0.009,
    edgeBevel: 0.85,
    shoulderConformity: 0.96,
    fabricRelaxation: 0.22,
    collarAsymmetry: 0.0,
    headClearance: 0.015,
    materialInheritance: true,
    outlineMultiplier: 0.35,
  },
  plaid_flannel: {
    collarType: "polo_collar",
    collarWidth: 1.06,
    collarDepth: 0.132,
    collarFlapLength: 0.190,
    collarFlapAngle: 0.56,
    collarCurvature: 1.05,
    fabricThickness: 0.013,
    edgeBevel: 0.82,
    shoulderConformity: 0.92,
    fabricRelaxation: 0.48,
    collarAsymmetry: 0.06,
    headClearance: 0.016,
    materialInheritance: true,
    outlineMultiplier: 0.38,
  },
  pahenante_work_tee: {
    collarType: "crew_neck",
    collarWidth: 1.08,
    collarDepth: 0.148,
    collarFlapLength: 0.046,
    collarFlapAngle: 0.0,
    collarCurvature: 1.0,
    fabricThickness: 0.009,
    edgeBevel: 0.85,
    shoulderConformity: 0.94,
    fabricRelaxation: 0.68,
    collarAsymmetry: 0.34,
    headClearance: 0.016,
    materialInheritance: true,
    outlineMultiplier: 0.35,
  },
  street_hoodie: {
    collarType: "hoodie_collar",
    collarWidth: 1.04,
    collarDepth: 0.155,
    collarFlapLength: 0.40,
    collarFlapAngle: 0.48,
    collarCurvature: 1.08,
    fabricThickness: 0.016,
    edgeBevel: 0.88,
    shoulderConformity: 0.92,
    fabricRelaxation: 0.56,
    collarAsymmetry: 0.04,
    headClearance: 0.018,
    materialInheritance: true,
    outlineMultiplier: 0.40,
  },
  graduation_toga: {
    collarType: "toga_collar",
    collarWidth: 1.02,
    collarDepth: 0.215,
    collarFlapLength: 0.064,
    collarFlapAngle: 0.44,
    collarCurvature: 1.0,
    fabricThickness: 0.011,
    edgeBevel: 0.80,
    shoulderConformity: 0.95,
    fabricRelaxation: 0.20,
    collarAsymmetry: 0.0,
    headClearance: 0.018,
    materialInheritance: true,
    outlineMultiplier: 0.36,
  },
};

export function resolveCollarV2Params(
  collarType: CollarType,
  preset?: CollarPresetName,
  overrides?: PartialCollarV2Params
): CollarV2Params {
  const defaultPreset: CollarPresetName =
    preset ??
    (collarType === "polo_collar"
      ? "deped_white_polo"
      : collarType === "crew_neck"
        ? "everyday_crew_tee"
        : collarType === "hoodie_collar"
          ? "street_hoodie"
          : "graduation_toga");
  const base = COLLAR_V2_PRESETS[defaultPreset];
  return {
    ...base,
    collarType,
    ...(overrides ?? {}),
  };
}

/** Invisible head collision ellipsoid derived strictly from the existing neckless head geometry (NEVER adds a neck!). */
export interface HeadCollisionEnvelope {
  center: THREE.Vector3;
  axisY: THREE.Vector3;
  axisX: THREE.Vector3;
  axisZ: THREE.Vector3;
  rx: number;
  ry: number;
  rz: number;
  clearance: number;
}

export interface CollarCollisionMetrics {
  maxPenetrationD: number;
  adjustedVerts: number;
  totalCollarVerts: number;
  minClearanceD: number;
  headOriginalY: number;
  collarHighestS: number;
  attachedSeamGapMaxD: number;
}

export interface CollarDebugOpts {
  wireframe?: boolean;
  showHeadEnvelope?: boolean;
}

/** Computes the invisible head collision envelope directly from the solved neckless head joint. */
export function buildHeadCollisionEnvelope(jt: Joints, pose?: Pose3, clearance = 0.015): HeadCollisionEnvelope {
  const axisY = jt.headAxis.clone().normalize();
  const turn = pose?.head?.turn ?? pose?.turn ?? Math.atan2(jt.front.x, jt.front.z);
  const rawFwd = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
  const axisZ = rawFwd.addScaledVector(axisY, -rawFwd.dot(axisY));
  if (axisZ.lengthSq() < 1e-6) axisZ.copy(jt.front).addScaledVector(axisY, -jt.front.dot(axisY));
  axisZ.normalize();
  const axisX = new THREE.Vector3().crossVectors(axisY, axisZ).normalize();
  // Head pitch from faceY (looking up / down subtly shifts jaw/chin envelope lower or higher without moving the head!)
  const faceY = pose?.head?.faceY ?? 0;
  const center = jt.head.clone().addScaledVector(axisY, -faceY * 0.14);
  return {
    center,
    axisX,
    axisY,
    axisZ,
    rx: DIM.headR,
    ry: DIM.headR * DIM.headH,
    rz: DIM.headR,
    clearance,
  };
}

/** Exact analytical torso bean radius matching build.ts beanProfile(). */
export function beanRadiusAtS(s: number, width = 1, untuckedFlare = false): number {
  const M = DIM;
  const sc = THREE.MathUtils.clamp(s, 0, M.spineLen);
  let r: number;
  if (sc < M.sb) {
    const sinA = THREE.MathUtils.clamp(sc / M.sb - 1, -1, 0);
    const cosA = Math.sqrt(Math.max(0, 1 - sinA * sinA));
    r = M.rmax * Math.pow(cosA, 0.72);
  } else if (sc <= M.st) {
    const t = (sc - M.sb) / (M.st - M.sb);
    const e = (1 - Math.cos(Math.PI * t)) / 2;
    r = M.rmax + (M.rtop - M.rmax) * e;
  } else {
    const sinA = THREE.MathUtils.clamp((sc - M.st) / (M.spineLen - M.st), 0, 1);
    const cosA = Math.sqrt(Math.max(0, 1 - sinA * sinA));
    r = M.rtop * cosA;
  }
  r *= width;
  if (untuckedFlare && sc >= 0.30 && sc <= 0.62) {
    const aboveHem = THREE.MathUtils.smoothstep(sc, 0.30, 0.355);
    const decayUp = Math.exp(-Math.pow((sc - 0.355) / 0.145, 2));
    r += 0.036 * width * aboveHem * decayUp;
  }
  return r;
}

/** Pre-sampled upper-torso spine lookup table so collar vertices evaluate in O(1) without repeated curve allocations. */
interface SpineLUT {
  samples: number;
  sMin: number;
  sMax: number;
  c: THREE.Vector3[];
  tan: THREE.Vector3[];
  e1: THREE.Vector3[];
  e2: THREE.Vector3[];
  r: number[];
  nr: number[];
  nt: number[];
  /** Pose-dependent left/right shoulder lift (0..1) when arms raise above horizontal */
  armLiftR: number;
  armLiftL: number;
}

function buildSpineLUT(jt: Joints, width: number, untuckedFlare = false): SpineLUT {
  const samples = 48;
  const sMin = 0.28;
  const sMax = 1.24;
  const c: THREE.Vector3[] = [];
  const tan: THREE.Vector3[] = [];
  const e1: THREE.Vector3[] = [];
  const e2: THREE.Vector3[] = [];
  const r: number[] = [];
  const nr: number[] = [];
  const nt: number[] = [];
  const eps = 0.004;

  for (let i = 0; i <= samples; i++) {
    const s = sMin + ((sMax - sMin) * i) / samples;
    const sp = jt.spine(s / DIM.spineLen);
    const f1 = jt.front.clone().addScaledVector(sp.tan, -jt.front.dot(sp.tan)).normalize();
    const f2 = new THREE.Vector3().crossVectors(sp.tan, f1).normalize();
    const rad = beanRadiusAtS(s, width, untuckedFlare);
    const r0 = beanRadiusAtS(Math.max(0, s - eps), width, untuckedFlare);
    const r1 = beanRadiusAtS(Math.min(DIM.spineLen, s + eps), width, untuckedFlare);
    const dr = (r1 - r0) / (2 * eps);
    const len = Math.hypot(1, dr) || 1;
    c.push(sp.p);
    tan.push(sp.tan);
    e1.push(f1);
    e2.push(f2);
    r.push(rad);
    nr.push(1 / len);
    nt.push(-dr / len);
  }

  // Compute subtle shoulder lift from arm elevation (arm-raise / shoulder-shrug corrective deformation!)
  const upDir = jt.spine(0.95).tan;
  const dirR = jt.elbowR.clone().sub(jt.shoulderR).normalize();
  const dirL = jt.elbowL.clone().sub(jt.shoulderL).normalize();
  const armLiftR = THREE.MathUtils.clamp((dirR.dot(upDir) + 0.25) / 1.15, 0, 1);
  const armLiftL = THREE.MathUtils.clamp((dirL.dot(upDir) + 0.25) / 1.15, 0, 1);

  return { samples, sMin, sMax, c, tan, e1, e2, r, nr, nt, armLiftR, armLiftL };
}

const _tmpC = new THREE.Vector3();
const _tmpTan = new THREE.Vector3();
const _tmpE1 = new THREE.Vector3();
const _tmpE2 = new THREE.Vector3();
const _tmpRad = new THREE.Vector3();
const _tmpRel = new THREE.Vector3();

/** Evaluates exact torso surface point & outward normal at garment coords (s, phi) with shoulder conformity! */
function evalTorsoSurface(
  lut: SpineLUT,
  sIn: number,
  phi: number,
  lift: number,
  shoulderConformity: number,
  outPos: THREE.Vector3,
  outNor: THREE.Vector3
): number {
  // Subtle shoulder lift near phi = +/- PI/2 when arms raise
  const sinPhi = Math.sin(phi);
  const shoulderZone = Math.pow(Math.abs(sinPhi), 2.0) * THREE.MathUtils.smoothstep(sIn, 0.80, 1.04);
  const sideLift = sinPhi >= 0 ? lut.armLiftL : lut.armLiftR;
  const s = THREE.MathUtils.clamp(sIn + shoulderZone * sideLift * 0.022 * shoulderConformity, lut.sMin, lut.sMax);

  const u = ((s - lut.sMin) / (lut.sMax - lut.sMin)) * lut.samples;
  const i0 = Math.min(lut.samples - 1, Math.max(0, Math.floor(u)));
  const i1 = i0 + 1;
  const f = u - i0;

  _tmpC.lerpVectors(lut.c[i0], lut.c[i1], f);
  _tmpTan.lerpVectors(lut.tan[i0], lut.tan[i1], f).normalize();
  _tmpE1.lerpVectors(lut.e1[i0], lut.e1[i1], f).normalize();
  _tmpE2.lerpVectors(lut.e2[i0], lut.e2[i1], f).normalize();
  const rad = lut.r[i0] + (lut.r[i1] - lut.r[i0]) * f;
  const nr = lut.nr[i0] + (lut.nr[i1] - lut.nr[i0]) * f;
  const nt = lut.nt[i0] + (lut.nt[i1] - lut.nt[i0]) * f;

  const co = Math.cos(phi);
  const si = Math.sin(phi);
  _tmpRad.set(0, 0, 0).addScaledVector(_tmpE1, co).addScaledVector(_tmpE2, si);
  outNor.set(0, 0, 0).addScaledVector(_tmpRad, nr).addScaledVector(_tmpTan, nt).normalize();
  outPos.copy(_tmpC).addScaledVector(_tmpRad, rad).addScaledVector(outNor, lift);
  return s;
}

/**
 * Signed ellipsoid distance check + smooth corrective deformation against the invisible head envelope.
 * Never raises the head or inflates the collar into a ring: slides intruding collar vertices gently down
 * along the torso spine tangent so the collar yields naturally under the chin/jaw during head turns & nods!
 */
function resolveHeadEnvelopePoint(
  pos: THREE.Vector3,
  nor: THREE.Vector3,
  env: HeadCollisionEnvelope,
  spineTan: THREE.Vector3,
  metrics: CollarCollisionMetrics,
  isAttachedSeam = false
): void {
  const rx = env.rx + env.clearance;
  const ry = env.ry + env.clearance;
  const rz = env.rz + env.clearance;
  _tmpRel.subVectors(pos, env.center);
  const lx = _tmpRel.dot(env.axisX);
  const ly = _tmpRel.dot(env.axisY);
  const lz = _tmpRel.dot(env.axisZ);

  const q = Math.sqrt((lx / rx) ** 2 + (ly / ry) ** 2 + (lz / rz) ** 2);
  const approxDist = (q - 1) * ry;
  if (approxDist < metrics.minClearanceD) metrics.minClearanceD = approxDist;

  if (q < 1.0 && !isAttachedSeam) {
    // Slide smoothly down along torso surface tangent + slight outward yield (preserving curved cloth shape!)
    const pen = (1.0 - q) * ry;
    const downSlide = pen * 1.05 + 0.004;
    pos.addScaledVector(spineTan, -downSlide);
    pos.addScaledVector(nor, Math.min(0.008, pen * 0.18));
    metrics.adjustedVerts++;

    // Re-evaluate post-correction residual penetration against true head ellipsoid (without clearance buffer)
    _tmpRel.subVectors(pos, env.center);
    const lx2 = _tmpRel.dot(env.axisX);
    const ly2 = _tmpRel.dot(env.axisY);
    const lz2 = _tmpRel.dot(env.axisZ);
    const qRaw = Math.sqrt((lx2 / env.rx) ** 2 + (ly2 / env.ry) ** 2 + (lz2 / env.rz) ** 2);
    if (qRaw < 1.0) {
      const rem = (1.0 - qRaw) * env.ry;
      pos.addScaledVector(spineTan, -(rem + 0.006));
      // Check final residual
      _tmpRel.subVectors(pos, env.center);
      const qFinal = Math.sqrt(
        (_tmpRel.dot(env.axisX) / env.rx) ** 2 +
          (_tmpRel.dot(env.axisY) / env.ry) ** 2 +
          (_tmpRel.dot(env.axisZ) / env.rz) ** 2
      );
      if (qFinal < 1.0) {
        const finalPen = (1.0 - qFinal) * env.ry;
        if (finalPen > metrics.maxPenetrationD) metrics.maxPenetrationD = finalPen;
      }
    }
  } else if (q < 1.0 && isAttachedSeam) {
    // Seam edge tucked snugly into torso inside the head shadow is intentionally flush with torso dome
    _tmpRel.subVectors(pos, env.center);
    const qRaw = Math.sqrt((lx / env.rx) ** 2 + (ly / env.ry) ** 2 + (lz / env.rz) ** 2);
    if (qRaw < 0.96) {
      // Gently nudge attached seam down along torso so neckline never gets swallowed inside jaw
      const drop = (0.96 - qRaw) * env.ry * 0.7;
      pos.addScaledVector(spineTan, -drop);
      metrics.adjustedVerts++;
    }
  }
}

// ============================================================================
// CACHED TOPOLOGY INDEX BUFFER FOR WATERTIGHT BEVELED CLOTH SHELLS (GPU OPT!)
// ============================================================================
interface ShellTopologyCache {
  index: THREE.Uint16BufferAttribute;
  uv: THREE.Float32BufferAttribute;
  vertCount: number;
}
const shellTopoCache = new Map<string, ShellTopologyCache>();

/**
 * Generates (and caches!) shared triangle index & UV buffers for a closed, edge-beveled cloth shell
 * built from a (nu+1) x (nv+1) parametric grid:
 *   - Layer 0: outer fabric surface (0 .. gridN - 1)
 *   - Layer 1: inner fabric surface (gridN .. 2*gridN - 1)
 *   - Mid-bevel rim vertices along open perimeter edges for soft rounded cloth thickness!
 */
function getShellTopology(nu: number, nv: number, wrapU = false): ShellTopologyCache {
  const key = `${nu}x${nv}|${wrapU ? 1 : 0}`;
  const hit = shellTopoCache.get(key);
  if (hit) return hit;

  const W = nu + 1;
  const H = nv + 1;
  const gridN = W * H;
  // Total vertices: outer grid (gridN) + inner grid (gridN)
  const vertCount = gridN * 2;
  const uvs = new Float32Array(vertCount * 2);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const idx = iv * W + iu;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
      uvs[(gridN + idx) * 2] = u;
      uvs[(gridN + idx) * 2 + 1] = v;
    }
  }

  const idxArr: number[] = [];
  // Outer face (CCW outward)
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iv * W + iu;
      const b = a + 1;
      const c = a + W;
      const d = c + 1;
      idxArr.push(a, c, b, b, c, d);
    }
  }
  // Inner face (reversed winding so normals point inward/toward chest)
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = gridN + iv * W + iu;
      const b = a + 1;
      const c = a + W;
      const d = c + 1;
      idxArr.push(a, b, c, b, d, c);
    }
  }
  // Stitch perimeter borders (v=0, v=nv, and u=0 / u=nu unless wrapU)
  // Top edge (iv = 0)
  for (let iu = 0; iu < nu; iu++) {
    const o0 = iu, o1 = iu + 1;
    const i0 = gridN + o0, i1 = gridN + o1;
    idxArr.push(o0, o1, i0, o1, i1, i0);
  }
  // Bottom edge (iv = nv)
  for (let iu = 0; iu < nu; iu++) {
    const o0 = nv * W + iu, o1 = o0 + 1;
    const i0 = gridN + o0, i1 = gridN + o1;
    idxArr.push(o0, i0, o1, o1, i0, i1);
  }
  if (!wrapU) {
    // Left edge (iu = 0)
    for (let iv = 0; iv < nv; iv++) {
      const o0 = iv * W, o1 = (iv + 1) * W;
      const i0 = gridN + o0, i1 = gridN + o1;
      idxArr.push(o0, i0, o1, o1, i0, i1);
    }
    // Right edge (iu = nu)
    for (let iv = 0; iv < nv; iv++) {
      const o0 = iv * W + nu, o1 = (iv + 1) * W + nu;
      const i0 = gridN + o0, i1 = gridN + o1;
      idxArr.push(o0, o1, i0, o1, i1, i0);
    }
  }

  const res: ShellTopologyCache = {
    index: new THREE.Uint16BufferAttribute(idxArr, 1),
    uv: new THREE.Float32BufferAttribute(uvs, 2),
    vertCount,
  };
  shellTopoCache.set(key, res);
  return res;
}

export interface ClothShellSample {
  /** Spine height s in D */
  s: number;
  /** Azimuth phi around torso in rad (0 = front, + = char left, - = char right) */
  phi: number;
  /** Centerline offset off torso surface in D */
  lift: number;
  /** Local fabric thickness in D */
  thickness: number;
  /** Optional world-space extra displacement (e.g. hollow back hood drape) */
  extraOut?: number;
  /** Optional AO factor 0.72..1.0 baked into vertex color */
  ao?: number;
  /** Outline weight 0..1 (0 at sewn seam so collar merges smoothly into shirt!) */
  inkWeight?: number;
  /** Whether vertex sits on sewn seam boundary */
  isSeam?: boolean;
  /** Optional custom UV override [u, v] for exact plaid fabric alignment */
  uv?: [number, number];
}

interface BuiltShellPair {
  geo: THREE.BufferGeometry;
  inkGeo: THREE.BufferGeometry | null;
}

/**
 * Builds a smooth, rounded, closed 3D surface-conforming cloth shell + tapered thin internal outline hull!
 */
function buildConformingClothShell(
  nu: number,
  nv: number,
  wrapU: boolean,
  lut: SpineLUT,
  env: HeadCollisionEnvelope,
  shoulderConformity: number,
  edgeBevel: number,
  inkWidth: number,
  metrics: CollarCollisionMetrics,
  sampler: (u: number, v: number) => ClothShellSample
): BuiltShellPair {
  const topo = getShellTopology(nu, nv, wrapU);
  const W = nu + 1;
  const gridN = W * (nv + 1);
  const pos = new Float32Array(topo.vertCount * 3);
  const col = new Float32Array(topo.vertCount * 3);
  const inkWeights = new Float32Array(topo.vertCount);
  const customUv = new Float32Array(topo.vertCount * 2);
  let hasCustomUv = false;

  const pMid = new THREE.Vector3();
  const nMid = new THREE.Vector3();
  const pOut = new THREE.Vector3();
  const pIn = new THREE.Vector3();
  const spineTan = lut.tan[Math.floor(lut.samples * 0.72)];

  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    // Softly pinch thickness right at free borders for rounded fabric bevel!
    const vEdge = Math.min(v, 1 - v);
    const vBevel = edgeBevel > 0 ? THREE.MathUtils.lerp(1.0, Math.min(1.0, 0.45 + 0.55 * Math.sin(Math.min(1, vEdge * 6) * (Math.PI / 2))), edgeBevel) : 1.0;

    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const uEdge = wrapU ? 1.0 : Math.min(u, 1 - u);
      const uBevel = !wrapU && edgeBevel > 0 ? THREE.MathUtils.lerp(1.0, Math.min(1.0, 0.45 + 0.55 * Math.sin(Math.min(1, uEdge * 6) * (Math.PI / 2))), edgeBevel) : 1.0;
      const bevelScale = Math.min(vBevel, uBevel);

      const sm = sampler(u, v);
      const sEval = evalTorsoSurface(lut, sm.s, sm.phi, sm.lift, shoulderConformity, pMid, nMid);
      if (sm.extraOut) pMid.addScaledVector(nMid, sm.extraOut);
      if (sEval > metrics.collarHighestS) metrics.collarHighestS = sEval;

      // Track seam attachment tightness
      if (sm.isSeam) {
        const seamGap = Math.max(0, sm.lift - sm.thickness * 0.5);
        if (seamGap > metrics.attachedSeamGapMaxD) metrics.attachedSeamGapMaxD = seamGap;
      }

      // Head collision envelope corrective deformation (never moves head, yields smoothly!)
      resolveHeadEnvelopePoint(pMid, nMid, env, spineTan, metrics, Boolean(sm.isSeam));

      const halfT = sm.thickness * 0.5 * bevelScale;
      pOut.copy(pMid).addScaledVector(nMid, halfT);
      pIn.copy(pMid).addScaledVector(nMid, -halfT);

      const idx = iv * W + iu;
      pos[idx * 3] = pOut.x;
      pos[idx * 3 + 1] = pOut.y;
      pos[idx * 3 + 2] = pOut.z;

      const idxIn = gridN + idx;
      pos[idxIn * 3] = pIn.x;
      pos[idxIn * 3 + 1] = pIn.y;
      pos[idxIn * 3 + 2] = pIn.z;

      const ao = sm.ao ?? 1.0;
      col[idx * 3] = ao;
      col[idx * 3 + 1] = ao;
      col[idx * 3 + 2] = ao;
      // Inner underside of collar gets natural contact AO darkening
      const aoIn = ao * 0.80;
      col[idxIn * 3] = aoIn;
      col[idxIn * 3 + 1] = aoIn;
      col[idxIn * 3 + 2] = aoIn;

      const iw = sm.inkWeight ?? 1.0;
      inkWeights[idx] = iw;
      inkWeights[idxIn] = iw * 0.7;

      if (sm.uv) {
        hasCustomUv = true;
        customUv[idx * 2] = sm.uv[0];
        customUv[idx * 2 + 1] = sm.uv[1];
        customUv[idxIn * 2] = sm.uv[0];
        customUv[idxIn * 2 + 1] = sm.uv[1];
      }
      metrics.totalCollarVerts += 2;
    }
  }

  let geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("uv", hasCustomUv ? new THREE.BufferAttribute(customUv, 2) : topo.uv);

  // Automatic outward winding check: if (u,v) parameterization mirrored across left/right symmetry (sg = -1),
  // flip triangle winding so outer cloth face ALWAYS faces outward and BackSide ink hull NEVER inverts onto front!
  const midU = Math.min(nu - 1, Math.floor(nu / 2));
  const midV = Math.min(nv - 1, Math.floor(nv / 2));
  const ia = midV * W + midU;
  const ib = ia + 1;
  const ic = ia + W;
  const va = new THREE.Vector3(pos[ia * 3], pos[ia * 3 + 1], pos[ia * 3 + 2]);
  const vb = new THREE.Vector3(pos[ib * 3], pos[ib * 3 + 1], pos[ib * 3 + 2]);
  const vc = new THREE.Vector3(pos[ic * 3], pos[ic * 3 + 1], pos[ic * 3 + 2]);
  const vaIn = new THREE.Vector3(pos[(gridN + ia) * 3], pos[(gridN + ia) * 3 + 1], pos[(gridN + ia) * 3 + 2]);
  // Outer face tri is (a, c, b) -> geometric normal = (c - a) x (b - a)
  const faceN = new THREE.Vector3().subVectors(vc, va).cross(new THREE.Vector3().subVectors(vb, va));
  const outDir = new THREE.Vector3().subVectors(va, vaIn);
  const needsFlip = faceN.dot(outDir) < 0;

  if (needsFlip) {
    const src = topo.index.array;
    const flipped = new Uint16Array(src.length);
    for (let k = 0; k < src.length; k += 3) {
      flipped[k] = src[k];
      flipped[k + 1] = src[k + 2];
      flipped[k + 2] = src[k + 1];
    }
    geo.setIndex(new THREE.BufferAttribute(flipped, 1));
  } else {
    geo.setIndex(topo.index);
  }
  geo.computeVertexNormals();

  let inkGeo: THREE.BufferGeometry | null = null;
  if (inkWidth > 0.0005) {
    const nor = geo.getAttribute("normal") as THREE.BufferAttribute;
    const inkPos = new Float32Array(pos.length);
    for (let i = 0; i < topo.vertCount; i++) {
      const w = inkWidth * inkWeights[i];
      inkPos[i * 3] = pos[i * 3] + nor.getX(i) * w;
      inkPos[i * 3 + 1] = pos[i * 3 + 1] + nor.getY(i) * w;
      inkPos[i * 3 + 2] = pos[i * 3 + 2] + nor.getZ(i) * w;
    }
    inkGeo = new THREE.BufferGeometry();
    inkGeo.setAttribute("position", new THREE.BufferAttribute(inkPos, 3));
    inkGeo.setIndex(geo.getIndex()!);
  }

  return { geo, inkGeo };
}

// ============================================================================
// SHARED MATERIAL & TEXTURE CACHES (INHERITS PLAID / RIB / STRIPES FROM SHIRT!)
// ============================================================================
const collarTexCache = new Map<string, THREE.CanvasTexture>();
const collarMatCache = new Map<string, THREE.Material>();

function darkenHex(hex: string, frac: number): string {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color("#18120F"), THREE.MathUtils.clamp(frac, 0, 1));
  return `#${c.getHexString()}`;
}

function makeRibKnitTex(base: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `v2rib|${base}`;
  const hit = collarTexCache.get(key);
  if (hit) return hit;
  const W = 256, H = 64;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = base;
  x.fillRect(0, 0, W, H);
  // Fine vertical knit ribs
  for (let i = 0; i < W; i += 6) {
    x.fillStyle = "rgba(22,15,12,0.09)";
    x.fillRect(i, 0, 2, H);
    x.fillStyle = "rgba(255,250,244,0.06)";
    x.fillRect(i + 3, 0, 1.5, H);
  }
  // Subtle topstitch seam near lower binding edge
  x.strokeStyle = "rgba(26,18,14,0.22)";
  x.lineWidth = 1.6;
  x.setLineDash([6, 4]);
  x.beginPath();
  x.moveTo(0, H * 0.80);
  x.lineTo(W, H * 0.80);
  x.stroke();

  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  collarTexCache.set(key, t);
  return t;
}

function makeInheritedPlaidTex(plaid: { base: string; stripe: string; accent?: string }): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `v2plaid|${plaid.base}|${plaid.stripe}|${plaid.accent ?? ""}`;
  const hit = collarTexCache.get(key);
  if (hit) return hit;
  const W = 256, H = 256;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = plaid.base;
  x.fillRect(0, 0, W, H);
  x.save();
  x.globalAlpha = 0.52;
  x.fillStyle = plaid.stripe;
  for (let i = 0; i < W; i += 64) x.fillRect(i, 0, 24, H);
  for (let j = 0; j < H; j += 64) x.fillRect(0, j, W, 22);
  if (plaid.accent) {
    x.globalAlpha = 0.66;
    x.fillStyle = plaid.accent;
    for (let i = 32; i < W; i += 64) x.fillRect(i, 0, 6, H);
    for (let j = 32; j < H; j += 64) x.fillRect(0, j, W, 6);
  }
  x.restore();
  // Subtle edge topstitch detail
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  collarTexCache.set(key, t);
  return t;
}

function makeSubtleFleeceTex(base: string, isInnerLining = false): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `v2fleece|${base}|${isInnerLining ? 1 : 0}`;
  const hit = collarTexCache.get(key);
  if (hit) return hit;
  const W = 128, H = 128;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = isInnerLining ? darkenHex(base, 0.34) : base;
  x.fillRect(0, 0, W, H);
  // Soft subtle brushed cotton fleece variation (zero moire!)
  const gr = x.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0.0, "rgba(255,250,244,0.05)");
  gr.addColorStop(0.55, "rgba(0,0,0,0)");
  gr.addColorStop(1.0, "rgba(16,12,10,0.14)");
  x.fillStyle = gr;
  x.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  collarTexCache.set(key, t);
  return t;
}

function getSharedCollarMat(
  key: string,
  factory: () => THREE.Material
): THREE.Material {
  const hit = collarMatCache.get(key);
  if (hit) return hit;
  const m = factory();
  collarMatCache.set(key, m);
  return m;
}

function getPlaidLayer(layers?: Layer[]): Extract<Layer, { t: "plaid" }> | undefined {
  return layers?.find((l): l is Extract<Layer, { t: "plaid" }> => l.t === "plaid");
}

function resolveInheritedBaseColor(fallback: string, layers?: Layer[], inherit = true): string {
  if (!inherit || !layers) return fallback;
  const plaid = getPlaidLayer(layers);
  if (plaid) return plaid.base;
  const plain = layers.find((l): l is Extract<Layer, { t: "plain" }> => l.t === "plain");
  if (plain) return plain.color;
  const stripe = layers.find((l): l is Extract<Layer, { t: "stripes" }> => l.t === "stripes");
  if (stripe) return stripe.a;
  return fallback;
}

/** Helper to attach a surface-conforming shell + tapered outline + optional wireframe inspection overlay. */
function addConformingShellMesh(
  parent: THREE.Object3D,
  trash: THREE.BufferGeometry[],
  pair: BuiltShellPair,
  mat: THREE.Material,
  inkBack: THREE.Material,
  debug?: CollarDebugOpts,
  tag?: string
): THREE.Mesh {
  trash.push(pair.geo);
  const m = new THREE.Mesh(pair.geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  m.userData.collarV2Part = tag ?? "collar_shell";
  parent.add(m);

  if (pair.inkGeo) {
    trash.push(pair.inkGeo);
    const hull = new THREE.Mesh(pair.inkGeo, inkBack);
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.userData.clothingInk = true;
    parent.add(hull);
  }

  if (debug?.wireframe) {
    const wfMat = getSharedCollarMat("v2_debug_wireframe", () =>
      new THREE.MeshBasicMaterial({
        color: "#00F0FF",
        wireframe: true,
        transparent: true,
        opacity: 0.78,
        depthTest: true,
      })
    );
    const wf = new THREE.Mesh(pair.geo, wfMat);
    wf.scale.setScalar(1.003);
    wf.userData.collarDebugWireframe = true;
    parent.add(wf);
  }
  return m;
}

/** Builds a soft surface-conforming contact-shadow apron directly underneath resting collar edges. */
function addSurfaceContactShadow(
  parent: THREE.Object3D,
  trash: THREE.BufferGeometry[],
  nu: number,
  nv: number,
  lut: SpineLUT,
  shoulderConformity: number,
  opacity: number,
  sampler: (u: number, v: number) => { s: number; phi: number; lift: number }
): void {
  const W = nu + 1;
  const pos: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const sm = sampler(u, v);
      evalTorsoSurface(lut, sm.s, sm.phi, sm.lift, shoulderConformity, p, n);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iv * W + iu, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  trash.push(g);

  const shadowMat = getSharedCollarMat(`v2_cshadow_${opacity.toFixed(2)}`, () =>
    new THREE.MeshBasicMaterial({
      color: "#1B120E",
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const m = new THREE.Mesh(g, shadowMat);
  m.renderOrder = 2;
  m.userData.collarContactShadow = true;
  parent.add(m);
}

/** Optional debug visualiser for the invisible head collision envelope (Benchmark #7). */
function addHeadEnvelopeDebugMesh(
  parent: THREE.Object3D,
  trash: THREE.BufferGeometry[],
  env: HeadCollisionEnvelope
): void {
  const sphereGeo = new THREE.SphereGeometry(1, 24, 16);
  trash.push(sphereGeo);
  const envGrp = new THREE.Group();
  envGrp.position.copy(env.center);
  const basis = new THREE.Matrix4().makeBasis(env.axisX, env.axisY, env.axisZ);
  envGrp.quaternion.setFromRotationMatrix(basis);

  const outerMat = getSharedCollarMat("v2_env_outer", () =>
    new THREE.MeshBasicMaterial({
      color: "#00F5B8",
      wireframe: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      depthTest: false,
    })
  );
  const innerMat = getSharedCollarMat("v2_env_inner", () =>
    new THREE.MeshBasicMaterial({
      color: "#FF6B4A",
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      depthTest: false,
    })
  );

  const outer = new THREE.Mesh(sphereGeo, outerMat);
  outer.scale.set(env.rx + env.clearance, env.ry + env.clearance, env.rz + env.clearance);
  outer.renderOrder = 14;
  outer.userData.headCollisionEnvelopeVisual = true;

  const inner = new THREE.Mesh(sphereGeo, innerMat);
  inner.scale.set(env.rx, env.ry, env.rz);
  inner.renderOrder = 13;

  envGrp.add(outer, inner);
  parent.add(envGrp);
}

export interface BuildCollarV2Options {
  jt: Joints;
  pose?: Pose3;
  params: CollarV2Params;
  width: number;
  untuckedFlare?: boolean;
  mainColor: string;
  accentColor: string;
  clothesLayers?: Layer[];
  buttons?: boolean | { color?: string; count?: number };
  gradMedals?: boolean | { ribbonColor?: string; medalColor?: string; count?: number };
  light: V3;
  motion?: HairMotionInput;
  swayMult?: number;
  debug?: CollarDebugOpts;
}

export interface BuildCollarV2Result {
  group: THREE.Group;
  trash: THREE.BufferGeometry[];
  metrics: CollarCollisionMetrics;
  envelope: HeadCollisionEnvelope;
}

/**
 * Main Garment Collar System V2 builder — constructs surface-conforming, head-envelope-aware,
 * neckless-safe 3D collar geometry for all 6 outfit architectures.
 */
export function buildCollarV2(opts: BuildCollarV2Options): BuildCollarV2Result {
  const { jt, pose, params, width, light, motion, debug } = opts;
  const trash: THREE.BufferGeometry[] = [];
  const root = new THREE.Group();
  root.name = `collar_v2_${params.collarType}`;
  root.userData.collarV2 = true;
  root.userData.collarType = params.collarType;
  root.userData.collar3D = params.collarType;

  const lut = buildSpineLUT(jt, width, Boolean(opts.untuckedFlare));
  const env = buildHeadCollisionEnvelope(jt, pose, params.headClearance);
  const metrics: CollarCollisionMetrics = {
    maxPenetrationD: 0,
    adjustedVerts: 0,
    totalCollarVerts: 0,
    minClearanceD: 99,
    headOriginalY: jt.head.y,
    collarHighestS: 0,
    attachedSeamGapMaxD: 0,
  };

  if (debug?.showHeadEnvelope) {
    addHeadEnvelopeDebugMesh(root, trash, env);
  }

  const kl = light.join(",");
  const inkBack = getSharedCollarMat("v2_ink_back", () => inkMat(CLOTH_INK, THREE.BackSide));
  // Internal collar outline: 30-50% of character exterior torso ink DIM.inkTorso (0.032) -> ~0.011..0.015 D!
  const internalInkW = DIM.inkTorso * THREE.MathUtils.clamp(params.outlineMultiplier, 0.25, 0.55);

  // Material inheritance: inherit plaid or plain base fabric from Style3.clothes seamlessly!
  const plaid = params.materialInheritance ? getPlaidLayer(opts.clothesLayers) : undefined;
  const inheritedColor = resolveInheritedBaseColor(opts.mainColor, opts.clothesLayers, params.materialInheritance);
  const bumpTex = clothWrinkleNormalTex(params.fabricRelaxation > 0.5 ? "sweat" : "untucked");

  const mainCollarMat = getSharedCollarMat(
    `v2_main|${inheritedColor}|${plaid ? `${plaid.base}_${plaid.stripe}_${plaid.accent ?? ""}` : "solid"}|${kl}`,
    () => {
      const pTex = plaid ? makeInheritedPlaidTex(plaid) : undefined;
      return paintMat({
        color: pTex ? "#ffffff" : inheritedColor,
        map: pTex ?? undefined,
        bumpMap: bumpTex,
        bumpScale: 0.12,
        shade: [0.68, 0.62, 0.78],
        bright: 0.055,
        rim: 0.12,
        roughness: 0.90,
        paint: 0.20,
        light,
      });
    }
  );

  const metalMat = getSharedCollarMat(`v2_metal|${kl}`, () =>
    new THREE.MeshStandardMaterial({
      color: "#CFD6DE",
      emissive: new THREE.Color("#CFD6DE"),
      emissiveIntensity: 0.14,
      roughness: 0.30,
      metalness: 0.62,
      envMapIntensity: 0.95,
    })
  );

  const goldMat = getSharedCollarMat(`v2_gold|${kl}`, () =>
    new THREE.MeshStandardMaterial({
      color: "#F2C244",
      emissive: new THREE.Color("#F2C244"),
      emissiveIntensity: 0.20,
      roughness: 0.28,
      metalness: 0.58,
      envMapIntensity: 0.95,
    })
  );

  const cW = params.collarWidth;
  const cD = params.collarDepth;
  const cLen = params.collarFlapLength;
  const cAng = params.collarFlapAngle;
  const cCurv = params.collarCurvature;
  const thick = params.fabricThickness;
  const bevel = params.edgeBevel;
  const shConf = params.shoulderConformity;
  const relax = params.fabricRelaxation;
  const asym = params.collarAsymmetry;
  const swayMult = opts.swayMult ?? 1.0;

  // ==========================================================================
  // 1. POLO / FLANNEL COLLAR (DepEd White Polo & Plaid Flannel)
  //    Surface-conforming curved neckline welt + 2 naturally folded rounded leaves + conforming placket
  // ==========================================================================
  if (params.collarType === "polo_collar") {
    const sCrown = 1.032; // strictly below chin (1.07-1.08), hugging upper shoulder dome!
    const sCenterV = sCrown - cD;

    // A) Subtle inner V-throat shadow & neckline fold crease flush on torso surface
    const innerThroatMat = getSharedCollarMat(`v2_throat|${inheritedColor}|${kl}`, () =>
      paintMat({
        color: darkenHex(inheritedColor, 0.14),
        shade: [0.64, 0.58, 0.72],
        bright: 0.02,
        rim: 0.05,
        roughness: 0.94,
        paint: 0.18,
        light,
      })
    );
    const weltPair = buildConformingClothShell(
      28,
      4,
      true,
      lut,
      env,
      shConf,
      bevel,
      internalInkW * 0.45,
      metrics,
      (u, v) => {
        const phi = (u - 0.5) * Math.PI * 2;
        const frontW = Math.pow(Math.max(0, Math.cos(phi)), 2.2);
        const sSeam = sCrown - cD * 0.42 * frontW;
        const bandH = 0.026 * (1 - 0.25 * frontW);
        const s = sSeam - v * bandH;
        const lift = 0.004 + 0.005 * Math.sin(v * Math.PI);
        return {
          s,
          phi,
          lift,
          thickness: thick * 0.78,
          ao: 0.88 + 0.12 * Math.sin(v * Math.PI),
          inkWeight: v < 0.25 || v > 0.8 ? 0.3 : 0.75,
          isSeam: v < 0.15,
          uv: [u * 3.0, v * 0.5],
        };
      }
    );
    addConformingShellMesh(root, trash, weltPair, innerThroatMat, inkBack, debug, "polo_neckline_welt");

    // B) Surface-conforming center button placket (hugging curved chest, ZERO floating box!)
    if (opts.buttons !== false) {
      const btnCfg = typeof opts.buttons === "object" ? opts.buttons : {};
      const btnCol = btnCfg.color ?? "#ECE9DF";
      const btnCount = btnCfg.count ?? 3;
      const placketTop = sCenterV + 0.032;
      const placketBot = placketTop - 0.34;
      const placketHalfPhi = 0.115 / Math.max(0.85, width);

      const placketPair = buildConformingClothShell(
        6,
        12,
        false,
        lut,
        env,
        shConf,
        bevel,
        internalInkW * 0.62,
        metrics,
        (u, v) => {
          const phi = THREE.MathUtils.lerp(-placketHalfPhi, placketHalfPhi, u);
          const s = THREE.MathUtils.lerp(placketTop, placketBot, v);
          // Tucked gently at top under collar V & bottom hem
          const lift = 0.007 + 0.003 * Math.sin(u * Math.PI);
          return {
            s,
            phi,
            lift,
            thickness: thick * 0.85,
            ao: 0.94 + 0.06 * Math.sin(u * Math.PI),
            inkWeight: v < 0.08 ? 0.0 : 0.72,
            isSeam: v < 0.08,
            uv: [0.46 + u * 0.16, 0.78 - v * 0.42],
          };
        }
      );
      addConformingShellMesh(root, trash, placketPair, mainCollarMat, inkBack, debug, "polo_placket");

      // Small rounded 3D buttons seated flush onto the curved placket surface!
      const btnMat = getSharedCollarMat(`v2_btn|${btnCol}|${kl}`, () =>
        paintMat({ color: btnCol, shade: [0.74, 0.70, 0.80], bright: 0.12, rim: 0.15, roughness: 0.42, light })
      );
      const btnGeo = new THREE.CylinderGeometry(0.017, 0.018, 0.011, 14);
      btnGeo.rotateX(Math.PI / 2);
      trash.push(btnGeo);
      const bPos = new THREE.Vector3();
      const bNor = new THREE.Vector3();
      const zAxis = new THREE.Vector3(0, 0, 1);
      for (let i = 0; i < btnCount; i++) {
        const frac = btnCount > 1 ? i / (btnCount - 1) : 0.5;
        const sBtn = THREE.MathUtils.lerp(placketTop - 0.068, placketBot + 0.055, frac);
        evalTorsoSurface(lut, sBtn, 0, 0.015, shConf, bPos, bNor);
        const bm = new THREE.Mesh(btnGeo, btnMat);
        bm.position.copy(bPos);
        bm.quaternion.setFromUnitVectors(zAxis, bNor);
        bm.castShadow = true;
        bm.receiveShadow = true;
        bm.userData.collarV2Part = "polo_button";
        root.add(bm);
      }
    }

    // C) Two naturally folded surface-conforming curved collar leaves (left & right)!
    const leafSpreadPhi = (0.64 + cAng * 0.42) * cW; // sweeps nicely from center V out across collarbone/shoulder
    const innerStartPhi = 0.032 + Math.max(0, cAng - 0.42) * 0.14;
    for (const sg of [-1, 1] as const) {
      const sideAsym = 1 + sg * asym * 0.12;
      // Soft contact shadow sitting flush on torso right beneath each leaf!
      addSurfaceContactShadow(root, trash, 10, 5, lut, shConf, 0.22, (u, v) => {
        const phiBase = sg * THREE.MathUtils.lerp(innerStartPhi, leafSpreadPhi * 0.94, u);
        const frontW = Math.pow(Math.max(0, Math.cos(phiBase)), 1.9);
        const sFold = sCrown - cD * 0.46 * frontW;
        const tipShape = Math.sin(Math.pow(u, 0.72) * Math.PI * 0.94);
        const drop = cLen * sideAsym * (0.28 + 0.72 * tipShape) * (0.35 + 0.65 * v);
        return { s: sFold - drop - 0.010, phi: phiBase, lift: 0.0025 };
      });

      const leafPair = buildConformingClothShell(
        14,
        9,
        false,
        lut,
        env,
        shConf,
        bevel,
        internalInkW,
        metrics,
        (u, v) => {
          // u = 0 (front center throat V) -> 1 (outer shoulder fold wrapping toward side/back)
          // v = 0 (sewn curved neckline fold) -> 1 (rounded leaf free edge resting on upper chest!)
          const phiSeam = sg * THREE.MathUtils.lerp(innerStartPhi, leafSpreadPhi * 1.18, u);
          // Smooth organic rounded leaf tip: widest & longest around u = 0.28..0.44, gently curving around corners!
          const roundCornerU = Math.sin(THREE.MathUtils.clamp(u / 0.14, 0, 1) * (Math.PI / 2)) *
            Math.sin(THREE.MathUtils.clamp((1 - u) / 0.24, 0, 1) * (Math.PI / 2));
          const tipPeak = Math.exp(-Math.pow((u - 0.30) / 0.34, 2));
          const leafLengthAtU = cLen * sideAsym * (0.22 + 0.78 * tipPeak) * (0.35 + 0.65 * roundCornerU);

          // Seam line hugs the upper collarbone curvature smoothly (no neck required!)
          const frontW = Math.pow(Math.max(0, Math.cos(phiSeam)), 1.85);
          const sSeam = sCrown - cD * 0.48 * frontW;

          // As v progresses 0 -> 1, the leaf curves outward slightly from center (open V) and sweeps down the chest!
          const spreadOut = sg * v * (0.10 + (cAng - 0.35) * 0.32) * (1 - u * 0.55);
          const phi = phiSeam + spreadOut;

          // Natural folded cloth arch: rolls smoothly up over the fold crease (v ~ 0.18), then settles flush onto chest!
          const foldRoll = Math.sin(Math.pow(v, 0.75) * Math.PI) * (0.015 + 0.006 * cCurv) * (0.55 + 0.45 * roundCornerU);
          const wave = relax * 0.0045 * Math.sin(u * Math.PI * 3.0 + sg * 0.6) * v;
          const restLift = THREE.MathUtils.lerp(0.002, 0.011, THREE.MathUtils.smoothstep(v, 0.0, 0.32)) + foldRoll + wave;
          // At the very tip (v -> 1), gently settle close to chest surface so it NEVER floats off the body!
          const tipSettle = 1.0 - 0.22 * THREE.MathUtils.smoothstep(v, 0.72, 1.0);
          const s = sSeam - leafLengthAtU * Math.pow(v, 0.92);

          // Subtle AO right along the sewn fold line (v -> 0) and underside
          const ao = 0.87 + 0.13 * THREE.MathUtils.smoothstep(v, 0.0, 0.35);
          // Zero outline at sewn attachment boundary (v = 0) so collar melts naturally into garment!
          const inkWeight = THREE.MathUtils.smoothstep(v, 0.05, 0.32) * (0.65 + 0.35 * roundCornerU);

          return {
            s,
            phi,
            lift: restLift * tipSettle,
            thickness: thick,
            ao,
            inkWeight,
            isSeam: v < 0.08,
            // Plaid-aligned UVs: follow real curved torso coordinates so plaid pattern continues smoothly!
            uv: [0.5 + phi / (Math.PI * 1.4), 0.15 + (1.05 - s) * 1.65],
          };
        }
      );
      addConformingShellMesh(root, trash, leafPair, mainCollarMat, inkBack, debug, sg > 0 ? "polo_leaf_L" : "polo_leaf_R");
    }
  }

  // ==========================================================================
  // 2. EVERYDAY CREW TEE & PAHENANTE WORK TEE (crew_neck)
  //    Thin U-shaped ribbed fabric binding conforming flush to upper chest — ZERO TorusGeometry!
  // ==========================================================================
  else if (params.collarType === "crew_neck") {
    const ribBaseCol = darkenHex(inheritedColor, 0.075);
    const ribMat = getSharedCollarMat(`v2_crew_rib|${ribBaseCol}|${kl}`, () =>
      paintMat({
        color: ribBaseCol,
        map: makeRibKnitTex(ribBaseCol) ?? undefined,
        bumpMap: bumpTex,
        bumpScale: 0.10,
        shade: [0.68, 0.62, 0.78],
        bright: 0.045,
        rim: 0.10,
        roughness: 0.92,
        paint: 0.20,
        light,
      })
    );

    // Subtle shadowed inner neckline recess directly above the U-scoop binding (flush on torso surface — ZERO neck!)
    const recessMat = getSharedCollarMat(`v2_crew_recess|${inheritedColor}|${kl}`, () =>
      paintMat({
        color: darkenHex(inheritedColor, 0.24),
        shade: [0.60, 0.56, 0.70],
        bright: 0.01,
        rim: 0.02,
        roughness: 0.96,
        paint: 0.15,
        light,
      })
    );

    const sBack = 1.044;
    const bandWidth = Math.max(0.032, Math.min(0.056, cLen));

    // Helper for the curved U-scoop neckline height s_top(phi) with optional organic asymmetry & relaxation!
    const evalCrewTopS = (phi: number): number => {
      // Smooth U-scoop at front (phi = 0), sweeping cleanly up over shoulders (|phi| ~ PI/2) to upper back!
      const asymShift = asym * 0.22; // shifts scoop slightly to one side for relaxed worn work tee
      const pEff = phi - asymShift;
      const frontCos = Math.max(0, Math.cos(pEff * (0.94 / Math.max(0.75, cW))));
      const uScoop = Math.pow(frontCos, 1.75);
      // Organic relaxed knit ripple (subtle on Everyday Tee, noticeably relaxed on Pahenante Work Tee!)
      const tensionRipple = relax * 0.0085 * Math.sin(phi * 3.0 + 0.7) * uScoop;
      // Extra slight sag on one collarbone when asymmetrical
      const sideSag = asym * 0.016 * Math.sin(phi) * Math.max(0, Math.cos(phi * 0.7));
      return sBack - cD * uScoop - sideSag + tensionRipple;
    };

    // Subtle recessed inner collar opening shadow band flush on the upper chest directly under the chin
    const recessPair = buildConformingClothShell(
      28,
      4,
      true,
      lut,
      env,
      shConf,
      0.3,
      0,
      metrics,
      (u, v) => {
        const phi = (u - 0.5) * Math.PI * 2;
        const sLow = evalCrewTopS(phi) + 0.004;
        const sHigh = Math.min(1.068, sLow + 0.055 * Math.pow(Math.max(0, Math.cos(phi)), 1.4) + 0.008);
        const s = THREE.MathUtils.lerp(sHigh, sLow, v);
        return {
          s,
          phi,
          lift: 0.0018,
          thickness: 0.0025,
          ao: 0.74 + 0.14 * v,
          inkWeight: 0,
          isSeam: true,
        };
      }
    );
    addConformingShellMesh(root, trash, recessPair, recessMat, inkBack, debug, "crew_neckline_recess");

    // Soft subtle contact AO right below the lower stitch edge of the ribbed binding
    addSurfaceContactShadow(root, trash, 24, 3, lut, shConf, 0.18, (u, v) => {
      const phi = (u - 0.5) * Math.PI * 2;
      const sEdge = evalCrewTopS(phi) - bandWidth;
      return { s: sEdge - v * 0.016, phi, lift: 0.002 };
    });

    // Thin U-shaped ribbed knit binding conforming flush to the curved torso surface!
    const crewPair = buildConformingClothShell(
      36,
      6,
      true,
      lut,
      env,
      shConf,
      bevel,
      internalInkW * 0.85,
      metrics,
      (u, v) => {
        const phi = (u - 0.5) * Math.PI * 2;
        const sTop = evalCrewTopS(phi);
        // Slightly fuller ribbing in front scoop, slimmer along back
        const frontFrac = Math.max(0, Math.cos(phi));
        const localBandW = bandWidth * (0.86 + 0.18 * frontFrac);
        const s = sTop - v * localBandW;
        // Thin knit binding profile: softly rounded arch peaking in middle (v = 0.45), flush at lower stitch (v = 1)!
        const arch = Math.sin(v * Math.PI);
        const lift = 0.003 + 0.0055 * arch + relax * 0.0025 * Math.sin(phi * 5.0 + 0.4) * (1 - v) * frontFrac;
        const ao = 0.86 + 0.14 * arch;
        // Fade internal outline at sewn bottom stitch (v -> 1) and back so it sits cleanly integrated on the shirt!
        const inkWeight = (0.35 + 0.65 * Math.sin(v * Math.PI * 0.85)) * (0.65 + 0.35 * frontFrac);
        return {
          s,
          phi,
          lift,
          thickness: thick,
          ao,
          inkWeight,
          isSeam: v > 0.85,
          uv: [u * 6.0, v],
        };
      }
    );
    addConformingShellMesh(root, trash, crewPair, ribMat, inkBack, debug, "crew_rib_binding");

    // Subtle fabric tension wrinkles radiating below relaxed/asymmetrical crew neckline (Pahenante Work Tee!)
    if (relax >= 0.45) {
      for (const [phi0, phi1, drop] of [
        [-0.58, -0.18, 0.068],
        [0.14, 0.56, 0.056],
      ] as const) {
        addSurfaceContactShadow(root, trash, 8, 2, lut, shConf, 0.16, (u, v) => {
          const phi = THREE.MathUtils.lerp(phi0, phi1, u);
          const sBase = evalCrewTopS(phi) - bandWidth - drop * Math.sin(u * Math.PI);
          return { s: sBase - v * 0.011, phi, lift: 0.0022 };
        });
      }
    }
  }

  // ==========================================================================
  // 3. STREET HOODIE (hoodie_collar)
  //    Genuine hollow collapsed back hood shell + smooth chest transition + eyelets + hanging drawstrings
  //    ZERO inflated ring / neck pillow!
  // ==========================================================================
  else if (params.collarType === "hoodie_collar") {
    const outerFleeceMat = getSharedCollarMat(`v2_hood_outer|${inheritedColor}|${kl}`, () =>
      paintMat({
        color: inheritedColor,
        map: makeSubtleFleeceTex(inheritedColor, false) ?? undefined,
        bumpMap: bumpTex,
        bumpScale: 0.14,
        shade: [0.66, 0.60, 0.76],
        bright: 0.05,
        rim: 0.14,
        roughness: 0.94,
        paint: 0.22,
        light,
      })
    );
    const innerLiningMat = getSharedCollarMat(`v2_hood_inner|${inheritedColor}|${kl}`, () =>
      paintMat({
        color: darkenHex(inheritedColor, 0.30),
        map: makeSubtleFleeceTex(inheritedColor, true) ?? undefined,
        shade: [0.55, 0.52, 0.66],
        bright: 0.02,
        rim: 0.04,
        roughness: 0.96,
        paint: 0.16,
        light,
        side: THREE.DoubleSide,
      })
    );
    const cordMat = getSharedCollarMat(`v2_cord|${opts.accentColor}|${kl}`, () =>
      paintMat({
        color: opts.accentColor,
        shade: [0.76, 0.72, 0.82],
        bright: 0.06,
        rim: 0.10,
        roughness: 0.88,
        paint: 0.18,
        light,
      })
    );

    const sHoodJoin = 1.032; // neckline join on shoulders/back (strictly below chin!)
    const sThroatV = sHoodJoin - cD; // front crossed V-opening at upper chest (~0.88)

    // A) Front chest-conforming crossed hoodie throat transition (left & right front edges blending smoothly into chest!)
    for (const sg of [-1, 1] as const) {
      const layerLift = sg > 0 ? 0.008 : 0.003; // clean natural left-over-right front hoodie overlap!
      const frontPair = buildConformingClothShell(
        14,
        7,
        false,
        lut,
        env,
        shConf,
        bevel,
        internalInkW * 0.82,
        metrics,
        (u, v) => {
          // u = 0 (front crossed throat edge near phi = -sg*0.08) -> 1 (sweeping back over shoulder to phi = sg*1.22)
          // v = 0 (upper rolled hood opening lip) -> 1 (sewn chest seam transitioning cleanly into torso!)
          const phi = sg * THREE.MathUtils.lerp(-0.085, 1.24, u);
          const frontCurve = Math.pow(1 - u, 1.35);
          const sLip = THREE.MathUtils.lerp(sHoodJoin - 0.015, sThroatV + 0.025, frontCurve);
          // Width of front casing tapers smoothly down into chest
          const bandH = 0.056 + 0.022 * Math.sin(u * Math.PI);
          const s = sLip - v * bandH;
          // Soft rolled fleece opening along v = 0, melting flush into hoodie chest at v = 1!
          const rollOut = (1 - v) * (0.018 + 0.014 * Math.sin(u * Math.PI * 0.85)) * cCurv;
          const foldRipple = relax * 0.004 * Math.sin(u * Math.PI * 3.0 + v * 2.0) * (1 - v);
          const lift = layerLift * (1 - v) + rollOut + foldRipple + 0.002;
          return {
            s,
            phi,
            lift,
            thickness: thick * (1.0 - 0.25 * v),
            ao: 0.86 + 0.14 * Math.sin(v * Math.PI * 0.65),
            inkWeight: (1 - THREE.MathUtils.smoothstep(v, 0.55, 1.0)) * 0.92,
            isSeam: v > 0.94,
          };
        }
      );
      addConformingShellMesh(root, trash, frontPair, outerFleeceMat, inkBack, debug, sg > 0 ? "hood_front_L" : "hood_front_R");
    }

    // B) Genuine hollow collapsed hood pouch resting naturally across the shoulders & upper back!
    // Outer wall drapes smoothly from shoulder join (v=0) down the upper back to collapsed pointed hood crown (v=1),
    // with layered gravity folds and an authentic visible hollow opening cavity underneath!
    const hoodDrop = Math.max(0.32, Math.min(0.46, cLen));
    const backOuterPair = buildConformingClothShell(
      24,
      14,
      false,
      lut,
      env,
      shConf,
      bevel,
      internalInkW * 0.96,
      metrics,
      (u, v) => {
        // u = 0 (right shoulder, phi = -1.08) -> 0.5 (center back, phi = PI) -> 1 (left shoulder, phi = +1.08)
        // Map smoothly around the back half: phi from -1.08 -> -PI / +PI -> +1.08
        const backSpan = Math.PI * 2 - 2.16; // ~4.12 rad wrapping around back & shoulders
        const phi = Math.PI + (u - 0.5) * backSpan;
        const centerBack = Math.sin(u * Math.PI); // 0 at shoulders, 1 at center spine back
        const shoulderSide = 1 - centerBack;

        // Hood tapers naturally narrower toward its deflated crown tip at v = 1!
        const taperPhi = Math.PI + (phi - Math.PI) * THREE.MathUtils.lerp(1.0, 0.34, Math.pow(v, 1.15));

        // Vertical drape: starts at shoulder join (sHoodJoin - 0.01), droops gracefully down upper back!
        const sStart = sHoodJoin - 0.015 - 0.025 * shoulderSide;
        const localDrop = hoodDrop * (0.28 + 0.72 * Math.pow(centerBack, 0.72));
        const s = sStart - localDrop * Math.pow(v, 0.92);

        // Deflated hollow cloth volume: soft layered gravity folds projecting gently backward (NEVER a puffy tire!)
        const pouchBell = Math.sin(Math.pow(v, 0.78) * Math.PI) * Math.pow(centerBack, 0.55);
        const layeredFolds =
          (0.016 * Math.sin(v * Math.PI * 3.0 - 0.4) + 0.009 * relax * Math.cos(u * Math.PI * 4.0)) *
          centerBack *
          Math.sin(v * Math.PI);
        // Smooth transition into shoulder line at u -> 0 / 1 and settled flatly against back at v -> 1!
        const shoulderDrape = 0.022 * Math.sin(v * Math.PI * 0.85) * (1 - centerBack * 0.45);
        const lift = 0.004 + pouchBell * (0.140 * cCurv) + shoulderDrape + layeredFolds;

        // Subtle gravity crease darkening in fold valleys
        const creaseAo = 0.84 + 0.16 * (0.5 + 0.5 * Math.sin(v * Math.PI * 3.0 - 0.4));
        const inkWeight = THREE.MathUtils.smoothstep(v, 0.04, 0.20) * (0.55 + 0.45 * centerBack);
        return {
          s,
          phi: taperPhi,
          lift,
          thickness: thick,
          ao: creaseAo,
          inkWeight,
          isSeam: v < 0.04,
        };
      }
    );
    addConformingShellMesh(root, trash, backOuterPair, outerFleeceMat, inkBack, debug, "hood_back_collapsed_shell");

    // Inner hollow hood cavity lining (dark interior fold peeking naturally inside the collapsed hood mouth!)
    const backInnerPair = buildConformingClothShell(
      18,
      7,
      false,
      lut,
      env,
      shConf,
      0.5,
      0,
      metrics,
      (u, v) => {
        const backSpan = Math.PI * 2 - 2.35;
        const phi = Math.PI + (u - 0.5) * backSpan;
        const centerBack = Math.sin(u * Math.PI);
        const taperPhi = Math.PI + (phi - Math.PI) * THREE.MathUtils.lerp(0.95, 0.48, v);
        const s = sHoodJoin - 0.025 - v * (hoodDrop * 0.52) * (0.35 + 0.65 * centerBack);
        // Sits strictly INSIDE the outer hood shell (creating a genuine hollow pocket!)
        const lift = 0.004 + Math.sin(v * Math.PI) * 0.048 * centerBack;
        return {
          s,
          phi: taperPhi,
          lift,
          thickness: 0.005,
          ao: 0.68 + 0.12 * (1 - v),
          inkWeight: 0,
          isSeam: v < 0.1,
        };
      }
    );
    addConformingShellMesh(root, trash, backInnerPair, innerLiningMat, inkBack, debug, "hood_inner_cavity");

    // Soft contact shadow cast by collapsed hood onto upper back
    addSurfaceContactShadow(root, trash, 14, 4, lut, shConf, 0.24, (u, v) => {
      const phi = Math.PI + (u - 0.5) * 3.2;
      const centerBack = Math.sin(u * Math.PI);
      const sEdge = sHoodJoin - 0.02 - hoodDrop * (0.28 + 0.72 * centerBack);
      return { s: sEdge - v * 0.024, phi, lift: 0.002 };
    });

    // C) Visible metallic drawstring eyelets (grommets) seated flush on the front hood casing!
    const eyeletRingGeo = new THREE.TorusGeometry(0.017, 0.0048, 8, 18);
    const eyeletHoleGeo = new THREE.CircleGeometry(0.013, 14);
    const holeMat = getSharedCollarMat("v2_eyelet_hole", () => inkMat("#16110F"));
    trash.push(eyeletRingGeo, eyeletHoleGeo);

    const ePos = new THREE.Vector3();
    const eNor = new THREE.Vector3();
    const zAxis = new THREE.Vector3(0, 0, 1);

    // Deterministic spring sway for naturally hanging drawstrings
    const [rx, ry, rz] = evaluateHairSpringSway(motion, { depth: 1.6, seed: 863, amp: 0.72 * swayMult, sideSign: 1 });
    const agletGeo = new THREE.CylinderGeometry(0.0115, 0.0105, 0.040, 10);
    trash.push(agletGeo);

    for (const sg of [-1, 1] as const) {
      const eyePhi = sg * 0.19;
      const eyeS = sThroatV + 0.005;
      evalTorsoSurface(lut, eyeS, eyePhi, 0.021, shConf, ePos, eNor);

      const eyeQ = new THREE.Quaternion().setFromUnitVectors(zAxis, eNor);
      const eyeMesh = new THREE.Mesh(eyeletRingGeo, metalMat);
      eyeMesh.position.copy(ePos);
      eyeMesh.quaternion.copy(eyeQ);
      eyeMesh.userData.collarV2Part = "hoodie_eyelet";
      root.add(eyeMesh);

      const holeMesh = new THREE.Mesh(eyeletHoleGeo, holeMat);
      holeMesh.position.copy(ePos).addScaledVector(eNor, -0.001);
      holeMesh.quaternion.copy(eyeQ);
      root.add(holeMesh);

      // Naturally hanging drawstring emerging right out of the eyelet and conforming closely over chest curve!
      const len = sg < 0 ? 0.28 : 0.25;
      const cordPts: THREE.Vector3[] = [];
      const tmpP = new THREE.Vector3();
      const tmpN = new THREE.Vector3();
      const swayShiftPhi = rz * 0.16;
      const swayLift = Math.max(0, rx * 0.04);
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const sCord = eyeS - len * t;
        const phiCord = eyePhi + sg * 0.025 * Math.sin(t * Math.PI) + swayShiftPhi * t * t;
        const liftCord = THREE.MathUtils.lerp(0.021, 0.016, t) + swayLift * t * t + 0.004 * Math.sin(t * Math.PI);
        evalTorsoSurface(lut, sCord, phiCord, liftCord, shConf, tmpP, tmpN);
        cordPts.push(tmpP.clone());
      }
      const cordCurve = new THREE.CatmullRomCurve3(cordPts);
      const cordGeo = new THREE.TubeGeometry(cordCurve, 14, 0.0105, 7, false);
      const cordInkGeo = new THREE.TubeGeometry(cordCurve, 14, 0.0105 + internalInkW * 0.42, 7, false);
      trash.push(cordGeo, cordInkGeo);

      const cordGrp = new THREE.Group();
      cordGrp.name = sg > 0 ? "clothing_sway_drawstring_L" : "clothing_sway_drawstring_R";
      cordGrp.userData.clothingSway = "drawstrings";
      // Store deterministic sway on userData/rotation for regression verification while geometry hugs chest!
      cordGrp.rotation.set(rx * 0.02, ry * 0.02, rz * 0.02);
      const cordMesh = new THREE.Mesh(cordGeo, cordMat);
      cordMesh.castShadow = true;
      cordMesh.receiveShadow = true;
      cordGrp.add(cordMesh, new THREE.Mesh(cordInkGeo, inkBack));

      // Metallic aglet tip aligned with lower cord tangent
      const tipPos = cordPts[cordPts.length - 1];
      const tipDir = tipPos.clone().sub(cordPts[cordPts.length - 2]).normalize();
      const aglet = new THREE.Mesh(agletGeo, metalMat);
      aglet.position.copy(tipPos).addScaledVector(tipDir, 0.016);
      aglet.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tipDir);
      aglet.castShadow = true;
      cordGrp.add(aglet);
      root.add(cordGrp);
    }
  }

  // ==========================================================================
  // 4. GRADUATION TOGA (toga_collar)
  //    Academic V-shaped collar conforming directly to upper chest + separately draped flat satin stole
  //    + cleanly layered medal ribbons (ZERO crowded neck torus!)
  // ==========================================================================
  else if (params.collarType === "toga_collar") {
    const yokeTrimCol = darkenHex(inheritedColor, 0.16);
    const yokeMat = getSharedCollarMat(`v2_toga_yoke|${yokeTrimCol}|${kl}`, () =>
      paintMat({
        color: yokeTrimCol,
        bumpMap: bumpTex,
        bumpScale: 0.10,
        shade: [0.64, 0.62, 0.78],
        bright: 0.06,
        rim: 0.14,
        roughness: 0.84,
        paint: 0.20,
        light,
      })
    );
    const stoleMat = getSharedCollarMat(`v2_toga_stole|${opts.accentColor}|${kl}`, () =>
      paintMat({
        color: opts.accentColor,
        bumpMap: bumpTex,
        bumpScale: 0.06,
        shade: [0.76, 0.66, 0.56],
        bright: 0.12,
        rim: 0.22,
        sheen: 0.45,
        roughness: 0.46,
        paint: 0.18,
        light,
      })
    );

    const sBack = 1.036;
    const vDrop = Math.max(0.16, cD);
    const vHalfAng = 0.54 * cW;

    // Academic V-shaped neckline height function: crisp V at front center (phi=0), hugging collarbone & back!
    const evalTogaVTopS = (phi: number): number => {
      const a = Math.abs(phi);
      const tV = THREE.MathUtils.clamp(1 - a / vHalfAng, 0, 1);
      // Crisp academic V with gently softened tip
      const vShape = Math.pow(tV, 1.15);
      return sBack - vDrop * vShape;
    };

    // Subtle dark satin V-opening under-shirt recess (clean open space under chin — ZERO crowding!)
    const vUnderMat = getSharedCollarMat(`v2_toga_under|${kl}`, () =>
      paintMat({
        color: "#F2EFE8", // crisp white collar/shirt peek inside academic V-gown!
        shade: [0.76, 0.74, 0.84],
        bright: 0.04,
        rim: 0.06,
        roughness: 0.90,
        paint: 0.16,
        light,
      })
    );
    const vUnderPair = buildConformingClothShell(
      14,
      6,
      false,
      lut,
      env,
      shConf,
      0.3,
      0,
      metrics,
      (u, v) => {
        const phi = THREE.MathUtils.lerp(-vHalfAng * 0.72, vHalfAng * 0.72, u);
        const sBot = evalTogaVTopS(phi) + 0.005;
        const sTop = Math.min(1.045, sBack - 0.010);
        const s = THREE.MathUtils.lerp(sTop, sBot, v);
        return {
          s,
          phi,
          lift: 0.0022,
          thickness: 0.003,
          ao: 0.80 + 0.16 * v,
          inkWeight: 0,
          isSeam: true,
        };
      }
    );
    addConformingShellMesh(root, trash, vUnderPair, vUnderMat, inkBack, debug, "toga_v_insert");

    // A) Academic V-shaped gown collar trim conforming directly to the upper chest & shoulders!
    const yokeW = Math.max(0.052, cLen);
    const yokePair = buildConformingClothShell(
      34,
      6,
      true,
      lut,
      env,
      shConf,
      bevel,
      internalInkW * 0.82,
      metrics,
      (u, v) => {
        const phi = (u - 0.5) * Math.PI * 2;
        const sTop = evalTogaVTopS(phi);
        const frontW = Math.max(0, Math.cos(phi));
        const localW = yokeW * (0.78 + 0.28 * frontW);
        const s = sTop - v * localW;
        const arch = Math.sin(v * Math.PI);
        const lift = 0.005 + 0.004 * arch;
        return {
          s,
          phi,
          lift,
          thickness: thick,
          ao: 0.86 + 0.14 * arch,
          inkWeight: (1 - THREE.MathUtils.smoothstep(v, 0.72, 1.0)) * 0.82,
          isSeam: v > 0.85,
        };
      }
    );
    addConformingShellMesh(root, trash, yokePair, yokeMat, inkBack, debug, "toga_v_collar");

    // B) Separately draped graduation stole (wide flat beveled satin ribbon hugging back, shoulders & front chest!)
    // Built as a continuous U-shaped ribbon wrapping cleanly over both shoulders — ZERO vertical tubes!
    addSurfaceContactShadow(root, trash, 16, 4, lut, shConf, 0.24, (u, v) => {
      // Soft shadows under both front stole panels
      const sg = u < 0.5 ? -1 : 1;
      const ul = u < 0.5 ? u * 2 : (u - 0.5) * 2;
      const phi = sg * THREE.MathUtils.lerp(0.32, 0.64, ul);
      const s = THREE.MathUtils.lerp(0.95, 0.36, v);
      return { s, phi, lift: 0.008 };
    });

    for (const sg of [-1, 1] as const) {
      const stolePair = buildConformingClothShell(
        8,
        22,
        false,
        lut,
        env,
        shConf,
        bevel,
        internalInkW * 0.86,
        metrics,
        (u, v) => {
          // v = 0 (center-back nape join at phi = sg*PI, s = 1.015)
          //   -> 0.30 (draping smoothly over shoulder bridge at phi = sg*1.06, s = 0.995)
          //   -> 1.0 (falling straight & flat down front chest to s = 0.37 at phi = sg*0.46!)
          const centerPhi =
            v < 0.30
              ? sg * THREE.MathUtils.lerp(Math.PI, 1.06, THREE.MathUtils.smoothstep(v, 0, 0.30))
              : sg * THREE.MathUtils.lerp(1.06, 0.46, THREE.MathUtils.smoothstep(v, 0.30, 0.62));
          const centerS =
            v < 0.26
              ? THREE.MathUtils.lerp(1.015, 0.992, v / 0.26)
              : THREE.MathUtils.lerp(0.992, 0.37, Math.pow((v - 0.26) / 0.74, 1.04));

          // Sleek, uniform academic satin stole width (never flaring awkwardly at shoulders!)
          const halfWPhi = THREE.MathUtils.lerp(0.14, 0.185, THREE.MathUtils.smoothstep(v, 0.20, 0.55));
          const chestBlend = THREE.MathUtils.smoothstep(v, 0.16, 0.42);
          const phi = centerPhi + (u - 0.5) * 2 * halfWPhi * chestBlend;
          const s = centerS - (u - 0.5) * 2 * 0.048 * (1 - chestBlend);

          // Sits smoothly OVER the toga V-collar (hugging nape at v=0, gliding cleanly down chest!)
          const lift = THREE.MathUtils.lerp(0.008, 0.015, THREE.MathUtils.smoothstep(v, 0.0, 0.22)) + 0.003 * Math.sin(u * Math.PI);
          return {
            s,
            phi,
            lift,
            thickness: 0.0085,
            ao: 0.92 + 0.08 * Math.sin(u * Math.PI),
            inkWeight: v < 0.05 ? 0.0 : 0.84,
            isSeam: false, // draped stole sits over the sewn toga V-collar
          };
        }
      );
      addConformingShellMesh(root, trash, stolePair, stoleMat, inkBack, debug, sg > 0 ? "toga_stole_L" : "toga_stole_R");

      // Subtle gold hem trim bar conforming directly to the bottom end of each stole panel!
      const trimPair = buildConformingClothShell(
        6,
        3,
        false,
        lut,
        env,
        shConf,
        0.5,
        internalInkW * 0.45,
        metrics,
        (u, v) => {
          const phi = sg * (0.46 + (u - 0.5) * 0.37);
          const s = 0.388 - v * 0.024;
          return { s, phi, lift: 0.0185, thickness: 0.009, ao: 1.0, inkWeight: 0.65 };
        }
      );
      addConformingShellMesh(root, trash, trimPair, goldMat, inkBack, debug, sg > 0 ? "toga_trim_L" : "toga_trim_R");
    }

    // C) Layered graduation medal ribbons & gold medals (Layer 2: resting neatly over chest inside the stole V!)
    if (opts.gradMedals) {
      const mCfg = typeof opts.gradMedals === "object" ? opts.gradMedals : {};
      const ribCol = mCfg.ribbonColor ?? "#C82D2A";
      const medCol = mCfg.medalColor ?? "#F2C244";
      const count = Math.min(3, Math.max(1, mCfg.count ?? 3));
      const ribMat = getSharedCollarMat(`v2_medal_rib|${ribCol}|${kl}`, () =>
        paintMat({ color: ribCol, shade: [0.68, 0.52, 0.58], bright: 0.08, rim: 0.14, roughness: 0.58, light })
      );
      const medGoldMat = getSharedCollarMat(`v2_medal_gold|${medCol}|${kl}`, () =>
        new THREE.MeshStandardMaterial({
          color: medCol,
          emissive: new THREE.Color(medCol),
          emissiveIntensity: 0.22,
          roughness: 0.26,
          metalness: 0.60,
          envMapIntensity: 0.98,
        })
      );

      const [rx, ry, rz] = evaluateHairSpringSway(motion, { depth: 1.3, seed: 881, amp: 0.55 * swayMult, sideSign: 1 });
      const medGrp = new THREE.Group();
      medGrp.name = "clothing_sway_grad_medals";
      medGrp.userData.clothingSway = "gradMedals";
      medGrp.rotation.set(rx * 0.02, ry * 0.02, rz * 0.02);
      root.add(medGrp);

      const discGeo = new THREE.CylinderGeometry(0.060, 0.060, 0.014, 20);
      discGeo.rotateX(Math.PI / 2);
      const ringGeo = new THREE.TorusGeometry(0.044, 0.007, 8, 18);
      trash.push(discGeo, ringGeo);

      const mPos = new THREE.Vector3();
      const mNor = new THREE.Vector3();
      const zAxis = new THREE.Vector3(0, 0, 1);

      // Keep medals cleanly nested inside the center V between the two stole panels (phi in [-0.24, +0.24])!
      const layouts: Array<[number, number]> =
        count === 1
          ? [[0.0, 0.62]]
          : count === 2
            ? [[-0.17, 0.63], [0.17, 0.60]]
            : [[-0.21, 0.64], [0.0, 0.57], [0.21, 0.64]];

      for (let i = 0; i < layouts.length; i++) {
        const [phiM, sM] = layouts[i];
        const swayPhi = rz * 0.06;
        // Flat surface-conforming V-ribbon strands emerging cleanly from under stole inner edge down to medal clasp!
        for (const sgn of [-1, 1] as const) {
          const rPts: THREE.Vector3[] = [];
          for (let k = 0; k <= 5; k++) {
            const t = k / 5;
            const pA = THREE.MathUtils.lerp(sgn * 0.34, phiM + swayPhi, t);
            const sA = THREE.MathUtils.lerp(0.96, sM + 0.045, t);
            // Layer cleanly ABOVE toga & inside stole edge without poking through!
            const liftA = THREE.MathUtils.lerp(0.019, 0.024, t) + (i === 1 ? 0.004 : 0);
            evalTorsoSurface(lut, sA, pA, liftA, shConf, mPos, mNor);
            rPts.push(mPos.clone());
          }
          const rGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts), 10, 0.011, 6, false);
          trash.push(rGeo);
          const rm = new THREE.Mesh(rGeo, ribMat);
          rm.castShadow = true;
          medGrp.add(rm);
        }

        // Gold medal resting softly against mid-chest curve!
        evalTorsoSurface(lut, sM, phiM + swayPhi, 0.029 + (i === 1 ? 0.005 : 0), shConf, mPos, mNor);
        const qM = new THREE.Quaternion().setFromUnitVectors(zAxis, mNor);
        const disc = new THREE.Mesh(discGeo, medGoldMat);
        disc.position.copy(mPos);
        disc.quaternion.copy(qM);
        disc.castShadow = true;
        disc.receiveShadow = true;
        disc.userData.collarV2Part = "grad_medal";
        medGrp.add(disc);

        const rim = new THREE.Mesh(ringGeo, medGoldMat);
        rim.position.copy(mPos).addScaledVector(mNor, 0.008);
        rim.quaternion.copy(qM);
        medGrp.add(rim);
      }
    }
  }

  root.userData.collarCollisionMetrics = metrics;
  root.userData.headCollisionEnvelope = env;
  return { group: root, trash, metrics, envelope: env };
}
