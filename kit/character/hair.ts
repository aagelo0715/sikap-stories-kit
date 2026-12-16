import {isSikapHair,makeSikapHair,type SikapHair} from "./sikap_hair";
export {SIKAP_HAIR,SIKAP_LOOKS,type SikapHair} from "./sikap_hair";
// KIT · CHARACTER HAIRDECK-STYLE UV HAIR CARDS & .GLB SPRING-BONE DRIVER
// Inspired by hyz317/HairDeck (pure Three.js + Remotion deterministic — zero Python/PyTorch/CUDA inference):
//  1. HairDeck .glb Loader + Auto-Fit + Deterministic HairGen_* Spring-Bone Driver:
//     - Loads HairDeck-exported .glb hair card meshes via kit/gltf_loader.ts
//     - Auto-fits & scales snugly to head ellipsoid (DIM.headR=0.50, DIM.headH*headR=0.47 -> 0 mm crown gap)
//     - Enforces matte hair PBR (roughness >= 0.85, metalness = 0), preserves HairDeck per-card vertex/UV colors
//     - Optional subtle #2B1B12 inverted-hull ink outline to match our 2D/3D hybrid cartoon look
//     - Pure-frame deterministic spring-bone solver driving HairGen_* (or any hair chain) bones
//  2. Built-In Procedural Presets Upgraded to Layered UV Hair-Card Ribbons:
//     - Snug 0 mm skull base cap + multi-tiered arched, tapered UV hair-card ribbons (ZERO ConeGeometry!)
//     - Per-card anisotropic combed strand UV texture (hairCardTex) with darker roots (#1E1410),
//       warmer midtones (#3B281E), fine vertical strand lines, and feathered alpha-tapered tips
//     - Lightweight pure-frame deterministic spring-sway on bangs, crown tips, side locks, and braided pigtails
//     - 4 reusable presets: "short_textured" | "spiky_layered" | "side_part_neat" | "braided_pigtails"
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { loadPolyHavenGltf } from "../gltf_loader";
import { paintMat, inkMat, hairStrandTex, createAnimeHair3DMaterial, INK, ANIME_HAIR_INK } from "./paint";
import { backness, capGeo, edgeGeo, type Hair } from "./hats";
import type { HairMotion, V3 } from "./skeleton";

export { createAnimeHair3DMaterial, ANIME_HAIR_INK };

export type Anime3DMalePreset =
  | "anime3d_buzz_cut"
  | "anime3d_crew_cut"
  | "anime3d_french_crop"
  | "anime3d_caesar_cut"
  | "anime3d_ivy_league"
  | "anime3d_high_and_tight"
  | "anime3d_undercut_slick"
  | "anime3d_curtain_wolf"
  | "anime3d_curly_taper"
  | "anime3d_balding_lolo";

export type Anime3DFemalePreset =
  | "anime3d_female_bob"
  | "anime3d_female_ponytail"
  | "anime3d_female_twin_braids"
  | "anime3d_female_long_straight"
  | "anime3d_female_wavy_shoulder"
  | "anime3d_female_messy_bun"
  | "anime3d_female_pixie"
  | "anime3d_female_half_up"
  | "anime3d_female_low_bun_lola"
  | "anime3d_female_curly_voluminous";

export const ANIME3D_MALE_PRESETS: readonly Anime3DMalePreset[] = [
  "anime3d_buzz_cut",
  "anime3d_crew_cut",
  "anime3d_french_crop",
  "anime3d_caesar_cut",
  "anime3d_ivy_league",
  "anime3d_high_and_tight",
  "anime3d_undercut_slick",
  "anime3d_curtain_wolf",
  "anime3d_curly_taper",
  "anime3d_balding_lolo",
] as const;

export const ANIME3D_FEMALE_PRESETS: readonly Anime3DFemalePreset[] = [
  "anime3d_female_bob",
  "anime3d_female_ponytail",
  "anime3d_female_twin_braids",
  "anime3d_female_long_straight",
  "anime3d_female_wavy_shoulder",
  "anime3d_female_messy_bun",
  "anime3d_female_pixie",
  "anime3d_female_half_up",
  "anime3d_female_low_bun_lola",
  "anime3d_female_curly_voluminous",
] as const;

export const ANIME3D_CATALOG_PRESETS: readonly (Anime3DMalePreset | Anime3DFemalePreset)[] = [
  ...ANIME3D_MALE_PRESETS,
  ...ANIME3D_FEMALE_PRESETS,
] as const;

export type Anime3DHairPreset =
  | SikapHair
  | "anime3d_shonen"
  | "anime3d_rugged"
  | "anime3d_sidepart"
  | "anime3d_long"
  | Anime3DMalePreset
  | Anime3DFemalePreset;

export type HairPreset =
  | "short_textured"
  | "spiky_layered"
  | "side_part_neat"
  | "braided_pigtails"
  | Anime3DHairPreset;

export function isAnime3DHairPreset(p: HairPreset): p is Anime3DHairPreset {
  return p.startsWith("anime3d_");
}

export interface SculptedHairSpec {
  preset: HairPreset;
  color: string;
  /** Optional root shading tint (blended with #1E1410 by default) */
  rootColor?: string;
  /** Optional warm midtone highlight tint (blended with #3B281E / baseColor by default) */
  midColor?: string;
  /** Optional hair-tie / ribbon accent color (for braided_pigtails / anime3d_long, default "#D94A4A") */
  tieColor?: string;
  /** Optional subtle crown loft in D (clamped <= 0.032 so skull fit stays snug!) */
  volume?: number;
  /** Optional subtle hair highlight tint / Angel Ring color */
  tint?: string;
  /** Optional Fresnel sunset/noir rim glow color for anime3d_* presets (default "#FFD08A") */
  rimColor?: string;
  /** Optional Fresnel rim strength for anime3d_* presets (default 0.38) */
  rimStrength?: number;
  /** Optional Kajiya-Kay Angel Ring strength for anime3d_* presets (default 1.0) */
  angelRingStrength?: number;
  /** Optional back hair variant for anime3d_long ("flowing" | "twin_braids" | "ponytail") */
  longVariant?: "flowing" | "twin_braids" | "ponytail";
  /** Optional sway amplitude multiplier (default 1.0; 0 disables sway) */
  swayAmp?: number;
}

/** HairDeck-exported .glb hair card configuration (used directly on Style3 / CharacterStyle). */
export interface HairGlbSpec {
  /** URL / staticFile path to a HairDeck-exported .glb hair card mesh */
  hairGlb: string;
  /** Optional uniform scale multiplier applied after auto-fitting to skull (default 1.0) */
  hairScale?: number;
  /** Optional local head-space [x, y, z] offset in D after auto-fitting (default [0, 0, 0]) */
  hairOffset?: V3;
  /** Optional #2B1B12 inverted-hull ink outline width in D (default 0.012; 0 disables) */
  hairInkWidth?: number;
  /** Optional base color tint (omitted preserves HairDeck per-card vertex/UV colors) */
  color?: string;
}

export type HairMotionInput = HairMotion & { swing?: number };
export type AnyHair = Hair | SculptedHairSpec;

export function isSculptedHair(h: AnyHair | undefined): h is SculptedHairSpec {
  return Boolean(h && "preset" in h && typeof h.preset === "string");
}

// Exact head ellipsoid dimensions from skeleton.ts (DIM.headR = 0.50, DIM.headR * DIM.headH = 0.465..0.47)
export const SKULL_R = 0.50;
export const SKULL_RY = 0.47;
// Flush snug offset: only 0.004 D (~2 mm) skin-surface clearance so z-fighting never happens while gap = 0 mm visually!
const SNUG_R = SKULL_R + 0.004;
const SNUG_RY = SKULL_RY + 0.004;
const NAPE_THETA = 2.68;

const hairCache = new Map<string, THREE.Object3D>();
const hairCardTexCache = new Map<string, THREE.CanvasTexture>();
const hairGlbCache = new Map<string, THREE.Group>();
const hairGlbPending = new Map<string, Promise<THREE.Group | null>>();

/** Deterministic PRNG in [0, 1) for reproducible strand textures and spring seeds. */
function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Blends two hex colors in linear-ish sRGB space and returns an rgb(...) CSS string. */
function mixHex(hexA: string, hexB: string, t: number): string {
  const ca = new THREE.Color(hexA);
  const cb = new THREE.Color(hexB);
  ca.lerp(cb, THREE.MathUtils.clamp(t, 0, 1));
  return `#${ca.getHexString()}`;
}

/**
 * Generates a HairDeck-style per-card anisotropic combed strand UV texture (256x512 RGBA):
 *  - v = 0 (canvas bottom) = darker roots (#1E1410 blended with baseColor)
 *  - v = 0.35..0.72        = warmer midtones (#3B281E / baseColor) + subtle matte combed sheen band
 *  - v = 0.72..1.0 (top)   = feathered multi-wisp alpha-tapered tips + crisp fine vertical strands
 * Node-safe: returns null cleanly when `typeof document === "undefined"`.
 */
export function hairCardTex(
  baseColor: string,
  opts: { rootColor?: string; midColor?: string; tipColor?: string } = {}
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const rootHex = opts.rootColor ?? mixHex(baseColor, "#1E1410", 0.38);
  const midHex = opts.midColor ?? mixHex(baseColor, "#5E3E2A", 0.24);
  const tipHex = opts.tipColor ?? mixHex(midHex, "#8C6348", 0.22);
  const key = `${baseColor}|${rootHex}|${midHex}|${tipHex}`;
  const hit = hairCardTexCache.get(key);
  if (hit) return hit;

  const W = 256;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  x.clearRect(0, 0, W, H);

  // Build feathered multi-wisp hair-card silhouette mask:
  // Canvas Y = H is v = 0 (root, full width); Canvas Y = 0 is v = 1 (alpha-tapered 3-wisp tip!)
  x.save();
  x.beginPath();
  x.moveTo(W * 0.06, H);
  x.bezierCurveTo(W * 0.04, H * 0.72, W * 0.07, H * 0.44, W * 0.14, H * 0.24);
  // Left feathered wisp
  x.quadraticCurveTo(W * 0.18, H * 0.12, W * 0.24, H * 0.06);
  x.quadraticCurveTo(W * 0.29, H * 0.14, W * 0.33, H * 0.19);
  // Center hero pointed wisp (longest)
  x.quadraticCurveTo(W * 0.42, H * 0.07, W * 0.50, H * 0.015);
  x.quadraticCurveTo(W * 0.58, H * 0.08, W * 0.66, H * 0.18);
  // Right feathered wisp
  x.quadraticCurveTo(W * 0.72, H * 0.11, W * 0.77, H * 0.055);
  x.quadraticCurveTo(W * 0.83, H * 0.13, W * 0.86, H * 0.24);
  x.bezierCurveTo(W * 0.93, H * 0.44, W * 0.96, H * 0.72, W * 0.94, H);
  x.closePath();
  x.clip();

  // 1) Root-to-tip vertical gradient (darker root at bottom -> warmer midtone -> soft warm tip at top)
  const baseGrad = x.createLinearGradient(0, H, 0, 0);
  baseGrad.addColorStop(0.0, rootHex);
  baseGrad.addColorStop(0.24, mixHex(rootHex, baseColor, 0.68));
  baseGrad.addColorStop(0.56, midHex);
  baseGrad.addColorStop(0.84, mixHex(midHex, tipHex, 0.65));
  baseGrad.addColorStop(1.0, tipHex);
  x.fillStyle = baseGrad;
  x.fillRect(0, 0, W, H);

  // 2) Subtle horizontal curvature darkening at card sides so overlapping cards separate cleanly
  const sideGrad = x.createLinearGradient(0, 0, W, 0);
  sideGrad.addColorStop(0.0, "rgba(24,14,10,0.34)");
  sideGrad.addColorStop(0.18, "rgba(24,14,10,0.06)");
  sideGrad.addColorStop(0.50, "rgba(255,235,212,0.05)");
  sideGrad.addColorStop(0.82, "rgba(24,14,10,0.06)");
  sideGrad.addColorStop(1.0, "rgba(24,14,10,0.34)");
  x.fillStyle = sideGrad;
  x.fillRect(0, 0, W, H);

  // 3) Subtle matte anisotropic combed highlight band across mid-card (never plastic!)
  const bandGrad = x.createLinearGradient(0, H * 0.68, 0, H * 0.30);
  bandGrad.addColorStop(0.0, "rgba(255,230,200,0.0)");
  bandGrad.addColorStop(0.42, "rgba(255,230,200,0.16)");
  bandGrad.addColorStop(0.56, "rgba(255,236,210,0.20)");
  bandGrad.addColorStop(1.0, "rgba(255,230,200,0.0)");
  x.fillStyle = bandGrad;
  x.fillRect(0, H * 0.28, W, H * 0.42);

  // 4) Fine vertical anisotropic combed hair strands (72 deterministic strands from root to tip)
  for (let i = 0; i < 72; i++) {
    const u0 = 0.06 + (i / 71) * 0.88;
    const jitter = (hash01(i * 3.7 + 1.1) - 0.5) * 0.018;
    const sx = (u0 + jitter) * W;
    // Slight convergence toward nearest wisp tip at top for organic HairDeck taper
    const targetU = u0 < 0.34 ? 0.24 : u0 > 0.66 ? 0.76 : 0.50;
    const tx = THREE.MathUtils.lerp(u0, targetU, 0.38) * W;
    const midX = (sx + tx) * 0.5 + (hash01(i * 9.3) - 0.5) * 9;
    const isLight = i % 3 === 0;
    const isDeep = i % 4 === 0;
    x.strokeStyle = isLight
      ? "rgba(255,226,192,0.22)"
      : isDeep
        ? "rgba(18,10,6,0.28)"
        : "rgba(32,18,12,0.14)";
    x.lineWidth = isDeep ? 2.6 : 1.6 + hash01(i * 5.1) * 1.2;
    x.beginPath();
    x.moveTo(sx, H);
    x.quadraticCurveTo(midX, H * 0.52, tx, H * 0.02);
    x.stroke();
  }

  // 5) Crisp warm dark-brown ink micro-rim inside card sides so each layered card reads cleanly
  x.strokeStyle = "rgba(43,27,18,0.42)";
  x.lineWidth = 4.5;
  x.beginPath();
  x.moveTo(W * 0.07, H);
  x.bezierCurveTo(W * 0.05, H * 0.72, W * 0.08, H * 0.44, W * 0.15, H * 0.24);
  x.moveTo(W * 0.93, H);
  x.bezierCurveTo(W * 0.95, H * 0.72, W * 0.92, H * 0.44, W * 0.85, H * 0.24);
  x.stroke();
  x.restore();

  // 6) Feather outer tip alpha softly so alphaTest produces organic fine strands
  x.save();
  x.globalCompositeOperation = "destination-in";
  const tipFade = x.createLinearGradient(0, H, 0, 0);
  tipFade.addColorStop(0.0, "rgba(255,255,255,1)");
  tipFade.addColorStop(0.84, "rgba(255,255,255,1)");
  tipFade.addColorStop(0.95, "rgba(255,255,255,0.72)");
  tipFade.addColorStop(1.0, "rgba(255,255,255,0.0)");
  x.fillStyle = tipFade;
  x.fillRect(0, 0, W, H);
  x.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  hairCardTexCache.set(key, tex);
  return tex;
}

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
 * Builds a single HairDeck-style curved, gently arched, tapered UV hair-card ribbon swept along a
 * 3D Catmull-Rom curve hugging the skull — ZERO ConeGeometry primitives!
 * UVs: u in [0, 1] across card width, v in [0, 1] from root (0) to alpha-feathered tip (1).
 */
export function buildHairCardRibbonGeo(
  pts: THREE.Vector3[],
  widthRoot: number,
  widthMid: number,
  widthTip: number,
  opts: {
    arch?: number;
    roll?: number;
    segL?: number;
    segW?: number;
    offsetOut?: number;
    taperEnd?: number;
    /** Offset from head center (0,0,0) to local pivot so outward normal stays strictly skull-radial! */
    pivotOffset?: THREE.Vector3;
  } = {}
): THREE.BufferGeometry {
  const segL = opts.segL ?? 14;
  const segW = opts.segW ?? 4;
  const arch = opts.arch ?? 0.022;
  const roll = opts.roll ?? 0;
  const offsetOut = opts.offsetOut ?? 0;
  const taperEnd = opts.taperEnd ?? 1.0;
  const pivotOffset = opts.pivotOffset;

  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const p = new THREE.Vector3();
  const worldP = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const out = new THREE.Vector3();
  const side = new THREE.Vector3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const cosR = Math.cos(roll);
  const sinR = Math.sin(roll);
  const sRot = new THREE.Vector3();
  const oRot = new THREE.Vector3();

  for (let i = 0; i <= segL; i++) {
    const tRaw = i / segL;
    const t = tRaw * taperEnd;
    curve.getPoint(t, p);
    curve.getTangent(t, tan).normalize();

    // Outward vector strictly radial from skull center (0,0,0) even when built in pivot-local space!
    worldP.copy(p);
    if (pivotOffset) worldP.add(pivotOffset);
    if (worldP.lengthSq() > 1e-4) out.copy(worldP).normalize();
    else out.set(0, 0.3, 1).normalize();
    side.crossVectors(out, tan);
    if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
    side.normalize();
    out.crossVectors(tan, side).normalize();

    // Optional card roll around spine tangent for natural layered fanning
    sRot.copy(side).multiplyScalar(cosR).addScaledVector(out, sinR).normalize();
    oRot.copy(out).multiplyScalar(cosR).addScaledVector(side, -sinR).normalize();

    // Lush root -> full mid-card -> gently tapered tip (paired with feathered alpha wisps in hairCardTex)
    const w =
      tRaw < 0.34
        ? THREE.MathUtils.lerp(widthRoot, widthMid, Math.sin((tRaw / 0.34) * (Math.PI / 2)))
        : THREE.MathUtils.lerp(widthMid, widthTip, Math.pow((tRaw - 0.34) / 0.66, 1.15));
    const halfW = Math.max(0.004, w);
    const localArch = arch * (1 - tRaw * 0.42);

    for (let j = 0; j <= segW; j++) {
      const u = j / segW;
      const su = (u - 0.5) * 2; // -1..1 across ribbon width
      const aLift = Math.sin(u * Math.PI) * localArch + offsetOut;
      v.copy(p).addScaledVector(sRot, su * halfW).addScaledVector(oRot, aLift);

      // Curved ribbon normal for smooth 3D directional & rim shading across every hair card
      const slope = Math.cos(u * Math.PI) * (localArch / Math.max(0.015, halfW));
      n.copy(oRot).addScaledVector(sRot, -slope * 0.85).normalize();

      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
      uv.push(u, tRaw);
    }
  }

  const W = segW + 1;
  for (let i = 0; i < segL; i++) {
    for (let j = 0; j < segW; j++) {
      const a = i * W + j;
      const b = a + W;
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

/**
 * Pure-frame deterministic damped spring-sway evaluator (Remotion-safe: ZERO mutable state!).
 * Produces bit-identical [rotX, rotY, rotZ] Euler radians for any arbitrary frame `f`.
 */
export function evaluateHairSpringSway(
  motion: HairMotionInput | undefined,
  opts: {
    depth?: number;
    seed?: number;
    amp?: number;
    freq?: number;
    sideSign?: number;
  } = {}
): [number, number, number] {
  const depth = opts.depth ?? 0;
  const seed = opts.seed ?? 0;
  const amp = opts.amp ?? 1.0;
  const stiffness = Math.max(0.35, Math.min(2.5, motion?.stiffness ?? 1.0));
  const freq = (opts.freq ?? 5.4) * Math.sqrt(stiffness);
  const sideSign = opts.sideSign ?? 1;

  const frame = motion?.frame ?? 0;
  const t = frame / 30;
  const swing = motion?.swing ?? 0;
  const vel = motion?.vel ?? [0, 0, 0];
  const bob = motion?.bob ?? 0;
  const wind = motion?.wind ?? [0, 0, 0];

  // Progressive phase lag down bone/card chain creates Verlet-like wave propagation deterministically!
  const lag = depth * 0.16;
  const chainGain = (1 + depth * 0.34) / Math.sqrt(stiffness);

  // Subtle idle breeze + secondary harmonic spring response
  const idleWave =
    0.012 * Math.sin(t * 2.4 - lag + seed * 1.7) +
    0.006 * Math.sin(t * 4.9 - lag * 1.4 + seed * 3.1);

  // Velocity-driven inertial trail (head moves +Z -> hair trails back; moves +X -> rolls left)
  const dragX = -vel[2] * 0.085 - vel[1] * 0.065;
  const dragZ = -vel[0] * 0.095;

  // Walk/sprint/jump bounce + head swing damped spring oscillation
  const bouncePitch = (bob * 0.14 + Math.abs(swing) * 0.05) * Math.cos(t * freq - lag + seed * 0.5);
  const swingRoll = swing * 0.22 * (1 + 0.18 * Math.sin(t * freq * 0.7 - lag + seed));

  // Wind flutter
  const flutter = 0.78 + 0.22 * Math.sin(t * 3.6 - lag + seed * 2.3) + 0.12 * Math.cos(t * 6.8 - lag * 1.3 + seed);
  const windPitch = wind[2] * 0.09 * flutter;
  const windRoll = -wind[0] * 0.10 * flutter;
  const windYaw = (wind[0] * 0.04 + wind[2] * 0.03) * Math.sin(t * 3.1 - lag + seed);

  const rx = THREE.MathUtils.clamp((dragX + bouncePitch + windPitch + idleWave * 0.7) * chainGain * amp, -0.44, 0.44);
  const ry = THREE.MathUtils.clamp((windYaw + swing * 0.06 * sideSign + idleWave * 0.45) * chainGain * amp, -0.34, 0.34);
  const rz = THREE.MathUtils.clamp((dragZ + swingRoll + windRoll + idleWave * sideSign) * chainGain * amp, -0.44, 0.44);

  return [rx, ry, rz];
}

/** Creates a root-pivoted sway sub-group so hair cards / 3D anime locks rotate naturally from their scalp/tie roots. */
function makeSwayPivot(
  parent: THREE.Group,
  role: "bangs" | "crown" | "sideLockL" | "sideLockR" | "pigtailL" | "pigtailR" | "cheekL" | "cheekR" | "ahoge" | "backTail",
  pivot: THREE.Vector3,
  seed: number,
  amp = 1.0,
  sideSign = 1
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = `hair_sway_${role}_${seed}`;
  grp.position.copy(pivot);
  grp.userData.hairSwayRole = role;
  grp.userData.hairSwaySeed = seed;
  grp.userData.hairSwayAmp = amp;
  grp.userData.hairSwaySide = sideSign;
  grp.userData.restRot = [0, 0, 0];
  parent.add(grp);
  return grp;
}

/** Helper: adds a HairDeck-style UV hair-card ribbon + thin tapered #2B1B12 backing ink card in pivot-local coords. */
function addHairCard(
  parent: THREE.Group,
  worldPts: THREE.Vector3[],
  wRoot: number,
  wMid: number,
  wTip: number,
  cardMat: THREE.Material,
  inkCardMat: THREE.Material,
  opts: { arch?: number; roll?: number; pivot?: THREE.Vector3; withInkBack?: boolean } = {}
) {
  const pivot = opts.pivot ?? new THREE.Vector3();
  const localPts = worldPts.map((pt) => pt.clone().sub(pivot));
  const geo = buildHairCardRibbonGeo(localPts, wRoot, wMid, wTip, {
    arch: opts.arch ?? 0.022,
    roll: opts.roll ?? 0,
    segL: 14,
    segW: 4,
    pivotOffset: pivot,
  });
  const card = new THREE.Mesh(geo, cardMat);
  card.userData.hairCardRibbon = true;
  card.userData.sculptedHairLock = true;
  parent.add(card);

  if (opts.withInkBack !== false) {
    // Thin warm dark-brown #2B1B12 backing silhouette card sits 6 mm behind the hair card and tapers before the feathered wisps!
    const inkGeo = buildHairCardRibbonGeo(localPts, wRoot + 0.011, wMid + 0.013, Math.max(0.008, wTip * 0.45), {
      arch: (opts.arch ?? 0.022) * 0.72,
      roll: opts.roll ?? 0,
      segL: 12,
      segW: 3,
      offsetOut: -0.006,
      taperEnd: 0.90,
      pivotOffset: pivot,
    });
    const inkBack = new THREE.Mesh(inkGeo, inkCardMat);
    inkBack.userData.hairCardInk = true;
    parent.add(inkBack);
  }
}

/** Adds natural layered temple/sideburn UV hair cards hugging both cheeks (0 mm gap, deterministic sway). */
function addSideLockCards(
  parent: THREE.Group,
  cardMat: THREE.Material,
  inkCardMat: THREE.Material,
  lengthTheta = 1.50,
  swayAmp = 1.0
) {
  for (const sg of [-1, 1] as const) {
    const role = sg < 0 ? "sideLockR" : "sideLockL";
    const pivot = skullPt(0.92, sg * 1.38, 0.010);
    const grp = makeSwayPivot(parent, role, pivot, sg < 0 ? 11 : 17, 0.48 * swayAmp, sg);
    // Primary cheek-framing temple card
    addHairCard(
      grp,
      [
        skullPt(0.92, sg * 1.38, 0.010),
        skullPt(1.16, sg * 1.40, 0.011),
        skullPt(lengthTheta - 0.12, sg * 1.34, 0.009),
        skullPt(lengthTheta + 0.03, sg * 1.25, 0.006),
      ],
      0.068,
      0.062,
      0.028,
      cardMat,
      inkCardMat,
      { arch: 0.015, roll: sg * 0.14, pivot }
    );
    // Secondary softer overlapping outer temple card
    addHairCard(
      grp,
      [
        skullPt(0.84, sg * 1.54, 0.010),
        skullPt(1.12, sg * 1.56, 0.012),
        skullPt(lengthTheta - 0.06, sg * 1.48, 0.008),
      ],
      0.062,
      0.056,
      0.026,
      cardMat,
      inkCardMat,
      { arch: 0.014, roll: sg * -0.10, pivot }
    );
  }
}

/** Adds overlapping layered nape UV hair cards hugging the back of the head cleanly. */
function addNapeCards(parent: THREE.Group, cardMat: THREE.Material, inkCardMat: THREE.Material) {
  const phis = [Math.PI - 0.85, Math.PI - 0.42, Math.PI, Math.PI + 0.42, Math.PI + 0.85];
  for (let i = 0; i < phis.length; i++) {
    const phi = phis[i];
    const roll = (i % 2 === 0 ? 1 : -1) * 0.08;
    addHairCard(
      parent,
      [
        skullPt(1.55, phi, 0.012),
        skullPt(2.05, phi + (i % 2 ? 0.05 : -0.05), 0.016),
        skullPt(2.58, phi, 0.011),
      ],
      0.095,
      0.105,
      0.052,
      cardMat,
      inkCardMat,
      { arch: 0.018, roll }
    );
  }
}

/**
 * Applies deterministic pure-frame spring-sway to all procedural HairDeck hair-card pivot groups
 * (bangs, crown tips, side locks, braided pigtails). Safe for arbitrary out-of-order Remotion seeks!
 */
export function applyProceduralHairSway(hairRoot: THREE.Object3D, motion?: HairMotionInput): void {
  const effectiveMotion = motion ?? { frame: 0, swing: 0 };
  hairRoot.traverse((o) => {
    const role = o.userData?.hairSwayRole as string | undefined;
    if (!role) return;
    const rest = (o.userData.restRot as [number, number, number] | undefined) ?? [0, 0, 0];
    const seed = (o.userData.hairSwaySeed as number | undefined) ?? 0;
    const amp = (o.userData.hairSwayAmp as number | undefined) ?? 1.0;
    const sideSign = (o.userData.hairSwaySide as number | undefined) ?? 1;
    const depth =
      role === "ahoge"
        ? 2.2
        : role.startsWith("pigtail") || role === "backTail"
          ? 2.0
          : role === "bangs" || role.startsWith("cheek")
            ? 1.15
            : 0.6;
    const [rx, ry, rz] = evaluateHairSpringSway(effectiveMotion, { depth, seed, amp, sideSign });
    o.rotation.set(rest[0] + rx, rest[1] + ry, rest[2] + rz);
  });
}

/**
 * Builds a HairDeck-style procedural hairstyle:
 *  - Snug 0 mm skull base cap (zero bald gaps)
 *  - Multi-tiered curved, tapered UV hair-card ribbons with per-card anisotropic strand texture (`hairCardTex`)
 *  - Matte roughness >= 0.85, darker roots -> warmer midtones, feathered alpha-tapered tips, ZERO ConeGeometry!
 *  - Deterministic spring-sway pivots for bangs, crown, side locks, and braided pigtails!
 */
export function makeSculptedHair(spec: SculptedHairSpec, light: V3, motion?: HairMotionInput): THREE.Object3D {
  if (isAnime3DHairPreset(spec.preset)) {
    return makeAnime3DHair(spec, light, motion);
  }
  const key = JSON.stringify([spec, light]);
  const cached = hairCache.get(key);
  if (cached) {
    const cloned = cached.clone(true);
    if (motion) applyProceduralHairSway(cloned, motion);
    return cloned;
  }

  const g = new THREE.Group();
  g.name = `sculpted_hair_${spec.preset}`;
  g.userData.sculptedHair = true;
  g.userData.hairCardStyle = true;
  g.userData.hairPreset = spec.preset;
  g.userData.skullGapMm = 0;
  g.userData.hairRoughness = 0.90;

  const capStrandMap = hairStrandTex(spec.color);
  const cardTex = hairCardTex(spec.color, {
    rootColor: spec.rootColor,
    midColor: spec.midColor ?? spec.tint,
  });

  // Base cap material: snug skull cover with matte combed strand texture (roughness >= 0.85, sheen = 0)
  const capMat = paintMat({
    color: spec.color,
    map: capStrandMap ?? undefined,
    shade: [0.56, 0.50, 0.58],
    bright: 0.08,
    rim: 0.11,
    sheen: 0,
    roughness: 0.91,
    sheenBack: 0,
    paint: 0.65,
    light,
    side: THREE.DoubleSide,
  });

  // HairDeck UV hair-card material: anisotropic combed strand map + feathered alpha-tapered tips!
  const cardMat = paintMat({
    color: spec.color,
    map: cardTex ?? undefined,
    alphaTest: cardTex ? 0.34 : 0,
    shade: [0.58, 0.52, 0.60],
    bright: 0.145,
    rim: 0.17,
    sheen: 0,
    roughness: 0.89,
    sheenBack: 0,
    paint: 0.32,
    light,
    side: THREE.DoubleSide,
  });

  const inkBack = inkMat(INK, THREE.BackSide);
  const inkCard = inkMat(INK, THREE.DoubleSide);
  const inkLine = inkMat(INK);

  const vol = Math.min(0.026, Math.max(0.006, spec.volume ?? 0.018));
  const swayAmp = spec.swayAmp ?? 1.0;

  // Preset-specific snug hairline profile around head (phi=0 is forehead center, |phi|<=1.8 is front/temples)
  const lim = (phi: number): number => {
    const s = backness(phi);
    const a = Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi)));
    let front = 0.96;
    if (spec.preset === "short_textured") {
      front = 0.92 + 0.04 * Math.cos(phi * 3.0) + 0.14 * Math.exp(-Math.pow((a - 1.38) / 0.28, 2));
    } else if (spec.preset === "spiky_layered") {
      front = 0.99 + 0.05 * Math.cos(phi * 2.5 - 0.4) + 0.17 * Math.exp(-Math.pow((a - 1.38) / 0.32, 2));
    } else if (spec.preset === "side_part_neat") {
      const partNotch = -0.075 * Math.exp(-Math.pow((phi - 0.52) / 0.18, 2));
      front = 0.93 + partNotch + 0.14 * Math.exp(-Math.pow((a - 1.42) / 0.26, 2));
    } else if (spec.preset === "braided_pigtails") {
      const centerPart = -0.04 * Math.exp(-Math.pow(phi / 0.14, 2));
      front = 1.00 + centerPart + 0.18 * Math.exp(-Math.pow((a - 1.42) / 0.30, 2));
    }
    return front + (NAPE_THETA - front) * s;
  };

  // 1) Snug skull-hugging sculpted base cap (0 mm gap, warm dark-brown outline)
  const capMesh = new THREE.Mesh(capGeo(SNUG_R, SNUG_RY, lim, { seg: 128, rows: 24, vol }), capMat);
  const capHull = new THREE.Mesh(
    capGeo(SNUG_R, SNUG_RY, lim, { seg: 128, rows: 24, vol, extra: 0.014, more: 0.009, low: [1.05, 1.35, 0.005] }),
    inkBack
  );
  const hairline = new THREE.Mesh(
    edgeGeo(SNUG_R, SNUG_RY, (phi) => lim(phi) + 0.012, { extra: 0.003, radius: 0.011, vol, n: 220 }),
    inkLine
  );
  g.add(capMesh, capHull, hairline);

  // 2) Preset-specific HairDeck layered UV hair-card ribbons
  if (spec.preset === "spiky_layered") {
    // Tier A: Parted forehead bang cards sweeping diagonally across Kael's brow (2 overlapping depth layers!)
    const bangPivot = skullPt(0.32, 0.04, 0.018);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 3, 0.55 * swayAmp, 1);
    const bangSpecs: Array<[number, number, number, number, number, number]> = [
      // [startPhi, endPhi, endTheta, wMid, lift, roll]
      [-0.56, -0.24, 1.18, 0.094, 0.020, -0.14],
      [-0.22, 0.12, 1.22, 0.102, 0.026, -0.06],
      [0.12, 0.48, 1.20, 0.098, 0.024, 0.08],
      [0.44, 0.80, 1.16, 0.088, 0.018, 0.16],
      [-0.90, -0.58, 1.15, 0.086, 0.017, -0.18],
      // Continuous temple-bridging fringe cards (eliminates 3/4-turn forehead/temple gap!)
      [-1.24, -0.88, 1.20, 0.084, 0.014, -0.22],
      [0.78, 1.18, 1.18, 0.082, 0.014, 0.22],
      // Upper overlapping accent fringe cards for rich HairDeck depth
      [-0.36, -0.02, 1.12, 0.078, 0.036, -0.10],
      [0.20, 0.56, 1.10, 0.076, 0.034, 0.12],
    ];
    for (const [p0, p1, thEnd, wMid, lift, roll] of bangSpecs) {
      addHairCard(
        bangGrp,
        [
          skullPt(0.30, p0 * 0.72, lift + 0.008),
          skullPt(0.68, (p0 + p1) * 0.52, lift + 0.014),
          skullPt(thEnd - 0.08, p1 * 0.96, lift * 0.72),
          skullPt(thEnd + 0.05, p1, 0.010),
        ],
        wMid * 0.72,
        wMid,
        wMid * 0.52,
        cardMat,
        inkCard,
        { arch: 0.022, roll, pivot: bangPivot }
      );
    }

    // Tier B: Layered swept crown hair-card ribbons (inner base cards + energetic outer crest cards!)
    const crownPivot = skullPt(0.18, 0.0, 0.020);
    const crownGrp = makeSwayPivot(g, "crown", crownPivot, 7, 0.34 * swayAmp, 1);
    const crownSpecs: Array<{ phi0: number; phi1: number; th0: number; th1: number; liftPeak: number; w: number; roll: number }> = [
      // Inner base crown cards hugging the skull tightly
      { phi0: -0.42, phi1: 0.10, th0: 0.52, th1: 0.14, liftPeak: 0.068, w: 0.102, roll: -0.12 },
      { phi0: 0.02, phi1: 0.56, th0: 0.50, th1: 0.16, liftPeak: 0.072, w: 0.106, roll: 0.10 },
      { phi0: -0.88, phi1: -0.34, th0: 0.60, th1: 0.26, liftPeak: 0.060, w: 0.094, roll: -0.18 },
      { phi0: 0.46, phi1: 0.96, th0: 0.60, th1: 0.28, liftPeak: 0.058, w: 0.090, roll: 0.18 },
      { phi0: -1.24, phi1: -0.80, th0: 0.74, th1: 0.42, liftPeak: 0.048, w: 0.084, roll: -0.22 },
      { phi0: 0.94, phi1: 1.42, th0: 0.76, th1: 0.44, liftPeak: 0.046, w: 0.082, roll: 0.22 },
      // Outer hero layered crest cards for iconic HairDeck silhouette
      { phi0: -0.26, phi1: 0.28, th0: 0.42, th1: 0.06, liftPeak: 0.098, w: 0.092, roll: 0.06 },
      { phi0: 0.14, phi1: 0.72, th0: 0.46, th1: 0.12, liftPeak: 0.092, w: 0.088, roll: 0.16 },
      { phi0: -0.68, phi1: -0.18, th0: 0.50, th1: 0.18, liftPeak: 0.084, w: 0.086, roll: -0.15 },
      { phi0: -1.04, phi1: -0.56, th0: 0.66, th1: 0.34, liftPeak: 0.066, w: 0.078, roll: -0.20 },
      { phi0: 0.66, phi1: 1.18, th0: 0.68, th1: 0.36, liftPeak: 0.064, w: 0.076, roll: 0.20 },
    ];
    for (const c of crownSpecs) {
      const midPhi = (c.phi0 + c.phi1) * 0.5;
      const midTh = (c.th0 + c.th1) * 0.5;
      addHairCard(
        crownGrp,
        [
          skullPt(c.th0, c.phi0, 0.008),
          skullPt(midTh + 0.05, midPhi, c.liftPeak * 0.66),
          skullPt(c.th1, c.phi1, c.liftPeak),
          skullPt(Math.max(0.03, c.th1 - 0.09), c.phi1 + 0.16, c.liftPeak * 0.92),
        ],
        c.w * 0.76,
        c.w,
        c.w * 0.52,
        cardMat,
        inkCard,
        { arch: 0.025, roll: c.roll, pivot: crownPivot }
      );
    }
    addSideLockCards(g, cardMat, inkCard, 1.48, swayAmp);
    addNapeCards(g, cardMat, inkCard);
  } else if (spec.preset === "short_textured") {
    // Casual textured Filipino teen / craftsman / Tatay cut: soft feathered fringe + low-profile overlapping crown cards
    const bangPivot = skullPt(0.36, 0.0, 0.014);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 13, 0.38 * swayAmp, 1);
    const fringeSpecs: Array<[number, number, number, number, number, number]> = [
      [-0.50, -0.24, 1.06, 0.080, 0.015, -0.10],
      [-0.16, 0.12, 1.08, 0.086, 0.018, -0.02],
      [0.18, 0.48, 1.05, 0.080, 0.016, 0.08],
      [-0.82, -0.54, 1.03, 0.070, 0.012, -0.15],
      [0.54, 0.82, 1.03, 0.070, 0.012, 0.15],
      [-0.04, 0.28, 1.03, 0.068, 0.024, 0.06],
    ];
    for (const [p0, p1, thEnd, wMid, lift, roll] of fringeSpecs) {
      addHairCard(
        bangGrp,
        [
          skullPt(0.34, p0, lift + 0.005),
          skullPt(0.68, (p0 + p1) * 0.5, lift + 0.010),
          skullPt(thEnd + 0.02, p1, 0.008),
        ],
        wMid * 0.74,
        wMid,
        wMid * 0.54,
        cardMat,
        inkCard,
        { arch: 0.016, roll, pivot: bangPivot }
      );
    }

    const crownPivot = skullPt(0.24, 0.0, 0.014);
    const crownGrp = makeSwayPivot(g, "crown", crownPivot, 19, 0.22 * swayAmp, 1);
    const crownCards: Array<[number, number, number, number]> = [
      [-0.42, 0.036, 0.095, -0.08],
      [0.18, 0.040, 0.098, 0.08],
      [-0.88, 0.030, 0.086, -0.14],
      [0.82, 0.030, 0.086, 0.14],
      [-0.12, 0.044, 0.088, 0.04],
      [0.52, 0.034, 0.082, 0.12],
      [-1.25, 0.024, 0.078, -0.16],
      [1.22, 0.024, 0.078, 0.16],
    ];
    for (const [phi, lift, w, roll] of crownCards) {
      addHairCard(
        crownGrp,
        [
          skullPt(0.66, phi - 0.16, 0.008),
          skullPt(0.36, phi, lift),
          skullPt(0.14, phi + 0.14, lift * 0.88),
        ],
        w * 0.80,
        w,
        w * 0.56,
        cardMat,
        inkCard,
        { arch: 0.016, roll, pivot: crownPivot }
      );
    }
    addSideLockCards(g, cardMat, inkCard, 1.44, swayAmp);
    addNapeCards(g, cardMat, inkCard);
  } else if (spec.preset === "side_part_neat") {
    // Neat 70/30 Filipino schoolboy side-parted hair with smooth layered forelock cards & tidy sides
    const bangPivot = skullPt(0.38, 0.44, 0.016);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 23, 0.42 * swayAmp, -1);
    const forelockCards: Array<{ pts: THREE.Vector3[]; w: number; roll: number }> = [
      {
        pts: [
          skullPt(0.44, 0.48, 0.014),
          skullPt(0.68, 0.10, 0.032),
          skullPt(0.92, -0.34, 0.026),
          skullPt(1.08, -0.70, 0.010),
        ],
        w: 0.098,
        roll: -0.10,
      },
      {
        pts: [
          skullPt(0.28, 0.42, 0.018),
          skullPt(0.52, 0.04, 0.038),
          skullPt(0.76, -0.40, 0.028),
          skullPt(0.98, -0.86, 0.010),
        ],
        w: 0.094,
        roll: -0.06,
      },
      {
        pts: [
          skullPt(0.36, 0.45, 0.026),
          skullPt(0.62, 0.02, 0.044),
          skullPt(0.86, -0.46, 0.030),
          skullPt(1.04, -0.76, 0.012),
        ],
        w: 0.076,
        roll: -0.14,
      },
      {
        pts: [
          skullPt(0.18, 0.36, 0.016),
          skullPt(0.38, -0.06, 0.034),
          skullPt(0.62, -0.58, 0.024),
          skullPt(0.86, -1.04, 0.010),
        ],
        w: 0.088,
        roll: -0.12,
      },
      // Short-side neat comb-over cards on the right side of the part
      {
        pts: [
          skullPt(0.46, 0.56, 0.012),
          skullPt(0.76, 0.84, 0.020),
          skullPt(1.06, 1.08, 0.008),
        ],
        w: 0.078,
        roll: 0.12,
      },
      {
        pts: [
          skullPt(0.34, 0.62, 0.012),
          skullPt(0.66, 0.96, 0.018),
          skullPt(0.98, 1.24, 0.008),
        ],
        w: 0.074,
        roll: 0.16,
      },
    ];
    for (const fc of forelockCards) {
      addHairCard(bangGrp, fc.pts, fc.w * 0.74, fc.w, fc.w * 0.50, cardMat, inkCard, {
        arch: 0.018,
        roll: fc.roll,
        pivot: bangPivot,
      });
    }
    addSideLockCards(g, cardMat, inkCard, 1.42, swayAmp);
    addNapeCards(g, cardMat, inkCard);
  } else if (spec.preset === "braided_pigtails") {
    // Filipino schoolgirl / Ate style: center-parted curtain bang cards + twin layered braided card pigtails!
    const bangPivot = skullPt(0.38, 0.0, 0.014);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 29, 0.52 * swayAmp, 1);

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

    for (const sg of [-1, 1] as const) {
      // Soft parted forehead curtain bang hair-card ribbons framing face
      addHairCard(
        bangGrp,
        [
          skullPt(0.38, sg * 0.08, 0.014),
          skullPt(0.76, sg * 0.34, 0.022),
          skullPt(1.10, sg * 0.56, 0.010),
        ],
        0.082,
        0.092,
        0.048,
        cardMat,
        inkCard,
        { arch: 0.018, roll: sg * 0.12, pivot: bangPivot }
      );
      addHairCard(
        bangGrp,
        [
          skullPt(0.44, sg * 0.44, 0.014),
          skullPt(0.84, sg * 0.78, 0.020),
          skullPt(1.18, sg * 0.98, 0.010),
        ],
        0.072,
        0.080,
        0.042,
        cardMat,
        inkCard,
        { arch: 0.016, roll: sg * 0.16, pivot: bangPivot }
      );
      addHairCard(
        bangGrp,
        [
          skullPt(0.32, sg * 0.18, 0.022),
          skullPt(0.68, sg * 0.52, 0.028),
          skullPt(1.02, sg * 0.72, 0.012),
        ],
        0.064,
        0.072,
        0.036,
        cardMat,
        inkCard,
        { arch: 0.018, roll: sg * 0.08, pivot: bangPivot }
      );

      // Hair tie / ribbon band behind ear
      const anchor = skullPt(1.62, sg * 1.82, 0.014);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.015, 8, 16), tieMat);
      tie.position.copy(anchor);
      tie.rotation.set(Math.PI / 2, sg * 0.25, 0);
      const tieHull = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.025, 8, 16), inkBack);
      tieHull.position.copy(anchor);
      tieHull.rotation.copy(tie.rotation);
      g.add(tie, tieHull);

      // Layered multi-strand braided hair-card pigtail hanging from tie anchor (deterministic sway pivot!)
      const pigRole = sg < 0 ? "pigtailR" : "pigtailL";
      const pigGrp = makeSwayPivot(g, pigRole, anchor, sg < 0 ? 37 : 41, 1.05 * swayAmp, sg);

      // 3 intertwined braided UV hair-card ribbons weaving smoothly down from the tie
      for (let strand = 0; strand < 3; strand++) {
        const phase = (strand / 3) * Math.PI * 2;
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 6; k++) {
          const f = k / 6;
          const wave = Math.sin(f * Math.PI * 3.2 + phase) * 0.028 * (1 - f * 0.35);
          const depthWave = Math.cos(f * Math.PI * 3.2 + phase) * 0.024 * (1 - f * 0.35);
          pts.push(
            new THREE.Vector3(
              anchor.x + sg * (0.045 + f * 0.075) + wave,
              anchor.y - 0.01 - f * 0.40,
              anchor.z - 0.015 + depthWave + Math.sin(f * Math.PI) * 0.02
            )
          );
        }
        addHairCard(pigGrp, pts, 0.056, 0.062, 0.032, cardMat, inkCard, {
          arch: 0.022,
          roll: (strand - 1) * 0.45,
          pivot: anchor,
        });
      }

      // Feathered wispy tail flare cards below the braid tip
      for (const spread of [-1, 0, 1]) {
        const tailStart = new THREE.Vector3(anchor.x + sg * 0.11, anchor.y - 0.34, anchor.z - 0.01);
        addHairCard(
          pigGrp,
          [
            tailStart,
            tailStart.clone().add(new THREE.Vector3(sg * 0.02 + spread * 0.018, -0.07, spread * 0.012)),
            tailStart.clone().add(new THREE.Vector3(sg * 0.035 + spread * 0.034, -0.145, spread * 0.018)),
          ],
          0.038,
          0.044,
          0.026,
          cardMat,
          inkCard,
          { arch: 0.012, roll: spread * 0.35, pivot: anchor }
        );
      }
    }

    addSideLockCards(g, cardMat, inkCard, 1.56, swayAmp);
    addNapeCards(g, cardMat, inkCard);
  }

  hairCache.set(key, g);
  const out = g.clone(true);
  if (motion) applyProceduralHairSway(out, motion);
  return out;
}

/** Upgrades any legacy Hair object smoothly onto HairDeck-style UV hair cards (zero gap, zero ConeGeometry!). */
export function makeAnyHair(h: AnyHair, light: V3, motion?: HairMotionInput): THREE.Object3D {
  if (isSculptedHair(h)) return makeSculptedHair(h, light, motion);
  const preset: HairPreset = (h.tufts ?? 0) >= 3 || (h.spikes ?? 0) >= 6 ? "spiky_layered" : "short_textured";
  return makeSculptedHair({ preset, color: h.color, volume: Math.min(0.024, (h.vol ?? 0.02) * 0.35) }, light, motion);
}

// ============================================================================
// TRUE 3D ANIME HAIRSTYLES (Volumetric 5-Point Creased Diamond/Crescent Locks,
// Real Forehead Cast Shadows, 2-Step Cel-PBR + Shifting Kajiya-Kay Angel Ring)
// ============================================================================

// 5-point creased diamond/crescent cross-section (6 perimeter stations + closed wrap = 7 cols):
// [sideMult, outMult, normalSide, normalOut, ridgeWeight, inkWeight]
const DIAMOND_PROFILE: ReadonlyArray<[number, number, number, number, number, number]> = [
  [-1.00, -0.14, -0.94, -0.26, -0.15, 0.95], // Left crisp edge
  [-0.48,  0.60, -0.58,  0.81,  0.58, 0.85], // Left upper bevel
  [ 0.00,  1.00,  0.00,  1.00,  1.00, 0.92], // Center sharp 3D ridge crest (Angel Ring spine!)
  [ 0.48,  0.60,  0.58,  0.81,  0.58, 0.85], // Right upper bevel
  [ 1.00, -0.14,  0.94, -0.26, -0.15, 0.95], // Right crisp edge
  [ 0.00, -0.44,  0.00, -1.00, -0.95, 0.50], // Closed curved 3D underside belly
  [-1.00, -0.14, -0.94, -0.26, -0.15, 0.95], // Wrap seam back to Left edge
];

/**
 * Builds a single thick, closed, solid volumetric 3D anime hair lock lofted along a 3D Catmull-Rom
 * spline with a 5-point creased diamond/crescent cross-section tapering smoothly to a razor-sharp
 * pointed 3D tip (ZERO ConeGeometry, ZERO paper-thin cards!).
 * Emits `aTangent` (unit 3D fiber spline tangent) and `aHairAttr` (`[vAlong, ridgeWeight, layerAo]`)
 * for createAnimeHair3DMaterial(), and supports vertex-tapered `#1A110E` inverted-hull extrusion!
 */
export function buildAnimeLock3DGeo(
  pts: THREE.Vector3[],
  wRoot: number,
  wMid: number,
  opts: {
    thickRatio?: number;
    roll?: number;
    segL?: number;
    layerAo?: number;
    pivotOffset?: THREE.Vector3;
    inkExpand?: number;
  } = {}
): THREE.BufferGeometry {
  const segL = opts.segL ?? 18;
  const thickRatio = opts.thickRatio ?? 0.62;
  const roll = opts.roll ?? 0;
  const layerAo = opts.layerAo ?? 1.0;
  const pivotOffset = opts.pivotOffset;
  const inkExpand = opts.inkExpand ?? 0;

  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const tanAttr: number[] = [];
  const hairAttr: number[] = [];
  const idx: number[] = [];

  const p = new THREE.Vector3();
  const worldP = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const out = new THREE.Vector3();
  const side = new THREE.Vector3();
  const sRot = new THREE.Vector3();
  const oRot = new THREE.Vector3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const cosR = Math.cos(roll);
  const sinR = Math.sin(roll);
  const cols = DIAMOND_PROFILE.length;

  for (let i = 0; i <= segL; i++) {
    const t = i / segL;
    curve.getPoint(t, p);
    curve.getTangent(t, tan).normalize();

    // Outward normal stays strictly radial from skull center (0,0,0) even in pivot-local coords!
    worldP.copy(p);
    if (pivotOffset) worldP.add(pivotOffset);
    if (worldP.lengthSq() > 1e-4) out.copy(worldP).normalize();
    else out.set(0, 0.3, 1).normalize();

    side.crossVectors(out, tan);
    if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
    side.normalize();
    out.crossVectors(tan, side).normalize();

    sRot.copy(side).multiplyScalar(cosR).addScaledVector(out, sinR).normalize();
    oRot.copy(out).multiplyScalar(cosR).addScaledVector(side, -sinR).normalize();

    // Plush root-to-mid 3D thickness tapering smoothly to a razor-sharp pointed 3D tip at t = 1!
    const wBase =
      t < 0.26
        ? THREE.MathUtils.lerp(wRoot, wMid, Math.sin((t / 0.26) * (Math.PI / 2)))
        : THREE.MathUtils.lerp(wMid, 0.0012, Math.pow((t - 0.26) / 0.74, 1.32));
    const halfW = Math.max(0.0008, wBase);
    const thick = Math.max(0.0008, halfW * thickRatio);

    // Ink hull tapers smoothly to razor-sharp 0.0005 at tip (zero blobby black tips!)
    const tipInkScale = inkExpand > 0 ? inkExpand * Math.pow(1 - t, 0.92) : 0;

    for (let j = 0; j < cols; j++) {
      const [sx, oy, ns, no, ridgeW, inkW] = DIAMOND_PROFILE[j];
      n.set(0, 0, 0).addScaledVector(sRot, ns).addScaledVector(oRot, no).normalize();
      const expand = tipInkScale * inkW;
      v.copy(p)
        .addScaledVector(sRot, sx * halfW)
        .addScaledVector(oRot, oy * thick)
        .addScaledVector(n, expand);

      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
      uv.push(j / (cols - 1), t);
      tanAttr.push(tan.x, tan.y, tan.z);
      hairAttr.push(t, ridgeW, layerAo);
    }
  }

  // Strictly outward-facing CCW winding: (b - a) x (a+1 - a) = tan x profileDir = outward!
  for (let i = 0; i < segL; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + cols;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  // Watertight root cap (ring 0)
  const rootCenterIdx = pos.length / 3;
  curve.getPoint(0, p);
  curve.getTangent(0, tan).normalize();
  pos.push(p.x, p.y, p.z);
  nor.push(-tan.x, -tan.y, -tan.z);
  uv.push(0.5, 0);
  tanAttr.push(tan.x, tan.y, tan.z);
  hairAttr.push(0, -0.5, layerAo * 0.8);
  for (let j = 0; j < cols - 1; j++) {
    idx.push(rootCenterIdx, j, j + 1);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aTangent", new THREE.Float32BufferAttribute(tanAttr, 3));
  g.setAttribute("aHairAttr", new THREE.Float32BufferAttribute(hairAttr, 3));
  g.setIndex(idx);
  return g;
}

/** Enriches a base scalp shell geometry with spherical meridian `aTangent` and `aHairAttr` for AnimeHair3D shader. */
function attachAnimeScalpAttributes(
  geo: THREE.BufferGeometry,
  layerAo = 0.72,
  limFn?: (phi: number) => number
): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  const tanArr = new Float32Array(pos.count * 3);
  const attrArr = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const t = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = Math.max(1e-4, v.length());
    const theta = Math.acos(THREE.MathUtils.clamp(v.y / r, -1, 1));
    const phi = Math.atan2(v.x, v.z);
    // Meridian downward flow from crown whorl toward hairline
    t.set(Math.cos(theta) * Math.sin(phi), -Math.sin(theta), Math.cos(theta) * Math.cos(phi)).normalize();
    tanArr[i * 3] = t.x;
    tanArr[i * 3 + 1] = t.y;
    tanArr[i * 3 + 2] = t.z;
    const maxTh = limFn ? Math.max(0.25, limFn(phi)) : NAPE_THETA;
    attrArr[i * 3] = THREE.MathUtils.clamp(theta / maxTh, 0, 1);
    attrArr[i * 3 + 1] = -0.18;
    attrArr[i * 3 + 2] = layerAo;
  }
  geo.setAttribute("aTangent", new THREE.BufferAttribute(tanArr, 3));
  geo.setAttribute("aHairAttr", new THREE.BufferAttribute(attrArr, 3));
  return geo;
}

/** Helper: adds a volumetric 5-point 3D anime lock + vertex-tapered `#1A110E` inverted-hull ink mesh! */
function addAnimeLock3D(
  parent: THREE.Group,
  worldPts: THREE.Vector3[],
  wRoot: number,
  wMid: number,
  hairMat: THREE.Material,
  inkBackMat: THREE.Material,
  opts: {
    thickRatio?: number;
    roll?: number;
    layerAo?: number;
    pivot?: THREE.Vector3;
    inkWidth?: number;
    castShadow?: boolean;
    segL?: number;
  } = {}
): THREE.Mesh {
  const pivot = opts.pivot ?? new THREE.Vector3();
  const localPts = worldPts.map((pt) => pt.clone().sub(pivot));
  const geo = buildAnimeLock3DGeo(localPts, wRoot, wMid, {
    thickRatio: opts.thickRatio ?? 0.62,
    roll: opts.roll ?? 0,
    segL: opts.segL ?? 18,
    layerAo: opts.layerAo ?? 1.0,
    pivotOffset: pivot,
    inkExpand: 0,
  });
  const mesh = new THREE.Mesh(geo, hairMat);
  mesh.castShadow = opts.castShadow !== false;
  mesh.receiveShadow = true;
  mesh.userData.animeHairLock3D = true;
  mesh.userData.sculptedHairLock = true;
  parent.add(mesh);

  const inkW = opts.inkWidth ?? 0.0115;
  if (inkW > 0) {
    const inkGeo = buildAnimeLock3DGeo(localPts, wRoot, wMid, {
      thickRatio: opts.thickRatio ?? 0.62,
      roll: opts.roll ?? 0,
      segL: Math.max(12, (opts.segL ?? 18) - 2),
      layerAo: opts.layerAo ?? 1.0,
      pivotOffset: pivot,
      inkExpand: inkW,
    });
    const hull = new THREE.Mesh(inkGeo, inkBackMat);
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.userData.animeHairInk = true;
    parent.add(hull);
  }
  return mesh;
}

/**
 * Builds one of the 4 true volumetric 3D anime hairstyles:
 *  - `anime3d_shonen`  : Swept layered S-curved 3D bangs casting forehead shadows + dynamic crown/nape spikes + bouncing ahoge
 *  - `anime3d_rugged`  : Medium wind-swept tousled 3D locks with cheek-framing strands & textured layered volume
 *  - `anime3d_sidepart`: Clean 7:3 parted 3D swooping front lock + sleek tapered sides & back
 *  - `anime3d_long`    : Parted 3D bangs + multi-layered flowing 3D back locks (+ optional twin_braids / ponytail)
 */
export function makeAnime3DHair(spec: SculptedHairSpec, light: V3, motion?: HairMotionInput): THREE.Object3D {
  if(isSikapHair(spec.preset))return makeSikapHair({...spec,preset:spec.preset},motion);
  const key = JSON.stringify(["anime3d", spec, light]);
  const cached = hairCache.get(key);
  if (cached) {
    const cloned = cached.clone(true);
    if (motion) applyProceduralHairSway(cloned, motion);
    return cloned;
  }

  const g = new THREE.Group();
  g.name = `anime3d_hair_${spec.preset}`;
  g.userData.sculptedHair = true;
  g.userData.animeHair3D = true;
  g.userData.hairPreset = spec.preset;
  g.userData.skullGapMm = 0;
  g.userData.hairRoughness = 0.88;

  const isShortTaper =
    spec.preset === "anime3d_buzz_cut" ||
    spec.preset === "anime3d_crew_cut" ||
    spec.preset === "anime3d_french_crop" ||
    spec.preset === "anime3d_caesar_cut" ||
    spec.preset === "anime3d_ivy_league" ||
    spec.preset === "anime3d_high_and_tight" ||
    spec.preset === "anime3d_undercut_slick" ||
    spec.preset === "anime3d_curly_taper";

  const hairMat = createAnimeHair3DMaterial({
    color: spec.color,
    light,
    highlightColor: spec.tint,
    rimColor: spec.rimColor ?? "#FFD08A",
    rimStrength: spec.rimStrength ?? 0.38,
    angelRingStrength: spec.angelRingStrength ?? 1.0,
    microGrain: spec.preset === "anime3d_buzz_cut" ? 0.85 : 0,
  });

  // Dedicated micro-grain tapered scalp material for buzz/fade/military cuts!
  const scalpMat = isShortTaper
    ? createAnimeHair3DMaterial({
        color: spec.color,
        light,
        highlightColor: spec.tint,
        rimColor: spec.rimColor ?? "#FFD08A",
        rimStrength: (spec.rimStrength ?? 0.38) * 0.82,
        angelRingStrength: spec.preset === "anime3d_buzz_cut" ? 0.65 : 0.45,
        microGrain:
          spec.preset === "anime3d_buzz_cut"
            ? 0.95
            : spec.preset === "anime3d_high_and_tight"
              ? 0.92
              : 0.68,
        fadeStart:
          spec.preset === "anime3d_high_and_tight"
            ? 0.52
            : spec.preset === "anime3d_buzz_cut"
              ? 0.78
              : 0.72,
      })
    : hairMat;

  const inkBack = inkMat(ANIME_HAIR_INK, THREE.BackSide);

  const vol =
    spec.preset === "anime3d_buzz_cut"
      ? 0.011
      : spec.preset === "anime3d_high_and_tight"
        ? 0.012
        : Math.min(0.028, Math.max(0.010, spec.volume ?? 0.020));
  const swayAmp = spec.swayAmp ?? 1.0;

  // Layer 1: Seamless Base Scalp Volume hugging skull (0 mm gap, continuous side/ear wrap -> ZERO bald gaps at ±55°!)
  // Forehead sits higher on bangs cuts so zero straight dark "headband" line shows behind V-gaps; sides wrap deep past ears!
  const lim = (phi: number): number => {
    const a = Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi)));
    const sideRamp = THREE.MathUtils.smoothstep(a, 0.78, 1.48);
    const backRamp = THREE.MathUtils.smoothstep(a, 1.35, 2.25);
    let front = 0.78;
    let sideLow = 1.88;
    let backLow = NAPE_THETA;
    if (spec.preset === "anime3d_shonen") {
      front = 0.77 + 0.03 * Math.cos(phi * 2.5 - 0.3);
      sideLow = 1.92;
    } else if (spec.preset === "anime3d_rugged") {
      front = 0.79 + 0.04 * Math.cos(phi * 2.0 + 0.4);
      sideLow = 2.08;
    } else if (spec.preset === "anime3d_sidepart" || spec.preset === "anime3d_ivy_league") {
      const partNotch = -0.07 * Math.exp(-Math.pow((phi - 0.48) / 0.17, 2));
      front = 0.78 + partNotch;
      sideLow = spec.preset === "anime3d_ivy_league" ? 1.66 : 1.82;
    } else if (spec.preset === "anime3d_buzz_cut") {
      // Crisp uniform masculine buzz hairline with tidy temple corner
      const templeDip = 0.09 * Math.exp(-Math.pow((a - 1.18) / 0.24, 2));
      front = 0.87 - 0.025 * Math.cos(phi * 2.0) + templeDip;
      sideLow = 1.66;
      backLow = 2.48;
    } else if (spec.preset === "anime3d_crew_cut" || spec.preset === "anime3d_french_crop" || spec.preset === "anime3d_caesar_cut") {
      front = 0.80;
      sideLow = 1.64;
      backLow = 2.48;
    } else if (spec.preset === "anime3d_high_and_tight") {
      // High military skin-fade undercut: tight crisp upper-side fade band + clean high nape
      front = 0.76;
      sideLow = 1.24;
      backLow = 1.86;
    } else if (spec.preset === "anime3d_undercut_slick") {
      front = 0.78;
      sideLow = 1.48;
      backLow = 2.18;
    } else if (spec.preset === "anime3d_curly_taper") {
      front = 0.80;
      sideLow = 1.62;
      backLow = 2.42;
    } else if (spec.preset === "anime3d_curtain_wolf") {
      const centerPart = -0.06 * Math.exp(-Math.pow(phi / 0.16, 2));
      front = 0.78 + centerPart;
      sideLow = 2.02;
    } else if (
      spec.preset === "anime3d_long" ||
      spec.preset === "anime3d_female_bob" ||
      spec.preset === "anime3d_female_ponytail" ||
      spec.preset === "anime3d_female_twin_braids" ||
      spec.preset === "anime3d_female_long_straight" ||
      spec.preset === "anime3d_female_wavy_shoulder" ||
      spec.preset === "anime3d_female_messy_bun" ||
      spec.preset === "anime3d_female_pixie" ||
      spec.preset === "anime3d_female_half_up" ||
      spec.preset === "anime3d_female_low_bun_lola" ||
      spec.preset === "anime3d_female_curly_voluminous"
    ) {
      const centerPart = -0.05 * Math.exp(-Math.pow(phi / 0.15, 2));
      front = 0.80 + centerPart;
      sideLow =
        spec.preset === "anime3d_female_pixie"
          ? 1.76
          : spec.preset === "anime3d_female_ponytail" || spec.preset === "anime3d_female_messy_bun" || spec.preset === "anime3d_female_low_bun_lola"
            ? 1.94
            : 2.06;
    }
    const mid = THREE.MathUtils.lerp(front, sideLow, sideRamp);
    return THREE.MathUtils.lerp(mid, backLow, backRamp);
  };

  if (spec.preset !== "anime3d_balding_lolo") {
    const scalpGeo = attachAnimeScalpAttributes(capGeo(SNUG_R, SNUG_RY, lim, { seg: 96, rows: 24, vol }), isShortTaper ? 0.88 : 0.76, lim);
    const scalpMesh = new THREE.Mesh(scalpGeo, scalpMat);
    // Inner scalp shell does NOT cast shadow onto skin 2 mm below it (prevents grazing-angle cheek acne; Layer 2/3 locks cast crisp forehead shadows!)
    scalpMesh.castShadow = false;
    scalpMesh.receiveShadow = true;
    scalpMesh.userData.animeHairScalp = true;
    const scalpHull = new THREE.Mesh(
      capGeo(SNUG_R, SNUG_RY, lim, {
        seg: 96,
        rows: 22,
        vol,
        extra: spec.preset === "anime3d_buzz_cut" || spec.preset === "anime3d_high_and_tight" ? 0.009 : 0.013,
        more: 0.007,
        low: [1.05, 1.35, 0.004],
      }),
      inkBack
    );
    scalpHull.castShadow = false;
    g.add(scalpMesh, scalpHull);
  }

  // ---------- PRESET 1: anime3d_shonen (Swept 3D bangs + forehead shadow + crown/nape spikes + ahoge) ----------
  if (spec.preset === "anime3d_shonen") {
    const whorl = skullPt(0.22, -0.18, 0.022);

    // Layer 2: Primary Silhouette Locks radiating cleanly from Crown Whorl (full overlapping 3D volume around temples, sides & nape!)
    const crownSilhouette: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number; th?: number }> = [
      // Left & right plush layered crown clumps curving over skull
      { pts: [whorl, skullPt(0.36, -0.58, 0.070), skullPt(0.60, -0.96, 0.088), skullPt(0.92, -1.24, 0.056)], w0: 0.098, wM: 0.118, roll: -0.18 },
      { pts: [whorl, skullPt(0.30, 0.28, 0.074), skullPt(0.54, 0.74, 0.094), skullPt(0.86, 1.12, 0.062)], w0: 0.100, wM: 0.120, roll: 0.18 },
      // Plush overlapping temple-to-ear side locks (eliminates 3/4 side gaps completely!)
      { pts: [whorl, skullPt(0.54, -1.16, 0.066), skullPt(1.04, -1.36, 0.072), skullPt(1.56, -1.46, 0.036)], w0: 0.096, wM: 0.114, roll: -0.20 },
      { pts: [whorl, skullPt(0.52, 1.10, 0.066), skullPt(1.02, 1.34, 0.072), skullPt(1.54, 1.44, 0.036)], w0: 0.096, wM: 0.114, roll: 0.20 },
      { pts: [whorl, skullPt(0.64, -1.52, 0.064), skullPt(1.24, -1.68, 0.074), skullPt(1.86, -1.72, 0.044)], w0: 0.096, wM: 0.116, roll: -0.16 },
      { pts: [whorl, skullPt(0.62, 1.48, 0.064), skullPt(1.22, 1.66, 0.074), skullPt(1.84, 1.70, 0.044)], w0: 0.096, wM: 0.116, roll: 0.16 },
      // Mid-back volumetric sweeping clumps
      { pts: [whorl, skullPt(0.68, -1.92, 0.066), skullPt(1.32, -2.06, 0.082), skullPt(1.98, -2.10, 0.058)], w0: 0.094, wM: 0.112, roll: -0.14 },
      { pts: [whorl, skullPt(0.66, 1.88, 0.066), skullPt(1.30, 2.04, 0.082), skullPt(1.96, 2.08, 0.058)], w0: 0.094, wM: 0.112, roll: 0.14 },
      { pts: [whorl, skullPt(0.74, -2.46, 0.072), skullPt(1.44, -2.58, 0.090), skullPt(2.14, -2.62, 0.082)], w0: 0.092, wM: 0.112, roll: -0.08 },
      { pts: [whorl, skullPt(0.74, 2.44, 0.072), skullPt(1.44, 2.56, 0.090), skullPt(2.14, 2.60, 0.082)], w0: 0.092, wM: 0.112, roll: 0.08 },
      { pts: [whorl, skullPt(0.84, Math.PI, 0.076), skullPt(1.62, Math.PI, 0.096), skullPt(2.36, Math.PI, 0.092)], w0: 0.096, wM: 0.116, roll: 0.0 },
      // Dynamic anime nape spikes flaring crisply outward at collar line!
      { pts: [skullPt(1.72, -2.18, 0.025), skullPt(2.14, -2.24, 0.082), skullPt(2.44, -2.12, 0.146)], w0: 0.070, wM: 0.082, roll: -0.20, th: 0.68 },
      { pts: [skullPt(1.72, 2.18, 0.025), skullPt(2.14, 2.24, 0.082), skullPt(2.44, 2.12, 0.146)], w0: 0.070, wM: 0.082, roll: 0.20, th: 0.68 },
      { pts: [skullPt(1.94, Math.PI - 0.34, 0.024), skullPt(2.38, Math.PI - 0.38, 0.086), skullPt(2.68, Math.PI - 0.32, 0.150)], w0: 0.072, wM: 0.084, roll: 0.08, th: 0.68 },
      { pts: [skullPt(1.94, Math.PI + 0.34, 0.024), skullPt(2.38, Math.PI + 0.38, 0.086), skullPt(2.68, Math.PI + 0.32, 0.150)], w0: 0.072, wM: 0.084, roll: -0.08, th: 0.68 },
    ];
    for (const c of crownSilhouette) {
      addAnimeLock3D(g, c.pts, c.w0, c.wM, hairMat, inkBack, {
        thickRatio: c.th ?? 0.64,
        roll: c.roll,
        layerAo: 0.88,
        inkWidth: 0.012,
      });
    }

    // Layer 3A: Foreground S-Curved 3D Bangs curving FORWARD off forehead with clean V-gaps -> CASTS REAL FOREHEAD SHADOWS!
    const bangPivot = skullPt(0.32, -0.08, 0.032);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 101, 0.52 * swayAmp, 1);
    const shonenBangs: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number }> = [
      // Hero central M-bang sweeping slightly right with crisp V-gap over left/right brows
      {
        pts: [
          whorl,
          skullPt(0.56, -0.06, 0.078),
          skullPt(0.94, 0.04, 0.094),
          skullPt(1.24, 0.12, 0.068),
        ],
        w0: 0.064,
        wM: 0.084,
        roll: 0.06,
      },
      // Left-of-center S-curved bang arching cleanly out over brow
      {
        pts: [
          whorl,
          skullPt(0.58, -0.34, 0.072),
          skullPt(0.96, -0.44, 0.088),
          skullPt(1.22, -0.38, 0.060),
        ],
        w0: 0.060,
        wM: 0.078,
        roll: -0.14,
      },
      // Right-of-center S-curved sweeping bang
      {
        pts: [
          whorl,
          skullPt(0.56, 0.28, 0.076),
          skullPt(0.94, 0.46, 0.090),
          skullPt(1.20, 0.56, 0.058),
        ],
        w0: 0.062,
        wM: 0.082,
        roll: 0.16,
      },
      // Outer-left temple brow clump framing V-gap
      {
        pts: [
          skullPt(0.34, -0.52, 0.036),
          skullPt(0.72, -0.74, 0.068),
          skullPt(1.06, -0.86, 0.076),
          skullPt(1.30, -0.78, 0.048),
        ],
        w0: 0.058,
        wM: 0.076,
        roll: -0.22,
      },
      // Outer-right temple brow clump framing V-gap
      {
        pts: [
          skullPt(0.34, 0.44, 0.036),
          skullPt(0.72, 0.72, 0.068),
          skullPt(1.06, 0.88, 0.076),
          skullPt(1.30, 0.80, 0.048),
        ],
        w0: 0.058,
        wM: 0.076,
        roll: 0.22,
      },
      // Upper offset foreground flyaway bang (adds crisp secondary 3D Z-layer!)
      {
        pts: [
          skullPt(0.28, -0.14, 0.048),
          skullPt(0.62, 0.14, 0.104),
          skullPt(0.98, 0.30, 0.112),
          skullPt(1.16, 0.38, 0.086),
        ],
        w0: 0.044,
        wM: 0.058,
        roll: 0.12,
      },
      // Secondary slender left foreground flyaway strand
      {
        pts: [
          skullPt(0.30, -0.24, 0.044),
          skullPt(0.68, -0.56, 0.096),
          skullPt(1.02, -0.64, 0.098),
          skullPt(1.18, -0.56, 0.072),
        ],
        w0: 0.040,
        wM: 0.052,
        roll: -0.16,
      },
    ];
    for (const b of shonenBangs) {
      addAnimeLock3D(bangGrp, b.pts, b.w0, b.wM, hairMat, inkBack, {
        thickRatio: 0.62,
        roll: b.roll,
        layerAo: 1.0,
        pivot: bangPivot,
        inkWidth: 0.011,
        castShadow: true,
      });
    }

    // Layer 3B: Tapered Cheek-Framing Temple Locks (deterministic sway!)
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.78, sg * 1.18, 0.026);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 111 : 117, 0.64 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [
          skullPt(0.74, sg * 1.16, 0.026),
          skullPt(1.12, sg * 1.24, 0.056),
          skullPt(1.48, sg * 1.18, 0.052),
          skullPt(1.74, sg * 1.02, 0.028),
        ],
        0.054,
        0.068,
        hairMat,
        inkBack,
        { thickRatio: 0.60, roll: sg * 0.18, layerAo: 0.96, pivot: pCheek, inkWidth: 0.0105 }
      );
    }

    // Layer 3C: Iconic Bouncing 3D Ahoge springing from Crown Whorl!
    const ahogePivot = skullPt(0.18, -0.10, 0.042);
    const ahogeGrp = makeSwayPivot(g, "ahoge", ahogePivot, 131, 1.15 * swayAmp, 1);
    addAnimeLock3D(
      ahogeGrp,
      [
        ahogePivot,
        ahogePivot.clone().add(new THREE.Vector3(0.03, 0.14, 0.02)),
        ahogePivot.clone().add(new THREE.Vector3(0.14, 0.25, 0.04)),
        ahogePivot.clone().add(new THREE.Vector3(0.25, 0.20, 0.05)),
      ],
      0.036,
      0.044,
      hairMat,
      inkBack,
      { thickRatio: 0.66, roll: 0.12, layerAo: 1.0, pivot: ahogePivot, inkWidth: 0.010, segL: 16 }
    );
  }

  // ---------- PRESET 2: anime3d_rugged (Wind-swept medium tousled 3D locks + cheek strands — Mang Ben / Tatay) ----------
  else if (spec.preset === "anime3d_rugged") {
    const whorl = skullPt(0.26, 0.24, 0.022);

    // Layer 2: Medium wind-swept tousled 3D clumps with overlapping Z-depth & lush side/ear coverage
    const ruggedCrown: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number; th?: number }> = [
      // Asymmetric wind-swept crown wave flowing right -> left
      { pts: [whorl, skullPt(0.38, -0.18, 0.080), skullPt(0.60, -0.78, 0.096), skullPt(0.96, -1.18, 0.064)], w0: 0.102, wM: 0.124, roll: -0.16 },
      { pts: [whorl, skullPt(0.44, 0.68, 0.074), skullPt(0.80, 1.10, 0.088), skullPt(1.28, 1.34, 0.052)], w0: 0.098, wM: 0.118, roll: 0.20 },
      // Plush overlapping temple-to-ear side locks (zero 3/4 bald gaps!)
      { pts: [whorl, skullPt(0.56, -0.98, 0.074), skullPt(1.10, -1.32, 0.088), skullPt(1.68, -1.44, 0.056)], w0: 0.100, wM: 0.120, roll: -0.22 },
      { pts: [whorl, skullPt(0.60, -1.44, 0.070), skullPt(1.24, -1.66, 0.084), skullPt(1.92, -1.72, 0.062)], w0: 0.100, wM: 0.120, roll: -0.18 },
      { pts: [whorl, skullPt(0.60, 1.38, 0.070), skullPt(1.20, 1.62, 0.084), skullPt(1.80, 1.72, 0.058)], w0: 0.098, wM: 0.116, roll: 0.18 },
      // Shaggy medium back locks sweeping past nape
      { pts: [whorl, skullPt(0.72, -1.86, 0.074), skullPt(1.40, -2.02, 0.094), skullPt(2.08, -2.06, 0.086)], w0: 0.098, wM: 0.118, roll: -0.15 },
      { pts: [whorl, skullPt(0.72, 1.88, 0.074), skullPt(1.40, 2.06, 0.094), skullPt(2.08, 2.12, 0.086)], w0: 0.098, wM: 0.118, roll: 0.15 },
      { pts: [whorl, skullPt(0.80, -2.42, 0.078), skullPt(1.52, -2.54, 0.100), skullPt(2.26, -2.58, 0.102)], w0: 0.096, wM: 0.118, roll: -0.10 },
      { pts: [whorl, skullPt(0.80, 2.48, 0.078), skullPt(1.52, 2.60, 0.100), skullPt(2.26, 2.64, 0.102)], w0: 0.096, wM: 0.118, roll: 0.10 },
      { pts: [whorl, skullPt(0.88, Math.PI, 0.082), skullPt(1.66, Math.PI - 0.08, 0.104), skullPt(2.44, Math.PI - 0.16, 0.110)], w0: 0.098, wM: 0.120, roll: 0.0 },
      // Elevated wind-tousled upper crown sweep (gives unmistakable rugged silhouette!)
      { pts: [skullPt(0.28, 0.34, 0.044), skullPt(0.24, -0.22, 0.114), skullPt(0.44, -0.78, 0.124), skullPt(0.68, -1.10, 0.102)], w0: 0.072, wM: 0.090, roll: -0.12, th: 0.66 },
      { pts: [skullPt(0.32, 0.18, 0.042), skullPt(0.34, 0.64, 0.104), skullPt(0.62, 1.06, 0.114), skullPt(0.92, 1.32, 0.090)], w0: 0.070, wM: 0.086, roll: 0.16, th: 0.66 },
    ];
    for (const c of ruggedCrown) {
      addAnimeLock3D(g, c.pts, c.w0, c.wM, hairMat, inkBack, {
        thickRatio: c.th ?? 0.64,
        roll: c.roll,
        layerAo: 0.88,
        inkWidth: 0.012,
      });
    }

    // Layer 2B: Wind-swept shaggy collar tail locks (backTail sway pivot!)
    const tailPivot = skullPt(2.02, Math.PI, 0.042);
    const tailGrp = makeSwayPivot(g, "backTail", tailPivot, 209, 0.85 * swayAmp, -1);
    for (const [phi, flare] of [[-2.08, 0.155], [-2.55, 0.168], [Math.PI, 0.172], [2.52, 0.165], [2.04, 0.152]] as const) {
      addAnimeLock3D(
        tailGrp,
        [
          skullPt(1.88, phi, 0.032),
          skullPt(2.34, phi - 0.10, flare * 0.72),
          skullPt(2.72, phi - 0.22, flare),
        ],
        0.066,
        0.080,
        hairMat,
        inkBack,
        { thickRatio: 0.66, roll: phi < 0 ? -0.14 : 0.14, layerAo: 0.86, pivot: tailPivot, inkWidth: 0.0115 }
      );
    }

    // Layer 3A: Asymmetric Tousled S-Curved 3D Bangs casting strong forehead shadows!
    const bangPivot = skullPt(0.32, 0.18, 0.034);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 211, 0.58 * swayAmp, -1);
    const ruggedBangs: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number }> = [
      // Hero sweeping parted lock crossing center forehead to left brow
      {
        pts: [
          whorl,
          skullPt(0.56, 0.10, 0.086),
          skullPt(0.96, -0.18, 0.102),
          skullPt(1.30, -0.34, 0.072),
        ],
        w0: 0.068,
        wM: 0.088,
        roll: -0.12,
      },
      // Dramatic longer stray center-right brow lock (iconic rugged action lead look!)
      {
        pts: [
          whorl,
          skullPt(0.58, 0.34, 0.082),
          skullPt(1.00, 0.22, 0.098),
          skullPt(1.36, 0.14, 0.074),
        ],
        w0: 0.052,
        wM: 0.068,
        roll: 0.08,
      },
      // Swept left-temple rugged clump
      {
        pts: [
          skullPt(0.34, -0.22, 0.044),
          skullPt(0.72, -0.58, 0.082),
          skullPt(1.08, -0.78, 0.088),
          skullPt(1.38, -0.68, 0.058),
        ],
        w0: 0.062,
        wM: 0.080,
        roll: -0.20,
      },
      // Swept right-brow rugged clump
      {
        pts: [
          whorl,
          skullPt(0.62, 0.62, 0.076),
          skullPt(1.02, 0.78, 0.086),
          skullPt(1.32, 0.68, 0.056),
        ],
        w0: 0.062,
        wM: 0.080,
        roll: 0.18,
      },
      // Layered wind-lifted outer brow flyaway
      {
        pts: [
          skullPt(0.30, 0.16, 0.052),
          skullPt(0.64, -0.28, 0.114),
          skullPt(0.98, -0.52, 0.120),
          skullPt(1.20, -0.62, 0.088),
        ],
        w0: 0.044,
        wM: 0.058,
        roll: -0.16,
      },
      // Fine right-side wispy foreground strand
      {
        pts: [
          skullPt(0.34, 0.42, 0.048),
          skullPt(0.74, 0.56, 0.098),
          skullPt(1.12, 0.48, 0.102),
          skullPt(1.30, 0.42, 0.072),
        ],
        w0: 0.038,
        wM: 0.050,
        roll: 0.14,
      },
    ];
    for (const b of ruggedBangs) {
      addAnimeLock3D(bangGrp, b.pts, b.w0, b.wM, hairMat, inkBack, {
        thickRatio: 0.62,
        roll: b.roll,
        layerAo: 1.0,
        pivot: bangPivot,
        inkWidth: 0.011,
        castShadow: true,
      });
    }

    // Layer 3B: Dual Staggered Cheek-Framing Tousled Strands (both sides, deterministic sway!)
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.76, sg * 1.16, 0.028);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 223 : 229, 0.76 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [
          skullPt(0.74, sg * 1.14, 0.028),
          skullPt(1.14, sg * 1.26, 0.068),
          skullPt(1.56, sg * 1.22, 0.072),
          skullPt(1.94, sg * 1.02, 0.044),
        ],
        0.058,
        0.072,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: sg * 0.18, layerAo: 0.98, pivot: pCheek, inkWidth: 0.0105 }
      );
      addAnimeLock3D(
        cGrp,
        [
          skullPt(0.84, sg * 1.38, 0.026),
          skullPt(1.28, sg * 1.48, 0.066),
          skullPt(1.74, sg * 1.42, 0.068),
          skullPt(2.12, sg * 1.26, 0.042),
        ],
        0.054,
        0.068,
        hairMat,
        inkBack,
        { thickRatio: 0.60, roll: sg * -0.10, layerAo: 0.92, pivot: pCheek, inkWidth: 0.0105 }
      );
    }
  }

  // ---------- PRESET 3: anime3d_sidepart (Clean 7:3 parted 3D swooping front lock + sleek tapered sides & back) ----------
  else if (spec.preset === "anime3d_sidepart") {
    const partOrigin = skullPt(0.32, 0.50, 0.020);

    // Layer 2: Sleek sculpted 3D crown & tapered sides/back
    const sidepartBody: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number }> = [
      { pts: [partOrigin, skullPt(0.42, -0.04, 0.064), skullPt(0.68, -0.68, 0.066), skullPt(1.06, -1.16, 0.036)], w0: 0.078, wM: 0.094, roll: -0.10 },
      { pts: [partOrigin, skullPt(0.48, -0.66, 0.058), skullPt(0.92, -1.24, 0.058), skullPt(1.42, -1.44, 0.028)], w0: 0.074, wM: 0.088, roll: -0.16 },
      { pts: [partOrigin, skullPt(0.56, 0.94, 0.050), skullPt(1.00, 1.26, 0.048), skullPt(1.44, 1.40, 0.024)], w0: 0.068, wM: 0.080, roll: 0.16 },
      { pts: [skullPt(0.34, 0.24, 0.022), skullPt(0.84, -1.86, 0.056), skullPt(1.52, -2.04, 0.054), skullPt(2.24, -2.10, 0.026)], w0: 0.080, wM: 0.092, roll: -0.08 },
      { pts: [skullPt(0.34, 0.44, 0.022), skullPt(0.84, 1.84, 0.056), skullPt(1.52, 2.02, 0.054), skullPt(2.24, 2.08, 0.026)], w0: 0.080, wM: 0.092, roll: 0.08 },
      { pts: [skullPt(0.30, 0.34, 0.024), skullPt(0.92, -2.56, 0.058), skullPt(1.66, -2.68, 0.056), skullPt(2.42, -2.72, 0.028)], w0: 0.084, wM: 0.098, roll: -0.04 },
      { pts: [skullPt(0.30, 0.38, 0.024), skullPt(0.92, 2.54, 0.058), skullPt(1.66, 2.66, 0.056), skullPt(2.42, 2.70, 0.028)], w0: 0.084, wM: 0.098, roll: 0.04 },
      { pts: [skullPt(0.30, 0.36, 0.024), skullPt(0.96, Math.PI, 0.060), skullPt(1.74, Math.PI, 0.058), skullPt(2.50, Math.PI, 0.030)], w0: 0.086, wM: 0.100, roll: 0.0 },
    ];
    for (const c of sidepartBody) {
      addAnimeLock3D(g, c.pts, c.w0, c.wM, hairMat, inkBack, {
        thickRatio: 0.56,
        roll: c.roll,
        layerAo: 0.88,
        inkWidth: 0.011,
      });
    }

    // Layer 3A: Iconic 7:3 Lifted Swooping 3D Forelock casting clean forehead shadow!
    const bangPivot = skullPt(0.34, 0.48, 0.028);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 307, 0.44 * swayAmp, -1);
    const sidepartBangs: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number }> = [
      {
        pts: [
          partOrigin,
          skullPt(0.54, 0.16, 0.084),
          skullPt(0.86, -0.26, 0.086),
          skullPt(1.16, -0.66, 0.050),
        ],
        w0: 0.072,
        wM: 0.094,
        roll: -0.10,
      },
      {
        pts: [
          skullPt(0.38, 0.48, 0.032),
          skullPt(0.68, 0.10, 0.088),
          skullPt(1.00, -0.22, 0.084),
          skullPt(1.24, -0.46, 0.054),
        ],
        w0: 0.060,
        wM: 0.078,
        roll: -0.14,
      },
      {
        pts: [
          skullPt(0.26, 0.46, 0.036),
          skullPt(0.46, -0.02, 0.096),
          skullPt(0.76, -0.52, 0.090),
          skullPt(1.08, -0.90, 0.048),
        ],
        w0: 0.058,
        wM: 0.074,
        roll: -0.08,
      },
      // Neat short-side sweep right of the 7:3 part
      {
        pts: [
          skullPt(0.38, 0.56, 0.024),
          skullPt(0.72, 0.84, 0.058),
          skullPt(1.06, 1.04, 0.054),
          skullPt(1.28, 0.98, 0.034),
        ],
        w0: 0.058,
        wM: 0.072,
        roll: 0.16,
      },
      {
        pts: [
          skullPt(0.46, 0.62, 0.022),
          skullPt(0.84, 0.98, 0.052),
          skullPt(1.18, 1.18, 0.044),
        ],
        w0: 0.050,
        wM: 0.062,
        roll: 0.18,
      },
    ];
    for (const b of sidepartBangs) {
      addAnimeLock3D(bangGrp, b.pts, b.w0, b.wM, hairMat, inkBack, {
        thickRatio: 0.58,
        roll: b.roll,
        layerAo: 1.0,
        pivot: bangPivot,
        inkWidth: 0.0105,
        castShadow: true,
      });
    }

    // Tidy tapered temple sideburns
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.86, sg * 1.26, 0.018);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 313 : 317, 0.36 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [
          skullPt(0.84, sg * 1.24, 0.018),
          skullPt(1.16, sg * 1.30, 0.038),
          skullPt(1.48, sg * 1.22, 0.022),
        ],
        0.048,
        0.056,
        hairMat,
        inkBack,
        { thickRatio: 0.52, roll: sg * 0.14, layerAo: 0.94, pivot: pCheek, inkWidth: 0.0095 }
      );
    }
  }

  // ---------- PRESET 4: anime3d_long (Parted 3D bangs + multi-layered flowing 3D back locks / braids / ponytail) ----------
  else if (spec.preset === "anime3d_long") {
    const partTop = skullPt(0.18, 0.0, 0.024);
    const variant = spec.longVariant ?? "flowing";

    // Layer 2A: Smooth crown drape locks framing the head cleanly
    for (const sg of [-1, 1] as const) {
      addAnimeLock3D(
        g,
        [partTop, skullPt(0.56, sg * 0.96, 0.058), skullPt(1.12, sg * 1.34, 0.068), skullPt(1.66, sg * 1.48, 0.052)],
        0.078,
        0.096,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.16, layerAo: 0.90, inkWidth: 0.0115 }
      );
      addAnimeLock3D(
        g,
        [partTop, skullPt(0.68, sg * 1.62, 0.062), skullPt(1.30, sg * 1.88, 0.074), skullPt(1.94, sg * 1.98, 0.064)],
        0.082,
        0.098,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.12, layerAo: 0.88, inkWidth: 0.0115 }
      );
    }

    // Layer 2B: Long Flowing 3D Back Locks (or Twin Braids / High Ponytail) on deterministic `backTail` sway pivot!
    const tieMat = paintMat({
      color: spec.tieColor ?? "#D94A4A",
      shade: [0.72, 0.58, 0.62],
      bright: 0.06,
      rim: 0.10,
      sheen: 0,
      roughness: 0.86,
      paint: 0.75,
      light,
    });

    if (variant === "ponytail") {
      const ponyAnchor = skullPt(1.16, Math.PI, 0.048);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.018, 10, 18), tieMat);
      tie.position.copy(ponyAnchor);
      tie.rotation.set(0.35, 0, 0);
      g.add(tie);

      const ponyGrp = makeSwayPivot(g, "backTail", ponyAnchor, 409, 1.05 * swayAmp, 1);
      for (const [dx, dz, len, w] of [[-0.08, -0.02, 0.86, 0.082], [0.0, 0.02, 0.96, 0.096], [0.08, -0.02, 0.86, 0.082], [-0.04, -0.07, 0.78, 0.076], [0.04, -0.07, 0.78, 0.076]] as const) {
        addAnimeLock3D(
          ponyGrp,
          [
            ponyAnchor,
            ponyAnchor.clone().add(new THREE.Vector3(dx * 0.8, 0.08, -0.14 + dz)),
            ponyAnchor.clone().add(new THREE.Vector3(dx * 1.6, -len * 0.45, -0.26 + dz)),
            ponyAnchor.clone().add(new THREE.Vector3(dx * 2.1, -len, -0.18 + dz)),
          ],
          w * 0.72,
          w,
          hairMat,
          inkBack,
          { thickRatio: 0.64, roll: dx * 2.0, layerAo: 0.94, pivot: ponyAnchor, inkWidth: 0.0115 }
        );
      }
    } else if (variant === "twin_braids") {
      for (const sg of [-1, 1] as const) {
        const anchor = skullPt(1.66, sg * 1.88, 0.022);
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.015, 8, 16), tieMat);
        tie.position.copy(anchor);
        tie.rotation.set(Math.PI / 2, sg * 0.25, 0);
        g.add(tie);
        const bGrp = makeSwayPivot(g, sg < 0 ? "pigtailR" : "pigtailL", anchor, sg < 0 ? 419 : 421, 1.0 * swayAmp, sg);
        for (let st = 0; st < 2; st++) {
          const pts: THREE.Vector3[] = [];
          for (let k = 0; k <= 6; k++) {
            const f = k / 6;
            const ph = f * Math.PI * 3.4 + st * Math.PI;
            pts.push(new THREE.Vector3(
              anchor.x + sg * (0.04 + f * 0.08) + Math.sin(ph) * 0.026 * (1 - f * 0.35),
              anchor.y - 0.02 - f * 0.62,
              anchor.z - 0.02 + Math.cos(ph) * 0.022
            ));
          }
          addAnimeLock3D(bGrp, pts, 0.056, 0.068, hairMat, inkBack, {
            thickRatio: 0.68,
            roll: (st ? 1 : -1) * 0.35,
            layerAo: 0.94,
            pivot: anchor,
            inkWidth: 0.0105,
          });
        }
      }
    } else {
      // Multi-layered flowing 3D back locks cascading past shoulders (2 overlapping depth tiers!)
      const backPivot = skullPt(1.42, Math.PI, 0.030);
      const backGrp = makeSwayPivot(g, "backTail", backPivot, 401, 0.92 * swayAmp, 1);
      const backPhis = [Math.PI - 1.08, Math.PI - 0.64, Math.PI - 0.22, Math.PI + 0.22, Math.PI + 0.64, Math.PI + 1.08];
      for (let i = 0; i < backPhis.length; i++) {
        const phi = backPhis[i];
        const sx = Math.sin(phi);
        const cz = Math.cos(phi);
        const start = skullPt(1.18, phi, 0.042);
        const mid = new THREE.Vector3(sx * 0.56, -0.22, cz * 0.56 - 0.04);
        const low = new THREE.Vector3(sx * 0.62, -0.58 - (i % 2) * 0.08, cz * 0.60 - 0.08);
        const tip = new THREE.Vector3(sx * 0.58, -0.84 - (i % 2) * 0.09, cz * 0.54 - 0.04);
        addAnimeLock3D(backGrp, [start, mid, low, tip], 0.092, 0.110, hairMat, inkBack, {
          thickRatio: 0.60,
          roll: (i - 2.5) * 0.08,
          layerAo: i % 2 === 0 ? 0.92 : 0.84,
          pivot: backPivot,
          inkWidth: 0.0115,
        });
      }
    }

    // Layer 3A: Soft Parted S-Curved 3D Bangs casting delicate forehead shadows!
    const bangPivot = skullPt(0.30, 0.0, 0.028);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 431, 0.50 * swayAmp, 1);
    for (const sg of [-1, 1] as const) {
      addAnimeLock3D(
        bangGrp,
        [partTop, skullPt(0.58, sg * 0.14, 0.072), skullPt(0.96, sg * 0.30, 0.084), skullPt(1.24, sg * 0.42, 0.056)],
        0.062,
        0.078,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.12, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.0105, castShadow: true }
      );
      addAnimeLock3D(
        bangGrp,
        [partTop, skullPt(0.62, sg * 0.48, 0.068), skullPt(1.02, sg * 0.72, 0.078), skullPt(1.30, sg * 0.82, 0.048)],
        0.058,
        0.074,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.18, layerAo: 0.98, pivot: bangPivot, inkWidth: 0.0105, castShadow: true }
      );
      addAnimeLock3D(
        bangGrp,
        [skullPt(0.28, sg * 0.08, 0.042), skullPt(0.64, sg * 0.24, 0.094), skullPt(1.00, sg * 0.16, 0.094), skullPt(1.20, sg * 0.08, 0.066)],
        0.040,
        0.052,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.06, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.0095, castShadow: true }
      );
    }

    // Layer 3B: Long Face-Framing Cheek Locks (hime-cut inspired flowing strands!)
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.76, sg * 1.14, 0.028);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 439 : 443, 0.82 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [
          skullPt(0.74, sg * 1.12, 0.028),
          skullPt(1.18, sg * 1.24, 0.064),
          skullPt(1.66, sg * 1.18, 0.066),
          new THREE.Vector3(sg * 0.44, -0.58, 0.18),
        ],
        0.058,
        0.072,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.18, layerAo: 0.98, pivot: pCheek, inkWidth: 0.0105 }
      );
    }
  }

  // ==========================================================================
  // 6 MALE 3D ANIME PRESETS (12-Preset Production Hairstyle Library)
  // ==========================================================================

  // ---------- MALE 1: anime3d_buzz_cut (Uniform clipped skull-hugging buzz + micro-grain + crisp hairline taper, ZERO triangles!) ----------
  else if (spec.preset === "anime3d_buzz_cut") {
    const crownPivot = skullPt(0.18, 0.0, 0.012);
    const crownGrp = makeSwayPivot(g, "crown", crownPivot, 501, 0.05 * swayAmp, 1);
    // Crisp uniform buzz-cut dome layer hugging the scalp tightly (stops strictly INSIDE the hairline so hairline stays a clean buzz curve!)
    for (let i = 0; i < 10; i++) {
      const phi = -Math.PI + (i / 10) * Math.PI * 2 + 0.18;
      const thEnd = Math.abs(phi) < 1.15 ? 0.72 : 1.18;
      addAnimeLock3D(
        crownGrp,
        [
          skullPt(0.08, phi, 0.015),
          skullPt(thEnd * 0.48, phi, 0.018),
          skullPt(thEnd * 0.85, phi, 0.016),
          skullPt(thEnd, phi, 0.010),
        ],
        0.105,
        0.112,
        scalpMat,
        inkBack,
        {
          thickRatio: 0.16,
          roll: 0,
          layerAo: 0.94,
          pivot: crownPivot,
          inkWidth: 0.0025,
          castShadow: false,
          segL: 10,
        }
      );
    }
  }

  // ---------- MALE 2: anime3d_crew_cut (Clean short tapered sides/back + slightly longer textured top locks standing/sweeping) ----------
  else if (spec.preset === "anime3d_crew_cut") {
    const whorl = skullPt(0.28, -0.14, 0.020);
    const topPivot = skullPt(0.32, 0.0, 0.024);
    const topGrp = makeSwayPivot(g, "bangs", topPivot, 511, 0.24 * swayAmp, 1);

    // Slightly longer textured crown & standing/side-swept front locks
    const crewTop: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number; cast?: boolean }> = [
      // Standing/gently side-swept front crest tufts (signature Crew Cut silhouette!)
      { pts: [skullPt(0.38, -0.46, 0.024), skullPt(0.62, -0.34, 0.072), skullPt(0.84, -0.20, 0.088), skullPt(0.96, -0.06, 0.066)], w0: 0.064, wM: 0.078, roll: -0.10, cast: true },
      { pts: [skullPt(0.36, -0.14, 0.026), skullPt(0.60, 0.02, 0.080), skullPt(0.84, 0.16, 0.096), skullPt(0.96, 0.28, 0.070)], w0: 0.068, wM: 0.084, roll: 0.06, cast: true },
      { pts: [skullPt(0.38, 0.20, 0.026), skullPt(0.62, 0.36, 0.078), skullPt(0.84, 0.50, 0.090), skullPt(0.96, 0.60, 0.064)], w0: 0.066, wM: 0.080, roll: 0.12, cast: true },
      { pts: [skullPt(0.44, -0.78, 0.020), skullPt(0.70, -0.68, 0.060), skullPt(0.92, -0.56, 0.068), skullPt(1.04, -0.46, 0.044)], w0: 0.060, wM: 0.072, roll: -0.18, cast: true },
      { pts: [skullPt(0.44, 0.56, 0.020), skullPt(0.70, 0.72, 0.060), skullPt(0.92, 0.84, 0.068), skullPt(1.04, 0.90, 0.044)], w0: 0.060, wM: 0.072, roll: 0.18, cast: true },
      // Short textured upper crown ridges sweeping slightly forward-right
      { pts: [whorl, skullPt(0.24, -0.42, 0.066), skullPt(0.44, -0.74, 0.064), skullPt(0.74, -0.96, 0.032)], w0: 0.076, wM: 0.088, roll: -0.12 },
      { pts: [whorl, skullPt(0.22, 0.16, 0.072), skullPt(0.44, 0.52, 0.072), skullPt(0.72, 0.86, 0.036)], w0: 0.078, wM: 0.090, roll: 0.12 },
      { pts: [whorl, skullPt(0.34, -1.04, 0.052), skullPt(0.68, -1.24, 0.044), skullPt(1.02, -1.32, 0.020)], w0: 0.072, wM: 0.082, roll: -0.18 },
      { pts: [whorl, skullPt(0.34, 1.02, 0.052), skullPt(0.68, 1.22, 0.044), skullPt(1.02, 1.30, 0.020)], w0: 0.072, wM: 0.082, roll: 0.18 },
      // Clean short crown-to-back blend
      { pts: [whorl, skullPt(0.54, -2.06, 0.054), skullPt(1.08, -2.22, 0.042), skullPt(1.62, -2.26, 0.018)], w0: 0.080, wM: 0.090, roll: -0.08 },
      { pts: [whorl, skullPt(0.54, 2.04, 0.054), skullPt(1.08, 2.20, 0.042), skullPt(1.62, 2.24, 0.018)], w0: 0.080, wM: 0.090, roll: 0.08 },
      { pts: [whorl, skullPt(0.62, Math.PI, 0.056), skullPt(1.24, Math.PI, 0.044), skullPt(1.82, Math.PI, 0.020)], w0: 0.086, wM: 0.096, roll: 0.0 },
    ];
    for (const c of crewTop) {
      addAnimeLock3D(topGrp, c.pts, c.w0, c.wM, hairMat, inkBack, {
        thickRatio: 0.56,
        roll: c.roll,
        layerAo: c.cast ? 1.0 : 0.90,
        pivot: topPivot,
        inkWidth: 0.0095,
        castShadow: c.cast !== false,
      });
    }
  }

  // ---------- MALE 3: anime3d_french_crop (Tapered sides/back + choppy layered textured top + blunt forward-brushed fringe!) ----------
  else if (spec.preset === "anime3d_french_crop") {
    const whorl = skullPt(0.32, 0.0, 0.022);

    // Layer 2: Choppy layered forward-brushed textured top crown clumps (tapered short sides stay crisp below!)
    const cropTop: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number }> = [
      { pts: [whorl, skullPt(0.24, -0.34, 0.084), skullPt(0.52, -0.62, 0.088), skullPt(0.82, -0.78, 0.062)], w0: 0.080, wM: 0.098, roll: -0.14 },
      { pts: [whorl, skullPt(0.22, 0.04, 0.092), skullPt(0.50, 0.06, 0.096), skullPt(0.80, 0.08, 0.068)], w0: 0.084, wM: 0.102, roll: 0.04 },
      { pts: [whorl, skullPt(0.24, 0.36, 0.084), skullPt(0.52, 0.64, 0.088), skullPt(0.82, 0.80, 0.062)], w0: 0.080, wM: 0.098, roll: 0.14 },
      { pts: [whorl, skullPt(0.42, -0.96, 0.072), skullPt(0.76, -1.14, 0.064), skullPt(1.06, -1.20, 0.030)], w0: 0.078, wM: 0.092, roll: -0.20 },
      { pts: [whorl, skullPt(0.42, 0.96, 0.072), skullPt(0.76, 1.14, 0.064), skullPt(1.06, 1.20, 0.030)], w0: 0.078, wM: 0.092, roll: 0.20 },
      { pts: [whorl, skullPt(0.56, -2.02, 0.062), skullPt(1.08, -2.18, 0.048), skullPt(1.56, -2.22, 0.022)], w0: 0.084, wM: 0.096, roll: -0.10 },
      { pts: [whorl, skullPt(0.56, 2.02, 0.062), skullPt(1.08, 2.18, 0.048), skullPt(1.56, 2.22, 0.022)], w0: 0.084, wM: 0.096, roll: 0.10 },
      { pts: [whorl, skullPt(0.64, Math.PI, 0.064), skullPt(1.22, Math.PI, 0.050), skullPt(1.74, Math.PI, 0.024)], w0: 0.088, wM: 0.100, roll: 0.0 },
    ];
    for (const c of cropTop) {
      addAnimeLock3D(g, c.pts, c.w0, c.wM, hairMat, inkBack, {
        thickRatio: 0.64,
        roll: c.roll,
        layerAo: 0.90,
        inkWidth: 0.011,
      });
    }

    // Layer 3: Blunt forward-brushed choppy 3D fringe across upper forehead -> CASTS BOLD FOREHEAD SHADOW!
    const bangPivot = skullPt(0.38, 0.0, 0.032);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 521, 0.42 * swayAmp, 1);
    const cropFringe: Array<[number, number, number, number, number]> = [
      // [phiRoot, phiTip, endTheta, wM, lift]
      [-0.74, -0.78, 1.12, 0.078, 0.074],
      [-0.48, -0.50, 1.15, 0.082, 0.084],
      [-0.22, -0.20, 1.16, 0.086, 0.090],
      [ 0.04,  0.06, 1.16, 0.088, 0.092],
      [ 0.30,  0.32, 1.15, 0.084, 0.086],
      [ 0.56,  0.58, 1.13, 0.080, 0.078],
      [ 0.80,  0.84, 1.10, 0.074, 0.068],
    ];
    for (let i = 0; i < cropFringe.length; i++) {
      const [p0, p1, thE, wM, lift] = cropFringe[i];
      addAnimeLock3D(
        bangGrp,
        [
          skullPt(0.32, p0 * 0.72, 0.040),
          skullPt(0.68, (p0 + p1) * 0.5, lift),
          skullPt(thE - 0.06, p1, lift * 0.88),
          skullPt(thE, p1, lift * 0.58),
        ],
        wM * 0.84,
        wM,
        hairMat,
        inkBack,
        {
          thickRatio: 0.64,
          roll: (i - 3) * 0.05,
          layerAo: 1.0,
          pivot: bangPivot,
          inkWidth: 0.0105,
          castShadow: true,
        }
      );
    }
  }

  // ---------- MALE 4: anime3d_caesar_cut (Uniform short textured 3D crown + crisp straight-across short horizontal fringe) ----------
  else if (spec.preset === "anime3d_caesar_cut") {
    const whorl = skullPt(0.28, 0.0, 0.018);

    // Uniform short forward-combed textured crown clumps
    for (let i = 0; i < 10; i++) {
      const phi = -Math.PI + (i / 10) * Math.PI * 2 + 0.31;
      const isSideBack = Math.abs(phi) >= 1.1;
      const thEnd = isSideBack ? 1.54 : 0.86;
      addAnimeLock3D(
        g,
        [
          whorl,
          skullPt(thEnd * 0.45, phi, 0.048),
          skullPt(thEnd * 0.80, phi, 0.044),
          skullPt(thEnd, phi, 0.022),
        ],
        0.078,
        0.090,
        hairMat,
        inkBack,
        { thickRatio: 0.50, roll: (i % 2 ? 1 : -1) * 0.08, layerAo: 0.90, inkWidth: 0.0095 }
      );
    }

    // Signature Caesar Cut: crisp, very short straight-across horizontal 3D fringe!
    const bangPivot = skullPt(0.42, 0.0, 0.024);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 531, 0.22 * swayAmp, 1);
    const caesarPhis = [-0.72, -0.48, -0.24, 0.0, 0.24, 0.48, 0.72];
    for (let i = 0; i < caesarPhis.length; i++) {
      const phi = caesarPhis[i];
      // Uniform crisp horizontal brow line (theta = 1.01 across entire forehead!)
      addAnimeLock3D(
        bangGrp,
        [
          skullPt(0.38, phi * 0.85, 0.030),
          skullPt(0.68, phi, 0.062),
          skullPt(0.92, phi, 0.060),
          skullPt(1.02, phi, 0.040),
        ],
        0.076,
        0.082,
        hairMat,
        inkBack,
        {
          thickRatio: 0.56,
          roll: (i - 3) * 0.03,
          layerAo: 1.0,
          pivot: bangPivot,
          inkWidth: 0.0095,
          castShadow: true,
        }
      );
    }
  }

  // ---------- MALE 5: anime3d_ivy_league (Clean tapered crew sides + neat side-parted 3D front swoop) ----------
  else if (spec.preset === "anime3d_ivy_league") {
    const partPt = skullPt(0.34, 0.48, 0.020);

    // Tapered sleek upper crown & back locks
    const ivyCrown: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number }> = [
      { pts: [partPt, skullPt(0.42, -0.06, 0.062), skullPt(0.68, -0.68, 0.062), skullPt(1.02, -1.14, 0.028)], w0: 0.078, wM: 0.092, roll: -0.10 },
      { pts: [partPt, skullPt(0.50, -0.64, 0.056), skullPt(0.88, -1.14, 0.048), skullPt(1.24, -1.32, 0.022)], w0: 0.074, wM: 0.086, roll: -0.16 },
      { pts: [partPt, skullPt(0.52, 0.90, 0.048), skullPt(0.90, 1.18, 0.042), skullPt(1.26, 1.30, 0.020)], w0: 0.070, wM: 0.082, roll: 0.16 },
      { pts: [skullPt(0.32, 0.24, 0.020), skullPt(0.76, -1.86, 0.052), skullPt(1.32, -2.02, 0.042), skullPt(1.86, -2.08, 0.020)], w0: 0.080, wM: 0.090, roll: -0.08 },
      { pts: [skullPt(0.32, 0.42, 0.020), skullPt(0.76, 1.84, 0.052), skullPt(1.32, 2.00, 0.042), skullPt(1.86, 2.06, 0.020)], w0: 0.080, wM: 0.090, roll: 0.08 },
      { pts: [skullPt(0.30, 0.34, 0.022), skullPt(0.84, Math.PI, 0.056), skullPt(1.48, Math.PI, 0.046), skullPt(2.06, Math.PI, 0.022)], w0: 0.088, wM: 0.098, roll: 0.0 },
    ];
    for (const c of ivyCrown) {
      addAnimeLock3D(g, c.pts, c.w0, c.wM, hairMat, inkBack, {
        thickRatio: 0.56,
        roll: c.roll,
        layerAo: 0.90,
        inkWidth: 0.010,
      });
    }

    // Signature Ivy League lifted neat side-part swoop across front hairline!
    const bangPivot = skullPt(0.36, 0.46, 0.026);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 541, 0.36 * swayAmp, -1);
    const ivySwoop: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number }> = [
      { pts: [partPt, skullPt(0.50, 0.14, 0.084), skullPt(0.74, -0.26, 0.094), skullPt(0.98, -0.66, 0.056)], w0: 0.072, wM: 0.090, roll: -0.10 },
      { pts: [skullPt(0.40, 0.46, 0.028), skullPt(0.62, 0.08, 0.088), skullPt(0.88, -0.24, 0.086), skullPt(1.08, -0.50, 0.052)], w0: 0.064, wM: 0.080, roll: -0.14 },
      { pts: [skullPt(0.28, 0.44, 0.032), skullPt(0.44, -0.04, 0.096), skullPt(0.68, -0.52, 0.088), skullPt(0.96, -0.88, 0.046)], w0: 0.060, wM: 0.076, roll: -0.08 },
      // Neat short-side sweep right of part
      { pts: [skullPt(0.40, 0.56, 0.022), skullPt(0.68, 0.84, 0.056), skullPt(0.98, 1.02, 0.046)], w0: 0.058, wM: 0.070, roll: 0.16 },
    ];
    for (const b of ivySwoop) {
      addAnimeLock3D(bangGrp, b.pts, b.w0, b.wM, hairMat, inkBack, {
        thickRatio: 0.58,
        roll: b.roll,
        layerAo: 1.0,
        pivot: bangPivot,
        inkWidth: 0.010,
        castShadow: true,
      });
    }
  }

  // ---------- MALE 6: anime3d_high_and_tight (Military high skin-fade sides + flush crisp flat-topped crown patch!) ----------
  else if (spec.preset === "anime3d_high_and_tight") {
    const flatPivot = skullPt(0.18, 0.0, 0.022);
    const flatGrp = makeSwayPivot(g, "crown", flatPivot, 551, 0.10 * swayAmp, 1);

    // Flush-seated military flat-top crown patch blending cleanly into the high-fade scalp ridge (ZERO floating gap!)
    const topY = SNUG_RY + 0.036;
    const cols = [-0.26, -0.18, -0.09, 0.0, 0.09, 0.18, 0.26];
    for (let i = 0; i < cols.length; i++) {
      const x = cols[i];
      const zSpan = Math.sqrt(Math.max(0.03, 0.36 * 0.36 - x * x));
      const edgeY = Math.sqrt(Math.max(0.04, 1 - (x * x + zSpan * zSpan) / (SNUG_R * SNUG_R))) * SNUG_RY;
      addAnimeLock3D(
        flatGrp,
        [
          new THREE.Vector3(x, edgeY - 0.012, -zSpan * 1.02),
          new THREE.Vector3(x, topY - 0.002, -zSpan * 0.42),
          new THREE.Vector3(x, topY + 0.004, zSpan * 0.46),
          new THREE.Vector3(x, edgeY + 0.004, zSpan * 0.98),
        ],
        0.068,
        0.074,
        hairMat,
        inkBack,
        {
          thickRatio: 0.56,
          roll: (i - 3) * 0.04,
          layerAo: 1.0,
          pivot: flatPivot,
          inkWidth: 0.0085,
          castShadow: true,
          segL: 14,
        }
      );
    }
    // Tight flush side flat-top bevels anchoring the squared military ridge directly into the high fade
    for (const sg of [-1, 1] as const) {
      addAnimeLock3D(
        flatGrp,
        [
          new THREE.Vector3(sg * 0.30, SNUG_RY - 0.105, -0.24),
          new THREE.Vector3(sg * 0.33, topY - 0.030, 0.0),
          new THREE.Vector3(sg * 0.30, SNUG_RY - 0.095, 0.24),
        ],
        0.062,
        0.070,
        hairMat,
        inkBack,
        { thickRatio: 0.52, roll: sg * 0.32, layerAo: 0.94, pivot: flatPivot, inkWidth: 0.008 }
      );
    }
  }

  // ==========================================================================
  // 6 FEMALE 3D ANIME PRESETS (12-Preset Production Hairstyle Library)
  // ==========================================================================

  // ---------- FEMALE 1: anime3d_female_bob (Chin-length inward-curving volumetric 3D bob + wispy parted bangs) ----------
  else if (spec.preset === "anime3d_female_bob") {
    const partTop = skullPt(0.18, 0.0, 0.024);

    // Chin-length inward-curving volumetric 3D bob locks wrapping cheeks, jaw & nape!
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.64, sg * 1.18, 0.030);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 601 : 607, 0.68 * swayAmp, sg);
      // Front-cheek inward-curving bob clump (tucks gracefully under chin!)
      addAnimeLock3D(
        cGrp,
        [
          partTop,
          skullPt(0.84, sg * 1.14, 0.074),
          new THREE.Vector3(sg * 0.58, -0.14, 0.16),
          new THREE.Vector3(sg * 0.42, -0.44, 0.22),
        ],
        0.088,
        0.112,
        hairMat,
        inkBack,
        { thickRatio: 0.60, roll: sg * 0.16, layerAo: 0.98, pivot: pCheek, inkWidth: 0.011 }
      );
      // Mid-side rounded bob cushion
      addAnimeLock3D(
        cGrp,
        [
          partTop,
          skullPt(0.90, sg * 1.52, 0.082),
          new THREE.Vector3(sg * 0.62, -0.18, -0.04),
          new THREE.Vector3(sg * 0.44, -0.46, 0.02),
        ],
        0.094,
        0.118,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: sg * 0.12, layerAo: 0.94, pivot: pCheek, inkWidth: 0.011 }
      );
      // Outer wispy chin-framing bob lock
      addAnimeLock3D(
        cGrp,
        [
          skullPt(0.46, sg * 0.98, 0.042),
          skullPt(1.06, sg * 1.16, 0.084),
          new THREE.Vector3(sg * 0.54, -0.24, 0.24),
          new THREE.Vector3(sg * 0.36, -0.42, 0.28),
        ],
        0.054,
        0.068,
        hairMat,
        inkBack,
        { thickRatio: 0.56, roll: sg * 0.20, layerAo: 1.0, pivot: pCheek, inkWidth: 0.010 }
      );
    }

    // Back inward-curving bob curtain
    const backPivot = skullPt(1.24, Math.PI, 0.032);
    const backGrp = makeSwayPivot(g, "backTail", backPivot, 613, 0.56 * swayAmp, 1);
    for (const phi of [Math.PI - 1.12, Math.PI - 0.68, Math.PI - 0.24, Math.PI + 0.24, Math.PI + 0.68, Math.PI + 1.12]) {
      const sx = Math.sin(phi);
      const cz = Math.cos(phi);
      addAnimeLock3D(
        backGrp,
        [
          partTop,
          skullPt(1.04, phi, 0.084),
          new THREE.Vector3(sx * 0.61, -0.18, cz * 0.61),
          new THREE.Vector3(sx * 0.45, -0.46, cz * 0.46),
        ],
        0.096,
        0.118,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: 0, layerAo: 0.90, pivot: backPivot, inkWidth: 0.0115 }
      );
    }

    // Wispy parted S-curved 3D bangs casting soft forehead shadows!
    const bangPivot = skullPt(0.30, 0.0, 0.028);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 619, 0.52 * swayAmp, 1);
    const bobBangs: Array<[number, number, number, number, number]> = [
      [-0.08, 0.06, 1.24, 0.066, 0.086],
      [-0.36, -0.26, 1.22, 0.072, 0.082],
      [ 0.24,  0.38, 1.22, 0.074, 0.084],
      [-0.64, -0.68, 1.26, 0.070, 0.076],
      [ 0.58,  0.68, 1.26, 0.070, 0.076],
      [-0.18, -0.06, 1.18, 0.048, 0.098],
      [ 0.14,  0.24, 1.18, 0.048, 0.098],
    ];
    for (let i = 0; i < bobBangs.length; i++) {
      const [p0, p1, thE, wM, lift] = bobBangs[i];
      addAnimeLock3D(
        bangGrp,
        [partTop, skullPt(0.56, p0, lift), skullPt(0.96, p1, lift * 1.04), skullPt(thE, p1, lift * 0.64)],
        wM * 0.78,
        wM,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: p1 * 0.22, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.010, castShadow: true }
      );
    }
  }

  // ---------- FEMALE 2: anime3d_female_ponytail (Smooth swept-back crown + cheek locks + high arcing bouncy ponytail!) ----------
  else if (spec.preset === "anime3d_female_ponytail") {
    // High crown-back ponytail anchor (clearly visible silhouette & red ribbon from both 0° front and 25° 3/4!)
    const ponyAnchor = skullPt(0.62, Math.PI - 0.14, 0.068);
    const tieMat = paintMat({
      color: spec.tieColor ?? "#E04A52",
      shade: [0.72, 0.58, 0.62],
      bright: 0.06,
      rim: 0.10,
      sheen: 0,
      roughness: 0.86,
      paint: 0.75,
      light,
    });

    // Layer 2A: Sleek swept-back crown locks converging cleanly into the high ponytail tie!
    for (const phi of [-1.25, -0.78, -0.32, 0.32, 0.78, 1.25, -1.85, 1.85]) {
      addAnimeLock3D(
        g,
        [
          skullPt(0.68, phi, 0.024),
          skullPt(0.46, phi * 0.88 + (phi >= 0 ? 0.45 : -0.45), 0.054),
          skullPt(0.56, phi >= 0 ? Math.PI - 0.35 : -Math.PI + 0.35, 0.058),
          ponyAnchor,
        ],
        0.080,
        0.092,
        hairMat,
        inkBack,
        { thickRatio: 0.52, roll: phi * 0.08, layerAo: 0.90, inkWidth: 0.0105 }
      );
    }

    // Hair tie + crisp ribbon band at high crown ponytail anchor
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.024, 10, 18), tieMat);
    tie.position.copy(ponyAnchor);
    tie.rotation.set(0.78, 0, 0);
    const tieHull = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.034, 10, 18), inkBack);
    tieHull.position.copy(ponyAnchor);
    tieHull.rotation.copy(tie.rotation);
    g.add(tie, tieHull);

    // Layer 2B: Voluminous high-arcing multi-layered 3D Ponytail cascading visibly over shoulder!
    const ponyGrp = makeSwayPivot(g, "backTail", ponyAnchor, 631, 1.15 * swayAmp, 1);
    const ponyStrands: Array<[number, number, number, number, number]> = [
      // [dxSpread, dyArc, dzArc, length, wM]
      [ 0.00, 0.32, -0.18, 1.10, 0.112],
      [-0.18, 0.28, -0.14, 1.06, 0.104],
      [ 0.18, 0.28, -0.14, 1.02, 0.102],
      [-0.34, 0.22, -0.06, 0.98, 0.096],
      [ 0.32, 0.20, -0.08, 0.92, 0.092],
      [-0.24, 0.34, -0.22, 1.00, 0.088],
      [ 0.14, 0.34, -0.22, 0.96, 0.086],
      [-0.42, 0.12,  0.02, 0.92, 0.084],
      [ 0.26, 0.10, -0.18, 0.86, 0.082],
    ];
    for (const [dx, dyA, dzA, len, wM] of ponyStrands) {
      addAnimeLock3D(
        ponyGrp,
        [
          ponyAnchor,
          ponyAnchor.clone().add(new THREE.Vector3(dx * 0.65, dyA, dzA)),
          ponyAnchor.clone().add(new THREE.Vector3(dx * 1.35, -len * 0.34, dzA * 1.45)),
          ponyAnchor.clone().add(new THREE.Vector3(dx * 1.65, -len, dzA * 1.05)),
        ],
        wM * 0.72,
        wM,
        hairMat,
        inkBack,
        { thickRatio: 0.66, roll: dx * 1.4, layerAo: 0.98, pivot: ponyAnchor, inkWidth: 0.0115 }
      );
    }

    // Layer 3: Soft parted bangs + delicate cheek-framing locks
    const bangPivot = skullPt(0.32, 0.0, 0.026);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 637, 0.50 * swayAmp, 1);
    for (const [p0, p1, thE, wM] of [[-0.08, 0.04, 1.22, 0.064], [-0.36, -0.32, 1.20, 0.068], [0.26, 0.36, 1.20, 0.068], [-0.66, -0.72, 1.24, 0.064], [0.60, 0.70, 1.24, 0.064]] as const) {
      addAnimeLock3D(
        bangGrp,
        [skullPt(0.24, p0 * 0.6, 0.030), skullPt(0.60, p0, 0.078), skullPt(0.96, p1, 0.084), skullPt(thE, p1, 0.056)],
        wM * 0.76,
        wM,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: p1 * 0.18, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.010, castShadow: true }
      );
    }
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.76, sg * 1.14, 0.026);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 641 : 643, 0.80 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [skullPt(0.74, sg * 1.12, 0.026), skullPt(1.18, sg * 1.22, 0.062), new THREE.Vector3(sg * 0.50, -0.26, 0.20), new THREE.Vector3(sg * 0.38, -0.56, 0.24)],
        0.052,
        0.064,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.18, layerAo: 0.98, pivot: pCheek, inkWidth: 0.010 }
      );
    }
  }

  // ---------- FEMALE 3: anime3d_female_twin_braids (Parted 3D bangs + sculpted twin braided tails + ribbons — Filipino schoolgirl!) ----------
  else if (spec.preset === "anime3d_female_twin_braids") {
    const partTop = skullPt(0.18, 0.0, 0.024);
    const tieMat = paintMat({
      color: spec.tieColor ?? "#E04850",
      shade: [0.72, 0.58, 0.62],
      bright: 0.06,
      rim: 0.10,
      sheen: 0,
      roughness: 0.86,
      paint: 0.75,
      light,
    });

    // Crown parting locks sweeping smoothly down toward both braid anchors
    for (const sg of [-1, 1] as const) {
      addAnimeLock3D(
        g,
        [partTop, skullPt(0.62, sg * 0.96, 0.062), skullPt(1.18, sg * 1.42, 0.066), skullPt(1.64, sg * 1.78, 0.032)],
        0.088,
        0.104,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.14, layerAo: 0.90, inkWidth: 0.011 }
      );
      addAnimeLock3D(
        g,
        [partTop, skullPt(0.76, sg * 1.72, 0.064), skullPt(1.36, sg * 2.04, 0.068), skullPt(1.74, sg * 1.92, 0.036)],
        0.090,
        0.106,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.10, layerAo: 0.88, inkWidth: 0.011 }
      );
      addAnimeLock3D(
        g,
        [partTop, skullPt(0.84, sg * 2.52, 0.066), skullPt(1.52, sg * 2.66, 0.068), skullPt(2.04, sg * 2.24, 0.040)],
        0.088,
        0.104,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.06, layerAo: 0.86, inkWidth: 0.011 }
      );

      // Upper hair tie + small ribbon bow behind ear
      const anchor = skullPt(1.66, sg * 1.78, 0.030);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.016, 8, 16), tieMat);
      tie.position.copy(anchor);
      tie.rotation.set(Math.PI / 2, sg * 0.25, 0);
      const tieHull = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.026, 8, 16), inkBack);
      tieHull.position.copy(anchor);
      tieHull.rotation.copy(tie.rotation);
      g.add(tie, tieHull);

      // Deterministic swaying twin braided 3D tail (3 interwoven sculpted 3D spline strands + lower ribbon + pointed tips!)
      const bGrp = makeSwayPivot(g, sg < 0 ? "pigtailR" : "pigtailL", anchor, sg < 0 ? 653 : 659, 1.05 * swayAmp, sg);
      for (let st = 0; st < 3; st++) {
        const phase = (st / 3) * Math.PI * 2;
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 8; k++) {
          const f = k / 8;
          const wave = Math.sin(f * Math.PI * 4.2 + phase) * 0.034 * (1 - f * 0.28);
          const zWave = Math.cos(f * Math.PI * 4.2 + phase) * 0.028 * (1 - f * 0.28);
          pts.push(
            new THREE.Vector3(
              anchor.x + sg * (0.045 + f * 0.075) + wave,
              anchor.y - 0.01 - f * 0.62,
              anchor.z + 0.05 + f * 0.08 + zWave
            )
          );
        }
        addAnimeLock3D(bGrp, pts, 0.050, 0.058, hairMat, inkBack, {
          thickRatio: 0.72,
          roll: (st - 1) * 0.42,
          layerAo: 0.96,
          pivot: anchor,
          inkWidth: 0.010,
          segL: 22,
        });
      }

      // Lower ribbon band near braid end + 3 pointed brush tips
      const lowRibbonPos = new THREE.Vector3(sg * 0.11, -0.58, 0.12);
      const lowTie = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.014, 8, 14), tieMat);
      lowTie.position.copy(lowRibbonPos);
      lowTie.rotation.set(Math.PI / 2, 0, 0);
      bGrp.add(lowTie);
      for (const sp of [-1, 0, 1]) {
        const tipRoot = anchor.clone().add(lowRibbonPos);
        addAnimeLock3D(
          bGrp,
          [
            tipRoot,
            tipRoot.clone().add(new THREE.Vector3(sp * 0.028, -0.09, sp * 0.012)),
            tipRoot.clone().add(new THREE.Vector3(sp * 0.044, -0.19, sp * 0.018)),
          ],
          0.036,
          0.044,
          hairMat,
          inkBack,
          { thickRatio: 0.60, roll: sp * 0.25, layerAo: 1.0, pivot: anchor, inkWidth: 0.009, segL: 10 }
        );
      }

      // Soft cheek-framing lock
      const pCheek = skullPt(0.76, sg * 1.12, 0.026);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 661 : 673, 0.68 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [skullPt(0.74, sg * 1.10, 0.026), skullPt(1.16, sg * 1.22, 0.060), new THREE.Vector3(sg * 0.48, -0.28, 0.20)],
        0.052,
        0.064,
        hairMat,
        inkBack,
        { thickRatio: 0.56, roll: sg * 0.18, layerAo: 0.98, pivot: pCheek, inkWidth: 0.010 }
      );
    }

    // Center-parted 3D bangs casting soft forehead shadows
    const bangPivot = skullPt(0.30, 0.0, 0.028);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 677, 0.50 * swayAmp, 1);
    for (const sg of [-1, 1] as const) {
      addAnimeLock3D(
        bangGrp,
        [partTop, skullPt(0.58, sg * 0.16, 0.076), skullPt(0.96, sg * 0.32, 0.086), skullPt(1.24, sg * 0.44, 0.058)],
        0.064,
        0.080,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.12, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.0105, castShadow: true }
      );
      addAnimeLock3D(
        bangGrp,
        [partTop, skullPt(0.62, sg * 0.52, 0.070), skullPt(1.02, sg * 0.76, 0.080), skullPt(1.28, sg * 0.84, 0.050)],
        0.060,
        0.076,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.18, layerAo: 0.98, pivot: bangPivot, inkWidth: 0.0105, castShadow: true }
      );
      addAnimeLock3D(
        bangGrp,
        [skullPt(0.28, sg * 0.06, 0.044), skullPt(0.64, sg * 0.22, 0.096), skullPt(1.00, sg * 0.12, 0.094), skullPt(1.20, sg * 0.06, 0.066)],
        0.040,
        0.052,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.06, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.0095, castShadow: true }
      );
    }
  }

  // ---------- FEMALE 4: anime3d_female_long_straight (Soft bangs + multi-layered silky long straight 3D back locks!) ----------
  else if (spec.preset === "anime3d_female_long_straight") {
    const partTop = skullPt(0.18, 0.0, 0.024);

    // Smooth upper crown drape
    for (const sg of [-1, 1] as const) {
      addAnimeLock3D(
        g,
        [partTop, skullPt(0.56, sg * 0.96, 0.060), skullPt(1.12, sg * 1.34, 0.070), skullPt(1.66, sg * 1.48, 0.056)],
        0.086,
        0.104,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.14, layerAo: 0.92, inkWidth: 0.011 }
      );
      addAnimeLock3D(
        g,
        [partTop, skullPt(0.66, sg * 1.58, 0.064), skullPt(1.26, sg * 1.84, 0.074), skullPt(1.88, sg * 1.94, 0.066)],
        0.090,
        0.106,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.10, layerAo: 0.90, inkWidth: 0.011 }
      );
    }

    // 10 multi-layered silky long straight 3D back locks cascading past shoulders (2 overlapping Z-depth tiers!)
    const backPivot = skullPt(1.36, Math.PI, 0.032);
    const backGrp = makeSwayPivot(g, "backTail", backPivot, 683, 0.92 * swayAmp, 1);
    const longPhis = [
      Math.PI - 1.38, Math.PI - 1.02, Math.PI - 0.66, Math.PI - 0.30, Math.PI,
      Math.PI + 0.30, Math.PI + 0.66, Math.PI + 1.02, Math.PI + 1.38,
    ];
    for (let i = 0; i < longPhis.length; i++) {
      const phi = longPhis[i];
      const sx = Math.sin(phi);
      const cz = Math.cos(phi);
      const outer = i % 2 === 0;
      const rSpan = outer ? 0.64 : 0.56;
      const lenY = outer ? -0.96 : -0.84;
      addAnimeLock3D(
        backGrp,
        [
          skullPt(1.06, phi, outer ? 0.056 : 0.036),
          new THREE.Vector3(sx * rSpan, -0.22, cz * rSpan - (outer ? 0.06 : 0.02)),
          new THREE.Vector3(sx * (rSpan + 0.06), lenY * 0.64, cz * (rSpan + 0.04) - (outer ? 0.08 : 0.03)),
          new THREE.Vector3(sx * (rSpan + 0.03), lenY, cz * rSpan - (outer ? 0.04 : 0.01)),
        ],
        0.092,
        0.112,
        hairMat,
        inkBack,
        {
          thickRatio: 0.58,
          roll: (i - 4) * 0.06,
          layerAo: outer ? 0.94 : 0.84,
          pivot: backPivot,
          inkWidth: 0.0115,
        }
      );
    }

    // Soft forehead-framing bangs + long silky face-framing hime locks
    const bangPivot = skullPt(0.30, 0.0, 0.028);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 691, 0.50 * swayAmp, 1);
    for (const [p0, p1, thE, wM] of [[-0.08, 0.04, 1.24, 0.068], [-0.34, -0.30, 1.22, 0.072], [0.24, 0.34, 1.22, 0.072], [-0.62, -0.68, 1.26, 0.068], [0.56, 0.68, 1.26, 0.068], [-0.18, -0.10, 1.18, 0.046], [0.14, 0.22, 1.18, 0.046]] as const) {
      addAnimeLock3D(
        bangGrp,
        [partTop, skullPt(0.58, p0, 0.078), skullPt(0.96, p1, 0.088), skullPt(thE, p1, 0.058)],
        wM * 0.78,
        wM,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: p1 * 0.16, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.010, castShadow: true }
      );
    }
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.76, sg * 1.12, 0.028);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 701 : 709, 0.84 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [
          skullPt(0.74, sg * 1.10, 0.028),
          skullPt(1.18, sg * 1.22, 0.068),
          new THREE.Vector3(sg * 0.54, -0.34, 0.18),
          new THREE.Vector3(sg * 0.48, -0.78, 0.18),
        ],
        0.064,
        0.078,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.16, layerAo: 0.98, pivot: pCheek, inkWidth: 0.0105 }
      );
    }
  }

  // ---------- FEMALE 5: anime3d_female_wavy_shoulder (Soft S-curved volumetric 3D shoulder waves + side-swept bangs) ----------
  else if (spec.preset === "anime3d_female_wavy_shoulder") {
    const partPt = skullPt(0.24, 0.36, 0.024);

    // Side & shoulder S-curved volumetric wavy 3D locks (undulating ridges catch Angel Ring along every wave!)
    const backPivot = skullPt(1.26, Math.PI, 0.032);
    const backGrp = makeSwayPivot(g, "backTail", backPivot, 719, 0.82 * swayAmp, 1);
    const wavePhis = [
      -1.36, -1.78, -2.26, -2.74, Math.PI, 2.74, 2.26, 1.78, 1.36,
    ];
    for (let i = 0; i < wavePhis.length; i++) {
      const phi = wavePhis[i];
      const sx = Math.sin(phi);
      const cz = Math.cos(phi);
      const tx = Math.cos(phi);
      const tz = -Math.sin(phi);
      const dir = i % 2 === 0 ? 1 : -1;
      const amp = 0.085;
      addAnimeLock3D(
        backGrp,
        [
          skullPt(0.84, phi, 0.056),
          new THREE.Vector3(sx * 0.60 + tx * amp * dir, -0.06, cz * 0.60 + tz * amp * dir),
          new THREE.Vector3(sx * 0.66 - tx * amp * dir, -0.36, cz * 0.66 - tz * amp * dir),
          new THREE.Vector3(sx * 0.56 + tx * amp * 0.75 * dir, -0.64 - (i % 2) * 0.05, cz * 0.56 + tz * amp * 0.75 * dir),
        ],
        0.092,
        0.114,
        hairMat,
        inkBack,
        { thickRatio: 0.64, roll: dir * 0.24, layerAo: i % 2 === 0 ? 0.96 : 0.88, pivot: backPivot, inkWidth: 0.0115, segL: 22 }
      );
    }

    // Cheek-framing wavy S-curls on left & right
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.72, sg * 1.12, 0.030);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 727 : 733, 0.80 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [
          partPt,
          skullPt(0.98, sg * 1.16, 0.080),
          new THREE.Vector3(sg * 0.64, -0.20, 0.16),
          new THREE.Vector3(sg * 0.46, -0.44, 0.24),
          new THREE.Vector3(sg * 0.56, -0.64, 0.16),
        ],
        0.070,
        0.088,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: sg * 0.22, layerAo: 0.98, pivot: pCheek, inkWidth: 0.0105, segL: 22 }
      );
    }

    // Romantic side-swept S-curved bangs arching cleanly from right part across brow
    const bangPivot = skullPt(0.32, 0.34, 0.028);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 739, 0.54 * swayAmp, -1);
    const waveBangs: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number }> = [
      { pts: [partPt, skullPt(0.56, 0.10, 0.084), skullPt(0.92, -0.24, 0.094), skullPt(1.22, -0.52, 0.062)], w0: 0.072, wM: 0.090, roll: -0.14 },
      { pts: [partPt, skullPt(0.62, -0.16, 0.082), skullPt(1.00, -0.48, 0.090), skullPt(1.28, -0.78, 0.056)], w0: 0.066, wM: 0.084, roll: -0.18 },
      { pts: [skullPt(0.30, 0.34, 0.040), skullPt(0.64, 0.18, 0.098), skullPt(1.02, 0.02, 0.096), skullPt(1.26, -0.12, 0.064)], w0: 0.052, wM: 0.066, roll: -0.08 },
      { pts: [partPt, skullPt(0.60, 0.64, 0.076), skullPt(1.00, 0.86, 0.082), skullPt(1.30, 0.88, 0.052)], w0: 0.064, wM: 0.080, roll: 0.18 },
      { pts: [skullPt(0.36, 0.44, 0.036), skullPt(0.74, 0.54, 0.088), skullPt(1.12, 0.48, 0.084), skullPt(1.26, 0.42, 0.058)], w0: 0.044, wM: 0.056, roll: 0.12 },
    ];
    for (const b of waveBangs) {
      addAnimeLock3D(bangGrp, b.pts, b.w0, b.wM, hairMat, inkBack, {
        thickRatio: 0.60,
        roll: b.roll,
        layerAo: 1.0,
        pivot: bangPivot,
        inkWidth: 0.010,
        castShadow: true,
      });
    }
  }

  // ---------- FEMALE 6: anime3d_female_messy_bun (Filipino everyday home/mom pusod bun + loose face-framing 3D tendrils) ----------
  else if (spec.preset === "anime3d_female_messy_bun") {
    // Classic high top-back Filipino pusod bun (proudly visible from front & 25° 3/4!)
    const bunCenter = skullPt(0.40, Math.PI, 0.175);
    const tieAnchor = skullPt(0.44, Math.PI, 0.062);
    const tieMat = paintMat({
      color: spec.tieColor ?? "#D47A58",
      shade: [0.72, 0.58, 0.62],
      bright: 0.06,
      rim: 0.10,
      sheen: 0,
      roughness: 0.88,
      paint: 0.78,
      light,
    });

    // Layer 2A: Swept-up crown & nape locks gathering softly up toward the top-back pusod bun!
    for (const phi of [-1.22, -0.72, -0.24, 0.24, 0.72, 1.22, -1.86, 1.86, -2.52, 2.52]) {
      addAnimeLock3D(
        g,
        [
          skullPt(Math.abs(phi) > 1.5 ? 1.88 : 0.72, phi, 0.024),
          skullPt(Math.abs(phi) > 1.5 ? 1.15 : 0.36, phi * 0.85 + (phi >= 0 ? 0.35 : -0.35), 0.056),
          tieAnchor,
        ],
        0.082,
        0.094,
        hairMat,
        inkBack,
        { thickRatio: 0.54, roll: phi * 0.08, layerAo: 0.90, inkWidth: 0.0105 }
      );
    }

    // Soft scrunchie / hair tie encircling the pusod base
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.032, 10, 20), tieMat);
    tie.position.copy(tieAnchor);
    tie.rotation.set(1.12, 0, 0);
    const tieHull = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.042, 10, 20), inkBack);
    tieHull.position.copy(tieAnchor);
    tieHull.rotation.copy(tie.rotation);
    g.add(tie, tieHull);

    // Layer 2B: Sculpted Volumetric Messy Pusod Bun (coiled overlapping 3D spline locks + cute loose bun tips — ZERO sphere blobs!)
    const bunGrp = makeSwayPivot(g, "backTail", tieAnchor, 751, 0.55 * swayAmp, 1);
    for (let k = 0; k < 7; k++) {
      const a0 = (k / 7) * Math.PI * 2;
      const a1 = a0 + 1.25;
      const a2 = a0 + 2.45;
      const rBun = 0.168 + (k % 2) * 0.026;
      const tiltY = (k % 3 - 1) * 0.054;
      const ptAt = (ang: number, rad: number, yOff: number) =>
        bunCenter.clone().add(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.76 + yOff, -Math.sin(ang) * rad * 0.65));
      addAnimeLock3D(
        bunGrp,
        [ptAt(a0, rBun * 0.82, tiltY * 0.5), ptAt(a1, rBun, tiltY), ptAt(a2, rBun * 0.90, -tiltY * 0.6)],
        0.080,
        0.096,
        hairMat,
        inkBack,
        { thickRatio: 0.74, roll: (k % 2 ? 1 : -1) * 0.30, layerAo: 0.98, pivot: tieAnchor, inkWidth: 0.011, segL: 16 }
      );
    }
    // 2 cute casual messy wispy tips poking gently out of the pusod bun!
    for (const sg of [-1, 1] as const) {
      addAnimeLock3D(
        bunGrp,
        [
          bunCenter.clone().add(new THREE.Vector3(sg * 0.06, 0.06, -0.02)),
          bunCenter.clone().add(new THREE.Vector3(sg * 0.19, 0.14, -0.06)),
          bunCenter.clone().add(new THREE.Vector3(sg * 0.27, 0.07, -0.10)),
        ],
        0.036,
        0.044,
        hairMat,
        inkBack,
        { thickRatio: 0.60, roll: sg * 0.22, layerAo: 1.0, pivot: tieAnchor, inkWidth: 0.0095, segL: 12 }
      );
    }

    // Layer 3A: Soft wispy parted forehead bangs casting delicate shadows
    const bangPivot = skullPt(0.32, 0.0, 0.028);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 757, 0.56 * swayAmp, 1);
    for (const [p0, p1, thE, wM] of [[-0.08, 0.08, 1.24, 0.056], [-0.36, -0.28, 1.20, 0.062], [0.24, 0.38, 1.20, 0.062], [-0.66, -0.74, 1.26, 0.060], [0.60, 0.72, 1.26, 0.060]] as const) {
      addAnimeLock3D(
        bangGrp,
        [skullPt(0.24, p0 * 0.65, 0.032), skullPt(0.60, p0, 0.078), skullPt(0.96, p1, 0.084), skullPt(thE, p1, 0.054)],
        wM * 0.76,
        wM,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: p1 * 0.20, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.010, castShadow: true }
      );
    }

    // Layer 3B: Loose face-framing S-curved 3D tendrils along cheeks & neck (signature everyday Filipino pusod!)
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.76, sg * 1.12, 0.026);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 761 : 769, 0.92 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [
          skullPt(0.74, sg * 1.10, 0.026),
          skullPt(1.16, sg * 1.24, 0.064),
          new THREE.Vector3(sg * 0.52, -0.24, 0.22),
          new THREE.Vector3(sg * 0.36, -0.52, 0.26),
        ],
        0.044,
        0.056,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.24, layerAo: 1.0, pivot: pCheek, inkWidth: 0.0095 }
      );
      // Secondary softer wispy ear/neck tendril
      addAnimeLock3D(
        cGrp,
        [
          skullPt(1.24, sg * 1.56, 0.024),
          new THREE.Vector3(sg * 0.56, -0.18, -0.02),
          new THREE.Vector3(sg * 0.48, -0.44, 0.04),
        ],
        0.036,
        0.044,
        hairMat,
        inkBack,
        { thickRatio: 0.56, roll: sg * -0.16, layerAo: 0.94, pivot: pCheek, inkWidth: 0.009 }
      );
    }
  }

  // ---------- MALE 7: anime3d_undercut_slick (Clean shaved sides + voluminous swept-back layered 3D crown locks!) ----------
  else if (spec.preset === "anime3d_undercut_slick") {
    const slickPivot = skullPt(0.56, 0.0, 0.030);
    const slickGrp = makeSwayPivot(g, "crown", slickPivot, 561, 0.28 * swayAmp, 1);

    // Voluminous pompadour / swept-back 3D crown waves arcing boldly up from forehead and sweeping back over the crown!
    const slickRows: Array<[number, number, number, number]> = [
      // [xOff, liftPeak, wM, roll]
      [-0.22, 0.105, 0.082, -0.22],
      [-0.12, 0.128, 0.092, -0.12],
      [ 0.00, 0.138, 0.098,  0.00],
      [ 0.12, 0.128, 0.092,  0.12],
      [ 0.22, 0.105, 0.082,  0.22],
      // Secondary outer layered swept-back highlight ridges
      [-0.17, 0.142, 0.068, -0.18],
      [ 0.06, 0.152, 0.072,  0.08],
      [ 0.19, 0.132, 0.064,  0.20],
    ];
    for (const [xo, lift, wM, roll] of slickRows) {
      addAnimeLock3D(
        slickGrp,
        [
          new THREE.Vector3(xo * 0.85, 0.34, 0.37),
          new THREE.Vector3(xo * 0.98, SNUG_RY + lift * 0.96, 0.26),
          new THREE.Vector3(xo * 1.04, SNUG_RY + lift * 0.88, -0.12),
          new THREE.Vector3(xo * 0.92, 0.26, -0.52),
          new THREE.Vector3(xo * 0.78, 0.02, -0.54),
        ],
        wM * 0.84,
        wM,
        hairMat,
        inkBack,
        { thickRatio: 0.66, roll, layerAo: 1.0, pivot: slickPivot, inkWidth: 0.011, castShadow: true, segL: 20 }
      );
    }
    // Slight lifted front lip shadow lock + one stray cool strand
    const bangPivot = skullPt(0.54, 0.12, 0.044);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 569, 0.44 * swayAmp, 1);
    addAnimeLock3D(
      bangGrp,
      [
        new THREE.Vector3(0.10, 0.42, 0.36),
        new THREE.Vector3(0.18, 0.38, 0.48),
        new THREE.Vector3(0.24, 0.20, 0.48),
      ],
      0.036,
      0.046,
      hairMat,
      inkBack,
      { thickRatio: 0.58, roll: 0.14, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.0095, castShadow: true }
    );
  }

  // ---------- MALE 8: anime3d_curtain_wolf (Middle-parted curtain 3D bangs + shaggy layered wolf-cut nape locks!) ----------
  else if (spec.preset === "anime3d_curtain_wolf") {
    const partTop = skullPt(0.18, 0.0, 0.024);

    // Layer 2: Shaggy layered wolf-cut side & crown volume
    for (const sg of [-1, 1] as const) {
      addAnimeLock3D(
        g,
        [partTop, skullPt(0.54, sg * 0.96, 0.078), skullPt(1.04, sg * 1.28, 0.088), skullPt(1.56, sg * 1.38, 0.056)],
        0.094,
        0.114,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: sg * 0.18, layerAo: 0.92, inkWidth: 0.0115 }
      );
      addAnimeLock3D(
        g,
        [partTop, skullPt(0.66, sg * 1.54, 0.076), skullPt(1.26, sg * 1.74, 0.090), skullPt(1.88, sg * 1.76, 0.076)],
        0.096,
        0.116,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: sg * 0.16, layerAo: 0.90, inkWidth: 0.0115 }
      );
      addAnimeLock3D(
        g,
        [partTop, skullPt(0.74, sg * 2.18, 0.078), skullPt(1.42, sg * 2.30, 0.094), skullPt(2.10, sg * 2.34, 0.088)],
        0.096,
        0.116,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: sg * 0.10, layerAo: 0.88, inkWidth: 0.0115 }
      );
    }

    // Signature Wolf-Cut Shaggy Collar Nape Spikes flaring crisply out around the neck!
    const napePivot = skullPt(1.94, Math.PI, 0.036);
    const napeGrp = makeSwayPivot(g, "backTail", napePivot, 577, 0.88 * swayAmp, 1);
    for (const [phi, drop, flare] of [
      [-1.74, -0.52, 0.175], [-2.18, -0.58, 0.195], [-2.68, -0.60, 0.185],
      [Math.PI, -0.62, 0.180], [2.68, -0.60, 0.185], [2.18, -0.58, 0.195], [1.74, -0.52, 0.175],
    ] as const) {
      const sx = Math.sin(phi);
      const cz = Math.cos(phi);
      addAnimeLock3D(
        napeGrp,
        [
          skullPt(1.74, phi, 0.038),
          new THREE.Vector3(sx * (0.56 + flare * 0.45), drop * 0.56, cz * (0.56 + flare * 0.45)),
          new THREE.Vector3(sx * (0.56 + flare), drop, cz * (0.56 + flare)),
        ],
        0.074,
        0.088,
        hairMat,
        inkBack,
        { thickRatio: 0.66, roll: sx * 0.22, layerAo: 0.92, pivot: napePivot, inkWidth: 0.011 }
      );
    }

    // Layer 3: Trendy Middle-Parted S-Curved Curtain 3D Bangs opening cleanly at center brow!
    const bangPivot = skullPt(0.28, 0.0, 0.032);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 587, 0.62 * swayAmp, 1);
    for (const sg of [-1, 1] as const) {
      // Main sweeping curtain wing parting outward from center
      addAnimeLock3D(
        bangGrp,
        [
          partTop,
          skullPt(0.52, sg * 0.16, 0.096),
          skullPt(0.96, sg * 0.50, 0.106),
          skullPt(1.36, sg * 0.72, 0.068),
        ],
        0.078,
        0.098,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: sg * 0.16, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.011, castShadow: true }
      );
      // Secondary inner curtain layer curving gracefully near cheekbone
      addAnimeLock3D(
        bangGrp,
        [
          skullPt(0.24, sg * 0.08, 0.044),
          skullPt(0.62, sg * 0.34, 0.108),
          skullPt(1.06, sg * 0.68, 0.102),
          skullPt(1.44, sg * 0.90, 0.060),
        ],
        0.066,
        0.084,
        hairMat,
        inkBack,
        { thickRatio: 0.60, roll: sg * 0.20, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.0105, castShadow: true }
      );
      // Delicate wispy inner brow strand framing the center V-part
      addAnimeLock3D(
        bangGrp,
        [
          partTop,
          skullPt(0.56, sg * 0.08, 0.088),
          skullPt(0.98, sg * 0.22, 0.094),
          skullPt(1.26, sg * 0.32, 0.062),
        ],
        0.044,
        0.056,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.08, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.0095, castShadow: true }
      );

      // Cheek-framing shaggy side lock
      const pCheek = skullPt(0.76, sg * 1.14, 0.028);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 593 : 599, 0.74 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [skullPt(0.74, sg * 1.12, 0.028), skullPt(1.18, sg * 1.24, 0.072), new THREE.Vector3(sg * 0.52, -0.34, 0.16)],
        0.058,
        0.072,
        hairMat,
        inkBack,
        { thickRatio: 0.60, roll: sg * 0.18, layerAo: 0.98, pivot: pCheek, inkWidth: 0.0105 }
      );
    }
  }

  // ---------- MALE 9: anime3d_curly_taper (Tapered sides + sculpted volumetric 3D kulot spiral curls clustered on top!) ----------
  else if (spec.preset === "anime3d_curly_taper") {
    const curlPivot = skullPt(0.24, 0.0, 0.032);
    const curlGrp = makeSwayPivot(g, "bangs", curlPivot, 601, 0.42 * swayAmp, 1);

    // 16 tight sculpted helical 3D kulot curls clustered across the crown & upper forehead (ZERO sphere blobs!)
    const curlSeeds: Array<[number, number, number, number, number]> = [
      // [thetaRoot, phiRoot, len, radius, turns]
      [0.14,  0.00, 0.18, 0.058, 1.35],
      [0.28, -0.42, 0.20, 0.060, 1.40],
      [0.28,  0.42, 0.20, 0.060, 1.40],
      [0.34, -0.96, 0.19, 0.056, 1.30],
      [0.34,  0.96, 0.19, 0.056, 1.30],
      [0.42, -1.68, 0.18, 0.056, 1.25],
      [0.42,  1.68, 0.18, 0.056, 1.25],
      [0.48,  Math.PI, 0.19, 0.058, 1.30],
      [0.46, -2.42, 0.18, 0.056, 1.25],
      [0.46,  2.42, 0.18, 0.056, 1.25],
      // Foreground bouncy kulot forehead curls casting soft textured shadows!
      [0.54, -0.62, 0.22, 0.054, 1.45],
      [0.52, -0.30, 0.24, 0.058, 1.50],
      [0.50,  0.02, 0.25, 0.060, 1.50],
      [0.52,  0.34, 0.24, 0.058, 1.50],
      [0.54,  0.66, 0.22, 0.054, 1.45],
      [0.64, -0.92, 0.19, 0.050, 1.35],
      [0.64,  0.92, 0.19, 0.050, 1.35],
    ];
    for (let idx = 0; idx < curlSeeds.length; idx++) {
      const [th0, phi0, len, rad, turns] = curlSeeds[idx];
      const basePt = skullPt(th0, phi0, 0.014);
      const outDir = basePt.clone().normalize();
      const fwdDir = new THREE.Vector3(Math.sin(phi0), -0.32, Math.cos(phi0)).normalize();
      const axis = outDir.clone().multiplyScalar(0.55).addScaledVector(fwdDir, 0.45).normalize();
      const ref = Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const uVec = new THREE.Vector3().crossVectors(axis, ref).normalize();
      const vVec = new THREE.Vector3().crossVectors(axis, uVec).normalize();

      const pts: THREE.Vector3[] = [];
      const phase = idx * 1.37;
      for (let k = 0; k <= 7; k++) {
        const f = k / 7;
        const ang = f * Math.PI * 2 * turns + phase;
        const rLocal = rad * Math.sin(Math.min(1, f * 1.25) * Math.PI * 0.85) * (1 - f * 0.28);
        pts.push(
          basePt
            .clone()
            .addScaledVector(axis, f * len)
            .addScaledVector(uVec, Math.cos(ang) * rLocal)
            .addScaledVector(vVec, Math.sin(ang) * rLocal)
        );
      }
      addAnimeLock3D(curlGrp, pts, 0.062, 0.072, hairMat, inkBack, {
        thickRatio: 0.72,
        roll: (idx % 2 ? 1 : -1) * 0.24,
        layerAo: th0 >= 0.48 ? 1.0 : 0.92,
        pivot: curlPivot,
        inkWidth: 0.0095,
        castShadow: true,
        segL: 20,
      });
    }
  }

  // ---------- MALE 10: anime3d_balding_lolo (Receding bare crown + soft sculpted side tufts + wispy crown strands!) ----------
  else if (spec.preset === "anime3d_balding_lolo") {
    // Horseshoe side & back sculpted hair tufts hugging temples, ears & nape cleanly (top/front crown stays bare!)
    for (const sg of [-1, 1] as const) {
      const pSide = skullPt(1.06, sg * 1.48, 0.022);
      const sGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pSide, sg < 0 ? 611 : 617, 0.36 * swayAmp, sg);
      // Upper temple tuft puffing softly above the ear
      addAnimeLock3D(
        sGrp,
        [
          skullPt(0.92, sg * 1.22, 0.018),
          skullPt(1.04, sg * 1.46, 0.064),
          skullPt(1.22, sg * 1.66, 0.068),
          skullPt(1.44, sg * 1.72, 0.036),
        ],
        0.078,
        0.096,
        hairMat,
        inkBack,
        { thickRatio: 0.66, roll: sg * 0.16, layerAo: 0.96, pivot: pSide, inkWidth: 0.0105 }
      );
      // Lower sideburn/ear-framing soft tuft
      addAnimeLock3D(
        sGrp,
        [
          skullPt(1.06, sg * 1.24, 0.016),
          skullPt(1.30, sg * 1.40, 0.056),
          skullPt(1.58, sg * 1.38, 0.044),
          skullPt(1.76, sg * 1.24, 0.022),
        ],
        0.072,
        0.088,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: sg * 0.22, layerAo: 0.94, pivot: pSide, inkWidth: 0.010 }
      );
      // Mid-back horseshoe wrap tuft
      addAnimeLock3D(
        g,
        [
          skullPt(1.08, sg * 1.78, 0.024),
          skullPt(1.42, sg * 2.08, 0.068),
          skullPt(1.86, sg * 2.26, 0.064),
          skullPt(2.30, sg * 2.34, 0.030),
        ],
        0.086,
        0.104,
        hairMat,
        inkBack,
        { thickRatio: 0.64, roll: sg * 0.12, layerAo: 0.90, inkWidth: 0.0105 }
      );
      addAnimeLock3D(
        g,
        [
          skullPt(1.18, sg * 2.32, 0.024),
          skullPt(1.66, sg * 2.58, 0.068),
          skullPt(2.22, sg * 2.68, 0.058),
          skullPt(2.58, sg * 2.72, 0.026),
        ],
        0.090,
        0.106,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: sg * 0.06, layerAo: 0.88, inkWidth: 0.0105 }
      );
    }
    // Center back nape horseshoe tuft
    addAnimeLock3D(
      g,
      [skullPt(1.22, Math.PI, 0.024), skullPt(1.76, Math.PI, 0.068), skullPt(2.34, Math.PI, 0.056), skullPt(2.64, Math.PI, 0.024)],
      0.096,
      0.114,
      hairMat,
      inkBack,
      { thickRatio: 0.62, roll: 0, layerAo: 0.88, inkWidth: 0.0105 }
    );

    // 4 delicate wispy combed crown strands arching softly across Lolo's receding forehead/top!
    const wispPivot = skullPt(0.84, -1.06, 0.020);
    const wispGrp = makeSwayPivot(g, "bangs", wispPivot, 623, 0.72 * swayAmp, 1);
    const loloWisps: Array<[number, number, number]> = [
      [0.42, 0.14, 0.036],
      [0.30, 0.02, 0.044],
      [0.56, 0.24, 0.032],
      [0.20, -0.10, 0.040],
    ];
    for (let i = 0; i < loloWisps.length; i++) {
      const [thMid, zShift, lift] = loloWisps[i];
      addAnimeLock3D(
        wispGrp,
        [
          skullPt(0.94, -1.16, 0.016),
          skullPt(thMid + 0.12, -0.45, lift),
          skullPt(thMid, 0.12 + zShift, lift * 1.12),
          skullPt(thMid + 0.24, 0.68 + zShift, lift * 0.55),
        ],
        0.024,
        0.030,
        hairMat,
        inkBack,
        { thickRatio: 0.54, roll: (i - 1.5) * 0.08, layerAo: 1.0, pivot: wispPivot, inkWidth: 0.0075, castShadow: true }
      );
    }
  }

  // ---------- FEMALE 7: anime3d_female_pixie (Short layered 3D anime pixie cut + feathery side-swept bangs!) ----------
  else if (spec.preset === "anime3d_female_pixie") {
    const partPt = skullPt(0.24, 0.40, 0.022);

    // Short chic layered pixie crown & nape hugging skull closely with feathery tapered ends
    const pixieCrown: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number }> = [
      { pts: [partPt, skullPt(0.52, -0.82, 0.064), skullPt(0.98, -1.18, 0.062), skullPt(1.42, -1.26, 0.028)], w0: 0.084, wM: 0.100, roll: -0.16 },
      { pts: [partPt, skullPt(0.56, 0.96, 0.058), skullPt(1.02, 1.24, 0.054), skullPt(1.42, 1.32, 0.026)], w0: 0.080, wM: 0.094, roll: 0.16 },
      { pts: [partPt, skullPt(0.68, -1.56, 0.062), skullPt(1.26, -1.72, 0.058), skullPt(1.86, -1.78, 0.032)], w0: 0.086, wM: 0.102, roll: -0.12 },
      { pts: [partPt, skullPt(0.68, 1.58, 0.062), skullPt(1.26, 1.74, 0.058), skullPt(1.86, 1.80, 0.032)], w0: 0.086, wM: 0.102, roll: 0.12 },
      { pts: [partPt, skullPt(0.76, -2.28, 0.064), skullPt(1.44, -2.42, 0.062), skullPt(2.14, -2.48, 0.038)], w0: 0.088, wM: 0.104, roll: -0.08 },
      { pts: [partPt, skullPt(0.76, 2.30, 0.064), skullPt(1.44, 2.44, 0.062), skullPt(2.14, 2.50, 0.038)], w0: 0.088, wM: 0.104, roll: 0.08 },
      { pts: [partPt, skullPt(0.84, Math.PI, 0.066), skullPt(1.56, Math.PI, 0.064), skullPt(2.26, Math.PI, 0.040)], w0: 0.090, wM: 0.106, roll: 0.0 },
    ];
    for (const c of pixieCrown) {
      addAnimeLock3D(g, c.pts, c.w0, c.wM, hairMat, inkBack, {
        thickRatio: 0.56,
        roll: c.roll,
        layerAo: 0.90,
        inkWidth: 0.0105,
      });
    }

    // Feathery asymmetric side-swept pixie bangs casting crisp delicate forehead shadows!
    const bangPivot = skullPt(0.30, 0.36, 0.028);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 773, 0.54 * swayAmp, -1);
    const pixieBangs: Array<{ pts: THREE.Vector3[]; w0: number; wM: number; roll: number }> = [
      { pts: [partPt, skullPt(0.56, 0.12, 0.082), skullPt(0.92, -0.24, 0.088), skullPt(1.22, -0.58, 0.056)], w0: 0.068, wM: 0.086, roll: -0.14 },
      { pts: [partPt, skullPt(0.62, -0.14, 0.080), skullPt(1.00, -0.48, 0.084), skullPt(1.28, -0.82, 0.050)], w0: 0.064, wM: 0.080, roll: -0.18 },
      { pts: [skullPt(0.28, 0.36, 0.038), skullPt(0.62, 0.22, 0.094), skullPt(1.00, 0.04, 0.092), skullPt(1.24, -0.12, 0.060)], w0: 0.048, wM: 0.062, roll: -0.08 },
      { pts: [partPt, skullPt(0.60, 0.68, 0.072), skullPt(0.98, 0.92, 0.074), skullPt(1.26, 0.96, 0.044)], w0: 0.060, wM: 0.074, roll: 0.18 },
      { pts: [skullPt(0.36, 0.44, 0.034), skullPt(0.74, 0.56, 0.084), skullPt(1.12, 0.46, 0.080), skullPt(1.24, 0.38, 0.052)], w0: 0.042, wM: 0.054, roll: 0.12 },
    ];
    for (const b of pixieBangs) {
      addAnimeLock3D(bangGrp, b.pts, b.w0, b.wM, hairMat, inkBack, {
        thickRatio: 0.58,
        roll: b.roll,
        layerAo: 1.0,
        pivot: bangPivot,
        inkWidth: 0.010,
        castShadow: true,
      });
    }

    // Feathery ear-tuck temple points
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.80, sg * 1.16, 0.024);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 787 : 797, 0.54 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [skullPt(0.78, sg * 1.14, 0.024), skullPt(1.18, sg * 1.24, 0.054), skullPt(1.58, sg * 1.10, 0.034)],
        0.048,
        0.060,
        hairMat,
        inkBack,
        { thickRatio: 0.56, roll: sg * 0.20, layerAo: 0.98, pivot: pCheek, inkWidth: 0.0095 }
      );
    }
  }

  // ---------- FEMALE 8: anime3d_female_half_up (Half-up tied crown with ribbon + flowing layered lower 3D locks — Pinoy Ate!) ----------
  else if (spec.preset === "anime3d_female_half_up") {
    const partTop = skullPt(0.18, 0.0, 0.024);
    const clipAnchor = skullPt(0.86, Math.PI, 0.064);
    const tieMat = paintMat({
      color: spec.tieColor ?? "#D85870",
      shade: [0.72, 0.58, 0.62],
      bright: 0.06,
      rim: 0.10,
      sheen: 0,
      roughness: 0.86,
      paint: 0.78,
      light,
    });

    // Upper half swept back cleanly from temples into the half-up ribbon clip!
    for (const sg of [-1, 1] as const) {
      addAnimeLock3D(
        g,
        [skullPt(0.56, sg * 0.88, 0.030), skullPt(0.68, sg * 1.56, 0.066), skullPt(0.82, sg * 2.42, 0.070), clipAnchor],
        0.078,
        0.094,
        hairMat,
        inkBack,
        { thickRatio: 0.56, roll: sg * 0.12, layerAo: 0.94, inkWidth: 0.0105 }
      );
    }
    // Ribbon bow clip at back crown
    for (const [dx, rz] of [[-0.085, 0.24], [0.085, -0.24]] as const) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 8, 16), tieMat);
      loop.position.copy(clipAnchor).add(new THREE.Vector3(dx, 0.01, -0.02));
      loop.rotation.set(0.25, 0, rz);
      g.add(loop);
    }

    // Flowing lower multi-layered 3D back locks + upper half-ponytail cascade!
    const backPivot = skullPt(1.24, Math.PI, 0.032);
    const backGrp = makeSwayPivot(g, "backTail", backPivot, 809, 0.92 * swayAmp, 1);
    const lowerPhis = [Math.PI - 1.32, Math.PI - 0.92, Math.PI - 0.52, Math.PI - 0.16, Math.PI + 0.16, Math.PI + 0.52, Math.PI + 0.92, Math.PI + 1.32];
    for (let i = 0; i < lowerPhis.length; i++) {
      const phi = lowerPhis[i];
      const sx = Math.sin(phi);
      const cz = Math.cos(phi);
      addAnimeLock3D(
        backGrp,
        [
          skullPt(1.18, phi, 0.044),
          new THREE.Vector3(sx * 0.62, -0.22, cz * 0.62 - 0.04),
          new THREE.Vector3(sx * 0.68, -0.60, cz * 0.64 - 0.06),
          new THREE.Vector3(sx * 0.60, -0.88 - (i % 2) * 0.06, cz * 0.56 - 0.02),
        ],
        0.092,
        0.110,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: (i - 3.5) * 0.06, layerAo: i % 2 === 0 ? 0.92 : 0.84, pivot: backPivot, inkWidth: 0.0115 }
      );
    }
    // Upper half-up bouncy mini-ponytail cascading over the lower hair!
    for (const [dx, len] of [[-0.14, 0.68], [0.0, 0.76], [0.14, 0.68]] as const) {
      addAnimeLock3D(
        backGrp,
        [
          clipAnchor,
          clipAnchor.clone().add(new THREE.Vector3(dx, 0.10, -0.16)),
          clipAnchor.clone().add(new THREE.Vector3(dx * 1.4, -len * 0.50, -0.22)),
          clipAnchor.clone().add(new THREE.Vector3(dx * 1.6, -len, -0.14)),
        ],
        0.072,
        0.088,
        hairMat,
        inkBack,
        { thickRatio: 0.62, roll: dx * 1.4, layerAo: 0.98, pivot: backPivot, inkWidth: 0.011 }
      );
    }

    // Soft parted bangs + cheek-framing locks
    const bangPivot = skullPt(0.30, 0.0, 0.028);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 811, 0.52 * swayAmp, 1);
    for (const [p0, p1, thE, wM] of [[-0.08, 0.04, 1.24, 0.066], [-0.34, -0.30, 1.22, 0.072], [0.24, 0.34, 1.22, 0.072], [-0.62, -0.68, 1.26, 0.068], [0.56, 0.68, 1.26, 0.068]] as const) {
      addAnimeLock3D(
        bangGrp,
        [partTop, skullPt(0.58, p0, 0.078), skullPt(0.96, p1, 0.086), skullPt(thE, p1, 0.056)],
        wM * 0.78,
        wM,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: p1 * 0.16, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.010, castShadow: true }
      );
    }
    for (const sg of [-1, 1] as const) {
      const pCheek = skullPt(0.76, sg * 1.12, 0.028);
      const cGrp = makeSwayPivot(g, sg < 0 ? "cheekR" : "cheekL", pCheek, sg < 0 ? 821 : 823, 0.80 * swayAmp, sg);
      addAnimeLock3D(
        cGrp,
        [skullPt(0.74, sg * 1.10, 0.028), skullPt(1.18, sg * 1.22, 0.066), new THREE.Vector3(sg * 0.52, -0.34, 0.18), new THREE.Vector3(sg * 0.44, -0.66, 0.18)],
        0.060,
        0.074,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.16, layerAo: 0.98, pivot: pCheek, inkWidth: 0.0105 }
      );
    }
  }

  // ---------- FEMALE 9: anime3d_female_low_bun_lola (Neat low nape pusod bun + soft parted front waves — Filipino Lola / Teacher!) ----------
  else if (spec.preset === "anime3d_female_low_bun_lola") {
    const partTop = skullPt(0.18, 0.0, 0.022);
    const bunAnchor = skullPt(1.88, Math.PI, 0.056);
    const bunCenter = skullPt(1.88, Math.PI, 0.168);

    // Dignified soft parted front waves sweeping smoothly back along the temples into the low nape pusod bun!
    const bangPivot = skullPt(0.28, 0.0, 0.026);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 827, 0.30 * swayAmp, 1);
    for (const sg of [-1, 1] as const) {
      // Soft undulating front temple wave
      addAnimeLock3D(
        bangGrp,
        [
          partTop,
          skullPt(0.58, sg * 0.44, 0.064),
          skullPt(0.96, sg * 0.96, 0.066),
          skullPt(1.36, sg * 1.48, 0.062),
          skullPt(1.74, sg * 2.24, 0.058),
          bunAnchor,
        ],
        0.088,
        0.106,
        hairMat,
        inkBack,
        { thickRatio: 0.60, roll: sg * 0.12, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.011, castShadow: true, segL: 22 }
      );
      // Secondary upper smooth wave sweeping back
      addAnimeLock3D(
        g,
        [
          partTop,
          skullPt(0.54, sg * 0.92, 0.062),
          skullPt(1.06, sg * 1.56, 0.064),
          skullPt(1.62, sg * 2.38, 0.060),
          bunAnchor,
        ],
        0.090,
        0.108,
        hairMat,
        inkBack,
        { thickRatio: 0.58, roll: sg * 0.10, layerAo: 0.94, inkWidth: 0.011 }
      );
      // Delicate soft brow wave curl framing forehead
      addAnimeLock3D(
        bangGrp,
        [partTop, skullPt(0.58, sg * 0.22, 0.068), skullPt(0.90, sg * 0.64, 0.066), skullPt(1.18, sg * 1.08, 0.044)],
        0.064,
        0.078,
        hairMat,
        inkBack,
        { thickRatio: 0.56, roll: sg * 0.14, layerAo: 1.0, pivot: bangPivot, inkWidth: 0.010, castShadow: true }
      );
    }

    // Neat sculpted low nape pusod bun (coiled smooth 3D spline loops + classic tortoiseshell hairpin!)
    const bunGrp = makeSwayPivot(g, "backTail", bunAnchor, 829, 0.34 * swayAmp, 1);
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2;
      const a1 = a0 + 1.25;
      const a2 = a0 + 2.45;
      const rBun = 0.172;
      const ptAt = (ang: number, rad: number) =>
        bunCenter.clone().add(new THREE.Vector3(Math.cos(ang) * rad * 1.12, Math.sin(ang) * rad * 0.88, -Math.sin(ang) * rad * 0.45));
      addAnimeLock3D(
        bunGrp,
        [ptAt(a0, rBun * 0.84), ptAt(a1, rBun), ptAt(a2, rBun * 0.88)],
        0.082,
        0.096,
        hairMat,
        inkBack,
        { thickRatio: 0.72, roll: (k % 2 ? 1 : -1) * 0.22, layerAo: 0.96, pivot: bunAnchor, inkWidth: 0.011, segL: 16 }
      );
    }
    // Classic Filipino tortoiseshell hairpin / peineta stick piercing the low bun cleanly
    const pinMat = paintMat({ color: spec.tieColor ?? "#8C4820", shade: [0.65, 0.45, 0.35], bright: 0.14, rim: 0.16, sheen: 0.2, roughness: 0.45, light });
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.52, 8), pinMat);
    pin.position.copy(bunCenter).sub(bunAnchor).add(new THREE.Vector3(0, 0.02, -0.02));
    pin.rotation.set(0.18, 0, 1.18);
    bunGrp.add(pin);
  }

  // ---------- FEMALE 10: anime3d_female_curly_voluminous (Rich layered 3D kulot spiral ringlets framing shoulders!) ----------
  else if (spec.preset === "anime3d_female_curly_voluminous") {
    const partTop = skullPt(0.18, 0.0, 0.024);

    // Rich voluminous layered 3D kulot spiral ringlets cascading all around cheeks & shoulders (ZERO sphere blobs!)
    const backPivot = skullPt(1.08, Math.PI, 0.036);
    const backGrp = makeSwayPivot(g, "backTail", backPivot, 839, 0.84 * swayAmp, 1);
    const ringletPhis = [
      -1.16, -1.52, -1.88, -2.26, -2.66, Math.PI, 2.66, 2.26, 1.88, 1.52, 1.16,
    ];
    for (let i = 0; i < ringletPhis.length; i++) {
      const phi = ringletPhis[i];
      const sx = Math.sin(phi);
      const cz = Math.cos(phi);
      const tx = Math.cos(phi);
      const tz = -Math.sin(phi);
      const outer = i % 2 === 0;
      const rad = outer ? 0.086 : 0.072;
      const lenY = outer ? 0.88 : 0.76;
      const rBase = outer ? 0.62 : 0.55;
      const start = skullPt(0.74, phi, outer ? 0.056 : 0.036);
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 9; k++) {
        const f = k / 9;
        const ang = f * Math.PI * 2 * 2.15 + i * 1.1;
        const coilR = rad * Math.sin(Math.min(1, f * 1.35) * Math.PI * 0.82);
        const y = THREE.MathUtils.lerp(start.y, start.y - lenY, f);
        const radial = THREE.MathUtils.lerp(0.54, rBase + 0.12 * Math.sin(f * Math.PI), f) + Math.cos(ang) * coilR * 0.75;
        const tang = Math.sin(ang) * coilR;
        pts.push(new THREE.Vector3(sx * radial + tx * tang, y, cz * radial + tz * tang));
      }
      addAnimeLock3D(backGrp, pts, 0.082, 0.098, hairMat, inkBack, {
        thickRatio: 0.72,
        roll: (i % 2 ? 1 : -1) * 0.28,
        layerAo: outer ? 0.96 : 0.86,
        pivot: backPivot,
        inkWidth: 0.011,
        segL: 26,
      });
    }

    // Voluminous spiral forehead & cheek framing kulot ringlets casting soft shadows!
    const bangPivot = skullPt(0.28, 0.0, 0.032);
    const bangGrp = makeSwayPivot(g, "bangs", bangPivot, 853, 0.64 * swayAmp, 1);
    const curlyBangs: Array<[number, number, number]> = [
      [-0.64, 1.32, 0.052],
      [-0.34, 1.24, 0.054],
      [-0.06, 1.22, 0.056],
      [ 0.24, 1.24, 0.054],
      [ 0.56, 1.30, 0.052],
    ];
    for (let i = 0; i < curlyBangs.length; i++) {
      const [phi, thE, coilR] = curlyBangs[i];
      const pts: THREE.Vector3[] = [partTop];
      for (let k = 1; k <= 5; k++) {
        const f = k / 5;
        const th = THREE.MathUtils.lerp(0.28, thE, f);
        const ph = phi + Math.sin(f * Math.PI * 2.4 + i) * 0.14;
        const lift = 0.052 + Math.sin(f * Math.PI) * (0.052 + coilR * 0.45);
        pts.push(skullPt(th, ph, lift));
      }
      addAnimeLock3D(bangGrp, pts, 0.064, 0.078, hairMat, inkBack, {
        thickRatio: 0.68,
        roll: (i - 2) * 0.16,
        layerAo: 1.0,
        pivot: bangPivot,
        inkWidth: 0.010,
        castShadow: true,
        segL: 20,
      });
    }
  }

  hairCache.set(key, g);
  const out = g.clone(true);
  if (motion) applyProceduralHairSway(out, motion);
  return out;
}

// ============================================================================
// ZERO-CLIPPING CROWN TUCK ENGINE (Guarantees 0 Hair Spikes Poking Through Hats!)
// ============================================================================

export interface HeadpropTuckZone {
  type: string;
  /** Hat local Y above head center where dome starts (below brimY bangs/sides/nape peek freely!) */
  brimY: number;
  /** Inner dome horizontal radius in D (hair vertices above brimY clamp strictly inside domeRadius - margin) */
  domeRadius: number;
  /** Inner dome vertical radius in D */
  domeRadiusY: number;
  /** Pitch tilt of the hat around X in radians (+ tilts back, - tilts forward) */
  tiltRad: number;
  /** When true (baseball_cap_backward), exempts the front strap opening so bangs peek through */
  openFrontSlot?: boolean;
  /** When true (headband_cloth), gently indents only the narrow forehead band strip without flattening the crown */
  isBandOnly?: boolean;
}

/**
 * Mathematically compresses/tucks upper crown hair locks strictly underneath a headprop's inner dome
 * (`0` hair vertices poking through caps, hats, or helmets!), while preserving forehead bangs below the brim,
 * side/cheek locks, nape hair, braids, and ponytails peeking out naturally!
 * Clones BufferGeometries before modifying so cached hair templates are never mutated.
 */
export function tuckHairUnderHeadprop(
  hairRoot: THREE.Object3D,
  zone: HeadpropTuckZone
): { tuckedVertices: number; maxProtrusionMm: number } {
  const margin = 0.026; // >= 13 mm interior clearance strictly inside hat shell!
  const maxR = Math.max(0.46, zone.domeRadius - margin);
  const maxRy = Math.max(0.44, zone.domeRadiusY - margin);

  const tiltQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), zone.tiltRad);
  const invTiltQ = tiltQ.clone().invert();

  hairRoot.updateMatrixWorld(true);
  const rootInv = hairRoot.matrixWorld.clone().invert();
  const meshToRoot = new THREE.Matrix4();
  const rootToMesh = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const vHat = new THREE.Vector3();
  let tuckedVertices = 0;

  hairRoot.traverse((o) => {
    // Hide vertical ahoge under solid domes so it never clips through hat tops!
    if (!zone.isBandOnly && o.userData?.hairSwayRole === "ahoge") {
      o.visible = false;
      return;
    }
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const srcPos = mesh.geometry.getAttribute("position");
    if (!srcPos) return;

    // Clone geometry so shared hairCache templates are NEVER mutated
    const geo = mesh.geometry.clone();
    mesh.geometry = geo;
    const pos = geo.getAttribute("position");

    meshToRoot.multiplyMatrices(rootInv, mesh.matrixWorld);
    rootToMesh.copy(meshToRoot).invert();

    let dirty = false;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(meshToRoot);
      vHat.copy(v).applyQuaternion(invTiltQ);

      if (zone.isBandOnly) {
        // Headband: gently indent only the narrow forehead/temple band strip (leaves full crown hair free!)
        const bandHalfH = 0.068;
        const dy = Math.abs(vHat.y - zone.brimY);
        if (dy < bandHalfH) {
          const w = 1 - dy / bandHalfH;
          const rHoriz = Math.hypot(vHat.x, vHat.z);
          const limit = zone.domeRadius - 0.014;
          if (rHoriz > limit) {
            const targetR = THREE.MathUtils.lerp(rHoriz, limit, w);
            const sc = targetR / Math.max(1e-5, rHoriz);
            vHat.x *= sc;
            vHat.z *= sc;
            v.copy(vHat).applyQuaternion(tiltQ).applyMatrix4(rootToMesh);
            pos.setXYZ(i, v.x, v.y, v.z);
            dirty = true;
            tuckedVertices++;
          }
        }
        continue;
      }

      // Solid dome headprops (caps, hats, helmets): leave bangs below brim, side locks & nape hair untouched!
      if (vHat.y <= zone.brimY - 0.01) continue;

      // Backward cap front strap-arch exemption lets forehead bangs peek out naturally!
      if (zone.openFrontSlot && vHat.z > 0.32 && Math.abs(vHat.x) < 0.17 && vHat.y < zone.brimY + 0.13) {
        continue;
      }

      // Smooth transition across the 0.06 D band right at the brim edge, full clamp above!
      const blend = THREE.MathUtils.smoothstep(vHat.y, zone.brimY - 0.01, zone.brimY + 0.055);
      const normD = Math.sqrt(
        (vHat.x * vHat.x) / (maxR * maxR) +
        (vHat.y * vHat.y) / (maxRy * maxRy) +
        (vHat.z * vHat.z) / (maxR * maxR)
      );
      if (normD > 1.0) {
        const targetScale = THREE.MathUtils.lerp(1.0, 1.0 / normD, blend);
        vHat.multiplyScalar(targetScale);
        v.copy(vHat).applyQuaternion(tiltQ).applyMatrix4(rootToMesh);
        pos.setXYZ(i, v.x, v.y, v.z);
        dirty = true;
        tuckedVertices++;
      }
    }

    if (dirty) {
      pos.needsUpdate = true;
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
    }
  });

  // Measure worst remaining protrusion above brimY + 0.06 inside the solid dome
  let maxProtrusionD = 0;
  if (!zone.isBandOnly) {
    hairRoot.updateMatrixWorld(true);
    hairRoot.traverse((o) => {
      if (!o.visible) return;
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const pos = mesh.geometry.getAttribute("position");
      if (!pos) return;
      meshToRoot.multiplyMatrices(rootInv, mesh.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(meshToRoot);
        vHat.copy(v).applyQuaternion(invTiltQ);
        if (vHat.y < zone.brimY + 0.06) continue;
        if (zone.openFrontSlot && vHat.z > 0.32 && Math.abs(vHat.x) < 0.17 && vHat.y < zone.brimY + 0.13) continue;
        const normOut = Math.sqrt(
          (vHat.x * vHat.x) / (zone.domeRadius * zone.domeRadius) +
          (vHat.y * vHat.y) / (zone.domeRadiusY * zone.domeRadiusY) +
          (vHat.z * vHat.z) / (zone.domeRadius * zone.domeRadius)
        );
        if (normOut > 1.0) {
          maxProtrusionD = Math.max(maxProtrusionD, (normOut - 1.0) * zone.domeRadius);
        }
      }
    });
  }

  hairRoot.userData.crownTuckedFor = zone.type;
  return { tuckedVertices, maxProtrusionMm: maxProtrusionD * 500 };
}

// ============================================================================
// HAIRDECK .GLB LOADER + AUTO-FIT + DETERMINISTIC HairGen_* SPRING-BONE DRIVER
// ============================================================================

const HAIR_BONE_PATTERN = /^(HairGen_|hair_|haircard|bang|ponytail|braid|strand|lock)/i;

/**
 * Detects HairDeck skinned `HairGen_*` (or any hair bone chain) hierarchies inside a loaded `.glb`.
 * Captures each bone's initial bind-pose quaternion in `bone.userData.hairRestQuat` so repeated
 * out-of-order Remotion frame evaluations stay 100% deterministic with zero cumulative drift.
 */
export function detectHairBones(root: THREE.Object3D): THREE.Bone[][] {
  const allBones: THREE.Bone[] = [];
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) {
      const b = o as THREE.Bone;
      if (!b.userData.hairRestQuat) {
        b.userData.hairRestQuat = b.quaternion.clone();
      }
      allBones.push(b);
    }
  });
  if (allBones.length === 0) return [];

  const matched = allBones.filter((b) => HAIR_BONE_PATTERN.test(b.name));
  const pool = new Set<THREE.Bone>(matched.length > 0 ? matched : allBones);

  // Chain roots are bones in the pool whose parent is NOT in the pool
  const roots = [...pool].filter((b) => !(b.parent && pool.has(b.parent as THREE.Bone)));
  const chains: THREE.Bone[][] = [];

  const collectChain = (start: THREE.Bone, prefix: THREE.Bone[]) => {
    const cur = [...prefix, start];
    const childBones = start.children.filter((c) => pool.has(c as THREE.Bone)) as THREE.Bone[];
    if (childBones.length === 0) {
      chains.push(cur);
      return;
    }
    for (const ch of childBones) collectChain(ch, cur);
  };

  for (const r of roots) collectChain(r, []);
  return chains;
}

/**
 * Drives all detected HairDeck `HairGen_*` / hair bone chains with our pure-frame deterministic
 * spring-bone solver (Remotion-safe: bit-identical at any arbitrary frame `f`!).
 * Returns total driven bone count.
 */
export function applyHairSpringBones(root: THREE.Object3D, motion?: HairMotionInput): number {
  const chains = detectHairBones(root);
  if (chains.length === 0) return 0;

  const euler = new THREE.Euler(0, 0, 0, "XYZ");
  const deltaQ = new THREE.Quaternion();
  const visited = new Set<THREE.Bone>();

  chains.forEach((chain, chainIdx) => {
    chain.forEach((bone, depth) => {
      if (visited.has(bone)) return;
      visited.add(bone);

      const restQ = (bone.userData.hairRestQuat as THREE.Quaternion | undefined) ?? bone.quaternion.clone();
      if (!bone.userData.hairRestQuat) bone.userData.hairRestQuat = restQ.clone();

      const sideSign = bone.position.x < -1e-4 ? -1 : 1;
      const [rx, ry, rz] = evaluateHairSpringSway(motion, {
        depth: depth + 0.5,
        seed: chainIdx * 7.3 + depth * 1.9,
        amp: 0.72,
        sideSign,
      });
      euler.set(rx, ry, rz);
      deltaQ.setFromEuler(euler);
      bone.quaternion.copy(restQ).multiply(deltaQ);
      bone.updateMatrix();
    });
  });

  root.updateMatrixWorld(true);
  return visited.size;
}

/** Builds a pushed-normal inverted-hull #2B1B12 ink geometry for a static HairDeck mesh. */
function makePushedInkGeometry(srcGeo: THREE.BufferGeometry, width: number): THREE.BufferGeometry {
  const g = srcGeo.clone();
  if (!g.getAttribute("normal")) g.computeVertexNormals();
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  if (pos && nor) {
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(
        i,
        pos.getX(i) + nor.getX(i) * width,
        pos.getY(i) + nor.getY(i) * width,
        pos.getZ(i) + nor.getZ(i) * width
      );
    }
    pos.needsUpdate = true;
  }
  return g;
}

/**
 * Auto-fits a loaded HairDeck `.glb` hair card hierarchy snugly onto the character's head ellipsoid
 * (`0 mm` crown gap), enforces matte hair PBR (`roughness >= 0.85`, `metalness = 0`), preserves
 * HairDeck's per-card vertex/UV colors, and attaches an optional subtle `#2B1B12` inverted-hull ink outline.
 */
export function fitHairGlbToSkull(
  rawRoot: THREE.Object3D,
  opts: Omit<HairGlbSpec, "hairGlb"> = {}
): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = "hairdeck_glb_fitted";
  wrapper.userData.hairGlb = true;
  wrapper.userData.sculptedHair = true;
  wrapper.userData.hairCardStyle = true;
  wrapper.userData.skullGapMm = 0;
  wrapper.userData.hairRoughness = 0.88;

  const model = rawRoot;
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  if (!box.isEmpty()) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Auto-scale so hair width hugs the head ellipsoid snugly (target ~1.12x skull diameter = 1.129 D)
    const horiz = Math.max(size.x, size.z, 1e-4);
    const targetSpan = SNUG_R * 2 * 1.12 * (opts.hairScale ?? 1.0);
    const s = targetSpan / horiz;
    model.scale.multiplyScalar(s);
    model.updateMatrixWorld(true);

    // Seat crown top snugly onto SNUG_RY + 0.055 D (0 mm floating gap above head crown!)
    const scaledBox = new THREE.Box3().setFromObject(model);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    const [ox, oy, oz] = opts.hairOffset ?? [0, 0, 0];
    model.position.x += -scaledCenter.x + ox;
    model.position.z += -scaledCenter.z + oz;
    model.position.y += (SNUG_RY + 0.055) - scaledBox.max.y + oy;
    model.updateMatrixWorld(true);
  }

  const inkWidth = opts.hairInkWidth ?? 0.012;
  const inkOutlineMat = inkWidth > 0 ? inkMat(INK, THREE.BackSide) : null;
  const inkHulls: Array<{ parent: THREE.Object3D; hull: THREE.Mesh }> = [];

  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.hairCardRibbon = true;

    const hasVertexColors = Boolean(mesh.geometry?.getAttribute("color"));
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const upgraded = mats.map((m) => {
      const src = m as THREE.MeshStandardMaterial & { map?: THREE.Texture; alphaMap?: THREE.Texture; color?: THREE.Color };
      const std =
        src && "isMeshStandardMaterial" in src
          ? (src.clone() as THREE.MeshStandardMaterial)
          : new THREE.MeshStandardMaterial({
              color: src?.color ? src.color.clone() : new THREE.Color("#ffffff"),
              map: src?.map ?? null,
              alphaMap: src?.alphaMap ?? null,
            });
      // Enforce matte hair PBR (roughness >= 0.85, metalness = 0) while preserving HairDeck vertex/UV colors!
      std.roughness = Math.max(0.85, std.roughness ?? 0.90);
      std.metalness = 0;
      std.side = THREE.DoubleSide;
      std.envMapIntensity = 0.65;
      std.vertexColors = hasVertexColors;
      if (opts.color) std.color.set(opts.color);
      if (std.alphaMap || std.transparent) {
        std.alphaTest = Math.max(0.32, std.alphaTest || 0.35);
        std.transparent = false;
      }
      std.needsUpdate = true;
      return std;
    });
    mesh.material = upgraded.length === 1 ? upgraded[0] : upgraded;

    // Optional subtle #2B1B12 inverted-hull ink outline (static meshes get normal-extruded hull; SkinnedMesh keeps clean bones)
    if (inkOutlineMat && inkWidth > 0 && !(mesh as THREE.SkinnedMesh).isSkinnedMesh && mesh.geometry && mesh.parent) {
      const hull = new THREE.Mesh(makePushedInkGeometry(mesh.geometry, inkWidth), inkOutlineMat);
      hull.name = `${mesh.name || "hair"}_ink`;
      hull.position.copy(mesh.position);
      hull.quaternion.copy(mesh.quaternion);
      hull.scale.copy(mesh.scale);
      hull.userData.hairCardInk = true;
      inkHulls.push({ parent: mesh.parent, hull });
    }
  });

  for (const { parent, hull } of inkHulls) parent.add(hull);

  // Register bind-pose quaternions for any HairGen_* / hair bone chains right after fitting
  detectHairBones(model);
  wrapper.add(model);
  return wrapper;
}

function hairGlbKey(url: string, opts: Omit<HairGlbSpec, "hairGlb"> = {}): string {
  return JSON.stringify([url, opts.hairScale ?? 1, opts.hairOffset ?? [0, 0, 0], opts.hairInkWidth ?? 0.012, opts.color ?? ""]);
}

/**
 * Asynchronously preloads and auto-fits a HairDeck `.glb` mesh via `kit/gltf_loader.ts` so synchronous
 * `buildCharacter(...)` calls can clone & animate it deterministically on every Remotion frame.
 */
export async function preloadHairGlb(
  url: string,
  opts: Omit<HairGlbSpec, "hairGlb"> = {}
): Promise<THREE.Group | null> {
  const key = hairGlbKey(url, opts);
  const hit = hairGlbCache.get(key);
  if (hit) return cloneSkinned(hit) as THREE.Group;

  let pending = hairGlbPending.get(key);
  if (!pending) {
    pending = (async () => {
      const loaded = await loadPolyHavenGltf(url, { ground: false, centerXZ: false });
      if (!loaded) return null;
      const fitted = fitHairGlbToSkull(loaded, opts);
      hairGlbCache.set(key, fitted);
      if (!hairGlbCache.has(url)) hairGlbCache.set(url, fitted);
      return fitted;
    })();
    hairGlbPending.set(key, pending);
  }
  const tpl = await pending;
  return tpl ? (cloneSkinned(tpl) as THREE.Group) : null;
}

/**
 * Synchronously clones an already-preloaded HairDeck `.glb` mesh (with SkinnedMesh bone preservation!)
 * and evaluates its deterministic spring-bone pose for the current frame. Returns null if not yet preloaded.
 */
export function getPreloadedHairGlb(
  url: string,
  opts: Omit<HairGlbSpec, "hairGlb"> = {},
  motion?: HairMotionInput
): THREE.Group | null {
  const key = hairGlbKey(url, opts);
  const hit = hairGlbCache.get(key) ?? hairGlbCache.get(url);
  if (!hit) return null;
  const inst = cloneSkinned(hit) as THREE.Group;
  detectHairBones(inst);
  if (motion) applyHairSpringBones(inst, motion);
  return inst;
}

/** Registers a pre-built/in-memory HairDeck Object3D into the sync cache (useful for procedural/test rigs). */
export function registerHairGlbTemplate(
  url: string,
  rawRoot: THREE.Object3D,
  opts: Omit<HairGlbSpec, "hairGlb"> = {}
): THREE.Group {
  const fitted = fitHairGlbToSkull(rawRoot, opts);
  hairGlbCache.set(hairGlbKey(url, opts), fitted);
  hairGlbCache.set(url, fitted);
  return fitted;
}
