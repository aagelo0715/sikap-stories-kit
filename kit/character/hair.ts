// KIT · CHARACTER SCULPTED 3D HAIRSTYLES (Upgrade 2 — Snug 0 mm Skull Fit, Zero Raw Cones!)
// Replaces the floating spiky cap + ConeGeometry spikes with:
//  - Skull-hugging sculpted 3D hair cap (flush against DIM.headR=0.50, DIM.headH*headR=0.47 -> 0 mm floating gap!)
//  - Layered curved 3D rounded hair locks (tapered organic TubeGeometry/Ellipsoid ribbons swept along skull curvature)
//  - Natural parted bangs, sideburn taper, and clean crown volume
//  - Matte hair shading (roughness >= 0.85, sheen = 0) + subtle combed hair-strand texture
//  - 4 reusable presets ready for Kael & Filipino/Tagalog casts:
//      1. "short_textured"   (casual Pinoy teen / craftsman / Tatay cut)
//      2. "spiky_layered"    (energetic hero layered locks — Kael!)
//      3. "side_part_neat"   (Filipino student / schoolboy neat 70/30 side part)
//      4. "braided_pigtails" (Filipino schoolgirl / Ate twin braided pigtails with hair ties)
import * as THREE from "three";
import { paintMat, inkMat, hairStrandTex, INK } from "./paint";
import { backness, capGeo, edgeGeo, type Hair } from "./hats";
import type { V3 } from "./skeleton";

export type HairPreset = "short_textured" | "spiky_layered" | "side_part_neat" | "braided_pigtails";

export interface SculptedHairSpec {
  preset: HairPreset;
  color: string;
  /** Optional hair-tie / ribbon accent color (for braided_pigtails, default "#D94A4A") */
  tieColor?: string;
  /** Optional subtle crown loft in D (clamped <= 0.032 so skull fit stays snug!) */
  volume?: number;
  /** Optional subtle hair highlight tint */
  tint?: string;
}

export type AnyHair = Hair | SculptedHairSpec;

export function isSculptedHair(h: AnyHair | undefined): h is SculptedHairSpec {
  return Boolean(h && "preset" in h && typeof h.preset === "string");
}

// Exact head ellipsoid dimensions from skeleton.ts (DIM.headR = 0.50, DIM.headR * DIM.headH = 0.47)
const SKULL_R = 0.50;
const SKULL_RY = 0.47;
// Flush snug offset: only 0.004 D (2 mm) skin-surface clearance so z-fighting never happens while gap = 0 mm visually!
const SNUG_R = SKULL_R + 0.004;
const SNUG_RY = SKULL_RY + 0.004;
const NAPE_THETA = 2.68;

const hairCache = new Map<string, THREE.Object3D>();

/** Point directly on the snug head ellipsoid at spherical (theta from crown, phi from +z front). */
function skullPt(theta: number, phi: number, lift = 0): THREE.Vector3 {
  const r = SNUG_R + lift;
  const ry = SNUG_RY + lift;
  return new THREE.Vector3(
    r * Math.sin(theta) * Math.sin(phi),
    ry * Math.cos(theta),
    r * Math.sin(theta) * Math.cos(phi)
  );
}

/**
 * Builds a single smooth, sculpted, organically tapered 3D rounded hair lock (almond cross-section!)
 * swept along a 3D Catmull-Rom curve hugging the skull — ZERO ConeGeometry primitives!
 */
function buildSculptedLockGeo(
  pts: THREE.Vector3[],
  widthStart: number,
  widthMid: number,
  widthTip: number,
  thickFrac = 0.58,
  segU = 18,
  segV = 12,
  inflate = 0
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const out = new THREE.Vector3();
  const side = new THREE.Vector3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i <= segU; i++) {
    const t = i / segU;
    curve.getPoint(t, p);
    curve.getTangent(t, tan).normalize();
    // Outward normal away from head center keeps lock flat & flush against the skull!
    out.copy(p).normalize();
    side.crossVectors(out, tan);
    if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
    side.normalize();
    out.crossVectors(tan, side).normalize();

    // Smooth teardrop/almond width profile: snug root -> plush mid-body -> cleanly feathered rounded tip
    const w =
      t < 0.35
        ? THREE.MathUtils.lerp(widthStart, widthMid, Math.sin((t / 0.35) * (Math.PI / 2)))
        : THREE.MathUtils.lerp(widthMid, widthTip, Math.pow((t - 0.35) / 0.65, 1.35));
    const rx = Math.max(0.004, w + inflate);
    const ry = Math.max(0.003, w * thickFrac + inflate * 0.85);
    // Taper tip cleanly to rounded cap at very end (t=1)
    const tipCap = t > 0.92 ? Math.cos(((t - 0.92) / 0.08) * (Math.PI / 2)) : 1.0;
    const rxC = Math.max(0.002, rx * tipCap);
    const ryC = Math.max(0.002, ry * tipCap);

    for (let j = 0; j <= segV; j++) {
      const a = (j / segV) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      v.copy(p).addScaledVector(side, ca * rxC).addScaledVector(out, sa * ryC);
      n.set(0, 0, 0).addScaledVector(side, ca / Math.max(0.005, rxC)).addScaledVector(out, sa / Math.max(0.005, ryC)).normalize();
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
      uv.push(j / segV, t);
    }
  }
  const W = segV + 1;
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * W + j;
      const b = a + W;
      // Outward-facing CCW winding so FrontSide displays sculpted matte hair strands and BackSide draws thin #2B1B12 ink!
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Helper: adds a sculpted hair lock + snug #2B1B12 inverted-hull ink outline to a group. */
function addLock(
  parent: THREE.Group,
  pts: THREE.Vector3[],
  w0: number,
  wMid: number,
  wTip: number,
  mat: THREE.Material,
  inkBack: THREE.Material,
  thickFrac = 0.56
) {
  const core = new THREE.Mesh(buildSculptedLockGeo(pts, w0, wMid, wTip, thickFrac, 16, 12, 0), mat);
  const hull = new THREE.Mesh(buildSculptedLockGeo(pts, w0, wMid, wTip, thickFrac, 16, 12, 0.0135), inkBack);
  core.userData.sculptedHairLock = true;
  parent.add(core, hull);
}

/** Natural sideburn / temple taper locks hugging both cheeks cleanly (0 mm gap). */
function addSideburns(parent: THREE.Group, mat: THREE.Material, inkBack: THREE.Material, lengthTheta = 1.48) {
  for (const sg of [-1, 1]) {
    const pts = [
      skullPt(0.94, sg * 1.38, 0.008),
      skullPt(1.16, sg * 1.40, 0.007),
      skullPt(lengthTheta - 0.14, sg * 1.35, 0.005),
      skullPt(lengthTheta, sg * 1.28, 0.002),
    ];
    addLock(parent, pts, 0.056, 0.044, 0.012, mat, inkBack, 0.44);
  }
}

/**
 * Builds a snug, sculpted 3D hairstyle mesh group (`0 mm` floating gap, matte `roughness >= 0.85`,
 * subtle combed hair-strand texture, zero raw ConeGeometry spikes).
 */
export function makeSculptedHair(spec: SculptedHairSpec, light: V3): THREE.Object3D {
  const key = JSON.stringify([spec, light]);
  const cached = hairCache.get(key);
  if (cached) return cached.clone();

  const g = new THREE.Group();
  g.name = `sculpted_hair_${spec.preset}`;
  g.userData.sculptedHair = true;
  g.userData.hairPreset = spec.preset;
  g.userData.skullGapMm = 0;
  g.userData.hairRoughness = 0.91;

  const strandMap = hairStrandTex(spec.color);
  // Matte PBR-inspired character paint material: roughness >= 0.85, sheen = 0 (zero plastic glare!),
  // with crisp sculpted lock shading so parted bangs & layered locks read with rich 3D volume!
  const mat = paintMat({
    color: spec.color,
    map: strandMap ?? undefined,
    shade: [0.58, 0.52, 0.60],
    bright: 0.085,
    rim: 0.11,
    sheen: 0,
    roughness: 0.90,
    sheenBack: 0,
    paint: 0.72,
    light,
    side: THREE.DoubleSide,
  });
  const lockMat = paintMat({
    color: spec.color,
    map: strandMap ?? undefined,
    shade: [0.55, 0.49, 0.58],
    bright: 0.11,
    rim: 0.14,
    sheen: 0,
    roughness: 0.89,
    sheenBack: 0,
    paint: 0.65,
    light,
    side: THREE.FrontSide,
  });
  const inkBack = inkMat(INK, THREE.BackSide);
  const inkLine = inkMat(INK);

  const vol = Math.min(0.026, Math.max(0.006, spec.volume ?? 0.018));

  // Preset-specific snug hairline profile around head (phi=0 is forehead center, |phi|<=1.8 is front/temples)
  const lim = (phi: number): number => {
    const s = backness(phi);
    const a = Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi)));
    let front = 0.96;
    if (spec.preset === "short_textured") {
      // Slightly higher forehead with soft natural wave & side taper
      front = 0.92 + 0.04 * Math.cos(phi * 3.0) + 0.14 * Math.exp(-Math.pow((a - 1.38) / 0.28, 2));
    } else if (spec.preset === "spiky_layered") {
      // Dynamic parted fringe curve dipping softly at temples
      front = 0.94 + 0.05 * Math.cos(phi * 2.5 - 0.4) + 0.16 * Math.exp(-Math.pow((a - 1.40) / 0.28, 2));
    } else if (spec.preset === "side_part_neat") {
      // Clean 70/30 side part dip on right brow
      const partNotch = -0.075 * Math.exp(-Math.pow((phi - 0.52) / 0.18, 2));
      front = 0.93 + partNotch + 0.14 * Math.exp(-Math.pow((a - 1.42) / 0.26, 2));
    } else if (spec.preset === "braided_pigtails") {
      // Soft rounded bangs framing forehead cleanly
      const centerPart = -0.04 * Math.exp(-Math.pow(phi / 0.14, 2));
      front = 1.00 + centerPart + 0.18 * Math.exp(-Math.pow((a - 1.42) / 0.30, 2));
    }
    return front + (NAPE_THETA - front) * s;
  };

  // 1) Snug skull-hugging sculpted base cap (0 mm gap, thin warm dark-brown outline!)
  const capMesh = new THREE.Mesh(capGeo(SNUG_R, SNUG_RY, lim, { seg: 128, rows: 24, vol }), mat);
  const capHull = new THREE.Mesh(
    capGeo(SNUG_R, SNUG_RY, lim, { seg: 128, rows: 24, vol, extra: 0.015, more: 0.010, low: [1.05, 1.35, 0.005] }),
    inkBack
  );
  const hairline = new THREE.Mesh(
    edgeGeo(SNUG_R, SNUG_RY, (phi) => lim(phi) + 0.012, { extra: 0.003, radius: 0.0115, vol, n: 220 }),
    inkLine
  );
  g.add(capMesh, capHull, hairline);

  // 2) Preset-specific sculpted 3D rounded locks (bangs, crown volume, sideburns, or twin braids!)
  if (spec.preset === "spiky_layered") {
    // Natural parted forehead bangs sweeping gently across Kael's brow (flush against skull, ZERO floating gap!)
    const bangSpecs: Array<[number, number, number, number, number]> = [
      // [startPhi, endPhi, endTheta, wMid, lift]
      [-0.44, -0.14, 1.12, 0.070, 0.018],
      [-0.08, 0.28, 1.16, 0.078, 0.022],
      [0.30, 0.60, 1.10, 0.068, 0.018],
      [-0.80, -0.52, 1.08, 0.058, 0.014],
      [0.64, 0.92, 1.07, 0.056, 0.014],
    ];
    for (const [p0, p1, thEnd, wMid, lift] of bangSpecs) {
      const pts = [
        skullPt(0.32, p0 * 0.7, lift + 0.012),
        skullPt(0.68, (p0 + p1) * 0.5, lift + 0.010),
        skullPt(thEnd - 0.10, p1 * 0.95, lift * 0.65),
        skullPt(thEnd, p1, 0.005),
      ];
      addLock(g, pts, wMid * 0.72, wMid, 0.014, lockMat, inkBack, 0.48);
    }

    // Layered swept crown locks (thick sculpted rounded silhouette waves — replaces thin floating cones!)
    const crownSpecs: Array<{ phi0: number; phi1: number; th0: number; th1: number; liftPeak: number; w: number }> = [
      { phi0: -0.35, phi1: 0.18, th0: 0.48, th1: 0.09, liftPeak: 0.082, w: 0.086 },
      { phi0: 0.05, phi1: 0.62, th0: 0.46, th1: 0.13, liftPeak: 0.088, w: 0.090 },
      { phi0: -0.78, phi1: -0.25, th0: 0.55, th1: 0.21, liftPeak: 0.072, w: 0.078 },
      { phi0: 0.52, phi1: 1.00, th0: 0.56, th1: 0.25, liftPeak: 0.066, w: 0.074 },
      { phi0: -1.15, phi1: -0.72, th0: 0.68, th1: 0.36, liftPeak: 0.052, w: 0.068 },
      { phi0: 1.02, phi1: 1.48, th0: 0.72, th1: 0.42, liftPeak: 0.048, w: 0.064 },
    ];
    for (const c of crownSpecs) {
      const midPhi = (c.phi0 + c.phi1) * 0.5;
      const midTh = (c.th0 + c.th1) * 0.5;
      const pts = [
        skullPt(c.th0, c.phi0, 0.006),
        skullPt(midTh + 0.06, midPhi, c.liftPeak * 0.68),
        skullPt(c.th1, c.phi1, c.liftPeak),
        skullPt(Math.max(0.04, c.th1 - 0.08), c.phi1 + 0.16, c.liftPeak * 0.88),
      ];
      addLock(g, pts, c.w * 0.78, c.w, 0.018, lockMat, inkBack, 0.58);
    }
    addSideburns(g, lockMat, inkBack, 1.46);
  } else if (spec.preset === "short_textured") {
    // Casual textured Filipino teen / craftsman / Tatay cut: soft low-profile rounded crown texture & feathered fringe
    const locks: Array<[number, number, number, number, number]> = [
      [-0.45, -0.18, 1.04, 0.064, 0.014],
      [-0.10, 0.18, 1.06, 0.068, 0.016],
      [0.24, 0.52, 1.03, 0.062, 0.014],
      [-0.78, -0.50, 1.01, 0.054, 0.011],
      [0.56, 0.84, 1.01, 0.054, 0.011],
    ];
    for (const [p0, p1, thEnd, wMid, lift] of locks) {
      addLock(
        g,
        [skullPt(0.36, p0, lift), skullPt(0.68, (p0 + p1) * 0.5, lift + 0.008), skullPt(thEnd, p1, 0.005)],
        wMid * 0.75,
        wMid,
        0.014,
        mat,
        inkBack,
        0.44
      );
    }
    // Gentle crown fullness (low organic volume, zero spikes!)
    for (const [phi, lift, w] of [[-0.35, 0.036, 0.082], [0.22, 0.040, 0.085], [-0.85, 0.028, 0.072], [0.82, 0.028, 0.072]] as const) {
      addLock(
        g,
        [skullPt(0.62, phi - 0.18, 0.006), skullPt(0.34, phi, lift), skullPt(0.14, phi + 0.14, lift * 0.85)],
        w * 0.8,
        w,
        0.022,
        mat,
        inkBack,
        0.52
      );
    }
    addSideburns(g, mat, inkBack, 1.44);
  } else if (spec.preset === "side_part_neat") {
    // Neat 70/30 Filipino schoolboy side-parted hair with smooth swept forelock & tidy sides
    // Main swept right-to-left forelock wave
    addLock(
      g,
      [skullPt(0.45, 0.48, 0.014), skullPt(0.68, 0.10, 0.032), skullPt(0.92, -0.34, 0.026), skullPt(1.06, -0.68, 0.008)],
      0.074,
      0.088,
      0.020,
      mat,
      inkBack,
      0.48
    );
    addLock(
      g,
      [skullPt(0.30, 0.42, 0.018), skullPt(0.54, 0.04, 0.036), skullPt(0.76, -0.40, 0.024), skullPt(0.96, -0.84, 0.008)],
      0.072,
      0.082,
      0.020,
      mat,
      inkBack,
      0.48
    );
    // Smaller tidy side sweep on the short side of the part
    addLock(
      g,
      [skullPt(0.48, 0.56, 0.010), skullPt(0.78, 0.84, 0.016), skullPt(1.04, 1.06, 0.006)],
      0.056,
      0.064,
      0.016,
      mat,
      inkBack,
      0.44
    );
    addSideburns(g, mat, inkBack, 1.42);
  } else if (spec.preset === "braided_pigtails") {
    // Filipino schoolgirl / Ate style: soft center-parted bangs + twin sculpted braided pigtails with hair ties!
    for (const sg of [-1, 1]) {
      // Soft parted forehead curtain bangs framing face
      addLock(
        g,
        [skullPt(0.40, sg * 0.08, 0.012), skullPt(0.78, sg * 0.34, 0.018), skullPt(1.08, sg * 0.54, 0.008)],
        0.068,
        0.078,
        0.018,
        mat,
        inkBack,
        0.46
      );
      addLock(
        g,
        [skullPt(0.48, sg * 0.46, 0.010), skullPt(0.86, sg * 0.78, 0.015), skullPt(1.16, sg * 0.96, 0.006)],
        0.058,
        0.066,
        0.016,
        mat,
        inkBack,
        0.44
      );

      // Hair tie / ribbon band behind ear
      const tieMat = paintMat({
        color: spec.tieColor ?? "#D94A4A",
        shade: [0.72, 0.58, 0.62],
        bright: 0.05,
        rim: 0.08,
        sheen: 0,
        roughness: 0.86,
        paint: 0.8,
        light,
      });
      const anchor = skullPt(1.62, sg * 1.82, 0.014);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.015, 8, 16), tieMat);
      tie.position.copy(anchor);
      tie.rotation.set(Math.PI / 2, sg * 0.25, 0);
      const tieHull = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.025, 8, 16), inkBack);
      tieHull.position.copy(anchor);
      tieHull.rotation.copy(tie.rotation);
      g.add(tie, tieHull);

      // Sculpted twin braided pigtail hanging smoothly down below ear
      const braidSegs = 6;
      const ball = new THREE.SphereGeometry(1, 14, 10);
      for (let i = 0; i < braidSegs; i++) {
        const f = i / (braidSegs - 1);
        const r = 0.052 - f * 0.022;
        const bx = anchor.x + sg * (0.04 + f * 0.05) + (i % 2 ? 0.012 : -0.012) * (1 - f * 0.5);
        const by = anchor.y - 0.04 - f * 0.34;
        const bz = anchor.z - 0.02 + Math.sin(f * Math.PI) * 0.02;
        const bead = new THREE.Mesh(ball, mat);
        bead.position.set(bx, by, bz);
        bead.scale.set(r, r * 1.38, r * 0.92);
        const beadHull = new THREE.Mesh(ball, inkBack);
        beadHull.position.set(bx, by, bz);
        beadHull.scale.set(r + 0.014, r * 1.38 + 0.014, r * 0.92 + 0.014);
        g.add(bead, beadHull);
      }
    }
  }

  hairCache.set(key, g);
  return g.clone();
}

/** Upgrades any legacy Hair object smoothly onto snug sculpted geometry (zero floating gap, zero ConeGeometry!). */
export function makeAnyHair(h: AnyHair, light: V3): THREE.Object3D {
  if (isSculptedHair(h)) return makeSculptedHair(h, light);
  const preset: HairPreset = (h.tufts ?? 0) >= 3 || (h.spikes ?? 0) >= 6 ? "spiky_layered" : "short_textured";
  return makeSculptedHair({ preset, color: h.color, volume: Math.min(0.024, (h.vol ?? 0.02) * 0.35) }, light);
}
