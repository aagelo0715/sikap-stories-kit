// KIT/ENVIRONMENT · REAL-TIME CINEMATIC ENVIRONMENT RENDERER & POST-PROCESSING MANAGER
// Applies deterministic filmic tone mapping, GPU memory hygiene, shader warm-up, and quality-profile configuration.
import * as THREE from "three";
import { getQualityProfile, type QualityProfile, type QualityProfileName } from "./profiles";
import { PBRMaterialFactory } from "./materials";
import { disposeSharedShadowTextures } from "./lighting";

export interface CinematicEnvHandle {
  profile: QualityProfile;
  applyRendererSettings: (gl: THREE.WebGLRenderer, exposureOverride?: number) => void;
  warmUp: (gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera) => void;
  dispose: () => void;
}

/**
 * Configure a Three.js WebGLRenderer and PBRMaterialFactory for the Real-Time Cinematic Environment Upgrade.
 * In `production` (default), uses direct hardware ANGLE rendering with AgX filmic tone mapping + PBR normal/roughness/AO
 * + contact shadow decals + simulated bounce lights to stay within 0.133–0.166 s/frame on RTX 2050 (4 GB VRAM).
 */
export function initCinematicEnvironment(profileName: QualityProfileName = "production"): CinematicEnvHandle {
  const profile = getQualityProfile(profileName);
  PBRMaterialFactory.setProfile(profile);

  return {
    profile,
    applyRendererSettings(gl: THREE.WebGLRenderer, exposureOverride?: number) {
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = THREE.PCFShadowMap;
      gl.toneMapping = profile.toneMapping;
      gl.toneMappingExposure = exposureOverride ?? profile.toneMappingExposure;
      gl.outputColorSpace = THREE.SRGBColorSpace;
      gl.localClippingEnabled = true;
    },
    warmUp(gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera) {
      try {
        gl.compile(scene, cam);
      } catch {
        // Non-fatal in headless contexts where compile may be deferred until first render
      }
    },
    dispose() {
      PBRMaterialFactory.disposeAll();
      disposeSharedShadowTextures();
    },
  };
}
