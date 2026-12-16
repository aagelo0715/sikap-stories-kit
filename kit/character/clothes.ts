// KIT · CHARACTER 3D SCULPTURAL CLOTHING SYSTEM (Collar V2 + Hem Overhang, Raised Belt, Pockets & Accessories)
// Upgraded to GARMENT COLLAR SYSTEM V2 — NECKLESS CHARACTER ARCHITECTURE:
//  - Delegates all collar construction to surface-conforming Collar V2 (kit/character/collar_v2.ts)
//  - ZERO TorusGeometry rings, ZERO inflated hoodie neck pillows, ZERO ConeGeometry primitives
//  - Surface-conforming draped Filipino bimpo towel (strictly clear of crew neckline & head envelope!)
//  - Material-inheriting chest pocket with clean suspender/collar layering
//  - Untucked continuous flared hem + recessed shadow; tucked raised leather belt + metallic brass buckle
//  - Full GPU geometry disposal via root.userData.trash & shared cached materials/textures!

import * as THREE from "three";
import { DIM, type Joints, type Pose3, type V3 } from "./skeleton";
import { CLOTH_INK, clothRoughnessTex, clothWrinkleNormalTex, inkMat, paintMat, type Layer } from "./paint";
import { type HairMotionInput } from "./hair";
import {
  beanRadiusAtS,
  buildCollarV2,
  buildHeadCollisionEnvelope,
  COLLAR_PRESET_NAMES,
  COLLAR_TYPES,
  COLLAR_V2_PRESETS,
  resolveCollarV2Params,
  type CollarCollisionMetrics,
  type CollarDebugOpts,
  type CollarPresetName,
  type CollarType,
  type CollarV2Params,
  type HeadCollisionEnvelope,
  type PartialCollarV2Params,
} from "./collar_v2";

export {
  COLLAR_TYPES,
  COLLAR_PRESET_NAMES,
  COLLAR_V2_PRESETS,
  resolveCollarV2Params,
  buildHeadCollisionEnvelope,
  beanRadiusAtS,
  type CollarType,
  type CollarPresetName,
  type CollarV2Params,
  type PartialCollarV2Params,
  type CollarCollisionMetrics,
  type CollarDebugOpts,
  type HeadCollisionEnvelope,
};

export interface Clothing3DSpec {
  /** Real 3D surface-conforming collar geometry (Collar System V2) */
  collar?: CollarType;
  /** Optional named Collar V2 preset ("deped_white_polo" | "everyday_crew_tee" | "plaid_flannel" | "pahenante_work_tee" | "street_hoodie" | "graduation_toga") */
  collarPreset?: CollarPresetName;
  /** Optional normalized character-relative Collar V2 parameter overrides */
  collarParams?: PartialCollarV2Params;
  /** Primary shirt/collar fabric color */
  color?: string;
  /** Accent color (collar trim, hoodie drawstrings, graduation honor sash, ribbed cuff) */
  accentColor?: string;
  /** Tucked (3D raised belt + metallic buckle + subtle tuck) vs Untucked (continuous flared hem + recessed contact shadow) */
  fit?: "tucked" | "untucked";
  /** 3D raised belt color when fit === "tucked" (default "#3E2616") */
  beltColor?: string;
  /** Metallic brass/gold belt buckle color when fit === "tucked" (default "#E6B442") */
  buckleColor?: string;
  /** Optional 3D beveled chest pocket (true or config) */
  chestPocket?: boolean | { color?: string; side?: 1 | -1; phi?: number; s?: number };
  /** Optional 3D surface-conforming center button placket + 3 tiny 3D buttons (default true on polo_collar) */
  buttons?: boolean | { color?: string; count?: number };
  /** Optional 3D surface-conforming draped Filipino bimpo towel over outer shoulder (clear of crew neckline!) */
  bimpoTowel?: boolean | { color?: string; stripeColor?: string; side?: 1 | -1 };
  /** Optional hanging 3D graduation gold medals on ribbons (layered cleanly inside toga stole V) */
  gradMedals?: boolean | { ribbonColor?: string; medalColor?: string; count?: number };
  /** Wrinkle normal/bump strength on torso/sleeves/shorts (default 0.15) */
  wrinkleStrength?: number;
  /** Wrinkle ink crease mode ("tucked" | "untucked" | "sweat") */
  wrinkleMode?: "tucked" | "untucked" | "sweat";
  /** Deterministic sway multiplier for drawstrings & medals (default 1.0) */
  sway?: number;
}

const clothTexCache = new Map<string, THREE.CanvasTexture>();
const clothMatCache = new Map<string, THREE.Material>();

function getCachedMat(key: string, factory: () => THREE.Material): THREE.Material {
  const hit = clothMatCache.get(key);
  if (hit) return hit;
  const m = factory();
  clothMatCache.set(key, m);
  return m;
}

function makeTerryTowelTex(base: string, stripe: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `terry_v2|${base}|${stripe}`;
  const hit = clothTexCache.get(key);
  if (hit) return hit;
  const W = 128, H = 256;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = base;
  x.fillRect(0, 0, W, H);
  // Subtle terry weave dots
  x.fillStyle = "rgba(30,20,16,0.06)";
  for (let r = 0; r < H; r += 6) {
    for (let col = r % 12 === 0 ? 0 : 3; col < W; col += 8) {
      x.fillRect(col, r, 2.5, 2);
    }
  }
  // Classic woven bimpo colored stripes along length near edges + end border
  x.fillStyle = stripe;
  x.fillRect(10, 0, 12, H);
  x.fillRect(26, 0, 5, H);
  x.fillRect(W - 22, 0, 12, H);
  x.fillRect(W - 31, 0, 5, H);
  // Cross hem stripes near both ends
  x.fillRect(0, 18, W, 10);
  x.fillRect(0, H - 28, W, 10);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  clothTexCache.set(key, t);
  return t;
}

/** Right-handed orthonormal torso frame at spine height `s`: X = char left, Y = spine up, Z = char front. */
function spineFrame(jt: Joints, s: number): { pos: THREE.Vector3; quat: THREE.Quaternion; e1: THREE.Vector3; e2: THREE.Vector3; tan: THREE.Vector3 } {
  const { p, tan } = jt.spine(s / DIM.spineLen);
  const e1 = jt.front.clone().addScaledVector(tan, -jt.front.dot(tan)).normalize();
  const e2 = new THREE.Vector3().crossVectors(tan, e1).normalize();
  const m = new THREE.Matrix4().makeBasis(e2, tan, e1);
  return { pos: p, quat: new THREE.Quaternion().setFromRotationMatrix(m), e1, e2, tan };
}

function matteClothMat(
  key: string,
  color: string,
  opts: { map?: THREE.Texture | null; normalMap?: THREE.Texture | null; roughness?: number } = {}
): THREE.MeshStandardMaterial {
  return getCachedMat(key, () =>
    new THREE.MeshStandardMaterial({
      color: opts.map ? "#ffffff" : color,
      map: opts.map ?? null,
      normalMap: opts.normalMap ?? clothWrinkleNormalTex("untucked"),
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: clothRoughnessTex(),
      roughness: opts.roughness ?? 0.92,
      metalness: 0.0,
      envMapIntensity: 0.65,
      side: THREE.DoubleSide,
    })
  ) as THREE.MeshStandardMaterial;
}

function metalHardwareMat(color: string): THREE.MeshStandardMaterial {
  return getCachedMat(`hw|${color}`, () =>
    new THREE.MeshStandardMaterial({
      color,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.22,
      roughness: 0.28,
      metalness: 0.58,
      envMapIntensity: 0.95,
    })
  ) as THREE.MeshStandardMaterial;
}

/** Adds a 3D cloth mesh + thin #1E1410 inverted-hull ink outline and registers geometries for disposal! */
function addClothMesh(
  parent: THREE.Object3D,
  trash: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  inkBack: THREE.Material,
  inkWidth = 0.009,
  opts: { pos?: [number, number, number]; rot?: [number, number, number]; scale?: [number, number, number]; castShadow?: boolean } = {}
): THREE.Mesh {
  trash.push(geo);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = opts.castShadow !== false;
  m.receiveShadow = true;
  if (opts.pos) m.position.set(...opts.pos);
  if (opts.rot) m.rotation.set(...opts.rot);
  if (opts.scale) m.scale.set(...opts.scale);
  parent.add(m);

  if (inkWidth > 0) {
    const ig = geo.clone();
    if (!ig.getAttribute("normal")) ig.computeVertexNormals();
    const p = ig.getAttribute("position");
    const n = ig.getAttribute("normal");
    if (p && n) {
      for (let i = 0; i < p.count; i++) {
        p.setXYZ(i, p.getX(i) + n.getX(i) * inkWidth, p.getY(i) + n.getY(i) * inkWidth, p.getZ(i) + n.getZ(i) * inkWidth);
      }
      p.needsUpdate = true;
    }
    trash.push(ig);
    const hull = new THREE.Mesh(ig, inkBack);
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.position.copy(m.position);
    hull.rotation.copy(m.rotation);
    hull.scale.copy(m.scale);
    hull.userData.clothingInk = true;
    parent.add(hull);
  }
  return m;
}

/**
 * Builds a surface-conforming draped Filipino bimpo towel over the OUTER shoulder (phi in [0.88..1.38] * side)
 * so it rests naturally on the shoulder slope with ZERO intersection into the crew neckline or head envelope!
 */
function buildDrapedBimpoTowel(
  jt: Joints,
  width: number,
  untucked: boolean,
  side: 1 | -1,
  tCol: string,
  tStripe: string,
  light: V3,
  inkBack: THREE.Material,
  trash: THREE.BufferGeometry[],
  env: HeadCollisionEnvelope,
  debug?: CollarDebugOpts
): THREE.Group {
  const grp = new THREE.Group();
  grp.userData.bimpoTowel3D = true;

  const kl = light.join(",");
  const tTex = makeTerryTowelTex(tCol, tStripe);
  const tMat = getCachedMat(`bimpo_v2|${tCol}|${tStripe}|${kl}`, () =>
    paintMat({
      color: "#ffffff",
      map: tTex ?? undefined,
      bumpMap: clothWrinkleNormalTex("sweat"),
      bumpScale: 0.14,
      shade: [0.72, 0.66, 0.78],
      bright: 0.05,
      rim: 0.12,
      roughness: 0.95,
      paint: 0.18,
      light,
      side: THREE.DoubleSide,
    })
  );

  const nu = 7;
  const nv = 26;
  const W = nu + 1;
  const gridN = W * (nv + 1);
  const pos = new Float32Array(gridN * 2 * 3);
  const uvs = new Float32Array(gridN * 2 * 2);
  const idx: number[] = [];

  const pMid = new THREE.Vector3();
  const nMid = new THREE.Vector3();
  const tmpRel = new THREE.Vector3();
  const upTan = jt.spine(0.92).tan;

  // Keep towel firmly outboard of the crew neckline (phi_inner >= 0.80 rad, shoulder peak around 1.15 rad)!
  const evalSurface = (s: number, phi: number, lift: number) => {
    const f = spineFrame(jt, THREE.MathUtils.clamp(s, 0.30, 1.12));
    const r = beanRadiusAtS(s, width, untucked);
    const co = Math.cos(phi), si = Math.sin(phi);
    const rad = new THREE.Vector3().addScaledVector(f.e1, co).addScaledVector(f.e2, si);
    nMid.copy(rad).addScaledVector(f.tan, s > 0.98 ? 0.36 : 0.06).normalize();
    pMid.copy(f.pos).addScaledVector(rad, r).addScaledVector(nMid, lift);
    // Respect head collision envelope strictly (zero chin/jaw clipping!)
    tmpRel.subVectors(pMid, env.center);
    const q = Math.sqrt(
      (tmpRel.dot(env.axisX) / (env.rx + env.clearance)) ** 2 +
        (tmpRel.dot(env.axisY) / (env.ry + env.clearance)) ** 2 +
        (tmpRel.dot(env.axisZ) / (env.rz + env.clearance)) ** 2
    );
    if (q < 1.0) {
      pMid.addScaledVector(upTan, -((1 - q) * env.ry + 0.008));
    }
  };

  const towelThickness = 0.017;
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv; // 0 = front hanging end -> 0.5 = shoulder crest -> 1 = back hanging end
    const overShoulder = Math.sin(v * Math.PI); // 1 at shoulder top, 0 at hanging ends
    const isFront = v < 0.5;
    const tEnd = isFront ? 1 - v * 2 : (v - 0.5) * 2; // 0 at shoulder, 1 at bottom end

    // Centerline drapes cleanly on trapezius/shoulder bridge BETWEEN crew neckline (|phi|<0.56) and arm sleeve cap (|phi|~1.45)!
    const centerPhi = side * THREE.MathUtils.lerp(0.74, Math.PI - 0.74, v);
    const centerS = THREE.MathUtils.lerp(1.015, 0.52, Math.pow(tEnd, 1.06));
    const halfWidthPhi = 0.165 * (1 - 0.12 * overShoulder);

    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu; // 0 = inner edge (toward neckline), 1 = outer shoulder edge
      // Soft folded cloth edge bevel
      const edgeB = Math.sin(Math.min(1, Math.min(u, 1 - u) * 5) * (Math.PI / 2));
      const phi = centerPhi + side * (u - 0.5) * 2 * halfWidthPhi * (1 - 0.45 * overShoulder);
      const s = centerS - (u - 0.5) * 0.036 * overShoulder + 0.005 * Math.sin(u * Math.PI * 2 + v * 6);
      const foldWave = 0.004 * Math.sin(u * Math.PI * 3) * (0.4 + 0.6 * tEnd);
      // Lift cleanly over shoulder seam so towel NEVER dips into the sleeve socket or crew neckline!
      const lift = 0.022 + 0.020 * overShoulder + foldWave;

      evalSurface(s, phi, lift);
      const halfT = towelThickness * 0.5 * (0.5 + 0.5 * edgeB);

      const id = iv * W + iu;
      pos[id * 3] = pMid.x + nMid.x * halfT;
      pos[id * 3 + 1] = pMid.y + nMid.y * halfT;
      pos[id * 3 + 2] = pMid.z + nMid.z * halfT;
      uvs[id * 2] = u;
      uvs[id * 2 + 1] = v;

      const idIn = gridN + id;
      pos[idIn * 3] = pMid.x - nMid.x * halfT;
      pos[idIn * 3 + 1] = pMid.y - nMid.y * halfT;
      pos[idIn * 3 + 2] = pMid.z - nMid.z * halfT;
      uvs[idIn * 2] = u;
      uvs[idIn * 2 + 1] = v;
    }
  }

  // Flip winding if side < 0 so outward normal of towel ALWAYS faces outward!
  const flipTowel = side < 0;
  const pushTri = (a: number, b: number, c: number) => {
    if (flipTowel) idx.push(a, c, b);
    else idx.push(a, b, c);
  };
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iv * W + iu, b = a + 1, c = a + W, d = c + 1;
      pushTri(a, c, b); pushTri(b, c, d);
      const a2 = gridN + a, b2 = gridN + b, c2 = gridN + c, d2 = gridN + d;
      pushTri(a2, b2, c2); pushTri(b2, d2, c2);
    }
  }
  for (let iu = 0; iu < nu; iu++) {
    const o0 = iu, o1 = iu + 1;
    pushTri(o0, o1, gridN + o0); pushTri(o1, gridN + o1, gridN + o0);
    const b0 = nv * W + iu, b1 = b0 + 1;
    pushTri(b0, gridN + b0, b1); pushTri(b1, gridN + b0, gridN + b1);
  }
  for (let iv = 0; iv < nv; iv++) {
    const l0 = iv * W, l1 = (iv + 1) * W;
    pushTri(l0, gridN + l0, l1); pushTri(l1, gridN + l0, gridN + l1);
    const r0 = iv * W + nu, r1 = (iv + 1) * W + nu;
    pushTri(r0, r1, gridN + r0); pushTri(r1, gridN + r1, gridN + r0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mesh = addClothMesh(grp, trash, geo, tMat, inkBack, 0.009);
  mesh.userData.bimpoTowel3D = true;

  if (debug?.wireframe) {
    const wf = new THREE.Mesh(
      geo,
      getCachedMat("v2_bimpo_wf", () => new THREE.MeshBasicMaterial({ color: "#00F0FF", wireframe: true, transparent: true, opacity: 0.65 }))
    );
    grp.add(wf);
  }
  return grp;
}

/**
 * Builds all 3D sculptural clothing relief pieces (Collar System V2 + untucked shadow / tucked raised belt
 * + metallic buckle + surface-conforming beveled chest pocket + draped bimpo towel + graduation medals).
 */
export function buildClothing3D(
  jt: Joints,
  spec: Clothing3DSpec,
  width = 1,
  light: V3 = [0.4, 0.8, 0.4],
  motion?: HairMotionInput,
  ctx?: { pose?: Pose3; clothesLayers?: Layer[]; debug?: CollarDebugOpts }
): THREE.Group {
  const root = new THREE.Group();
  const trash: THREE.BufferGeometry[] = [];
  root.name = "clothing_3d_relief";
  root.userData.clothing3D = true;
  root.userData.collarType = spec.collar ?? "none";

  const kl = light.join(",");
  const mainCol = spec.color ?? "#F4F2EA";
  const accCol = spec.accentColor ?? "#E5B94E";
  const inkBack = getCachedMat("cloth_ink_back", () => inkMat(CLOTH_INK, THREE.BackSide));
  const hemClothMat = getCachedMat(`hem_paint|${mainCol}|${spec.wrinkleMode ?? "untucked"}|${kl}`, () =>
    paintMat({
      color: mainCol,
      bumpMap: clothWrinkleNormalTex(spec.wrinkleMode ?? "untucked"),
      bumpScale: 0.14,
      shade: [0.68, 0.62, 0.78],
      bright: 0.05,
      rim: 0.12,
      roughness: 0.90,
      paint: 0.22,
      light,
      side: THREE.DoubleSide,
    })
  );
  const swayMult = spec.sway ?? 1.0;

  // ==========================================================================
  // 1. GARMENT COLLAR SYSTEM V2 — SURFACE-CONFORMING, HEAD-ENVELOPE-AWARE
  // ==========================================================================
  let headEnv: HeadCollisionEnvelope = buildHeadCollisionEnvelope(jt, ctx?.pose, 0.015);
  if (spec.collar) {
    // Auto-select outfit-tuned preset when not explicitly provided (e.g. plaid flannel or sweat work tee!)
    let autoPreset: CollarPresetName | undefined = spec.collarPreset;
    if (!autoPreset) {
      const hasPlaid = ctx?.clothesLayers?.some((l) => l.t === "plaid");
      if (spec.collar === "polo_collar" && hasPlaid) autoPreset = "plaid_flannel";
      else if (spec.collar === "crew_neck" && (spec.wrinkleMode === "sweat" || spec.bimpoTowel)) autoPreset = "pahenante_work_tee";
    }
    const v2Params = resolveCollarV2Params(spec.collar, autoPreset, spec.collarParams);
    const v2Res = buildCollarV2({
      jt,
      pose: ctx?.pose,
      params: v2Params,
      width,
      untuckedFlare: spec.fit === "untucked",
      mainColor: mainCol,
      accentColor: accCol,
      clothesLayers: ctx?.clothesLayers,
      buttons: spec.buttons,
      gradMedals: spec.gradMedals,
      light,
      motion,
      swayMult,
      debug: ctx?.debug,
    });
    headEnv = v2Res.envelope;
    trash.push(...v2Res.trash);
    root.add(v2Res.group);
    root.userData.collarV2 = true;
    root.userData.collarV2Params = v2Params;
    root.userData.collarCollisionMetrics = v2Res.metrics;
  }

  // ==========================================================================
  // 2. 3D WAIST RELIEF: UNTUCKED FLARED HEM SHADOW vs TUCKED RAISED BELT + BUCKLE
  // ==========================================================================
  const waistF = spineFrame(jt, 0.375);
  const waistGrp = new THREE.Group();
  waistGrp.position.copy(waistF.pos);
  waistGrp.quaternion.copy(waistF.quat);
  root.add(waistGrp);

  const rWaist = beanRadiusAtS(0.375, width, false);

  if (spec.fit === "untucked") {
    waistGrp.userData.hemOverhang3D = true;
    const shadowBandGeo = new THREE.CylinderGeometry(rWaist + 0.012, rWaist + 0.004, 0.044, 32, 1, true);
    trash.push(shadowBandGeo);
    const shadowBandMat = getCachedMat("hem_shadow_band", () =>
      new THREE.MeshBasicMaterial({
        color: "#1B1210",
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const shadowBand = new THREE.Mesh(shadowBandGeo, shadowBandMat);
    shadowBand.position.y = -0.078;
    shadowBand.userData.hemContactShadow = true;
    waistGrp.add(shadowBand);
  } else if (spec.fit === "tucked") {
    waistGrp.userData.raisedBelt3D = true;
    const beltMat = matteClothMat(`belt|${spec.beltColor ?? "#3C2416"}`, spec.beltColor ?? "#3C2416", { roughness: 0.62 });
    const buckleMat = metalHardwareMat(spec.buckleColor ?? "#E6B442");

    // Subtle tucked-shirt overhang above belt (never puffy!)
    const puffGeo = new THREE.TorusGeometry(rWaist + 0.010, 0.012, 10, 36);
    addClothMesh(waistGrp, trash, puffGeo, hemClothMat, inkBack, 0.0042, { pos: [0, 0.045, 0], rot: [Math.PI / 2, 0, 0] });

    // Raised 3D leather/webbing belt ring
    const beltGeo = new THREE.CylinderGeometry(rWaist + 0.025, rWaist + 0.025, 0.090, 36);
    addClothMesh(waistGrp, trash, beltGeo, beltMat, inkBack, 0.0095, { pos: [0, -0.004, 0] });

    // Metallic brass/gold rectangular frame buckle + tongue pin
    const buckleGrp = new THREE.Group();
    buckleGrp.position.set(0, -0.004, rWaist + 0.035);
    buckleGrp.userData.beltBuckleMetallic = true;
    waistGrp.add(buckleGrp);
    addClothMesh(buckleGrp, trash, new THREE.BoxGeometry(0.145, 0.110, 0.026), buckleMat, inkBack, 0.0065);
    addClothMesh(buckleGrp, trash, new THREE.BoxGeometry(0.088, 0.062, 0.032), beltMat, inkBack, 0.003, { pos: [0, 0, 0.002] });
    addClothMesh(buckleGrp, trash, new THREE.BoxGeometry(0.020, 0.094, 0.036), buckleMat, inkBack, 0.003, { pos: [-0.015, 0, 0.004] });
  }

  // ==========================================================================
  // 3. OPTIONAL 3D BEVELED CHEST POCKET (cleanly layered clear of suspenders & collar leaves!)
  // ==========================================================================
  if (spec.chestPocket) {
    const pCfg = typeof spec.chestPocket === "object" ? spec.chestPocket : {};
    const side = pCfg.side ?? 1;
    const hasSuspenders = Boolean(ctx?.clothesLayers?.some((l) => l.t === "suspenders"));
    const pCol = pCfg.color ?? mainCol;
    const pMat = getCachedMat(`pocket_v2|${pCol}|${kl}`, () =>
      paintMat({
        color: pCol,
        bumpMap: clothWrinkleNormalTex("tucked"),
        bumpScale: 0.10,
        shade: [0.68, 0.62, 0.78],
        bright: 0.05,
        rim: 0.10,
        roughness: 0.90,
        paint: 0.20,
        light,
      })
    );
    const sPocket = pCfg.s ?? (hasSuspenders ? 0.65 : 0.70);
    const chestF = spineFrame(jt, sPocket);
    const rChest = beanRadiusAtS(sPocket, width, spec.fit === "untucked");
    const pGrp = new THREE.Group();
    pGrp.position.copy(chestF.pos);
    pGrp.quaternion.copy(chestF.quat);
    pGrp.userData.chestPocket3D = true;
    root.add(pGrp);

    const shape = new THREE.Shape();
    const hw = 0.072, hh = 0.082;
    shape.moveTo(-hw, hh);
    shape.lineTo(hw, hh);
    shape.lineTo(hw, -hh * 0.42);
    shape.lineTo(0, -hh);
    shape.lineTo(-hw, -hh * 0.42);
    shape.closePath();
    const pGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    // Place pocket neatly outboard of suspenders when present so zero overlap occurs!
    const ang = pCfg.phi ?? side * (hasSuspenders ? 0.70 : 0.48);
    addClothMesh(pGrp, trash, pGeo, pMat, inkBack, 0.0065, {
      pos: [Math.sin(ang) * (rChest + 0.004), 0, Math.cos(ang) * (rChest + 0.004)],
      rot: [0, ang, 0],
    });
  }

  // ==========================================================================
  // 4. OPTIONAL 3D SURFACE-CONFORMING DRAPED FILIPINO BIMPO TOWEL (Pahenante!)
  // ==========================================================================
  if (spec.bimpoTowel) {
    const tCfg = typeof spec.bimpoTowel === "object" ? spec.bimpoTowel : {};
    const side = tCfg.side ?? -1;
    const tCol = tCfg.color ?? "#F0EAE0";
    const tStripe = tCfg.stripeColor ?? "#36649B";
    const towelGrp = buildDrapedBimpoTowel(
      jt,
      width,
      spec.fit === "untucked",
      side,
      tCol,
      tStripe,
      light,
      inkBack,
      trash,
      headEnv,
      ctx?.debug
    );
    root.add(towelGrp);
  }

  root.userData.trash = trash;
  return root;
}

/** Recessed lining in rig coordinates. The outer edge sits inside the stitched hem. */
export function shortsCuffInterior(j: Joints, side: "R" | "L", end: THREE.Vector3,
  radius = 0.136, tangent?: THREE.Vector3): THREE.Mesh<THREE.LatheGeometry, THREE.MeshStandardMaterial> {
  const hip = side === "R" ? j.hipR : j.hipL;
  const axis = (tangent?.clone() ?? end.clone().sub(hip)).normalize();
  const profile = [[0, -.52], [.45, -.50], [.76, -.39], [.91, -.16], [.96, -.045]]
    .map(([r, y]) => new THREE.Vector2(r * radius, y * radius));
  const lining = new THREE.Mesh(new THREE.LatheGeometry(profile, 32),
    new THREE.MeshStandardMaterial({color: "#1A1312", roughness: 0.95, side: THREE.DoubleSide}));
  lining.name = "shorts_cuff_lining_" + side;
  lining.position.copy(end);
  lining.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  return lining;
}
