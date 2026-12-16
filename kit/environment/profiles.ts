// KIT/ENVIRONMENT · QUALITY PROFILE MANAGER
// Reusable rendering profiles for vertical shorts (1080x1920) and horizontal documentaries (1920x1080).
// Production is the default profile calibrated for RTX 2050 (4 GB VRAM, ANGLE GPU, concurrency=1).
import * as THREE from "three";

export type QualityProfileName = "preview" | "production" | "cinematic";
export type OutputFormatName = "vertical_short" | "horizontal_doc";

export interface QualityProfile {
  name: QualityProfileName;
  textureSize: number;
  anisotropy: number;
  shadowMapSize: number;
  shadowRadius: number;
  shadowBlurSamples: number;
  maxShadowLightsPerSet: number;
  enablePBRMaps: boolean;
  enableWeathering: boolean;
  enableBounceLights: boolean;
  enableContactShadows: boolean;
  enableCharacterFootShadows: boolean;
  enableSunShafts: boolean;
  enableAmbientDust: boolean;
  /** Optional multi-pass post effects — disabled by default in preview/production to protect <= 0.166 s/f budget and avoid temporal flicker */
  enableHalfResSSAO: boolean;
  enableSubtleBloom: boolean;
  enableSelectiveDOF: boolean;
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  envIntensityScale: number;
}

export interface OutputFormatSpec {
  name: OutputFormatName;
  width: number;
  height: number;
  fps: number;
  aspect: number;
}

export const OUTPUT_FORMATS: Record<OutputFormatName, OutputFormatSpec> = {
  vertical_short: { name: "vertical_short", width: 1080, height: 1920, fps: 30, aspect: 1080 / 1920 },
  horizontal_doc: { name: "horizontal_doc", width: 1920, height: 1080, fps: 30, aspect: 1920 / 1080 },
};

export const QUALITY_PROFILES: Record<QualityProfileName, QualityProfile> = {
  preview: {
    name: "preview",
    textureSize: 256,
    anisotropy: 2,
    shadowMapSize: 1024,
    shadowRadius: 1.5,
    shadowBlurSamples: 4,
    maxShadowLightsPerSet: 1,
    enablePBRMaps: true,
    enableWeathering: false,
    enableBounceLights: false,
    enableContactShadows: true,
    enableCharacterFootShadows: true,
    enableSunShafts: false,
    enableAmbientDust: false,
    enableHalfResSSAO: false,
    enableSubtleBloom: false,
    enableSelectiveDOF: false,
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 1.04,
    envIntensityScale: 1.0,
  },
  production: {
    name: "production",
    textureSize: 512,
    anisotropy: 4,
    shadowMapSize: 2048,
    shadowRadius: 2.0,
    shadowBlurSamples: 6,
    maxShadowLightsPerSet: 1,
    enablePBRMaps: true,
    enableWeathering: true,
    enableBounceLights: true,
    enableContactShadows: true,
    enableCharacterFootShadows: true,
    enableSunShafts: true,
    enableAmbientDust: true,
    // Kept off in default Production profile: procedural normal/roughness/AO + contact shadow decals
    // achieve crisp depth within 0.133–0.166 s/frame on RTX 2050 4 GB VRAM with zero temporal flicker.
    enableHalfResSSAO: false,
    enableSubtleBloom: false,
    enableSelectiveDOF: false,
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 0.96,
    envIntensityScale: 1.15,
  },
  cinematic: {
    name: "cinematic",
    textureSize: 1024,
    anisotropy: 8,
    shadowMapSize: 2048,
    shadowRadius: 2.4,
    shadowBlurSamples: 10,
    maxShadowLightsPerSet: 1,
    enablePBRMaps: true,
    enableWeathering: true,
    enableBounceLights: true,
    enableContactShadows: true,
    enableCharacterFootShadows: true,
    enableSunShafts: true,
    enableAmbientDust: true,
    enableHalfResSSAO: true,
    enableSubtleBloom: true,
    enableSelectiveDOF: false,
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 0.96,
    envIntensityScale: 1.25,
  },
};

export const DEFAULT_QUALITY_PROFILE: QualityProfileName = "production";

export function getQualityProfile(name: QualityProfileName = DEFAULT_QUALITY_PROFILE): QualityProfile {
  const p = QUALITY_PROFILES[name];
  if (!p) throw new Error(`Unknown quality profile: ${String(name)}`);
  return { ...p };
}

export function getOutputFormat(name: OutputFormatName = "vertical_short"): OutputFormatSpec {
  const f = OUTPUT_FORMATS[name];
  if (!f) throw new Error(`Unknown output format: ${String(name)}`);
  return { ...f };
}
