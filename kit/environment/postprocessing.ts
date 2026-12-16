// KIT/ENVIRONMENT · POST-PROCESSING MANAGER (Optional Atmospheric Fog & Selective HDR Bloom)
// Uses Three.js built-in EffectComposer + RenderPass + half-res UnrealBloomPass + OutputPass on an HDR HalfFloat target.
// Disabled by default in 'production' profile; enable explicitly via cinematicFx or 'cinematic' profile after benchmarking.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

export interface BloomOptions {
  /** Luminance threshold in linear HDR space (> 0.90 protects matte white cartoon faces!) */
  threshold?: number;
  /** Subtle cinematic halation strength (recommended 0.18–0.32) */
  strength?: number;
  /** Bloom kernel spread radius (recommended 0.40–0.65) */
  radius?: number;
  /** Half-resolution bloom mip chain saves ~65% fill-rate on 4 GB VRAM GPUs */
  halfRes?: boolean;
}

export interface PostProcessingHandle {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  render: () => void;
  setSize: (w: number, h: number) => void;
  dispose: () => void;
}

export function createCinematicPostProcessing(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number,
  opts: BloomOptions = {}
): PostProcessingHandle {
  const half = opts.halfRes ?? true;
  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(gl, rt);
  composer.setPixelRatio(1);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  const bloomRes = new THREE.Vector2(
    half ? Math.max(1, Math.floor(width / 2)) : width,
    half ? Math.max(1, Math.floor(height / 2)) : height
  );
  const bloomPass = new UnrealBloomPass(
    bloomRes,
    opts.strength ?? 0.26,
    opts.radius ?? 0.55,
    opts.threshold ?? 0.92
  );
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  return {
    composer,
    bloomPass,
    render() {
      composer.render();
    },
    setSize(w: number, h: number) {
      composer.setSize(w, h);
    },
    dispose() {
      bloomPass.dispose();
      outputPass.dispose();
      rt.dispose();
      composer.dispose();
    },
  };
}

/** Apply atmospheric depth fog (FogExp2) calibrated per scene mood without muddying foreground characters */
export function applyAtmosphericFog(scene: THREE.Scene, color: string, density: number) {
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.set(color);
    scene.fog.density = density;
  } else {
    scene.fog = new THREE.FogExp2(new THREE.Color(color), density);
  }
}
