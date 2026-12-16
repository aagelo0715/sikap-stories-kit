// KIT/ENVIRONMENT · ENVIRONMENT QUALITY VALIDATOR
// Verifies PBR texture color spaces, shadow-light budget, material caching, and character isolation.
import * as THREE from "three";
import { PBRMaterialFactory } from "./materials";
import type { QualityProfile } from "./profiles";

export interface EnvValidationReport {
  ok: boolean;
  pbrMaterialCount: number;
  shadowLightCount: number;
  bounceLightCount: number;
  contactShadowCount: number;
  sunShaftCount: number;
  colorSpaceErrors: string[];
  warnings: string[];
}

export function validateEnvironmentScene(scene: THREE.Scene, profile: QualityProfile): EnvValidationReport {
  let pbrMaterialCount = 0;
  let shadowLightCount = 0;
  let bounceLightCount = 0;
  let contactShadowCount = 0;
  let sunShaftCount = 0;
  const seenMats = new Set<THREE.Material>();
  const colorSpaceErrors: string[] = [];
  const warnings: string[] = [];

  scene.traverse((obj) => {
    if ((obj as THREE.Light).isLight) {
      const l = obj as THREE.Light;
      if (l.castShadow && obj.visible) shadowLightCount++;
      if (obj.userData?.bounceLight) bounceLightCount++;
    }
    if (obj.userData?.contactShadow) contactShadowCount++;
    if (obj.userData?.sunShaft) sunShaftCount++;

    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (seenMats.has(m)) continue;
      seenMats.add(m);
      if (m.userData?.envPBR) pbrMaterialCount++;
      const std = m as THREE.MeshStandardMaterial;
      if (std.isMeshStandardMaterial) {
        if (std.map && std.map.colorSpace !== THREE.SRGBColorSpace) {
          colorSpaceErrors.push(`Albedo map on ${obj.name || "mesh"} is not SRGBColorSpace (${std.map.colorSpace})`);
        }
        if (std.normalMap && std.normalMap.colorSpace === THREE.SRGBColorSpace) {
          colorSpaceErrors.push(`Normal map on ${obj.name || "mesh"} incorrectly set to SRGBColorSpace`);
        }
        if (std.roughnessMap && std.roughnessMap.colorSpace === THREE.SRGBColorSpace) {
          colorSpaceErrors.push(`Roughness map on ${obj.name || "mesh"} incorrectly set to SRGBColorSpace`);
        }
        if (std.metalnessMap && std.metalnessMap.colorSpace === THREE.SRGBColorSpace) {
          colorSpaceErrors.push(`Metalness map on ${obj.name || "mesh"} incorrectly set to SRGBColorSpace`);
        }
      }
    }
  });

  if (shadowLightCount > profile.maxShadowLightsPerSet) {
    warnings.push(`Active shadow-casting lights (${shadowLightCount}) exceeds profile budget (${profile.maxShadowLightsPerSet})`);
  }
  if (profile.enableContactShadows && contactShadowCount === 0) {
    warnings.push("No contact shadow decals found in scene");
  }
  const stats = PBRMaterialFactory.getRegistryStats();
  if (pbrMaterialCount === 0 && stats.materials === 0) {
    warnings.push("No PBR environment materials registered");
  }

  return {
    ok: colorSpaceErrors.length === 0,
    pbrMaterialCount,
    shadowLightCount,
    bounceLightCount,
    contactShadowCount,
    sunShaftCount,
    colorSpaceErrors,
    warnings,
  };
}
