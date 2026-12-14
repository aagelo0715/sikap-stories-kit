// PHASE 5 · REAL-TIME CINEMATIC LIGHTING SYSTEM (Three.js Only)
// Supports: 1 primary shadow-casting directional sun, hemisphere fill, prefiltered HDRI/PMREM environment,
// non-shadow-casting bounce/fill lights, natural window slat shadows, lightweight contact AO,
// filmic/neutral tone mapping, subtle color grading, and optional depth-aware volumetric sunlight shafts.
import * as THREE from "three";
import { mountLight, palette, setSky, type Light } from "../../kit/light";
import type { SiteLight } from "../../kit/character/paint";
import type { LightingPresetId } from "../schema";
import type { V3 } from "../../kit/character/skeleton";

export interface LightingPresetConfig {
  id: LightingPresetId;
  label: string;
  /** Primary shadow-casting directional sun vector */
  sunDir: V3;
  sunColor: string;
  sunIntensity: number;
  shadowSoftness: number;
  /** Hemisphere sky/ground fill */
  skyColor: string;
  groundColor: string;
  hemiIntensity: number;
  /** Non-shadow-casting warm floor bounce & cool window rim fills */
  bounceLight: { pos: V3; color: string; intensity: number; distance: number };
  fillLight: { pos: V3; color: string; intensity: number; distance: number };
  /** Background / ambient mood */
  bgColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  /** Optional Poly Haven CC0 HDRI path relative to public/ */
  hdriPath?: string;
  envIntensity: number;
  /** Tone mapping & subtle color grading overlay */
  exposure: number;
  toneMapping: "neutral" | "aces";
  gradeCss: string;
  /** Optional volumetric sunlight shafts through classroom windows */
  sunShaftsDefault: boolean;
  sunShaftColor: string;
  /** Character dynamic shading (Mistake #1 guard: wired into applySiteLight) */
  characterSite: SiteLight & { shadowColor: string; shadowStrength: number; shadowLength: number };
}

export const LIGHTING_PRESETS: Record<LightingPresetId, LightingPresetConfig> = {
  classroom_afternoon: {
    id: "classroom_afternoon",
    label: "Philippine Tropical Afternoon Classroom (ACESFilmic Warm Sun)",
    // Sunlight angles down through left wall Capiz/jalousie windows (-x toward +x, +z)
    sunDir: [-0.76, 0.56, 0.32],
    sunColor: "#FFE2B0",
    sunIntensity: 3.15,
    shadowSoftness: 1.8,
    skyColor: "#CFE4FF",
    groundColor: "#E8C396",
    hemiIntensity: 0.95,
    bounceLight: { pos: [0.2, 0.45, -0.3], color: "#F5CA94", intensity: 0.72, distance: 8.5 },
    fillLight: { pos: [2.4, 2.3, 1.2], color: "#B8D6F8", intensity: 0.48, distance: 9.0 },
    bgColor: "#D8E8F5",
    fogColor: "#E8E2D6",
    fogNear: 9,
    fogFar: 28,
    hdriPath: "sky/kloppenheim_06_puresky_2k.hdr",
    envIntensity: 0.34,
    exposure: 1.04,
    toneMapping: "aces",
    gradeCss: "radial-gradient(ellipse 84% 76% at 48% 46%, rgba(255,244,224,0.03) 56%, rgba(36,24,14,0.22) 100%)",
    sunShaftsDefault: true,
    sunShaftColor: "#FFE6B0",
    characterSite: {
      color: "#FFF4E2",
      ambient: "#DFD4CC",
      shadowColor: "#2D385C",
      shadowStrength: 0.44,
      shadowLength: 1.35,
    },
  },
  classroom_morning: {
    id: "classroom_morning",
    label: "Crisp Morning Classroom",
    sunDir: [-0.68, 0.66, -0.25],
    sunColor: "#FFF2DC",
    sunIntensity: 2.8,
    shadowSoftness: 1.8,
    skyColor: "#DCEBFF",
    groundColor: "#DFC9B0",
    hemiIntensity: 1.2,
    bounceLight: { pos: [0.0, 0.5, -0.5], color: "#F0DFC6", intensity: 0.55, distance: 8.5 },
    fillLight: { pos: [2.6, 2.4, 0.5], color: "#CBE0FA", intensity: 0.52, distance: 9.0 },
    bgColor: "#DFEEFA",
    fogColor: "#EAF0F4",
    fogNear: 10,
    fogFar: 32,
    hdriPath: "sky/spruit_sunrise_2k.hdr",
    envIntensity: 0.32,
    exposure: 1.0,
    toneMapping: "neutral",
    gradeCss: "radial-gradient(ellipse 84% 78% at 50% 48%, rgba(255,255,255,0) 60%, rgba(26,34,48,0.18) 100%)",
    sunShaftsDefault: true,
    sunShaftColor: "#FFF0CE",
    characterSite: {
      color: "#FFF8EC",
      ambient: "#BFCDE6",
      shadowColor: "#2C3B5E",
      shadowStrength: 0.40,
      shadowLength: 1.15,
    },
  },
  classroom_dusk: {
    id: "classroom_dusk",
    label: "Late Afternoon Golden Dusk",
    sunDir: [-0.88, 0.34, 0.32],
    sunColor: "#FFC688",
    sunIntensity: 2.9,
    shadowSoftness: 2.4,
    skyColor: "#9AB4E6",
    groundColor: "#B88462",
    hemiIntensity: 0.85,
    bounceLight: { pos: [0.0, 0.5, -0.2], color: "#E8A26A", intensity: 0.85, distance: 8.0 },
    fillLight: { pos: [2.2, 2.5, 1.0], color: "#7B96D4", intensity: 0.58, distance: 9.0 },
    bgColor: "#C8A690",
    fogColor: "#D8B9A0",
    fogNear: 8,
    fogFar: 24,
    hdriPath: "sky/spruit_sunrise_2k.hdr",
    envIntensity: 0.28,
    exposure: 0.98,
    toneMapping: "neutral",
    gradeCss: "radial-gradient(ellipse 80% 72% at 46% 46%, rgba(255,190,120,0.06) 54%, rgba(36,18,16,0.30) 100%)",
    sunShaftsDefault: true,
    sunShaftColor: "#FFC980",
    characterSite: {
      color: "#FFE3C4",
      ambient: "#9BA8CE",
      shadowColor: "#28284A",
      shadowStrength: 0.48,
      shadowLength: 1.75,
    },
  },
  courtyard_golden: {
    id: "courtyard_golden",
    label: "Tropical Courtyard Golden Hour",
    sunDir: [-0.72, 0.48, 0.5],
    sunColor: "#FFDAA8",
    sunIntensity: 3.4,
    shadowSoftness: 1.6,
    skyColor: "#BBD9FF",
    groundColor: "#D9B890",
    hemiIntensity: 1.25,
    bounceLight: { pos: [0, 0.8, 1.5], color: "#F2C68C", intensity: 0.45, distance: 12 },
    fillLight: { pos: [3, 3, -2], color: "#9CC4F5", intensity: 0.35, distance: 12 },
    bgColor: "#C8E0F4",
    fogColor: "#DFECFA",
    fogNear: 25,
    fogFar: 180,
    hdriPath: "sky/spruit_sunrise_2k.hdr",
    envIntensity: 0.30,
    exposure: 1.0,
    toneMapping: "neutral",
    gradeCss: "radial-gradient(ellipse 82% 74% at 50% 48%, rgba(0,0,0,0) 60%, rgba(36,22,10,0.22) 100%)",
    sunShaftsDefault: false,
    sunShaftColor: "#FFE2AA",
    characterSite: {
      color: "#FFF0D8",
      ambient: "#B0C0E0",
      shadowColor: "#2E3A6C",
      shadowStrength: 0.46,
      shadowLength: 1.6,
    },
  },
  interior_warm_lamp: {
    id: "interior_warm_lamp",
    label: "Warm Evening Interior Lamp",
    sunDir: [0.25, 0.88, 0.40],
    sunColor: "#FFD79E",
    sunIntensity: 2.1,
    shadowSoftness: 2.6,
    skyColor: "#6B82B8",
    groundColor: "#785D48",
    hemiIntensity: 0.72,
    bounceLight: { pos: [0.3, 1.4, -0.4], color: "#FFC882", intensity: 1.1, distance: 7.5 },
    fillLight: { pos: [-2.4, 1.8, 1.0], color: "#6882BA", intensity: 0.45, distance: 8.5 },
    bgColor: "#24304E",
    fogColor: "#2F3956",
    fogNear: 8,
    fogFar: 24,
    hdriPath: "sky/rogland_moonlit_night_2k.hdr",
    envIntensity: 0.22,
    exposure: 1.04,
    toneMapping: "neutral",
    gradeCss: "radial-gradient(ellipse 78% 72% at 50% 46%, rgba(255,205,130,0.05) 52%, rgba(14,16,32,0.34) 100%)",
    sunShaftsDefault: false,
    sunShaftColor: "#FFD296",
    characterSite: {
      color: "#FFE2BC",
      ambient: "#7F8EB8",
      shadowColor: "#141A32",
      shadowStrength: 0.52,
      shadowLength: 1.0,
    },
  },
  nautical_afternoon: {
    id: "nautical_afternoon",
    label: "Nautical Afternoon (Legacy Pirate Ship)",
    sunDir: [0.646, 0.62, -0.747],
    sunColor: "#FFF0D6",
    sunIntensity: 3.5,
    shadowSoftness: 1.6,
    skyColor: "#DBE6FA",
    groundColor: "#F3DCBC",
    hemiIntensity: 1.45,
    bounceLight: { pos: [1, 0.6, 0], color: "#F0D0A8", intensity: 0.3, distance: 12 },
    fillLight: { pos: [-2, 3, 2], color: "#B8D6F8", intensity: 0.25, distance: 14 },
    bgColor: "#CFE3F2",
    fogColor: "#CFE3F2",
    fogNear: 140,
    fogFar: 1700,
    hdriPath: "sky/kloppenheim_06_puresky_2k.hdr",
    envIntensity: 0.30,
    exposure: 1.0,
    toneMapping: "neutral",
    gradeCss: "radial-gradient(ellipse 80% 70% at 50% 48%, rgba(0,0,0,0) 62%, rgba(40,20,10,0.26) 100%)",
    sunShaftsDefault: false,
    sunShaftColor: "#FFF0D6",
    characterSite: {
      color: "#FFF0E0",
      ambient: "#B4C2E2",
      shadowColor: "#2E3A78",
      shadowStrength: 0.5,
      shadowLength: 1.5,
    },
  },
  nautical_night: {
    id: "nautical_night",
    label: "Nautical Moonlit Night",
    sunDir: [-0.918, 0.42, -0.313],
    sunColor: "#86A2FF",
    sunIntensity: 1.15,
    shadowSoftness: 2.2,
    skyColor: "#4670EA",
    groundColor: "#263C8C",
    hemiIntensity: 1.0,
    bounceLight: { pos: [0, 1.0, 0], color: "#FFB050", intensity: 0.8, distance: 7 },
    fillLight: { pos: [2, 2.5, 2], color: "#6888DC", intensity: 0.35, distance: 12 },
    bgColor: "#14267A",
    fogColor: "#2C4A96",
    fogNear: 60,
    fogFar: 900,
    hdriPath: "sky/rogland_moonlit_night_2k.hdr",
    envIntensity: 0.25,
    exposure: 1.0,
    toneMapping: "neutral",
    gradeCss: "radial-gradient(ellipse 80% 70% at 50% 48%, rgba(0,0,0,0) 58%, rgba(8,12,28,0.38) 100%)",
    sunShaftsDefault: false,
    sunShaftColor: "#98B8FF",
    characterSite: {
      color: "#C6D2F6",
      ambient: "#7284C0",
      shadowColor: "#0A1026",
      shadowStrength: 0.55,
      shadowLength: 1.0,
    },
  },
  nautical_dawn: {
    id: "nautical_dawn",
    label: "Nautical Dawn",
    sunDir: [-0.188, 0.36, 0.976],
    sunColor: "#FFE6CC",
    sunIntensity: 3.6,
    shadowSoftness: 1.8,
    skyColor: "#DCE6FA",
    groundColor: "#F6E0D0",
    hemiIntensity: 1.35,
    bounceLight: { pos: [0, 0.8, 0], color: "#F8D8C0", intensity: 0.35, distance: 12 },
    fillLight: { pos: [2, 3, -2], color: "#B8D0F5", intensity: 0.3, distance: 14 },
    bgColor: "#E4ECF6",
    fogColor: "#E4ECF6",
    fogNear: 120,
    fogFar: 1400,
    hdriPath: "sky/spruit_sunrise_2k.hdr",
    envIntensity: 0.25,
    exposure: 1.0,
    toneMapping: "neutral",
    gradeCss: "radial-gradient(ellipse 80% 70% at 50% 48%, rgba(0,0,0,0) 60%, rgba(40,20,16,0.24) 100%)",
    sunShaftsDefault: false,
    sunShaftColor: "#FFE6CC",
    characterSite: {
      color: "#FFF0E6",
      ambient: "#B0BCE0",
      shadowColor: "#2E335C",
      shadowStrength: 0.5,
      shadowLength: 2.0,
    },
  },
};

export interface CinematicLightRig {
  preset: LightingPresetConfig;
  kitLight: Light;
  bounceLight: THREE.PointLight;
  fillLight: THREE.PointLight;
  sunShaftsGroup: THREE.Group;
  loadHdri: (resolveStaticFile: (p: string) => string) => Promise<void>;
  update: (cam: THREE.PerspectiveCamera, frame: number, overrides?: { sunShafts?: boolean; exposure?: number }) => void;
  dispose: () => void;
}

/** Lightweight depth-aware volumetric sunlight shafts streaming from left classroom windows. */
function buildWindowSunShafts(colorHex: string): { group: THREE.Group; mat: THREE.ShaderMaterial; geo: THREE.PlaneGeometry } {
  const group = new THREE.Group();
  group.name = "volumetric_sun_shafts";
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uOpacity: { value: 0.13 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vViewFade;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec3 v = normalize(-mvPos.xyz);
        vViewFade = pow(abs(dot(n, v)), 0.65);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vViewFade;
      void main() {
        float along = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float across = sin(vUv.x * 3.14159);
        // Subtle slat stripes matching jalousie window louvers
        float slats = 0.65 + 0.35 * sin(vUv.x * 18.85 + 0.4);
        float mote = 0.88 + 0.12 * sin(vUv.y * 16.0 - uTime * 1.1 + vUv.x * 9.0);
        float a = along * across * across * slats * mote * vViewFade * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(1.55, 4.4);
  for (const wz of [-2.85, -0.68, 1.48]) {
    const beam = new THREE.Mesh(geo, mat);
    beam.position.set(-2.15, 1.38, wz + 0.35);
    beam.rotation.set(0.14, 0.22, -0.92);
    beam.renderOrder = 12;
    beam.userData.noInk = true;
    group.add(beam);
  }
  return { group, mat, geo };
}

/** Mounts a complete real-time cinematic Three.js lighting rig for a given preset & GPU shadow map budget. */
export function mountCinematicLighting(
  scene: THREE.Scene,
  gl: THREE.WebGLRenderer,
  presetId: LightingPresetId,
  opts: { shadowMapSize?: number } = {}
): CinematicLightRig {
  const preset = LIGHTING_PRESETS[presetId];
  gl.toneMapping = preset.toneMapping === "aces" ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
  gl.toneMappingExposure = preset.exposure;
  gl.localClippingEnabled = true;

  const pal = palette("#F5EFE4", "#556882", "#C94832");
  const kitLight = mountLight(scene, gl, pal, {
    sun: preset.sunDir,
    strength: preset.sunIntensity,
    fill: preset.hemiIntensity,
    map: opts.shadowMapSize ?? 2048,
    warm: preset.sunColor,
    soft: preset.shadowSoftness,
    skyCol: preset.skyColor,
    groundCol: preset.groundColor,
  });

  // Strategically placed NON-shadow-casting bounce & fill lights (strictly 1 shadow caster total!)
  const bounceLight = new THREE.PointLight(preset.bounceLight.color, preset.bounceLight.intensity, preset.bounceLight.distance, 1.6);
  bounceLight.position.set(...preset.bounceLight.pos);
  bounceLight.castShadow = false;
  scene.add(bounceLight);

  const fillLight = new THREE.PointLight(preset.fillLight.color, preset.fillLight.intensity, preset.fillLight.distance, 1.6);
  fillLight.position.set(...preset.fillLight.pos);
  fillLight.castShadow = false;
  scene.add(fillLight);

  scene.background = new THREE.Color(preset.bgColor);
  scene.fog = new THREE.Fog(new THREE.Color(preset.fogColor), preset.fogNear, preset.fogFar);

  const shafts = buildWindowSunShafts(preset.sunShaftColor);
  shafts.group.visible = preset.sunShaftsDefault;
  scene.add(shafts.group);

  let loadedEnv: THREE.Texture | null = null;
  let loadedBg: THREE.Texture | null = null;

  const loadHdri = async (resolveStaticFile: (p: string) => string) => {
    if (!preset.hdriPath) return;
    try {
      const res = await setSky(scene, gl, resolveStaticFile(preset.hdriPath), kitLight.sunDir, {
        env: preset.envIntensity,
        bg: 1.0,
        blur: 0.08,
        envCap: 2.6,
      });
      loadedEnv = res.env;
      loadedBg = res.tex;
      // For indoor rooms keep clean interior background color while retaining HDRI environment illumination
      if (presetId.startsWith("classroom_") || presetId.startsWith("interior_")) {
        scene.background = new THREE.Color(preset.bgColor);
      }
    } catch {
      // Offline / missing HDRI fallback: hemisphere + bounce + fill lights keep scene properly illuminated
    }
  };

  const update = (cam: THREE.PerspectiveCamera, frame: number, overrides?: { sunShafts?: boolean; exposure?: number }) => {
    kitLight.fit(cam, 14, 4.5);
    if (overrides?.exposure !== undefined) {
      gl.toneMappingExposure = overrides.exposure;
    }
    shafts.group.visible = overrides?.sunShafts ?? preset.sunShaftsDefault;
    shafts.mat.uniforms.uTime.value = frame / 30;
  };

  const dispose = () => {
    scene.remove(kitLight.sun, kitLight.sun.target, kitLight.sky, bounceLight, fillLight, shafts.group);
    shafts.geo.dispose();
    shafts.mat.dispose();
    if (loadedEnv) loadedEnv.dispose();
    if (loadedBg) loadedBg.dispose();
  };

  return { preset, kitLight, bounceLight, fillLight, sunShaftsGroup: shafts.group, loadHdri, update, dispose };
}
