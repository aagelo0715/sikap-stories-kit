// KIT/ENVIRONMENT · SHADOW-AWARE GPU ATMOSPHERIC DUST PARTICLE SYSTEM (V1.0)
// Deterministic, GPU-instanced/point-sprite drifting dust motes that react directly to directional shadow maps:
// illuminated warmly inside real sunlight shafts, fading naturally to subtle dim motes in shadow,
// and respecting hardware scene depth occlusion so motes never float over solid objects.
import * as THREE from "three";
import { mulberry32 } from "./textures";

export interface AtmosphericDustOptions {
  boundsMin: [number, number, number];
  boundsMax: [number, number, number];
  count?: number;
  seed?: number;
  color?: string;
  /** Base point size in world-scaled pixels at 1080p */
  baseSize?: number;
  /** Opacity multiplier (keep subtle: 0.22–0.42 so motes read as real air dust, never snow or fireflies) */
  opacity?: number;
  driftSpeed?: number;
}

export interface AtmosphericDustHandle {
  points: THREE.Points;
  update: (
    timeSec: number,
    sun: THREE.DirectionalLight,
    opts?: { enabled?: boolean; density?: number; driftSpeed?: number; sunColor?: string }
  ) => void;
  dispose: () => void;
}

/** Create a reusable GPU shader-driven dust particle volume that samples the real directional shadow map */
export function createAtmosphericDustSystem(opts: AtmosphericDustOptions): AtmosphericDustHandle {
  const count = Math.max(16, Math.floor(opts.count ?? 260));
  const rand = mulberry32(opts.seed ?? 901);
  const [x0, y0, z0] = opts.boundsMin;
  const [x1, y1, z1] = opts.boundsMax;

  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4); // (phase, sizeVar, brightVar, driftAxis)

  for (let i = 0; i < count; i++) {
    positions[i * 3] = x0 + rand() * (x1 - x0);
    positions[i * 3 + 1] = y0 + rand() * (y1 - y0);
    positions[i * 3 + 2] = z0 + rand() * (z1 - z0);

    seeds[i * 4] = rand() * Math.PI * 2;        // deterministic phase
    seeds[i * 4 + 1] = 0.55 + rand() * 0.95;    // subtle size variation
    seeds[i * 4 + 2] = 0.50 + rand() * 0.50;    // subtle brightness variation
    seeds[i * 4 + 3] = rand();                  // density threshold for dynamic density scaling
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));

  // Dummy 1x1 white fallback shadow texture until first shadow pass renders
  const dummyData = new Uint8Array([255, 255, 255, 255]);
  const dummyTex = new THREE.DataTexture(dummyData, 1, 1, THREE.RGBAFormat);
  dummyTex.needsUpdate = true;

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDriftSpeed: { value: opts.driftSpeed ?? 0.24 },
      uBaseSize: { value: opts.baseSize ?? 11.5 },
      uOpacity: { value: opts.opacity ?? 0.34 },
      uDensity: { value: 1.0 },
      uColor: { value: new THREE.Color(opts.color ?? "#FFE8BC") },
      uShadowMap: { value: dummyTex },
      uShadowMatrix: { value: new THREE.Matrix4() },
      uHasShadowMap: { value: 0.0 },
      uSunDir: { value: new THREE.Vector3(-0.46, 0.46, 0.76).normalize() },
      uBoundsMin: { value: new THREE.Vector3(...opts.boundsMin) },
      uBoundsMax: { value: new THREE.Vector3(...opts.boundsMax) },
    },
    vertexShader: /* glsl */ `
      #include <packing>
      attribute vec4 aSeed;
      uniform float uTime;
      uniform float uDriftSpeed;
      uniform float uBaseSize;
      uniform float uDensity;
      uniform sampler2D uShadowMap;
      uniform mat4 uShadowMatrix;
      uniform float uHasShadowMap;
      uniform vec3 uSunDir;
      uniform vec3 uBoundsMin;
      uniform vec3 uBoundsMax;

      varying float vAlpha;
      varying float vSunLit;

      float sampleDustShadow(vec3 wp) {
        if (uHasShadowMap < 0.5) return 0.65;
        vec4 sc = uShadowMatrix * vec4(wp, 1.0);
        sc.xyz /= max(sc.w, 1e-5);
        if (sc.x < 0.01 || sc.x > 0.99 || sc.y < 0.01 || sc.y > 0.99 || sc.z < 0.0 || sc.z > 1.0) {
          return 0.35;
        }
        float smDepth = unpackRGBAToDepth(texture2D(uShadowMap, sc.xy));
        return step(sc.z - 0.0025, smDepth);
      }

      void main() {
        float ph = aSeed.x;
        float sizeVar = aSeed.y;
        float brightVar = aSeed.z;
        float densRank = aSeed.w;

        // Smooth deterministic organic drift (no frame history needed!)
        float t = uTime * uDriftSpeed;
        vec3 span = max(uBoundsMax - uBoundsMin, vec3(0.1));
        vec3 drift = vec3(
          sin(t * 0.9 + ph) * 0.22 + cos(t * 0.45 + ph * 1.7) * 0.12,
          cos(t * 0.65 + ph * 1.3) * 0.16 + sin(t * 0.32 + ph * 0.7) * 0.08,
          sin(t * 0.72 + ph * 2.1) * 0.18
        );
        vec3 localPos = position + drift;
        // Softly wrap inside volume bounds
        localPos = uBoundsMin + mod(localPos - uBoundsMin + span * 4.0, span);

        vec4 wp = modelMatrix * vec4(localPos, 1.0);
        vec4 mv = viewMatrix * wp;
        float dist = max(-mv.z, 0.25);

        // Evaluate actual sunlight shadow visibility at particle world position!
        float lit = sampleDustShadow(wp.xyz);
        // Subtle forward-scatter boost when camera looks partially toward the sun
        vec3 viewDir = normalize(wp.xyz - cameraPosition);
        float fwd = 0.72 + 0.55 * pow(max(dot(viewDir, normalize(uSunDir)), 0.0), 2.0);

        // Motes inside direct sunlight beams glow softly; shaded motes drop to 7% visibility!
        vSunLit = mix(0.07, 1.0, lit) * fwd;

        // Smooth fade near camera & near volume boundaries so motes never pop
        float nearFade = smoothstep(0.9, 2.6, dist);
        float farFade = 1.0 - smoothstep(14.0, 26.0, dist);
        float densMask = smoothstep(uDensity + 0.05, uDensity - 0.05, densRank);
        vAlpha = brightVar * vSunLit * nearFade * farFade * densMask;

        gl_PointSize = clamp((uBaseSize * sizeVar) / max(dist * 0.28, 0.55), 1.5, 9.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      varying float vSunLit;

      void main() {
        if (vAlpha < 0.008) discard;
        vec2 c = gl_PointCoord - 0.5;
        float r2 = dot(c, c);
        if (r2 > 0.25) discard;
        // Soft Gaussian dust speck profile (no hard circles, no bright sparkle stars!)
        float falloff = exp(-r2 * 16.0);
        float a = falloff * vAlpha * uOpacity;
        vec3 col = mix(uColor * 0.72, uColor * 1.15, clamp(vSunLit, 0.0, 1.0));
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 3;
  points.userData.atmosphericDust = true;

  return {
    points,
    update(timeSec, sun, upd = {}) {
      points.visible = upd.enabled ?? true;
      if (!points.visible) return;
      mat.uniforms.uTime.value = timeSec;
      if (upd.density !== undefined) mat.uniforms.uDensity.value = upd.density;
      if (upd.driftSpeed !== undefined) mat.uniforms.uDriftSpeed.value = upd.driftSpeed;
      if (upd.sunColor) mat.uniforms.uColor.value.set(upd.sunColor);

      const sDir = sun.position.clone().sub(sun.target.position).normalize();
      mat.uniforms.uSunDir.value.copy(sDir);
      if (sun.shadow.map?.texture) {
        mat.uniforms.uShadowMap.value = sun.shadow.map.texture;
        mat.uniforms.uShadowMatrix.value.copy(sun.shadow.matrix);
        mat.uniforms.uHasShadowMap.value = 1.0;
      } else {
        mat.uniforms.uHasShadowMap.value = 0.0;
      }
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      dummyTex.dispose();
    },
  };
}
