// KIT · CHARACTER HAIR-AWARE 3D HEADPROPS SYSTEM (10 PBR + #1A110E Ink-Outlined Props)
// Supports caps, Filipino traditional hats, graduation mortarboard, knit beanie, helmets & cloth headbands.
//  - ZERO ConeGeometry primitives (uses smooth custom LatheGeometry, ExtrudeGeometry, TubeGeometry)
//  - Procedural Canvas2D PBR textures (woven bamboo/buri, weathered canvas twill, ribbed knit, Node-safe!)
//  - #1A110E inverted-hull silhouette ink outlines matching our true 3D anime hair & character ink
//  - Exact getHeadpropTuckZone() geometry coupling -> 0 hair spikes poking through any hat dome!
//  - Deterministic pure-frame spring sway on graduation tassel & fluttering headband tails (Remotion-safe!)
import * as THREE from "three";
import { inkMat, ANIME_HAIR_INK } from "./paint";
import { evaluateHairSpringSway, type HairMotionInput, type HeadpropTuckZone } from "./hair";
import type { V3 } from "./skeleton";

export type HeadpropType =
  | "baseball_cap_forward"
  | "baseball_cap_backward"
  | "salakot"
  | "buri_sunhat"
  | "graduation_cap"
  | "beanie_knit"
  | "bicycle_helmet"
  | "hard_hat"
  | "headband_cloth"
  | "bucket_hat";

export const HEADPROP_TYPES: readonly HeadpropType[] = [
  "baseball_cap_forward",
  "baseball_cap_backward",
  "salakot",
  "buri_sunhat",
  "graduation_cap",
  "beanie_knit",
  "bicycle_helmet",
  "hard_hat",
  "headband_cloth",
  "bucket_hat",
] as const;

export interface HeadpropSpec {
  type: HeadpropType;
  /** Primary prop color (sensible authentic defaults per headprop type when omitted) */
  color?: string;
  /** Secondary band / trim / tassel / visor accent color */
  accentColor?: string;
  /** Optional pitch tilt in degrees (+ tilts back, - tilts forward; defaults per prop) */
  tiltDeg?: number;
  /** Optional deterministic sway amplitude multiplier for tassels/tails (default 1.0) */
  sway?: number;
}

const texCache = new Map<string, THREE.CanvasTexture>();

function makePatternTex(key: string, draw: (ctx: CanvasRenderingContext2D, W: number, H: number) => void): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const hit = texCache.get(key);
  if (hit) return hit;
  const W = 256, H = 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  draw(ctx, W, H);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

/** Weathered canvas twill texture (caps, bucket hat, cloth headband, mortarboard). */
function canvasTwillTex(base: string): THREE.CanvasTexture | null {
  return makePatternTex(`twill|${base}`, (x, W, H) => {
    x.fillStyle = base;
    x.fillRect(0, 0, W, H);
    x.strokeStyle = "rgba(255,255,255,0.06)";
    x.lineWidth = 2;
    for (let i = -H; i < W + H; i += 6) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + H, H); x.stroke();
    }
    x.strokeStyle = "rgba(20,12,8,0.08)";
    for (let i = -H; i < W + H; i += 10) {
      x.beginPath(); x.moveTo(i, H); x.lineTo(i + H, 0); x.stroke();
    }
  });
}

/** Woven Philippine bamboo / buri palm straw texture (salakot, buri_sunhat). */
function wovenStrawTex(base: string, dark: string): THREE.CanvasTexture | null {
  return makePatternTex(`straw|${base}|${dark}`, (x, W, H) => {
    x.fillStyle = base;
    x.fillRect(0, 0, W, H);
    const step = 16;
    for (let r = 0; r < H; r += step) {
      for (let c = 0; c < W; c += step) {
        const alt = ((r / step) + (c / step)) % 2 === 0;
        x.fillStyle = alt ? "rgba(255,244,218,0.16)" : "rgba(42,24,10,0.16)";
        x.fillRect(c + 1, r + 1, step - 2, step - 2);
        x.strokeStyle = dark;
        x.globalAlpha = 0.28;
        x.lineWidth = 1.5;
        x.strokeRect(c + 0.5, r + 0.5, step - 1, step - 1);
        x.globalAlpha = 1.0;
      }
    }
  });
}

/** Ribbed knit beanie texture. */
function ribKnitTex(base: string): THREE.CanvasTexture | null {
  return makePatternTex(`knit|${base}`, (x, W, H) => {
    x.fillStyle = base;
    x.fillRect(0, 0, W, H);
    for (let c = 0; c < W; c += 12) {
      x.fillStyle = "rgba(18,12,10,0.22)";
      x.fillRect(c, 0, 4, H);
      x.fillStyle = "rgba(255,245,235,0.10)";
      x.fillRect(c + 5, 0, 3, H);
    }
    x.strokeStyle = "rgba(20,14,12,0.14)";
    x.lineWidth = 1.5;
    for (let r = 0; r < H; r += 8) {
      x.beginPath(); x.moveTo(0, r); x.lineTo(W, r); x.stroke();
    }
  });
}

function pbrMat(opts: { color: string; map?: THREE.Texture | null; roughness?: number; metalness?: number; side?: THREE.Side }): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: opts.map ? "#ffffff" : opts.color,
    map: opts.map ?? null,
    roughness: opts.roughness ?? 0.84,
    metalness: opts.metalness ?? 0.0,
    envMapIntensity: 0.72,
    side: opts.side ?? THREE.FrontSide,
  });
}

/** Adds a mesh + thin pushed-normal #1A110E inverted-hull ink outline to parent. */
function addOutlined(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  inkBack: THREE.Material,
  inkWidth = 0.014,
  opts: { castShadow?: boolean; pos?: [number, number, number]; rot?: [number, number, number]; scale?: [number, number, number] } = {}
): THREE.Mesh {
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
    const hull = new THREE.Mesh(ig, inkBack);
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.position.copy(m.position);
    hull.rotation.copy(m.rotation);
    hull.scale.copy(m.scale);
    hull.userData.headpropInk = true;
    parent.add(hull);
  }
  return m;
}

/** Smooth closed dome LatheGeometry (outer + inner lip thickness) — ZERO ConeGeometry! */
function domeLathe(pts: Array<[number, number]>, segs = 40): THREE.LatheGeometry {
  const v2 = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const g = new THREE.LatheGeometry(v2, segs);
  g.computeVertexNormals();
  return g;
}

/** Curved baseball cap visor brim projecting along +Z (arched across X, sloping down in front). */
function curvedVisorGeo(width = 0.56, length = 0.44, drop = 0.09, arch = 0.085, thick = 0.022): THREE.BufferGeometry {
  const segX = 16, segZ = 10;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const evalPt = (u: number, v: number, top: boolean): THREE.Vector3 => {
    const sx = (u - 0.5) * 2; // -1..1
    const edgeRound = Math.sqrt(Math.max(0, 1 - sx * sx * 0.78));
    const z = 0.42 + v * length * (0.48 + 0.52 * edgeRound);
    const x = sx * width * (0.94 - 0.16 * v * v);
    const yArch = -sx * sx * arch * (0.45 + 0.55 * v);
    const ySlope = -v * drop;
    const y = yArch + ySlope + (top ? thick * 0.5 : -thick * 0.5);
    return new THREE.Vector3(x, y, z);
  };

  // Top surface (0..(segZ+1)*(segX+1)-1) + bottom surface
  const W = segX + 1;
  const layerCount = (segZ + 1) * W;
  for (let layer = 0; layer < 2; layer++) {
    const isTop = layer === 0;
    for (let iz = 0; iz <= segZ; iz++) {
      const v = iz / segZ;
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const p = evalPt(u, v, isTop);
        pos.push(p.x, p.y, p.z);
        uv.push(u, v);
      }
    }
  }
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * W + ix;
      const b = a + W;
      // Top faces (+Y)
      idx.push(a, b, a + 1, a + 1, b, b + 1);
      // Bottom faces (-Y)
      const a2 = layerCount + a;
      const b2 = layerCount + b;
      idx.push(a2, a2 + 1, b2, a2 + 1, b2 + 1, b2);
    }
  }
  // Front & side perimeter stitching
  for (let ix = 0; ix < segX; ix++) {
    const t0 = segZ * W + ix, t1 = t0 + 1;
    const b0 = layerCount + t0, b1 = layerCount + t1;
    idx.push(t0, b0, t1, t1, b0, b1);
  }
  for (let iz = 0; iz < segZ; iz++) {
    const lt0 = iz * W, lt1 = (iz + 1) * W;
    const lb0 = layerCount + lt0, lb1 = layerCount + lt1;
    idx.push(lt0, lt1, lb0, lt1, lb1, lb0);
    const rt0 = iz * W + segX, rt1 = (iz + 1) * W + segX;
    const rb0 = layerCount + rt0, rb1 = layerCount + rt1;
    idx.push(rt0, rb0, rt1, rt1, rb0, rb1);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Returns the exact mathematical crown-tuck zone for a headprop so `tuckHairUnderHeadprop()`
 * compresses upper crown hair cleanly underneath the dome with ZERO clipping!
 */
export function getHeadpropTuckZone(spec: HeadpropSpec): HeadpropTuckZone {
  const defaultTiltDeg: Record<HeadpropType, number> = {
    baseball_cap_forward: -6,
    baseball_cap_backward: 6,
    salakot: -4,
    buri_sunhat: -5,
    graduation_cap: -4,
    beanie_knit: 10,
    bicycle_helmet: -4,
    hard_hat: -3,
    headband_cloth: 2,
    bucket_hat: -5,
  };
  const tiltRad = ((spec.tiltDeg ?? defaultTiltDeg[spec.type]) * Math.PI) / 180;

  if (spec.type === "headband_cloth") {
    return { type: spec.type, brimY: 0.20, domeRadius: 0.515, domeRadiusY: 0.49, tiltRad, isBandOnly: true };
  }
  if (spec.type === "baseball_cap_backward") {
    return { type: spec.type, brimY: 0.14, domeRadius: 0.545, domeRadiusY: 0.515, tiltRad, openFrontSlot: true };
  }
  if (spec.type === "salakot") {
    return { type: spec.type, brimY: 0.22, domeRadius: 0.54, domeRadiusY: 0.505, tiltRad };
  }
  if (spec.type === "buri_sunhat") {
    return { type: spec.type, brimY: 0.20, domeRadius: 0.545, domeRadiusY: 0.52, tiltRad };
  }
  if (spec.type === "graduation_cap") {
    return { type: spec.type, brimY: 0.19, domeRadius: 0.545, domeRadiusY: 0.515, tiltRad };
  }
  if (spec.type === "beanie_knit") {
    return { type: spec.type, brimY: 0.13, domeRadius: 0.55, domeRadiusY: 0.525, tiltRad };
  }
  if (spec.type === "bicycle_helmet" || spec.type === "hard_hat") {
    return { type: spec.type, brimY: 0.16, domeRadius: 0.565, domeRadiusY: 0.535, tiltRad };
  }
  return { type: spec.type, brimY: 0.14, domeRadius: 0.545, domeRadiusY: 0.515, tiltRad };
}

/**
 * Builds one of the 10 PBR + `#1A110E` ink-outlined 3D headprops in head-local coordinates (D units).
 * Deterministic pure-frame spring sway drives graduation tassels and fluttering cloth headband tails!
 */
export function makeHeadprop(spec: HeadpropSpec, _light: V3, motion?: HairMotionInput): THREE.Group {
  const root = new THREE.Group();
  root.name = `headprop_${spec.type}`;
  root.userData.headprop = true;
  root.userData.headpropType = spec.type;

  const zone = getHeadpropTuckZone(spec);
  root.rotation.x = zone.tiltRad;

  const inkBack = inkMat(ANIME_HAIR_INK, THREE.BackSide);
  const swayMult = spec.sway ?? 1.0;

  // ---------- 1 & 2: Baseball Cap (Forward & Backward) ----------
  if (spec.type === "baseball_cap_forward" || spec.type === "baseball_cap_backward") {
    const isBack = spec.type === "baseball_cap_backward";
    const mainCol = spec.color ?? (isBack ? "#C84232" : "#2A476E");
    const accCol = spec.accentColor ?? (isBack ? "#F0E4CE" : "#E6B44C");
    const capMat = pbrMat({ color: mainCol, map: canvasTwillTex(mainCol), roughness: 0.88, side: THREE.DoubleSide });
    const accMat = pbrMat({ color: accCol, roughness: 0.82, side: THREE.DoubleSide });

    const capGrp = new THREE.Group();
    if (isBack) capGrp.rotation.y = Math.PI;
    root.add(capGrp);

    // 6-panel domed crown (LatheGeometry hugging skull cleanly above brimY = 0.14)
    const domeGeo = domeLathe([
      [0.548, 0.135],
      [0.556, 0.22],
      [0.530, 0.34],
      [0.440, 0.46],
      [0.260, 0.545],
      [0.002, 0.575],
    ], 36);
    addOutlined(capGrp, domeGeo, capMat, inkBack, 0.015);

    // Subtle 6-panel radial seam piping + crown top button
    const btnGeo = new THREE.CylinderGeometry(0.044, 0.046, 0.022, 14);
    addOutlined(capGrp, btnGeo, accMat, inkBack, 0.008, { pos: [0, 0.580, 0] });

    // Curved front visor brim
    const visorGeo = curvedVisorGeo(0.57, 0.44, 0.085, 0.082, 0.024);
    addOutlined(capGrp, visorGeo, capMat, inkBack, 0.013, { pos: [0, 0.175, 0.04] });

    // Back strap adjuster arch + buckle
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.17, -0.49),
      new THREE.Vector3(0.0, 0.175, -0.555),
      new THREE.Vector3(0.22, 0.17, -0.49),
    ]);
    addOutlined(capGrp, new THREE.TubeGeometry(strapCurve, 14, 0.022, 8, false), accMat, inkBack, 0.008);
    // Front embroidered patch emblem
    const patchGeo = new THREE.BoxGeometry(0.18, 0.11, 0.024);
    addOutlined(capGrp, patchGeo, accMat, inkBack, 0.006, { pos: [0, 0.34, 0.505], rot: [-0.28, 0, 0] });
  }

  // ---------- 3: Filipino Woven Bamboo Salakot (ZERO ConeGeometry — smooth concave LatheGeometry!) ----------
  else if (spec.type === "salakot") {
    const mainCol = spec.color ?? "#C9985A";
    const accCol = spec.accentColor ?? "#6E4222";
    const strawMat = pbrMat({ color: mainCol, map: wovenStrawTex(mainCol, "#5A3818"), roughness: 0.88, side: THREE.DoubleSide });
    const trimMat = pbrMat({ color: accCol, roughness: 0.78, side: THREE.DoubleSide });
    const brassMat = pbrMat({ color: "#D4A346", roughness: 0.42, metalness: 0.55 });

    // Concave flared traditional salakot bell-cone built strictly via LatheGeometry!
    const salakotGeo = domeLathe([
      [0.98, 0.17],
      [0.99, 0.20],
      [0.82, 0.27],
      [0.62, 0.37],
      [0.44, 0.49],
      [0.24, 0.62],
      [0.06, 0.74],
      [0.004, 0.76],
    ], 44);
    addOutlined(root, salakotGeo, strawMat, inkBack, 0.015);

    // Woven bamboo brim rim hoop + mid rib ring
    addOutlined(root, new THREE.TorusGeometry(0.985, 0.022, 8, 44), trimMat, inkBack, 0.008, { pos: [0, 0.185, 0], rot: [Math.PI / 2, 0, 0] });
    addOutlined(root, new THREE.TorusGeometry(0.60, 0.014, 8, 36), trimMat, inkBack, 0.006, { pos: [0, 0.38, 0], rot: [Math.PI / 2, 0, 0] });

    // Ornate crown finial spire (lathed wood/brass — zero ConeGeometry!)
    const finialGeo = domeLathe([[0.08, 0.73], [0.065, 0.78], [0.042, 0.82], [0.055, 0.85], [0.022, 0.90], [0.002, 0.93]], 16);
    addOutlined(root, finialGeo, brassMat, inkBack, 0.008);

    // Traditional braided chin cord hanging softly below jaw
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.50, 0.18, 0.02),
      new THREE.Vector3(-0.46, -0.22, 0.12),
      new THREE.Vector3(0.0, -0.52, 0.22),
      new THREE.Vector3(0.46, -0.22, 0.12),
      new THREE.Vector3(0.50, 0.18, 0.02),
    ]);
    addOutlined(root, new THREE.TubeGeometry(cordCurve, 24, 0.013, 6, false), trimMat, inkBack, 0.006);
  }

  // ---------- 4: Wide-Brimmed Woven Buri Sunhat ----------
  else if (spec.type === "buri_sunhat") {
    const mainCol = spec.color ?? "#DFBE82";
    const bandCol = spec.accentColor ?? "#B83D32";
    const strawMat = pbrMat({ color: mainCol, map: wovenStrawTex(mainCol, "#7D5B2A"), roughness: 0.90, side: THREE.DoubleSide });
    const bandMat = pbrMat({ color: bandCol, map: canvasTwillTex(bandCol), roughness: 0.86, side: THREE.DoubleSide });

    // Flat-topped woven buri crown + wide gently drooping floppy brim!
    const buriGeo = domeLathe([
      [1.04, 0.11],
      [1.05, 0.135],
      [0.84, 0.195],
      [0.57, 0.22],
      [0.555, 0.36],
      [0.515, 0.52],
      [0.44, 0.585],
      [0.002, 0.595],
    ], 44);
    // Subtle organic wave along wide straw brim edge
    const p = buriGeo.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.hypot(x, z);
      if (r > 0.62) {
        const ang = Math.atan2(z, x);
        const f = (r - 0.62) / 0.43;
        p.setY(i, y + Math.sin(ang * 3 + 0.5) * 0.032 * f);
      }
    }
    p.needsUpdate = true;
    buriGeo.computeVertexNormals();
    addOutlined(root, buriGeo, strawMat, inkBack, 0.014);

    // Cloth hatband wrapped cleanly around crown base
    const bandGeo = new THREE.CylinderGeometry(0.558, 0.574, 0.105, 36, 1, true);
    addOutlined(root, bandGeo, bandMat, inkBack, 0.009, { pos: [0, 0.28, 0] });
  }

  // ---------- 5: Graduation Cap (Mortarboard + Deterministic Spring-Swaying Gold Tassel!) ----------
  else if (spec.type === "graduation_cap") {
    const mainCol = spec.color ?? "#1F2430";
    const goldCol = spec.accentColor ?? "#F2BE3B";
    const capMat = pbrMat({ color: mainCol, map: canvasTwillTex(mainCol), roughness: 0.86, side: THREE.DoubleSide });
    const goldMat = pbrMat({ color: goldCol, roughness: 0.45, metalness: 0.35 });

    // Fitted skullcap under mortarboard
    const skullGeo = domeLathe([
      [0.548, 0.18],
      [0.552, 0.28],
      [0.515, 0.42],
      [0.40, 0.53],
      [0.002, 0.56],
    ], 32);
    addOutlined(root, skullGeo, capMat, inkBack, 0.013);

    // Crisp square mortarboard (diamond orientation with front corner pointing forward +Z!)
    const boardGeo = new THREE.BoxGeometry(0.98, 0.045, 0.98);
    addOutlined(root, boardGeo, capMat, inkBack, 0.012, { pos: [0, 0.575, 0.01], rot: [0.02, Math.PI / 4, 0] });

    // Center button + cord draping to right corner + deterministic spring-swaying gold tassel!
    addOutlined(root, new THREE.CylinderGeometry(0.042, 0.046, 0.025, 14), goldMat, inkBack, 0.006, { pos: [0, 0.608, 0.01] });
    const cordTop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.61, 0.01),
      new THREE.Vector3(0.28, 0.615, 0.14),
      new THREE.Vector3(0.52, 0.59, 0.18),
    ]);
    addOutlined(root, new THREE.TubeGeometry(cordTop, 14, 0.014, 6, false), goldMat, inkBack, 0.005);

    // Deterministic spring-sway pivot at mortarboard corner edge!
    const tasselAnchor = new THREE.Vector3(0.52, 0.58, 0.18);
    const tasselPivot = new THREE.Group();
    tasselPivot.name = "headprop_sway_tassel";
    tasselPivot.position.copy(tasselAnchor);
    tasselPivot.userData.headpropSway = "tassel";
    const [rx, ry, rz] = evaluateHairSpringSway(motion, { depth: 2.0, seed: 911, amp: 0.95 * swayMult, sideSign: 1 });
    tasselPivot.rotation.set(rx, ry, rz);
    root.add(tasselPivot);

    addOutlined(tasselPivot, new THREE.CylinderGeometry(0.013, 0.013, 0.30, 8), goldMat, inkBack, 0.005, { pos: [0, -0.15, 0] });
    // Sculpted lathed gold tassel fringe (zero ConeGeometry!)
    const fringeGeo = domeLathe([[0.044, -0.44], [0.040, -0.35], [0.026, -0.29], [0.030, -0.27], [0.002, -0.26]], 14);
    addOutlined(tasselPivot, fringeGeo, goldMat, inkBack, 0.007);
  }

  // ---------- 6: Slouchy Ribbed Knit Beanie ----------
  else if (spec.type === "beanie_knit") {
    const mainCol = spec.color ?? "#8C3236";
    const accCol = spec.accentColor ?? "#6E2326";
    const knitMat = pbrMat({ color: mainCol, map: ribKnitTex(mainCol), roughness: 0.94, side: THREE.DoubleSide });
    const cuffMat = pbrMat({ color: accCol, map: ribKnitTex(accCol), roughness: 0.94, side: THREE.DoubleSide });

    // Slouchy knit dome leaning gently back
    const beanieGeo = domeLathe([
      [0.548, 0.14],
      [0.562, 0.26],
      [0.554, 0.42],
      [0.495, 0.56],
      [0.340, 0.66],
      [0.002, 0.70],
    ], 36);
    // Gentle organic backward slouch offset on upper rings
    const p = beanieGeo.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 0.36) {
        const f = (y - 0.36) / 0.34;
        p.setZ(i, p.getZ(i) - f * f * 0.16);
        p.setY(i, y - f * f * 0.05);
      }
    }
    p.needsUpdate = true;
    beanieGeo.computeVertexNormals();
    addOutlined(root, beanieGeo, knitMat, inkBack, 0.015);

    // Thick folded ribbed knit cuff band encircling brow
    const cuffGeo = domeLathe([
      [0.558, 0.115],
      [0.588, 0.135],
      [0.594, 0.225],
      [0.582, 0.285],
      [0.548, 0.295],
    ], 36);
    addOutlined(root, cuffGeo, cuffMat, inkBack, 0.014);
  }

  // ---------- 7: Sporty Vented Bicycle Helmet ----------
  else if (spec.type === "bicycle_helmet") {
    const mainCol = spec.color ?? "#2B78B8";
    const accCol = spec.accentColor ?? "#1F2630";
    const shellMat = pbrMat({ color: mainCol, roughness: 0.42, metalness: 0.08 });
    const foamMat = pbrMat({ color: accCol, roughness: 0.85 });

    // Aerodynamic elongated teardrop shell (stretched subtly back into sporty tail!)
    const helmGeo = domeLathe([
      [0.575, 0.155],
      [0.605, 0.24],
      [0.590, 0.38],
      [0.500, 0.51],
      [0.310, 0.595],
      [0.002, 0.62],
    ], 36);
    const p = helmGeo.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i), y = p.getY(i);
      if (z < 0) p.setZ(i, z * 1.18);
      if (z > 0.32 && y < 0.28) p.setZ(i, z + 0.06); // mini aerodynamic brow lip
    }
    p.needsUpdate = true;
    helmGeo.computeVertexNormals();
    addOutlined(root, helmGeo, shellMat, inkBack, 0.015);

    // Lower dark EPS foam rim band + sculpted dark aerodynamic vent channels!
    addOutlined(root, new THREE.TorusGeometry(0.575, 0.026, 8, 36), foamMat, inkBack, 0.008, { pos: [0, 0.165, -0.02], rot: [Math.PI / 2, 0, 0], scale: [1, 1.09, 1] });
    for (const xOff of [-0.22, 0.0, 0.22]) {
      const ventGeo = new THREE.BoxGeometry(0.085, 0.036, 0.28);
      addOutlined(root, ventGeo, foamMat, inkBack, 0.005, { pos: [xOff, 0.49 - Math.abs(xOff) * 0.22, 0.14], rot: [0.46, xOff * 0.4, 0] });
    }
    // Dual V chin straps + buckle
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.52, 0.14, 0.02),
      new THREE.Vector3(-0.44, -0.24, 0.14),
      new THREE.Vector3(0.0, -0.49, 0.18),
      new THREE.Vector3(0.44, -0.24, 0.14),
      new THREE.Vector3(0.52, 0.14, 0.02),
    ]);
    addOutlined(root, new THREE.TubeGeometry(strapCurve, 22, 0.016, 6, false), foamMat, inkBack, 0.006);
  }

  // ---------- 8: Industrial Safety Hard Hat ----------
  else if (spec.type === "hard_hat") {
    const mainCol = spec.color ?? "#F0B828";
    const accCol = spec.accentColor ?? "#ECEFF4";
    const shellMat = pbrMat({ color: mainCol, roughness: 0.38, metalness: 0.05 });
    const stripeMat = pbrMat({ color: accCol, roughness: 0.55 });

    // Classic industrial hard hat dome + full wrap rain gutter rim
    const hatGeo = domeLathe([
      [0.64, 0.15],
      [0.65, 0.18],
      [0.58, 0.20],
      [0.585, 0.34],
      [0.520, 0.49],
      [0.340, 0.59],
      [0.002, 0.62],
    ], 40);
    addOutlined(root, hatGeo, shellMat, inkBack, 0.015);

    // Raised signature central reinforcement top ridge!
    const ridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.25, 0.55),
      new THREE.Vector3(0, 0.55, 0.34),
      new THREE.Vector3(0, 0.655, 0.0),
      new THREE.Vector3(0, 0.55, -0.34),
      new THREE.Vector3(0, 0.25, -0.55),
    ]);
    addOutlined(root, new THREE.TubeGeometry(ridgeCurve, 18, 0.058, 8, false), shellMat, inkBack, 0.011);

    // Extended front safety brim visor + crisp front safety stripe
    const visorGeo = curvedVisorGeo(0.58, 0.32, 0.045, 0.04, 0.024);
    addOutlined(root, visorGeo, shellMat, inkBack, 0.012, { pos: [0, 0.175, 0.08] });
    addOutlined(root, new THREE.BoxGeometry(0.18, 0.11, 0.026), stripeMat, inkBack, 0.006, { pos: [0, 0.34, 0.545], rot: [-0.26, 0, 0] });
  }

  // ---------- 9: Rolled Forehead Cloth Headband / Bimpo Tie + Fluttering Back Tails! ----------
  else if (spec.type === "headband_cloth") {
    const mainCol = spec.color ?? "#D4382C";
    const accCol = spec.accentColor ?? "#F2ECE0";
    const clothMat = pbrMat({ color: mainCol, map: canvasTwillTex(mainCol), roughness: 0.90, side: THREE.DoubleSide });
    const knotMat = pbrMat({ color: accCol, map: canvasTwillTex(accCol), roughness: 0.90 });

    // Rolled cloth headband wrapping snugly around upper forehead & temples (leaves crown hair 100% free!)
    const bandGeo = new THREE.TorusGeometry(0.524, 0.044, 12, 40);
    addOutlined(root, bandGeo, clothMat, inkBack, 0.012, { pos: [0, 0.20, 0.0], rot: [Math.PI / 2, 0, 0], scale: [1.0, 1.0, 1.35] });

    // Subtle accent stripe across front center
    const accentGeo = new THREE.BoxGeometry(0.24, 0.052, 0.030);
    addOutlined(root, accentGeo, knotMat, inkBack, 0.006, { pos: [0, 0.20, 0.555] });

    // Sculpted back knot + 2 deterministic fluttering cloth back tails!
    const knotPos = new THREE.Vector3(0, 0.19, -0.545);
    addOutlined(root, new THREE.SphereGeometry(0.068, 12, 10), clothMat, inkBack, 0.011, { pos: [knotPos.x, knotPos.y, knotPos.z] });

    const tailPivot = new THREE.Group();
    tailPivot.name = "headprop_sway_headband_tails";
    tailPivot.position.copy(knotPos);
    tailPivot.userData.headpropSway = "headbandTails";
    const [rx, ry, rz] = evaluateHairSpringSway(motion, { depth: 2.2, seed: 941, amp: 1.15 * swayMult, sideSign: 1 });
    tailPivot.rotation.set(rx, ry, rz);
    root.add(tailPivot);

    for (const [sg, len, wave] of [[-1, 0.58, 0.12], [1, 0.52, -0.10]] as const) {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(sg * 0.16, -0.06 + wave * 0.4, -0.18),
        new THREE.Vector3(sg * 0.30, -0.18 - wave * 0.3, -0.36),
        new THREE.Vector3(sg * 0.42, -0.28 + wave * 0.2, -len),
      ]);
      const tGeo = new THREE.TubeGeometry(tailCurve, 16, 0.036, 6, false);
      // Flatten tube slightly into a dynamic ribbon-like anime bandana tail
      tGeo.scale(1.0, 0.52, 1.0);
      addOutlined(tailPivot, tGeo, clothMat, inkBack, 0.009);
    }
  }

  // ---------- 10: Soft Downward-Sloping Canvas Bucket Hat ----------
  else if (spec.type === "bucket_hat") {
    const mainCol = spec.color ?? "#C7B28E";
    const accCol = spec.accentColor ?? "#4D634A";
    const canvasMat = pbrMat({ color: mainCol, map: canvasTwillTex(mainCol), roughness: 0.90, side: THREE.DoubleSide });
    const bandMat = pbrMat({ color: accCol, map: canvasTwillTex(accCol), roughness: 0.88, side: THREE.DoubleSide });

    // Classic soft downward-sloping bucket hat crown + stitched bell brim!
    const bucketGeo = domeLathe([
      [0.82, 0.03],
      [0.83, 0.055],
      [0.70, 0.135],
      [0.565, 0.205],
      [0.545, 0.38],
      [0.510, 0.53],
      [0.44, 0.575],
      [0.002, 0.582],
    ], 42);
    // Subtle casual canvas brim softness
    const p = bucketGeo.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.hypot(x, z);
      if (r > 0.60) {
        const ang = Math.atan2(z, x);
        const f = (r - 0.60) / 0.23;
        p.setY(i, y + Math.sin(ang * 4 - 0.3) * 0.018 * f);
      }
    }
    p.needsUpdate = true;
    bucketGeo.computeVertexNormals();
    addOutlined(root, bucketGeo, canvasMat, inkBack, 0.014);

    // Contrasting woven hatband around bucket crown base
    addOutlined(root, new THREE.CylinderGeometry(0.556, 0.568, 0.082, 36, 1, true), bandMat, inkBack, 0.009, { pos: [0, 0.255, 0] });
  }

  return root;
}
