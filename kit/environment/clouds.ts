// KIT/ENVIRONMENT · STYLIZED VOLUMETRIC CLOUD SHADER (V1.0)
// Preserves the stylized cartoon cloud silhouette while replacing flat white MeshBasicMaterial blobs
// with directional sunlight highlights, soft internal shading, darker undersides, and atmospheric perspective.
// Brightness is strictly controlled so bloom NEVER blows clouds into featureless white shapes.
import * as THREE from "three";

export interface StylizedCloudOptions {
  sunDir?: [number, number, number];
  litColor?: string;
  midColor?: string;
  shadowColor?: string;
  rimColor?: string;
  skyColor?: string;
  /** Atmospheric aerial perspective blend [0..0.45] */
  aerialFade?: number;
}

export function createStylizedCloudMaterial(opts: StylizedCloudOptions = {}): THREE.ShaderMaterial {
  const sun = new THREE.Vector3(...(opts.sunDir ?? [-0.46, 0.46, 0.76])).normalize();
  return new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: {
      uSunDir: { value: sun },
      uLit: { value: new THREE.Color(opts.litColor ?? "#F2ECE0") },       // controlled warm cream (never clipped 1.0 white!)
      uMid: { value: new THREE.Color(opts.midColor ?? "#D8E4F0") },       // soft sky-tinted internal volume
      uShadow: { value: new THREE.Color(opts.shadowColor ?? "#A2B7D0") }, // grounded cool slate-blue underside
      uRim: { value: new THREE.Color(opts.rimColor ?? "#FAF0DC") },       // gentle warm sun-facing silver lining
      uSky: { value: new THREE.Color(opts.skyColor ?? "#6CA6E0") },       // atmospheric horizon blend
      uAerial: { value: opts.aerialFade ?? 0.14 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uLit;
      uniform vec3 uMid;
      uniform vec3 uShadow;
      uniform vec3 uRim;
      uniform vec3 uSky;
      uniform float uAerial;

      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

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

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Soft stylized internal puffiness noise (deterministic from local puff coords)
        float n = noise3(vLocalPos * 1.45) * 0.65 + noise3(vLocalPos * 3.1) * 0.35;

        // Vertical underside darkening + directional sunlight gradient
        float up = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
        float ndl = dot(N, L) * 0.5 + 0.5;
        float lightGrad = clamp(mix(up, ndl, 0.58) + (n - 0.5) * 0.18, 0.0, 1.0);

        vec3 col = mix(uShadow, uMid, smoothstep(0.14, 0.56, lightGrad));
        col = mix(col, uLit, smoothstep(0.46, 0.90, lightGrad));

        // Gentle warm sun-facing silver-lining rim (controlled <= 0.92 luminance so bloom never clips!)
        float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
        float sunWrap = smoothstep(0.35, 0.95, ndl);
        col = mix(col, uRim, fres * sunWrap * 0.38);

        // Soft outer silhouette aerial blend into sky so cloud edges sit softly in atmosphere
        float edgeSoft = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        col = mix(col, uSky, clamp(uAerial + edgeSoft * 0.22, 0.0, 0.42));

        // Convert linear THREE.Color shading to display sRGB (matching paintedSky) with strict ceiling 0.93 so clouds NEVER clip!
        vec3 srgb = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
        srgb = clamp(srgb, vec3(0.0), vec3(0.93));
        gl_FragColor = vec4(srgb, 1.0);
      }
    `,
  });
}
