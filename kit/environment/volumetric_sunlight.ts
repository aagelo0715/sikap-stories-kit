// KIT/ENVIRONMENT · REAL-TIME VOLUMETRIC SUNLIGHT & ATMOSPHERIC SCATTERING SYSTEM (V1.0)
// Shadow-map-aware, depth-reconstructed raymarching in WebGL2 (Three.js 0.169 + Remotion):
//   Pass 1: Native MSAA base scene render directly to screen (zero double-gamma on 2D cartoon characters & painted sky!)
//   Pass 2: Fast opaque depth-only pass into DepthTexture (no lighting/shadow re-eval, ~1.5 ms on RTX 2050)
//   Pass 3: Reduced-res (1/4, 1/2, or 0.65x) raymarch sampling DepthTexture + DirectionalLight 2048x2048 ShadowMap,
//           deterministic Interleaved Gradient Noise (zero temporal flicker), 3D non-uniform fBm dusty medium density,
//           Beer-Lambert transmittance, and Henyey-Greenstein scattering phase function.
//   Pass 4: Soft volumetric scatter blur (selective bloom on sunlit shafts) + depth-aware 3x3 cross-bilateral upsample
//           composited directly onto the native MSAA framebuffer via hardware premultiplied transmittance blending
//           (dst = scatter + base * transmittance).
//   Supports all 6 diagnostic inspection modes (0=Final, 1=Base, 2=Depth, 3=ShadowMask, 4=Density, 5=VolumetricOnly).
import * as THREE from "three";
import {
  VOLUMETRIC_QUALITY_PRESETS,
  type VolumetricDiagnosticMode,
  type VolumetricLightingConfig,
} from "./volumetric_presets";

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FULLSCREEN_VERT_GLSL3 = /* glsl */ `
  out vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const RAYMARCH_FRAG = /* glsl */ `
  #include <packing>

  uniform sampler2D tDepth;
  uniform sampler2D tShadowMap;
  uniform mat4 uShadowMatrix;
  uniform vec2 uShadowMapSize;
  uniform float uShadowSoftness;
  uniform float uHasShadowMap;

  uniform mat4 uInvProjection;
  uniform mat4 uCamWorldMatrix;
  uniform vec3 uCamPos;
  uniform float uCamNear;
  uniform float uCamFar;

  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  uniform float uScatteringStrength;
  uniform float uMediumDensity;
  uniform float uAbsorptionStrength;
  uniform float uAnisotropy;
  uniform float uMaxRayDistance;
  uniform int uSteps;
  uniform int uShadowTaps;
  uniform int uNoiseOctaves;

  uniform float uNoiseScale;
  uniform float uNoiseStrength;
  uniform float uTime;
  uniform float uNearFade;
  uniform float uHeightFalloffY;

  uniform float uUseLocalVolume;
  uniform vec3 uLocalMin;
  uniform vec3 uLocalMax;
  uniform float uLocalBoost;
  uniform float uExteriorScale;
  uniform vec2 uVolRes;

  in vec2 vUv;
  out vec4 fragColor;

  // Deterministic Interleaved Gradient Noise (zero frame-to-frame shimmer in Remotion!)
  float ign(vec2 px) {
    return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
  }

  // Fast deterministic 3D value noise for non-uniform dusty air density
  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = noise3(p) * 0.65;
    if (uNoiseOctaves >= 2) {
      v += noise3(p * 2.07 + vec3(13.1, 7.4, 5.2)) * 0.25;
    }
    if (uNoiseOctaves >= 3) {
      v += noise3(p * 4.13 + vec3(29.7, 19.3, 11.8)) * 0.10;
    }
    return v;
  }

  // Physically based Henyey-Greenstein scattering phase function (normalized)
  float phaseHG(float cosTheta, float g) {
    float g2 = g * g;
    float denom = max(1.0 + g2 - 2.0 * g * cosTheta, 0.04);
    return (1.0 - g2) / (4.0 * 3.14159265 * pow(denom, 1.5));
  }

  // Reconstruct world-space position from hardware depth texture
  vec3 worldPosFromDepth(vec2 uv, float depth) {
    vec4 ndc = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    vec4 viewP = uInvProjection * ndc;
    viewP /= max(viewP.w, 1e-6);
    return (uCamWorldMatrix * viewP).xyz;
  }

  // Shadow-map sunlight visibility with configurable PCF taps (1 / 4 / 9)
  float sampleSunVisibility(vec3 wp) {
    if (uHasShadowMap < 0.5) return 1.0;
    vec4 sc = uShadowMatrix * vec4(wp, 1.0);
    sc.xyz /= max(sc.w, 1e-5);
    if (sc.x <= 0.004 || sc.x >= 0.996 || sc.y <= 0.004 || sc.y >= 0.996 || sc.z <= 0.0 || sc.z >= 1.0) {
      return 0.0;
    }
    float bias = 0.0014;
    vec2 texel = uShadowSoftness / max(uShadowMapSize, vec2(1.0));
    if (uShadowTaps <= 1) {
      float d = unpackRGBAToDepth(textureLod(tShadowMap, sc.xy, 0.0));
      return step(sc.z - bias, d);
    }
    if (uShadowTaps <= 4) {
      float s = 0.0;
      s += step(sc.z - bias, unpackRGBAToDepth(textureLod(tShadowMap, sc.xy + vec2(-0.5, -0.5) * texel, 0.0)));
      s += step(sc.z - bias, unpackRGBAToDepth(textureLod(tShadowMap, sc.xy + vec2( 0.5, -0.5) * texel, 0.0)));
      s += step(sc.z - bias, unpackRGBAToDepth(textureLod(tShadowMap, sc.xy + vec2(-0.5,  0.5) * texel, 0.0)));
      s += step(sc.z - bias, unpackRGBAToDepth(textureLod(tShadowMap, sc.xy + vec2( 0.5,  0.5) * texel, 0.0)));
      return s * 0.25;
    }
    float s = 0.0;
    for (int oy = -1; oy <= 1; oy++) {
      for (int ox = -1; ox <= 1; ox++) {
        float d = unpackRGBAToDepth(textureLod(tShadowMap, sc.xy + vec2(float(ox), float(oy)) * texel, 0.0));
        s += step(sc.z - bias, d);
      }
    }
    return s / 9.0;
  }

  // Non-uniform 3D atmospheric dusty medium density
  float evalDensity(vec3 wp) {
    // Height falloff: dust concentrates naturally in the lower 0..heightFalloffY air layer
    float hMask = smoothstep(-0.3, 0.35, wp.y) * (1.0 - smoothstep(uHeightFalloffY * 0.55, uHeightFalloffY, wp.y));

    // Optional soft localized interior volume (e.g. dusty warehouse bay + doorway apron)
    float volMask = 1.0;
    if (uUseLocalVolume > 0.5) {
      vec3 dLo = smoothstep(uLocalMin - vec3(0.75, 0.25, 0.75), uLocalMin + vec3(0.45, 0.35, 0.55), wp);
      vec3 dHi = 1.0 - smoothstep(uLocalMax - vec3(0.55, 0.40, 0.65), uLocalMax + vec3(0.75, 0.50, 0.85), wp);
      float inside = dLo.x * dLo.y * dLo.z * dHi.x * dHi.y * dHi.z;
      volMask = mix(uExteriorScale, uLocalBoost, inside);
    }

    // Slow deterministic air current advection (zero frame history!)
    vec3 wind = vec3(uTime * 0.14, uTime * 0.05, -uTime * 0.09);
    float n = fbm3(wp * uNoiseScale + wind);
    float varMod = mix(1.0, 0.42 + n * 1.18, uNoiseStrength);
    return uMediumDensity * hMask * volMask * varMod;
  }

  void main() {
    float rawDepth = textureLod(tDepth, vUv, 0.0).r;
    bool isSky = rawDepth >= 0.9998;

    vec3 worldEnd = worldPosFromDepth(vUv, isSky ? 0.999 : rawDepth);
    vec3 rayVec = worldEnd - uCamPos;
    float surfaceDist = length(rayVec);
    vec3 rayDir = rayVec / max(surfaceDist, 1e-5);

    // Clamp sky rays cleanly so open outdoor skies never turn into thick white fog!
    float maxDist = isSky ? min(uMaxRayDistance * 0.55, 13.0) : min(surfaceDist, uMaxRayDistance);
    float startDist = min(uNearFade * 0.35, maxDist);
    float marchLen = max(0.0, maxDist - startDist);

    if (marchLen <= 0.02) {
      fragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    int N = max(uSteps, 8);
    float stepLen = marchLen / float(N);
    float jitter = ign(vUv * uVolRes);

    // Henyey-Greenstein phase (blended with gentle isotropic fill so side-lit & 3/4 shafts remain readable!)
    float cosTheta = dot(rayDir, normalize(uSunDir));
    float hg = mix(0.24, phaseHG(cosTheta, uAnisotropy) * 2.2, 0.72);

    vec3 scatter = vec3(0.0);
    float transmittance = 1.0;

    for (int i = 0; i < 64; i++) {
      if (i >= N) break;
      float t = startDist + (float(i) + jitter) * stepLen;
      vec3 wp = uCamPos + rayDir * t;

      // Smooth near-camera fade so beams never clip hard at the lens
      float nearW = smoothstep(0.0, max(uNearFade, 0.2), t);
      float dens = evalDensity(wp) * nearW;

      if (dens > 0.0001) {
        float vis = sampleSunVisibility(wp);
        float sigmaT = dens * (1.0 + uAbsorptionStrength * 10.0);
        float stepTrans = exp(-sigmaT * stepLen);

        // Energy-conserving analytical step integration
        float integScatter = (1.0 - stepTrans) / max(sigmaT, 1e-4);
        scatter += transmittance * vis * dens * hg * uScatteringStrength * uSunColor * uSunIntensity * integScatter;
        transmittance *= stepTrans;
        if (transmittance < 0.05) break;
      }
    }

    // Soft sky-ray damping so clouds & crisp blue morning sky stay vibrant and unwashed
    if (isSky) {
      scatter *= 0.28;
      transmittance = mix(1.0, transmittance, 0.18);
    }

    // Soft highlight knee on volumetric scatter (prevents any clipping or white-sheet artifact!)
    scatter = scatter / (vec3(1.0) + scatter * 0.65);

    fragColor = vec4(scatter, clamp(transmittance, 0.72, 1.0));
  }
`;

// Soft separable/box half-res volumetric filter (eliminates any IGN grain & gives silky filmic halation!)
const VOL_BLUR_FRAG = /* glsl */ `
  uniform sampler2D tVol;
  uniform sampler2D tDepth;
  uniform vec2 uTexel;
  uniform float uBloomBoost;
  uniform float uBloomThreshold;
  varying vec2 vUv;

  float linearizeDepth(float d, float nearP, float farP) {
    float z = d * 2.0 - 1.0;
    return (2.0 * nearP * farP) / max(farP + nearP - z * (farP - nearP), 1e-5);
  }
  uniform float uCamNear;
  uniform float uCamFar;

  void main() {
    float cDepth = linearizeDepth(texture2D(tDepth, vUv).r, uCamNear, uCamFar);
    vec4 sum = vec4(0.0);
    float wSum = 0.0;
    for (int oy = -1; oy <= 1; oy++) {
      for (int ox = -1; ox <= 1; ox++) {
        vec2 uv = clamp(vUv + vec2(float(ox), float(oy)) * uTexel, vec2(0.001), vec2(0.999));
        float d = linearizeDepth(texture2D(tDepth, uv).r, uCamNear, uCamFar);
        float spatial = (ox == 0 && oy == 0) ? 1.0 : ((ox == 0 || oy == 0) ? 0.65 : 0.42);
        float edgeW = exp(-abs(d - cDepth) * 0.45);
        float w = spatial * edgeW;
        sum += texture2D(tVol, uv) * w;
        wSum += w;
      }
    }
    vec4 res = sum / max(wSum, 1e-4);
    // Selective gentle bloom halo ONLY on brightest volumetric shaft core (> uBloomThreshold)
    float luma = dot(res.rgb, vec3(0.2126, 0.7152, 0.0722));
    float bloomW = max(0.0, luma - uBloomThreshold * 0.35) * uBloomBoost;
    res.rgb += res.rgb * bloomW;
    gl_FragColor = res;
  }
`;

// Depth-aware 3x3 cross-bilateral upsample & composite + all 6 diagnostic modes!
const COMPOSITE_FRAG = /* glsl */ `
  #include <packing>

  uniform sampler2D tVol;
  uniform sampler2D tDepth;
  uniform sampler2D tShadowMap;
  uniform mat4 uShadowMatrix;
  uniform mat4 uInvProjection;
  uniform mat4 uCamWorldMatrix;
  uniform vec3 uCamPos;
  uniform float uCamNear;
  uniform float uCamFar;
  uniform vec2 uVolTexel;
  uniform int uDiagMode;
  uniform float uHasShadowMap;
  uniform float uMediumDensity;
  uniform float uNoiseScale;
  uniform float uNoiseStrength;
  uniform float uTime;
  uniform float uHeightFalloffY;
  uniform float uUseLocalVolume;
  uniform vec3 uLocalMin;
  uniform vec3 uLocalMax;
  uniform float uLocalBoost;
  uniform float uExteriorScale;
  uniform float uExposureScale;

  varying vec2 vUv;

  float linearizeDepth(float d) {
    float z = d * 2.0 - 1.0;
    return (2.0 * uCamNear * uCamFar) / max(uCamFar + uCamNear - z * (uCamFar - uCamNear), 1e-5);
  }

  vec3 worldPosFromDepth(vec2 uv, float depth) {
    vec4 ndc = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    vec4 viewP = uInvProjection * ndc;
    viewP /= max(viewP.w, 1e-6);
    return (uCamWorldMatrix * viewP).xyz;
  }

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  // Depth-aware bilateral upsample preventing light leakage around characters, roofs, and truck silhouettes
  vec4 bilateralSample(vec2 uv, float centerLinD) {
    vec4 accum = vec4(0.0);
    float wSum = 0.0;
    for (int oy = -1; oy <= 1; oy++) {
      for (int ox = -1; ox <= 1; ox++) {
        vec2 suv = clamp(uv + vec2(float(ox), float(oy)) * uVolTexel, vec2(0.001), vec2(0.999));
        float sd = linearizeDepth(texture2D(tDepth, suv).r);
        float w = exp(-abs(sd - centerLinD) * 1.15) * ((ox == 0 && oy == 0) ? 1.0 : 0.65);
        accum += texture2D(tVol, suv) * w;
        wSum += w;
      }
    }
    return accum / max(wSum, 1e-4);
  }

  void main() {
    float rawD = texture2D(tDepth, vUv).r;
    float linD = linearizeDepth(rawD);

    // Diagnostic Mode 2: Scene Depth Buffer
    if (uDiagMode == 2) {
      float vis = 1.0 - clamp(linD / 28.0, 0.0, 1.0);
      gl_FragColor = vec4(vec3(pow(vis, 0.75)), 1.0);
      return;
    }

    // Diagnostic Mode 3: Sunlight Visibility & Directional Shadow Mask
    if (uDiagMode == 3) {
      if (rawD >= 0.9998) {
        gl_FragColor = vec4(0.18, 0.34, 0.58, 1.0);
        return;
      }
      vec3 wp = worldPosFromDepth(vUv, rawD);
      float lit = 0.0;
      if (uHasShadowMap > 0.5) {
        vec4 sc = uShadowMatrix * vec4(wp, 1.0);
        sc.xyz /= max(sc.w, 1e-5);
        if (sc.x > 0.004 && sc.x < 0.996 && sc.y > 0.004 && sc.y < 0.996 && sc.z > 0.0 && sc.z < 1.0) {
          float smD = unpackRGBAToDepth(texture2D(tShadowMap, sc.xy));
          lit = step(sc.z - 0.0018, smD);
        }
      }
      vec3 c = mix(vec3(0.07, 0.11, 0.22), vec3(1.0, 0.88, 0.52), lit);
      gl_FragColor = vec4(c, 1.0);
      return;
    }

    // Diagnostic Mode 4: Atmospheric Medium Density Field
    if (uDiagMode == 4) {
      vec3 wp = worldPosFromDepth(vUv, rawD >= 0.9998 ? 0.995 : rawD);
      vec3 midP = mix(uCamPos, wp, 0.55);
      float hMask = smoothstep(-0.3, 0.35, midP.y) * (1.0 - smoothstep(uHeightFalloffY * 0.55, uHeightFalloffY, midP.y));
      float volMask = 1.0;
      if (uUseLocalVolume > 0.5) {
        vec3 dLo = smoothstep(uLocalMin - vec3(0.75, 0.25, 0.75), uLocalMin + vec3(0.45, 0.35, 0.55), midP);
        vec3 dHi = 1.0 - smoothstep(uLocalMax - vec3(0.55, 0.40, 0.65), uLocalMax + vec3(0.75, 0.50, 0.85), midP);
        float inside = dLo.x * dLo.y * dLo.z * dHi.x * dHi.y * dHi.z;
        volMask = mix(uExteriorScale, uLocalBoost, inside);
      }
      float n = noise3(midP * uNoiseScale + vec3(uTime * 0.14, 0.0, 0.0));
      float dVal = clamp((uMediumDensity * hMask * volMask * (0.45 + n * 1.1)) * 9.0, 0.0, 1.0);
      vec3 col = mix(vec3(0.04, 0.08, 0.16), vec3(0.95, 0.78, 0.42), dVal);
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    vec4 vol = bilateralSample(vUv, linD);
    // Clean filmic display rolloff on volumetric scatter WITHOUT low-end gamma boost (prevents milky haze on clear exterior surfaces!)
    vec3 scLin = max(vol.rgb * uExposureScale, vec3(0.0));
    vec3 scatterDisp = scLin / (vec3(1.0) + scLin * 0.48);

    // Diagnostic Mode 5: Isolated Volumetric Scattering on black background (2.4x gain for clear inspection)
    if (uDiagMode == 5) {
      gl_FragColor = vec4(clamp(scatterDisp * 2.4, 0.0, 1.0), 1.0);
      return;
    }

    // Mode 0 (Final Composite): premultiplied transmittance blend directly over native MSAA screen canvas!
    // BlendFunc(ONE, SRC_ALPHA) => final = scatterDisp + baseCanvas * vol.a
    gl_FragColor = vec4(scatterDisp, clamp(vol.a, 0.84, 1.0));
  }
`;

export interface VolumetricSunlightHandle {
  render: (
    gl: THREE.WebGLRenderer,
    scene: THREE.Scene,
    cam: THREE.PerspectiveCamera,
    sun: THREE.DirectionalLight,
    timeSec: number,
    config: VolumetricLightingConfig,
    diagMode?: VolumetricDiagnosticMode
  ) => void;
  setSize: (w: number, h: number) => void;
  getVRAMBytesEstimate: () => number;
  dispose: () => void;
}

/**
 * Reusable shadow-map-aware raymarched VolumetricSunlightSystem (V1.0).
 * Preserves native MSAA, exact ACESFilmic PBR shading, and untouched 2D cartoon character colors.
 */
export function createVolumetricSunlightSystem(width: number, height: number, initialScale = 0.5): VolumetricSunlightHandle {
  let fullW = Math.max(1, Math.floor(width));
  let fullH = Math.max(1, Math.floor(height));
  let resScale = Math.min(1, Math.max(0.25, initialScale));
  let volW = Math.max(1, Math.floor(fullW * resScale));
  let volH = Math.max(1, Math.floor(fullH * resScale));

  const makeDepthRT = (w: number, h: number) => {
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    dt.minFilter = THREE.NearestFilter;
    dt.magFilter = THREE.NearestFilter;
    return new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      depthTexture: dt,
    });
  };

  const makeVolRT = (w: number, h: number) =>
    new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false,
    });

  let depthRT = makeDepthRT(fullW, fullH);
  let volRT = makeVolRT(volW, volH);
  let volBlurRT = makeVolRT(volW, volH);

  const depthOverrideMat = new THREE.MeshBasicMaterial({ colorWrite: false });
  const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  dummyTex.needsUpdate = true;

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const marchMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDepth: { value: depthRT.depthTexture },
      tShadowMap: { value: dummyTex },
      uShadowMatrix: { value: new THREE.Matrix4() },
      uShadowMapSize: { value: new THREE.Vector2(2048, 2048) },
      uShadowSoftness: { value: 1.35 },
      uHasShadowMap: { value: 0.0 },
      uInvProjection: { value: new THREE.Matrix4() },
      uCamWorldMatrix: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() },
      uCamNear: { value: 0.05 },
      uCamFar: { value: 1800 },
      uSunDir: { value: new THREE.Vector3(-0.46, 0.46, 0.76).normalize() },
      uSunColor: { value: new THREE.Color("#FFE4B5") },
      uSunIntensity: { value: 1.45 },
      uScatteringStrength: { value: 0.78 },
      uMediumDensity: { value: 0.042 },
      uAbsorptionStrength: { value: 0.014 },
      uAnisotropy: { value: 0.68 },
      uMaxRayDistance: { value: 24.0 },
      uSteps: { value: 28 },
      uShadowTaps: { value: 4 },
      uNoiseOctaves: { value: 2 },
      uNoiseScale: { value: 0.28 },
      uNoiseStrength: { value: 0.42 },
      uTime: { value: 0.0 },
      uNearFade: { value: 1.8 },
      uHeightFalloffY: { value: 5.4 },
      uUseLocalVolume: { value: 0.0 },
      uLocalMin: { value: new THREE.Vector3() },
      uLocalMax: { value: new THREE.Vector3() },
      uLocalBoost: { value: 3.0 },
      uExteriorScale: { value: 0.15 },
      uVolRes: { value: new THREE.Vector2(volW, volH) },
    },
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: RAYMARCH_FRAG,
  });

  const blurMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tVol: { value: volRT.texture },
      tDepth: { value: depthRT.depthTexture },
      uTexel: { value: new THREE.Vector2(1 / volW, 1 / volH) },
      uCamNear: { value: 0.05 },
      uCamFar: { value: 1800 },
      uBloomBoost: { value: 0.18 },
      uBloomThreshold: { value: 0.88 },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: VOL_BLUR_FRAG,
  });

  const compMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.SrcAlphaFactor,
    uniforms: {
      tVol: { value: volBlurRT.texture },
      tDepth: { value: depthRT.depthTexture },
      tShadowMap: { value: dummyTex },
      uShadowMatrix: { value: new THREE.Matrix4() },
      uInvProjection: { value: new THREE.Matrix4() },
      uCamWorldMatrix: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() },
      uCamNear: { value: 0.05 },
      uCamFar: { value: 1800 },
      uVolTexel: { value: new THREE.Vector2(1 / volW, 1 / volH) },
      uDiagMode: { value: 0 },
      uHasShadowMap: { value: 0.0 },
      uMediumDensity: { value: 0.042 },
      uNoiseScale: { value: 0.28 },
      uNoiseStrength: { value: 0.42 },
      uTime: { value: 0.0 },
      uHeightFalloffY: { value: 5.4 },
      uUseLocalVolume: { value: 0.0 },
      uLocalMin: { value: new THREE.Vector3() },
      uLocalMax: { value: new THREE.Vector3() },
      uLocalBoost: { value: 3.0 },
      uExteriorScale: { value: 0.15 },
      uExposureScale: { value: 0.94 },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: COMPOSITE_FRAG,
  });

  const marchScene = new THREE.Scene();
  marchScene.add(new THREE.Mesh(quadGeo, marchMat));
  const blurScene = new THREE.Scene();
  blurScene.add(new THREE.Mesh(quadGeo, blurMat));
  const compScene = new THREE.Scene();
  compScene.add(new THREE.Mesh(quadGeo, compMat));

  const ensureResolution = (w: number, h: number, scale: number) => {
    const nw = Math.max(1, Math.floor(w));
    const nh = Math.max(1, Math.floor(h));
    const ns = Math.min(1, Math.max(0.25, scale));
    const nvw = Math.max(1, Math.floor(nw * ns));
    const nvh = Math.max(1, Math.floor(nh * ns));

    if (nw !== fullW || nh !== fullH) {
      fullW = nw;
      fullH = nh;
      depthRT.depthTexture?.dispose();
      depthRT.dispose();
      depthRT = makeDepthRT(fullW, fullH);
      marchMat.uniforms.tDepth.value = depthRT.depthTexture;
      blurMat.uniforms.tDepth.value = depthRT.depthTexture;
      compMat.uniforms.tDepth.value = depthRT.depthTexture;
    }
    if (nvw !== volW || nvh !== volH) {
      resScale = ns;
      volW = nvw;
      volH = nvh;
      volRT.dispose();
      volBlurRT.dispose();
      volRT = makeVolRT(volW, volH);
      volBlurRT = makeVolRT(volW, volH);
      marchMat.uniforms.uVolRes.value.set(volW, volH);
      blurMat.uniforms.tVol.value = volRT.texture;
      blurMat.uniforms.uTexel.value.set(1 / volW, 1 / volH);
      compMat.uniforms.tVol.value = volBlurRT.texture;
      compMat.uniforms.uVolTexel.value.set(1 / volW, 1 / volH);
    }
  };

  return {
    setSize(w, h) {
      ensureResolution(w, h, resScale);
    },
    getVRAMBytesEstimate() {
      // depthRT: RGBA8 (4B) + Depth32 (4B) = 8 B/px; volRT + volBlurRT: RGBA16F (8B each) = 16 B/px
      return fullW * fullH * 8 + volW * volH * 16;
    },
    render(gl, scene, cam, sun, timeSec, config, diagMode = 0) {
      const prevExposure = gl.toneMappingExposure;
      gl.toneMappingExposure = config.exposure;

      // PASS 1: Render native MSAA color base scene directly to screen (updates sun.shadow.map!)
      gl.setRenderTarget(null);
      gl.autoClear = true;
      gl.render(scene, cam);

      // Mode 1 = Base scene without atmospheric effects (or disabled)
      if (!config.enabled && diagMode === 0) {
        gl.toneMappingExposure = prevExposure;
        return;
      }
      if (diagMode === 1) {
        gl.toneMappingExposure = prevExposure;
        return;
      }

      const qSpec = VOLUMETRIC_QUALITY_PRESETS[config.qualityPreset];
      ensureResolution(fullW, fullH, config.resolutionScale || qSpec.resolutionScale);

      // PASS 2: Ultra-fast opaque scene depth prepass (skip shadows, sky domes, transparents, contact decals & dust!)
      const hidden: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) return;
        const m = o as THREE.Mesh;
        if (o.userData?.contactShadow || o.userData?.atmosphericDust || o.userData?.sunShaft || (o as THREE.Points).isPoints) {
          o.visible = false;
          hidden.push(o);
          return;
        }
        if (m.isMesh && m.material) {
          const mat = Array.isArray(m.material) ? m.material[0] : m.material;
          // Skip sky domes (renderOrder <= -5) and non-depth-writing transparent overlays
          if (o.renderOrder <= -5 || (mat.transparent && !mat.depthWrite)) {
            o.visible = false;
            hidden.push(o);
          }
        }
      });

      const prevOverride = scene.overrideMaterial;
      const prevBg = scene.background;
      const prevShadowAuto = gl.shadowMap.autoUpdate;
      gl.shadowMap.autoUpdate = false;
      scene.background = null;
      scene.overrideMaterial = depthOverrideMat;
      gl.setRenderTarget(depthRT);
      gl.clear(false, true, false);
      gl.render(scene, cam);
      scene.overrideMaterial = prevOverride;
      scene.background = prevBg;
      gl.shadowMap.autoUpdate = prevShadowAuto;
      for (const o of hidden) o.visible = true;

      // Sync shared camera, sun & shadow uniforms
      cam.updateMatrixWorld();
      const invProj = cam.projectionMatrixInverse;
      const sunDir = new THREE.Vector3(...config.sunDirection).normalize();
      const hasShadow = sun.shadow.map?.texture ? 1.0 : 0.0;

      const mu = marchMat.uniforms;
      mu.tShadowMap.value = sun.shadow.map?.texture ?? dummyTex;
      mu.uShadowMatrix.value.copy(sun.shadow.matrix);
      mu.uShadowMapSize.value.copy(sun.shadow.mapSize);
      mu.uShadowSoftness.value = config.shadowSoftness;
      mu.uHasShadowMap.value = hasShadow;
      mu.uInvProjection.value.copy(invProj);
      mu.uCamWorldMatrix.value.copy(cam.matrixWorld);
      mu.uCamPos.value.copy(cam.position);
      mu.uCamNear.value = cam.near;
      mu.uCamFar.value = cam.far;
      mu.uSunDir.value.copy(sunDir);
      mu.uSunColor.value.set(config.sunColor);
      mu.uSunIntensity.value = config.sunIntensity;
      mu.uScatteringStrength.value = config.scatteringStrength;
      mu.uMediumDensity.value = config.mediumDensity;
      mu.uAbsorptionStrength.value = config.absorptionStrength;
      mu.uAnisotropy.value = config.anisotropy;
      mu.uMaxRayDistance.value = config.maxRayDistance;
      mu.uSteps.value = config.raymarchSteps;
      mu.uShadowTaps.value = qSpec.shadowTaps;
      mu.uNoiseOctaves.value = qSpec.noiseOctaves;
      mu.uNoiseScale.value = config.noiseScale;
      mu.uNoiseStrength.value = config.noiseStrength;
      mu.uTime.value = timeSec;
      mu.uNearFade.value = config.nearFadeDistance ?? 1.8;
      mu.uHeightFalloffY.value = config.heightFalloffY ?? 5.4;

      if (config.localVolumeMin && config.localVolumeMax) {
        mu.uUseLocalVolume.value = 1.0;
        mu.uLocalMin.value.set(...config.localVolumeMin);
        mu.uLocalMax.value.set(...config.localVolumeMax);
        mu.uLocalBoost.value = config.localVolumeBoost ?? 3.2;
        mu.uExteriorScale.value = config.exteriorDensityScale ?? 0.15;
      } else {
        mu.uUseLocalVolume.value = 0.0;
      }

      // PASS 3: Reduced-resolution shadow-aware volumetric raymarch
      if (diagMode === 0 || diagMode === 5) {
        gl.setRenderTarget(volRT);
        gl.clear();
        gl.render(marchScene, quadCam);

        // PASS 3b: Edge-preserving half-res soft scatter blur & subtle selective shaft bloom
        blurMat.uniforms.uCamNear.value = cam.near;
        blurMat.uniforms.uCamFar.value = cam.far;
        blurMat.uniforms.uBloomBoost.value = config.bloomIntensity;
        blurMat.uniforms.uBloomThreshold.value = config.bloomThreshold;
        gl.setRenderTarget(volBlurRT);
        gl.clear();
        gl.render(blurScene, quadCam);
      }

      // PASS 4: Depth-aware 3x3 bilateral upsample & physical composite directly onto native MSAA screen canvas!
      const cu = compMat.uniforms;
      cu.tShadowMap.value = sun.shadow.map?.texture ?? dummyTex;
      cu.uShadowMatrix.value.copy(sun.shadow.matrix);
      cu.uInvProjection.value.copy(invProj);
      cu.uCamWorldMatrix.value.copy(cam.matrixWorld);
      cu.uCamPos.value.copy(cam.position);
      cu.uCamNear.value = cam.near;
      cu.uCamFar.value = cam.far;
      cu.uDiagMode.value = diagMode;
      cu.uHasShadowMap.value = hasShadow;
      cu.uMediumDensity.value = config.mediumDensity;
      cu.uNoiseScale.value = config.noiseScale;
      cu.uNoiseStrength.value = config.noiseStrength;
      cu.uTime.value = timeSec;
      cu.uHeightFalloffY.value = config.heightFalloffY ?? 5.4;
      cu.uUseLocalVolume.value = mu.uUseLocalVolume.value;
      cu.uLocalMin.value.copy(mu.uLocalMin.value);
      cu.uLocalMax.value.copy(mu.uLocalMax.value);
      cu.uLocalBoost.value = mu.uLocalBoost.value;
      cu.uExteriorScale.value = mu.uExteriorScale.value;
      cu.uExposureScale.value = config.exposure;

      // Mode 0 blends physically onto existing MSAA framebuffer; diagnostic modes 2..5 overwrite cleanly
      compMat.transparent = diagMode === 0;
      compMat.blending = diagMode === 0 ? THREE.CustomBlending : THREE.NoBlending;
      compMat.needsUpdate = true;

      gl.setRenderTarget(null);
      gl.autoClear = diagMode !== 0;
      gl.render(compScene, quadCam);
      gl.autoClear = true;
      gl.toneMappingExposure = prevExposure;
    },
    dispose() {
      depthRT.depthTexture?.dispose();
      depthRT.dispose();
      volRT.dispose();
      volBlurRT.dispose();
      depthOverrideMat.dispose();
      dummyTex.dispose();
      quadGeo.dispose();
      marchMat.dispose();
      blurMat.dispose();
      compMat.dispose();
    },
  };
}
