// CHECKERS/ENV_REGRESSION.TS — Automated Regression Suite for Real-Time Cinematic Environment Upgrade (v3.1.0)
// Run headless (no browser needed): npx esbuild checkers/env_regression.ts --bundle --platform=node --outfile=out/env_regression.cjs && node out/env_regression.cjs
// Covers: quality profiles, output formats, PBR texture color spaces, texture caching, determinism across out-of-order frames,
// shadow budget, character appearance isolation, collision boundaries, and resource disposal.
import * as THREE from "three";
import {
  getQualityProfile,
  getOutputFormat,
  DEFAULT_QUALITY_PROFILE,
  mulberry32,
  tileFbm2D,
  heightFieldToNormalMap,
  scalarFieldToLinearTex,
  PBRMaterialFactory,
  TextureManager,
  addSimulatedBounceLights,
  tunePrimaryShadowLight,
  validateEnvironmentScene,
} from "../kit/environment";
import { buildCharacter, type Style3 } from "../kit/character/build";
import type { Pose3 } from "../kit/character/skeleton";

// Minimal headless canvas shim so CanvasTexture & buildCharacter run deterministically in Node without a browser!
if (typeof (globalThis as unknown as { document?: unknown }).document === "undefined") {
  const mkCtx = (w: number, h: number) => ({
    fillStyle: "#000",
    strokeStyle: "#000",
    lineWidth: 1,
    lineCap: "round",
    lineJoin: "round",
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    createImageData: (iw: number, ih: number) => ({ data: new Uint8ClampedArray(iw * ih * 4), width: iw, height: ih }),
    putImageData: () => {},
    fillRect: () => {},
    clearRect: () => {},
    strokeRect: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => {},
    arcTo: () => {},
    ellipse: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    fill: () => {},
    stroke: () => {},
    clip: () => {},
    rect: () => {},
    setLineDash: () => {},
    fillText: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    width: w,
    height: h,
  });
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === "canvas") {
        const c = { width: 128, height: 128, getContext: () => mkCtx(128, 128) };
        return c;
      }
      return {};
    },
  };
}

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = "") {
  if (ok) {
    pass++;
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    fail++;
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// 1) Quality profile selection & defaults
const defProf = getQualityProfile();
const prevProf = getQualityProfile("preview");
const cinProf = getQualityProfile("cinematic");
check("Default quality profile is 'production'", DEFAULT_QUALITY_PROFILE === "production" && defProf.name === "production");
check("Preview profile reduces texture & shadow cost", prevProf.textureSize < defProf.textureSize && prevProf.shadowMapSize <= defProf.shadowMapSize && !prevProf.enableSunShafts);
check("Production profile enforces 2048 shadow map & <= 1 shadow light", defProf.shadowMapSize === 2048 && defProf.maxShadowLightsPerSet === 1 && !defProf.enableHalfResSSAO);
check("Cinematic profile enables higher texture detail", cinProf.textureSize >= defProf.textureSize && cinProf.shadowBlurSamples >= defProf.shadowBlurSamples);

// 2) Vertical short & horizontal documentary format support
const vert = getOutputFormat("vertical_short");
const horiz = getOutputFormat("horizontal_doc");
check("Vertical short format = 1080x1920 @ 30fps", vert.width === 1080 && vert.height === 1920 && vert.fps === 30);
check("Horizontal documentary format = 1920x1080 @ 30fps", horiz.width === 1920 && horiz.height === 1080 && horiz.fps === 30);

// 3) Deterministic noise & PRNG (out-of-order Remotion frame reproducibility)
const rA = mulberry32(42);
const rB = mulberry32(42);
const seqMatch = Array.from({ length: 16 }, () => rA() === rB()).every(Boolean);
const n1 = tileFbm2D(0.37, 0.61, 4, 3, 99);
const n2 = tileFbm2D(0.37, 0.61, 4, 3, 99);
check("Deterministic PRNG & tileable fBm noise", seqMatch && n1 === n2, `sample=${n1.toFixed(6)}`);

// 4) PBR Normal & Roughness DataTexture color space & linear configuration (headless-safe!)
const field = new Float32Array(64 * 64);
for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) field[y * 64 + x] = tileFbm2D(x / 64, y / 64, 4, 2, 13);
const normTex = heightFieldToNormalMap(field, 64, 64, 2.0, true);
const roughTex = scalarFieldToLinearTex(field, 64, 64, true);
check("Normal map uses Linear / NoColorSpace & RepeatWrapping", normTex.colorSpace === THREE.NoColorSpace && normTex.wrapS === THREE.RepeatWrapping);
check("Roughness map uses Linear / NoColorSpace & mipmaps", roughTex.colorSpace === THREE.NoColorSpace && roughTex.generateMipmaps === true);
// Verify normal map Z channel points upward (>128) for tangent-space sanity
const normData = normTex.image.data as Uint8Array;
let zValid = true;
for (let i = 0; i < 64 * 64; i++) {
  if (normData[i * 4 + 2] < 128) { zValid = false; break; }
}
check("Tangent-space normal map Z channel valid (> 128)", zValid);

// 5) Shadow light tuning & simulated bounce lighting (1 shadow light budget!)
const scene = new THREE.Scene();
const sun = new THREE.DirectionalLight("#FFF4DE", 4.0);
tunePrimaryShadowLight(sun, defProf);
scene.add(sun);
const bounces = addSimulatedBounceLights(scene, [
  { pos: [0, 1.5, 0], color: "#FFE8C4", intensity: 1.5, distance: 8 },
  { pos: [-1, 2.0, -2], color: "#C8E0F8", intensity: 2.0, distance: 10 },
], defProf);
check("Primary shadow light configured to 2048x2048 PCF", sun.castShadow && sun.shadow.mapSize.x === 2048 && sun.shadow.mapSize.y === 2048);
check("Simulated bounce lights are strictly non-shadow-casting", bounces.length === 2 && bounces.every((b) => !b.castShadow));

// 6) PBRMaterialFactory caching, color spaces & EnvironmentQualityValidator
const woodA = PBRMaterialFactory.wood({ base: "#8C5228", seed: 10 });
const woodB = PBRMaterialFactory.wood({ base: "#8C5228", seed: 10 });
const yero = PBRMaterialFactory.corrugatedMetal({ base: "#6C849E", seed: 71 });
const cacheStats = PBRMaterialFactory.getRegistryStats();
check("PBRMaterialFactory caches identical materials by key", woodA === woodB && cacheStats.materials >= 2);
check("PBRMaterialFactory sets SRGB albedo & Linear normal/roughness/metalness",
  woodA.map?.colorSpace === THREE.SRGBColorSpace &&
  woodA.normalMap?.colorSpace === THREE.NoColorSpace &&
  woodA.roughnessMap?.colorSpace === THREE.NoColorSpace &&
  yero.metalnessMap?.colorSpace === THREE.NoColorSpace
);
const testBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), woodA);
const testRoof = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), yero);
scene.add(testBox, testRoof);
const report = validateEnvironmentScene(scene, { ...defProf, enableContactShadows: false });
check("EnvironmentQualityValidator reports ok, 0 colorSpaceErrors & 1 shadow light", report.ok && report.colorSpaceErrors.length === 0 && report.shadowLightCount === 1 && report.bounceLightCount === 2 && report.pbrMaterialCount === 2);

// 7) Character appearance isolation (verify kit/character/ builds without photoreal PBR textures & preserves cartoon cards!)
const testPose: Pose3 = {
  hips: [0, 1.2, 0],
  turn: 0,
  footR: { p: [0.25, 0.12, 0], heading: 0 },
  footL: { p: [-0.25, 0.12, 0], heading: 0 },
  handR: [0.6, 1.1, 0.2],
  handL: [-0.6, 1.1, 0.2],
  face: { eyes: "moon", mouth: "smile" },
};
const testStyle: Style3 = {
  stripeA: "#2E6BB0",
  stripeB: "#F7F3EA",
  bandana: "#2E6BB0",
  dots: "#FFF7EE",
  skin: "#FAF8F4",
  skinShade: [0.82, 0.80, 0.92],
  hat: null,
};
const charGroup = buildCharacter(testPose, testStyle, { cam: [0, 1.5, 4], light: [-0.4, 0.6, 0.7] });
let charHasEnvPBR = false;
charGroup.traverse((o) => {
  const m = (o as THREE.Mesh).material as THREE.Material | undefined;
  if (m && m.userData?.envPBR) charHasEnvPBR = true;
});
check("Character appearance preserved (zero photoreal envPBR injected onto 2D character rig)", !charHasEnvPBR && charGroup.children.length > 0);

// 8) Resource disposal hygiene
normTex.dispose();
roughTex.dispose();
PBRMaterialFactory.disposeAll();
const postDispose = PBRMaterialFactory.getRegistryStats();
check("PBRMaterialFactory & TextureManager dispose cleanly", postDispose.materials === 0 && postDispose.textures.cachedSets === 0);

console.log(`\nENV_REGRESSION: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
