// KIT · REAL CAMERA LENS POST-PROCESSING (Upgrade 3 — RTX 2050 4 GB VRAM Safe)
// Uses Three.js built-in EffectComposer + RenderPass + BokehPass (auto-focused on active hero!) +
// selective UnrealBloomPass (bright emissives/windows only — NEVER blooms cartoon skin tones!) +
// subtle warm filmic lens vignette (10-15%) + OutputPass (ACESFilmicToneMapping).
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

export interface PostFxOpts {
  samples?:number;
  warmLift?: number;
  highlightTint?: [number, number, number];
  shadowTint?: [number, number, number];
  /** Initial focus distance in metres (updated dynamically every frame to active hero world position!) */
  focusDistance?: number;
  /** Shallow DoF aperture (default 0.00048: creamy background blur while hero & held props stay razor-sharp) */
  aperture?: number;
  /** Max bokeh blur radius (default 0.0075 so character ink lines never smear) */
  maxblur?: number;
  /** Selective bloom threshold strictly above diffuse lit skin/walls (default 1.22 — never trips >35% near-white!) */
  bloomThreshold?: number;
  /** Subtle selective bloom strength (default 0.24) */
  bloomStrength?: number;
  /** Bloom kernel radius (default 0.42) */
  bloomRadius?: number;
  /** Subtle warm cinema lens vignette strength 0..0.3 (default 0.13 = 13%) */
  vignette?: number;
  /** Enable BokehPass DoF (default true) */
  enableDof?: boolean;
  /** Enable selective UnrealBloomPass (default true) */
  enableBloom?: boolean;
}

export interface CinemaPostFx {
  composer: EffectComposer;
  whipBlurPass: WhipBlurPass;
  bokehPass: BokehPass | null;
  bloomPass: UnrealBloomPass | null;
  vignettePass: ShaderPass;
  /** Dynamically auto-focus DoF onto active hero world position & tune bloom/vignette per frame */
  update: (opts: {
    camera: THREE.PerspectiveCamera;
    heroWorldPos: THREE.Vector3;
    aperture?: number;
    bloomStrength?: number;
    vignette?: number;
    whipBlurVec?: [number, number];
    whipBlurStrength?: number;
    warmLift?: number;
    width?: number;
    height?: number;
  }) => void;
  render: () => void;
  dispose: () => void;
}

const SanitizeHdrShader = {
  uniforms: {
    tDiffuse: { value: null },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    float clean(float x) {
      return (x >= 0.0 && x < 32.0) ? x : (x >= 32.0 ? 32.0 : 0.0);
    }
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(clean(col.r), clean(col.g), clean(col.b), clamp(col.a, 0.0, 1.0));
    }
  `,
};

export class SanitizeHdrPass extends ShaderPass {
  constructor(){super(SanitizeHdrShader);}
}

/** Spatial shutter only. No previous frame, feedback target or temporal samples. */
export class WhipBlurPass extends ShaderPass {
  constructor() {
    super({
      uniforms: {
        tDiffuse: {value: null},
        uBlurVec: {value: new THREE.Vector2()},
        uStrength: {value: 0},
      },
      vertexShader: SanitizeHdrShader.vertexShader,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uBlurVec;
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
          vec4 center = texture2D(tDiffuse, vUv);
          if (uStrength <= 0.001) { gl_FragColor = center; return; }
          vec2 stepUV = uBlurVec * (uStrength / 8.0);
          // Fixed pixel-space stratification softens repeated edges without temporal noise.
          float offset = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) - .5;
          vec4 sum = 3.0 * center;
          for (int i=1; i<=4; ++i) {
            vec2 d = (float(i) + offset) * stepUV;
            sum += (4.5-float(i)) * (texture2D(tDiffuse, vUv+d) + texture2D(tDiffuse, vUv-d));
          }
          gl_FragColor = sum / 19.0;
        }`,
    });
  }
}

export const VignetteGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.13 },
    uWarmLift: { value: 0.028 },
    uHighlightTint: { value: new THREE.Vector3(1.02, 0.99, 0.94) },
    uShadowTint: { value: new THREE.Vector3(0.96, 0.93, 1.00) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uWarmLift;
    uniform vec3 uHighlightTint, uShadowTint;
    varying vec2 vUv;
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      vec2 d = (vUv - vec2(0.5, 0.48)) * vec2(1.05, 1.28);
      float vig = smoothstep(0.45, 1.12, dot(d, d));
      col.rgb *= (1.0 - vig * uVignette);
      // Subtle golden shadow warmth without tinting pure white skin/highlights
      float luma = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
      float high = smoothstep(0.055, 0.78, luma);
      col.rgb *= mix(uShadowTint, uHighlightTint, high);
      // Restore brown ink detail lost in the ACES toe. Pure black stays black.
      float toe = smoothstep(0.0, 0.009, luma) * (1.0 - smoothstep(0.012, 0.080, luma));
      col.rgb += vec3(.36, .28, .23) * uWarmLift * toe;
      col.rgb += vec3(1.0, 0.68, 0.31) * uWarmLift * smoothstep(0.002, 0.10, luma) * (1.0-high);
      gl_FragColor = col;
    }
  `,
};

/**
 * Builds a lightweight, deterministic Three.js EffectComposer pipeline safe for Remotion Chromium ANGLE
 * on Windows 11 + NVIDIA RTX 2050 (4 GB VRAM).
 */
export function createCinemaPostFx(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  opts: PostFxOpts = {}
): CinemaPostFx {
  const size = new THREE.Vector2();
  gl.getDrawingBufferSize(size);
  const w = Math.max(2, Math.floor(size.x || 540));
  const h = Math.max(2, Math.floor(size.y || 960));

  // HalfFloat render target preserves HDR highlights (>1.0) for selective bloom while keeping VRAM tiny!
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    samples: Math.min(opts.samples??0,gl.capabilities.maxSamples),
  });
  const composer = new EffectComposer(gl, rt);
  composer.setPixelRatio(1);
  composer.setSize(w, h);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Defense-in-depth NaN/Inf sanitizer BEFORE BokehPass & UnrealBloomPass so ANGLE D3D11 FP16
  // never propagates a single NaN/Inf texel into huge black rectangular blur blocks!
  const sanitizePass = new SanitizeHdrPass();
  composer.addPass(sanitizePass);
  const whipBlurPass = new WhipBlurPass();
  whipBlurPass.enabled = false;
  composer.addPass(whipBlurPass);

  let bokehPass: BokehPass | null = null;
  if (opts.enableDof !== false) {
    bokehPass = new BokehPass(scene, camera, {
      focus: opts.focusDistance ?? 2.2,
      aperture: opts.aperture ?? 0.0026,
      maxblur: opts.maxblur ?? 0.0155,
    });
    composer.addPass(bokehPass);
  }

  let bloomPass: UnrealBloomPass | null = null;
  if (opts.enableBloom !== false) {
    // Half-res bloom buffer saves ~75% VRAM & GPU fillrate on RTX 2050!
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(2, Math.floor(w / 2)), Math.max(2, Math.floor(h / 2))),
      opts.bloomStrength ?? 0.24,
      opts.bloomRadius ?? 0.42,
      opts.bloomThreshold ?? 1.22
    );
    composer.addPass(bloomPass);
  }

  const vignettePass = new ShaderPass(VignetteGradeShader);
  vignettePass.uniforms.uVignette.value = opts.vignette ?? 0.13;
  vignettePass.uniforms.uWarmLift.value = opts.warmLift ?? .028;
  if (opts.highlightTint) vignettePass.uniforms.uHighlightTint.value.set(...opts.highlightTint);
  if (opts.shadowTint) vignettePass.uniforms.uShadowTint.value.set(...opts.shadowTint);
  composer.addPass(vignettePass);

  // OutputPass performs Three.js ACESFilmicToneMapping + linear-to-sRGB conversion cleanly at the end!
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  let lastW = w;
  let lastH = h;

  const update: CinemaPostFx["update"] = ({
    camera: cam,
    heroWorldPos,
    aperture,
    bloomStrength,
    vignette,
    whipBlurVec = [0,0],
    whipBlurStrength = 0,
    warmLift = opts.warmLift ?? .028,
    width,
    height,
  }) => {
    const strength = THREE.MathUtils.clamp(whipBlurStrength, 0, 1);
    whipBlurPass.uniforms.uBlurVec.value.set(...whipBlurVec);
    whipBlurPass.uniforms.uStrength.value = strength;
    whipBlurPass.enabled = strength > .001 && (whipBlurVec[0] !== 0 || whipBlurVec[1] !== 0);
    vignettePass.uniforms.uWarmLift.value = warmLift;
    const curW = width ?? Math.max(2, Math.floor(gl.getDrawingBufferSize(size).x));
    const curH = height ?? Math.max(2, Math.floor(gl.getDrawingBufferSize(size).y));
    if (curW !== lastW || curH !== lastH) {
      lastW = curW;
      lastH = curH;
      composer.setSize(curW, curH);
    }

    if (bokehPass) {
      const dist = Math.max(.5,heroWorldPos.clone().sub(cam.position).dot(cam.getWorldDirection(new THREE.Vector3())));
      const u = bokehPass.uniforms as Record<string, { value: number }>;
      u.focus.value = dist;
      u.aspect.value = cam.aspect;
      u.nearClip.value = cam.near;
      u.farClip.value = cam.far;
      u.aperture.value = aperture ?? opts.aperture ?? .0026;
    }
    if (bloomPass) bloomPass.strength = bloomStrength ?? opts.bloomStrength ?? .24;
    vignettePass.uniforms.uVignette.value = vignette ?? opts.vignette ?? .13;
  };

  const render = () => {
    composer.render(0);
  };

  const dispose = () => {
    bokehPass?.dispose();
    bloomPass?.dispose();
    whipBlurPass.dispose();
    sanitizePass.dispose();vignettePass.dispose();outputPass.dispose();
    composer.dispose();
  };

  return { composer, whipBlurPass, bokehPass, bloomPass, vignettePass, update, render, dispose };
}
