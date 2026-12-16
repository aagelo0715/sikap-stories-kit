// KIT/ENVIRONMENT · VOLUMETRIC LIGHTING CONFIG, QUALITY PRESETS & 8 SCENE PRESETS (V1.0)
// Every parameter is configurable per scene; volumetric lighting is opt-in per scene (not blindly forced everywhere).

export type VolumetricQualityPreset = "performance" | "balanced" | "cinematic";

export type VolumetricDiagnosticMode =
  | 0 // Final composited render
  | 1 // Base scene without atmospheric effects
  | 2 // Scene depth buffer
  | 3 // Sunlight visibility & shadow mask
  | 4 // Atmospheric density
  | 5; // Isolated volumetric scattering

export interface VolumetricQualitySpec {
  name: VolumetricQualityPreset;
  resolutionScale: number;
  raymarchSteps: number;
  shadowTaps: 1 | 4 | 9;
  bilateralKernel: 1 | 3;
  dustCountScale: number;
  noiseOctaves: 1 | 2 | 3;
}

export const VOLUMETRIC_QUALITY_PRESETS: Record<VolumetricQualityPreset, VolumetricQualitySpec> = {
  performance: {
    name: "performance",
    resolutionScale: 0.25, // Quarter-res (270x480 for 1080x1920)
    raymarchSteps: 16,
    shadowTaps: 1,
    bilateralKernel: 3,
    dustCountScale: 0.45,
    noiseOctaves: 1,
  },
  balanced: {
    name: "balanced",
    resolutionScale: 0.5, // Half-res (540x960 for 1080x1920) — Default
    raymarchSteps: 28,
    shadowTaps: 4,
    bilateralKernel: 3,
    dustCountScale: 1.0,
    noiseOctaves: 2,
  },
  cinematic: {
    name: "cinematic",
    resolutionScale: 0.65, // High-res volumetric buffer (702x1248) with 48 steps
    raymarchSteps: 48,
    shadowTaps: 9,
    bilateralKernel: 3,
    dustCountScale: 1.4,
    noiseOctaves: 3,
  },
};

export interface VolumetricLightingConfig {
  enabled: boolean;
  qualityPreset: VolumetricQualityPreset;
  sunDirection: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  scatteringStrength: number;
  mediumDensity: number;
  absorptionStrength: number;
  /** Henyey-Greenstein phase anisotropy g in [-0.95, 0.95] (0.55–0.78 for dusty air forward scatter) */
  anisotropy: number;
  maxRayDistance: number;
  raymarchSteps: number;
  resolutionScale: number;
  shadowSoftness: number;
  noiseScale: number;
  noiseStrength: number;
  dustEnabled: boolean;
  dustDensity: number;
  dustDriftSpeed: number;
  bloomIntensity: number;
  bloomThreshold: number;
  exposure: number;
  /** Optional localized dusty interior volume bounds (world-space AABB) so dusty interiors scatter strongly while clear outdoor skies stay crisp */
  localVolumeMin?: [number, number, number];
  localVolumeMax?: [number, number, number];
  /** Density boost multiplier inside localVolume (e.g., 3.5x inside a dusty rice bodega, 1.0x outside) */
  localVolumeBoost?: number;
  /** Exterior density multiplier outside localVolume (e.g., 0.16 keeps outdoors crisp & clear) */
  exteriorDensityScale?: number;
  /** Smooth near-camera fade distance (m) to prevent near-plane haze artifacts */
  nearFadeDistance?: number;
  /** Vertical height falloff ceiling (m) */
  heightFalloffY?: number;
}

export type VolumetricScenePresetName =
  | "Dusty Warehouse"
  | "Morning Classroom"
  | "Afternoon Filipino Street"
  | "Golden Hour"
  | "Indoor Window Sunlight"
  | "Forest Canopy"
  | "Overcast Day"
  | "Cinematic Sunset";

export const VOLUMETRIC_SCENE_PRESETS: Record<VolumetricScenePresetName, VolumetricLightingConfig> = {
  "Dusty Warehouse": {
    enabled: true,
    qualityPreset: "balanced",
    sunDirection: [-0.46, 0.46, 0.76],
    sunColor: "#FFE2AD",
    sunIntensity: 2.15,
    scatteringStrength: 1.95,
    mediumDensity: 0.050,
    absorptionStrength: 0.010,
    anisotropy: 0.66,
    maxRayDistance: 24.0,
    raymarchSteps: 28,
    resolutionScale: 0.5,
    shadowSoftness: 1.35,
    noiseScale: 0.32,
    noiseStrength: 0.48,
    dustEnabled: true,
    dustDensity: 1.0,
    dustDriftSpeed: 0.24,
    bloomIntensity: 0.24,
    bloomThreshold: 0.24,
    exposure: 0.95,
    localVolumeBoost: 5.8,
    exteriorDensityScale: 0.015,
    nearFadeDistance: 1.8,
    heightFalloffY: 4.4,
  },
  "Morning Classroom": {
    enabled: true,
    qualityPreset: "balanced",
    sunDirection: [-0.45, 0.56, 0.69],
    sunColor: "#FFF0CE",
    sunIntensity: 1.15,
    scatteringStrength: 0.55,
    mediumDensity: 0.032,
    absorptionStrength: 0.008,
    anisotropy: 0.64,
    maxRayDistance: 12.0,
    raymarchSteps: 28,
    resolutionScale: 0.5,
    shadowSoftness: 1.25,
    noiseScale: 0.45,
    noiseStrength: 0.32,
    dustEnabled: true,
    dustDensity: 0.75,
    dustDriftSpeed: 0.16,
    bloomIntensity: 0.14,
    bloomThreshold: 0.90,
    exposure: 0.96,
    localVolumeBoost: 2.2,
    exteriorDensityScale: 0.15,
    nearFadeDistance: 1.1,
    heightFalloffY: 3.2,
  },
  "Afternoon Filipino Street": {
    enabled: true,
    qualityPreset: "balanced",
    sunDirection: [-0.35, 0.62, 0.70],
    sunColor: "#FFF1D0",
    sunIntensity: 1.05,
    scatteringStrength: 0.34,
    mediumDensity: 0.014,
    absorptionStrength: 0.006,
    anisotropy: 0.58,
    maxRayDistance: 36.0,
    raymarchSteps: 24,
    resolutionScale: 0.5,
    shadowSoftness: 1.15,
    noiseScale: 0.18,
    noiseStrength: 0.24,
    dustEnabled: false,
    dustDensity: 0.2,
    dustDriftSpeed: 0.30,
    bloomIntensity: 0.12,
    bloomThreshold: 0.92,
    exposure: 0.95,
    localVolumeBoost: 1.0,
    exteriorDensityScale: 1.0,
    nearFadeDistance: 2.5,
    heightFalloffY: 9.0,
  },
  "Golden Hour": {
    enabled: true,
    qualityPreset: "balanced",
    sunDirection: [-0.68, 0.26, 0.68],
    sunColor: "#FFC678",
    sunIntensity: 1.55,
    scatteringStrength: 0.68,
    mediumDensity: 0.026,
    absorptionStrength: 0.012,
    anisotropy: 0.76,
    maxRayDistance: 32.0,
    raymarchSteps: 28,
    resolutionScale: 0.5,
    shadowSoftness: 1.4,
    noiseScale: 0.22,
    noiseStrength: 0.36,
    dustEnabled: true,
    dustDensity: 0.65,
    dustDriftSpeed: 0.20,
    bloomIntensity: 0.22,
    bloomThreshold: 0.85,
    exposure: 0.94,
    localVolumeBoost: 1.6,
    exteriorDensityScale: 0.55,
    nearFadeDistance: 2.0,
    heightFalloffY: 8.0,
  },
  "Indoor Window Sunlight": {
    enabled: true,
    qualityPreset: "balanced",
    sunDirection: [-0.52, 0.42, 0.74],
    sunColor: "#FFE6B8",
    sunIntensity: 1.35,
    scatteringStrength: 0.72,
    mediumDensity: 0.048,
    absorptionStrength: 0.012,
    anisotropy: 0.72,
    maxRayDistance: 10.0,
    raymarchSteps: 30,
    resolutionScale: 0.5,
    shadowSoftness: 1.1,
    noiseScale: 0.52,
    noiseStrength: 0.38,
    dustEnabled: true,
    dustDensity: 0.9,
    dustDriftSpeed: 0.14,
    bloomIntensity: 0.16,
    bloomThreshold: 0.88,
    exposure: 0.96,
    localVolumeBoost: 2.6,
    exteriorDensityScale: 0.1,
    nearFadeDistance: 0.9,
    heightFalloffY: 3.0,
  },
  "Forest Canopy": {
    enabled: true,
    qualityPreset: "balanced",
    sunDirection: [-0.28, 0.72, 0.63],
    sunColor: "#EBF4C8",
    sunIntensity: 1.4,
    scatteringStrength: 0.74,
    mediumDensity: 0.036,
    absorptionStrength: 0.015,
    anisotropy: 0.74,
    maxRayDistance: 28.0,
    raymarchSteps: 32,
    resolutionScale: 0.5,
    shadowSoftness: 1.2,
    noiseScale: 0.32,
    noiseStrength: 0.48,
    dustEnabled: true,
    dustDensity: 0.7,
    dustDriftSpeed: 0.18,
    bloomIntensity: 0.16,
    bloomThreshold: 0.88,
    exposure: 0.95,
    localVolumeBoost: 1.4,
    exteriorDensityScale: 0.85,
    nearFadeDistance: 1.6,
    heightFalloffY: 10.0,
  },
  "Overcast Day": {
    enabled: false,
    qualityPreset: "performance",
    sunDirection: [0.0, 0.92, 0.39],
    sunColor: "#D8E4F0",
    sunIntensity: 0.5,
    scatteringStrength: 0.15,
    mediumDensity: 0.012,
    absorptionStrength: 0.008,
    anisotropy: 0.25,
    maxRayDistance: 30.0,
    raymarchSteps: 16,
    resolutionScale: 0.25,
    shadowSoftness: 2.0,
    noiseScale: 0.15,
    noiseStrength: 0.18,
    dustEnabled: false,
    dustDensity: 0.0,
    dustDriftSpeed: 0.1,
    bloomIntensity: 0.0,
    bloomThreshold: 0.95,
    exposure: 0.96,
    localVolumeBoost: 1.0,
    exteriorDensityScale: 0.5,
    nearFadeDistance: 2.5,
    heightFalloffY: 12.0,
  },
  "Cinematic Sunset": {
    enabled: true,
    qualityPreset: "cinematic",
    sunDirection: [-0.74, 0.18, 0.65],
    sunColor: "#FFA864",
    sunIntensity: 1.65,
    scatteringStrength: 0.76,
    mediumDensity: 0.030,
    absorptionStrength: 0.016,
    anisotropy: 0.80,
    maxRayDistance: 36.0,
    raymarchSteps: 48,
    resolutionScale: 0.65,
    shadowSoftness: 1.45,
    noiseScale: 0.20,
    noiseStrength: 0.38,
    dustEnabled: true,
    dustDensity: 0.8,
    dustDriftSpeed: 0.22,
    bloomIntensity: 0.24,
    bloomThreshold: 0.84,
    exposure: 0.94,
    localVolumeBoost: 1.5,
    exteriorDensityScale: 0.65,
    nearFadeDistance: 2.0,
    heightFalloffY: 9.0,
  },
};

export function createVolumetricConfig(
  preset: VolumetricScenePresetName,
  overrides: Partial<VolumetricLightingConfig> = {}
): VolumetricLightingConfig {
  const base = { ...VOLUMETRIC_SCENE_PRESETS[preset] };
  const merged = { ...base, ...overrides };
  if (overrides.qualityPreset && overrides.raymarchSteps === undefined) {
    merged.raymarchSteps = VOLUMETRIC_QUALITY_PRESETS[overrides.qualityPreset].raymarchSteps;
  }
  if (overrides.qualityPreset && overrides.resolutionScale === undefined) {
    merged.resolutionScale = VOLUMETRIC_QUALITY_PRESETS[overrides.qualityPreset].resolutionScale;
  }
  return merged;
}
