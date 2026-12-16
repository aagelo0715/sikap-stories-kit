// character · paint: materials with a soft gradient that follows the light, clothes and bandana textures, and the face drawing.
// Colours from the character sheet §8. Colours are computed and written in sRGB as they are (no tone mapping).
import * as THREE from "three";
import type { Face } from "./skeleton";

export const INK = "#2B1B12"; // warm dark-brown ink (sikap-storiesv2 Upgrade 4)
export const ANIME_HAIR_INK = "#1A110E"; // crisp dark espresso ink for true 3D anime hair silhouettes
export const CLOTH_INK = "#1E1410"; // subtle Telltale/anime ink for 3D collars & cloth crease lines
export const HAND_INK = "#2B1B12";

let cotton:THREE.DataTexture;
/** Mip-filtered, low-amplitude woven normals. No high-frequency diffuse grid. */
export function cottonMaterial(color:string,map?:THREE.Texture){
  if(!cotton){
    const pixels=new Uint8Array(128*128*4);
    for(let i=0;i<128*128;i++){
      const x=i%128,y=i>>7;
      pixels.set([128+22*Math.sin(x*Math.PI/2+.21*Math.sin(y*.49)),
        128+19*Math.sin(y*Math.PI/2+.19*Math.sin(x*.39)),252,255],4*i);
    }
    cotton=new THREE.DataTexture(pixels,128,128);
    cotton.wrapS=cotton.wrapT=THREE.RepeatWrapping;
    cotton.generateMipmaps=true;cotton.minFilter=THREE.LinearMipmapLinearFilter;
    cotton.magFilter=THREE.LinearFilter;cotton.needsUpdate=true;
  }
  if(map)map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({color:map?"#ffffff":color,map:map??null,
    normalMap:cotton,normalScale:new THREE.Vector2(.18,.18),roughness:.92,envMapIntensity:.78});
}
const FACE_INK = "#2B1B12";

const rgb = (h: string) => { const c = parseInt(h.slice(1), 16); return new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255); };

const VERT = `
varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FRAG = `
uniform vec3 uColor; uniform sampler2D uMap; uniform float uUseMap; uniform float uAlphaTest;
uniform sampler2D uBumpMap; uniform float uUseBump; uniform float uBumpScale;
uniform vec3 uEdgeDir, uEdgeColor;
uniform vec3 uShade; uniform float uBright; uniform float uRim; uniform float uSheen; uniform float uPaint; uniform vec3 uLight; uniform float uSheenBack;
// site light (neutral by default: 1,1,1 and no lamps = the approved look as it is): colour of the key light on the lit side,
// tint of the shaded side and up to 2 point lamps (lantern, match) that warm the side facing them
uniform vec3 uLightColor; uniform vec3 uAmbient; uniform vec3 uPLP[2]; uniform vec3 uPLC[2]; uniform float uPLF[2]; uniform float uPLR[2];
// in world METRES (vW): grate = sun coming through a barred hatch (stripes on the character); spot = point light with a strong falloff (match)
uniform vec4 uGrA; uniform vec4 uGrB; uniform vec3 uGrDir; uniform vec3 uGrC; uniform vec3 uSpotP; uniform vec3 uSpotC; uniform float uSpotF; uniform float uSpotR; uniform float uLinearOutput;
varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW;
void main(){
  vec4 texel = uUseMap > 0.5 ? texture2D(uMap, vUv) : vec4(uColor, 1.0);
  if (uUseMap > 0.5 && uAlphaTest > 0.0 && texel.a < uAlphaTest) discard;
  vec3 base = texel.rgb;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  if (uUseBump > 0.5 && uBumpScale > 0.001) {
    vec3 bn = texture2D(uBumpMap, vUv).xyz * 2.0 - 1.0;
    vec3 upRef = abs(N.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 T = normalize(cross(upRef, N));
    vec3 B = normalize(cross(N, T));
    N = normalize(N + T * (bn.x * uBumpScale) + B * (bn.y * uBumpScale));
  }
  vec3 L = normalize(uLight); vec3 V = normalize(vV);
  // painted (uPaint): the shadow edge wobbles like a brush stroke and there is a second shadow patch with an edge; the sheen is a light patch of tone, not a plastic highlight
  float pulse = uPaint * (0.20 * sin(vUv.x * 18.85 + vUv.y * 7.0) * sin(vUv.y * 11.0 + 1.3) + 0.09 * sin(vUv.x * 31.42 + 2.0 + vUv.y * 4.0));
  float nl = dot(N, L) + pulse;
  float s = 1.0-smoothstep(-0.7, 0.35, nl);
  s = max(s, uPaint * 0.8 * (1.0-smoothstep(-0.22, -0.02, nl)));
  vec3 c = base * mix(vec3(1.0), uShade, s);
  c += uBright * smoothstep(0.15, 1.0, nl);          // lit side
  float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 1e-4, 1.0), 3.0);
  c += uRim * fres * max(nl, 0.0);                  // rim of light on the edge that faces the light
  vec3 lv = L + V;
  float h = dot(N, lv / max(length(lv), 1e-4));
  // uSheenBack (hair): at the back (u far from 0.5, same maths as backness() in hats.ts) the sheen narrows and drops, like the soft highlight seen from the front
  float phiU = (vUv.x - 0.5) * 6.2832, dBk = abs(atan(sin(phiU), cos(phiU))), xBk = clamp((dBk - 1.51) / 0.45, 0.0, 1.0);
  float kBk = uSheenBack * (1.0 - (1.0 - xBk) * (1.0 - xBk));
  if (uPaint > 0.0) c += uSheen * (1.0 - 0.8 * kBk) * smoothstep(mix(0.84, 0.9, kBk), mix(0.92, 0.99, kBk), h + pulse * 0.3) * (base * 0.55 + 0.2);
  else c += uSheen * pow(clamp(h, 1e-4, 1.0), 26.0);          // highlight streak (mug)
  c *= mix(uAmbient, uLightColor, smoothstep(-0.15, 0.55, nl));
  c += uEdgeColor * smoothstep(.28,.78,fres) * smoothstep(.0,.45,dot(N,uEdgeDir));
  for (int i = 0; i < 2; i++) {
    if (uPLF[i] > 0.0) {
      vec3 d = uPLP[i] - vW; float r = length(d), at = 1.0 - smoothstep(0.0, uPLR[i], r);
      c += base * uPLC[i] * (uPLF[i] * at * at * smoothstep(-0.25, 0.7, dot(N, d / max(r, 1e-4))));
    }
  }
  if (uGrB.z > 0.0) {   // grate: walk from the point towards the sun up to the hatch plane and test whether it falls in a gap between bars and slats
    float t = (uGrA.w - vW.y) / max(-uGrDir.y, 1e-3); vec3 Q = vW - uGrDir * t; float lx = uGrA.y - uGrA.x, u = (Q.x - uGrA.x) / lx;
    float inside = step(0.0, t) * step(0.0, u) * step(u, 1.0) * (1.0 - smoothstep(uGrA.z - 0.03, uGrA.z, abs(Q.z)));
    float cell = fract(u * uGrB.x), dB = min(cell, 1.0 - cell) * lx / uGrB.x, gap = smoothstep(uGrB.y * 0.5, uGrB.y * 0.5 + 0.02, dB);
    if (uGrB.w > 0.0) { float dz = min(min(abs(Q.z + 0.3), abs(Q.z)), abs(Q.z - 0.3)); gap *= smoothstep(0.018, 0.034, dz); }
    c += base * uGrC * (uGrB.z * inside * gap * (0.3 + 0.7 * max(dot(N, -uGrDir), 0.0)));
  }
  if (uSpotF > 0.0) { vec3 d = uSpotP - vW; float r = length(d); c += base * uSpotC * (uSpotF / (1.0 + r * r / (uSpotR * uSpotR))) * smoothstep(-0.25, 0.8, dot(N, d / max(r, 1e-4))); }
  if (uLinearOutput > 0.5) c = pow(clamp(c, vec3(1e-4), vec3(8.0)), vec3(2.2));
  gl_FragColor = vec4(c, 1.0);
}`;

export interface PaintOpts { color?: string; map?: THREE.Texture; bumpMap?: THREE.Texture; bumpScale?: number; alphaTest?: number; shade?: [number, number, number]; bright?: number; rim?: number; sheen?: number; sheenBack?: number; paint?: number; roughness?: number; light: [number, number, number]; side?: THREE.Side }
export function paintMat(o: PaintOpts): THREE.ShaderMaterial {
  // Matte roughness guard (sikap-storiesv2 Upgrade 4): roughness >= 0.85 suppresses harsh specular glare (e.g. hair & wool).
  const effectiveSheen = (o.roughness ?? 0.5) >= 0.85 ? 0 : (o.sheen ?? 0);
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: o.side ?? THREE.FrontSide,
    uniforms: {
      uColor: { value: rgb(o.color ?? "#ffffff") }, uMap: { value: o.map ?? null }, uUseMap: { value: o.map ? 1 : 0 }, uAlphaTest: { value: o.alphaTest ?? 0 },
      uBumpMap: { value: o.bumpMap ?? null }, uUseBump: { value: o.bumpMap ? 1 : 0 }, uBumpScale: { value: o.bumpScale ?? 0.35 },
      uShade: { value: new THREE.Vector3(...(o.shade ?? [0.92, 0.89, 0.95])) }, uBright: { value: o.bright ?? 0.02 }, uRim: { value: o.rim ?? 0.06 }, uSheen: { value: effectiveSheen }, uSheenBack: { value: o.sheenBack ?? 0 }, uPaint: { value: o.paint ?? 0 },
      uLight: { value: new THREE.Vector3(...o.light) },
      uEdgeDir: {value: new THREE.Vector3()}, uEdgeColor: {value: new THREE.Vector3()},
      uLightColor: { value: new THREE.Vector3(1, 1, 1) }, uAmbient: { value: new THREE.Vector3(1, 1, 1) },
      uPLP: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uPLC: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uPLF: { value: [0, 0] }, uPLR: { value: [1, 1] },
      uGrA: { value: new THREE.Vector4() }, uGrB: { value: new THREE.Vector4() }, uGrDir: { value: new THREE.Vector3(0, -1, 0) }, uGrC: { value: new THREE.Vector3() }, uSpotP: { value: new THREE.Vector3() }, uSpotC: { value: new THREE.Vector3() }, uSpotF: { value: 0 }, uSpotR: { value: 1 }, uLinearOutput: { value: 0 },
    },
  });
}
export const inkMat = (color = INK, side: THREE.Side = THREE.FrontSide) => new THREE.MeshBasicMaterial({ color, side: side, toneMapped: false });

// ============================================================================
// TRUE 3D ANIME HAIR SHADER (2-Step Cel-PBR + Kajiya-Kay Angel Ring + Rim Glow)
// ============================================================================
const ANIME_HAIR_VERT = `
attribute vec3 aTangent;
attribute vec3 aHairAttr; // x = vAlong (0 root -> 1 tip), y = ridgeWeight (-1 underside -> +1 center crest), z = layerAo (0.65..1.0)
varying vec3 vN;
varying vec3 vT;
varying vec3 vV;
varying vec3 vW;
varying vec2 vUv;
varying vec3 vHairAttr;
void main() {
  vUv = uv;
  vHairAttr = aHairAttr;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  mat3 nMat = mat3(modelMatrix);
  vN = normalize(nMat * normal);
  // Fallback tangent along world -Y if geometry lacks aTangent (e.g. scalp base shell)
  vec3 rawT = length(aTangent) > 1e-4 ? aTangent : vec3(0.0, -1.0, 0.0);
  vT = normalize(nMat * rawT);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const ANIME_HAIR_FRAG = `
uniform vec3 uColor;
uniform vec3 uShadowColor;
uniform vec3 uDeepColor;
uniform vec3 uHighlightColor;
uniform vec3 uRimColor;
uniform float uRimStrength;
uniform float uAngelRingStrength;
uniform float uMicroGrain;
uniform vec3 uSkinFadeColor;
uniform float uFadeStart;
uniform vec3 uLight;
uniform vec3 uLightColor;
uniform vec3 uAmbient;
uniform vec3 uPLP[2];
uniform vec3 uPLC[2];
uniform float uPLF[2];
uniform float uPLR[2];
uniform float uLinearOutput;
varying vec3 vN;
varying vec3 vT;
varying vec3 vV;
varying vec3 vW;
varying vec2 vUv;
varying vec3 vHairAttr;

void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 L = normalize(uLight);
  vec3 V = normalize(vV);

  // Orthonormalize spline tangent T against surface normal N (Kajiya-Kay hair fiber frame)
  vec3 T = normalize(vT - N * dot(vT, N));
  vec3 H = normalize(L + V);

  float vAlong = clamp(vHairAttr.x, 0.0, 1.0);
  float ridge = clamp(vHairAttr.y, -1.0, 1.0);
  float layerAo = clamp(vHairAttr.z, 0.55, 1.0);

  // 1) Root-to-tip & crevice AO darkening toward #140E0C
  float rootAo = mix(0.68, 1.0, smoothstep(0.0, 0.30, vAlong));
  float ridgeAo = mix(0.76, 1.06, ridge * 0.5 + 0.5);
  float ao = clamp(rootAo * ridgeAo * layerAo, 0.48, 1.08);

  // Subtle fine fiber-strand modulation along lock cross-section (pure procedural, zero flat cards)
  float strandWave =
    0.5 + 0.30 * sin(vUv.x * 37.699 + vAlong * 2.4) +
    0.20 * sin(vUv.x * 75.398 - vAlong * 1.6);
  // Optional buzz-cut / skin-tapered micro-strand stipple grain (buzz_cut, high_and_tight, tapered sides)
  if (uMicroGrain > 0.01) {
    float g1 = fract(sin(dot(floor(vUv * vec2(190.0, 140.0)), vec2(12.9898, 78.233))) * 43758.5453);
    float g2 = 0.5 + 0.5 * sin(vUv.x * 240.0 + vUv.y * 85.0);
    strandWave = mix(strandWave, mix(g1, g2, 0.45), uMicroGrain * 0.72);
  }
  vec3 baseCol = uColor * mix(0.92, 1.07, strandWave) * ao;
  if (uFadeStart > 0.01) {
    float fadeAmt = smoothstep(uFadeStart, 1.0, vAlong) * 0.62;
    baseCol = mix(baseCol, uSkinFadeColor * 0.88, fadeAmt);
  }

  // 2) 2-Step Soft-Edge Cel-PBR Ramp (crisp terminator + deep shadow crevice)
  float nl = dot(N, L) + ridge * 0.14;
  float stepLit = smoothstep(-0.07, 0.09, nl);
  float stepDeep = smoothstep(-0.46, -0.22, nl);
  vec3 deepCol = mix(uDeepColor, baseCol * 0.44, 0.42);
  vec3 midShadowCol = mix(deepCol, baseCol * uShadowColor, stepDeep);
  vec3 c = mix(midShadowCol, baseCol, stepLit);

  // Subtle upward sky bounce lift on upper bevels so 3D volumes never crush to flat black
  c += baseCol * 0.07 * max(N.y, 0.0) * (1.0 - stepLit * 0.5);

  // 3) Shifting 3D Anisotropic Highlight ("Angel Ring" — Kajiya-Kay double-lobe along curved lock ridges!)
  float shiftNoise = (strandWave - 0.5) * 0.24 - ridge * 0.12;
  vec3 T1 = normalize(T + N * (0.14 + shiftNoise));
  vec3 T2 = normalize(T + N * (-0.18 + shiftNoise * 0.7));
  float tdh1 = clamp(dot(T1, H), -1.0, 1.0);
  float tdh2 = clamp(dot(T2, H), -1.0, 1.0);
  float sin1 = sqrt(max(0.0, 1.0 - tdh1 * tdh1));
  float sin2 = sqrt(max(0.0, 1.0 - tdh2 * tdh2));

  // Band mask concentrates Angel Ring along upper-mid crown & sweeping lock arcs (breaks naturally over V-gaps!)
  float bandMask = smoothstep(0.06, 0.26, vAlong) * smoothstep(0.92, 0.52, vAlong);
  float litGate = smoothstep(-0.06, 0.26, nl);
  float ridgeBoost = mix(0.65, 1.25, smoothstep(-0.2, 0.85, ridge));

  // Stylized stepped primary Angel Ring + soft warm secondary combed band (matte-safe, zero plastic glare!)
  float ringPrimary = smoothstep(0.42, 0.72, pow(sin1, 14.0)) * bandMask * litGate * ridgeBoost;
  float ringSecondary = pow(sin2, 6.0) * 0.28 * bandMask * litGate;
  float strandBreak = mix(0.72, 1.15, strandWave);
  vec3 angelCol = uHighlightColor * (ringPrimary * 0.42 + ringSecondary * 0.22) * uAngelRingStrength * strandBreak;
  c += angelCol;

  // Apply scene site key/ambient tint
  c *= mix(uAmbient, uLightColor, smoothstep(-0.18, 0.50, nl));

  // 4) Crisp Fresnel Sunset / Noir Rim Light catching outer 3D hair edges
  float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.7);
  float rimStep = smoothstep(0.32, 0.56, fres);
  float rimSide = mix(0.34, 1.0, smoothstep(-0.30, 0.55, dot(N, L)));
  float rimEdge = mix(0.78, 1.15, vAlong);
  c += uRimColor * rimStep * rimSide * rimEdge * uRimStrength;

  // Dynamic point lamps from site light (lanterns, sunset bounce, etc.)
  for (int i = 0; i < 2; i++) {
    if (uPLF[i] > 0.0) {
      vec3 d = uPLP[i] - vW;
      float r = length(d);
      float at = 1.0 - smoothstep(0.0, uPLR[i], r);
      c += baseCol * uPLC[i] * (uPLF[i] * at * at * smoothstep(-0.25, 0.7, dot(N, d / max(r, 1e-4))));
    }
  }

  // Anti-clip ceiling keeps hair stylized & matte-controlled (never blows near-white > 35%!)
  c = min(c, vec3(0.92));
  if (uLinearOutput > 0.5) c = pow(max(c, vec3(1e-4)), vec3(2.2));
  gl_FragColor = vec4(c, 1.0);
}`;

export interface AnimeHair3DMatOpts {
  color: string;
  light: [number, number, number];
  /** Optional cel mid-shadow tint multiplier (default cool-warm [0.68, 0.58, 0.66]) */
  shadowTint?: [number, number, number];
  /** Deep root/crevice AO color (default "#140E0C") */
  deepColor?: string;
  /** Anisotropic Angel Ring tint (default auto-warmed from base color) */
  highlightColor?: string;
  /** Fresnel sunset/noir rim glow color (default "#FFD08A") */
  rimColor?: string;
  /** Rim glow intensity (default 0.36) */
  rimStrength?: number;
  /** Kajiya-Kay Angel Ring intensity (default 1.0) */
  angelRingStrength?: number;
  /** Optional buzz-cut / tapered-side micro-strand grain amount (0..1, default 0) */
  microGrain?: number;
  /** Optional hairline/temple skin-fade start along vAlong (0 = disabled, e.g. 0.76 for taper/high-and-tight) */
  fadeStart?: number;
  /** Skin tint used when fadeStart > 0 (default "#E6C7AE") */
  skinFadeColor?: string;
}

/**
 * Creates a true 3D Anime Hair ShaderMaterial (2-step cel-PBR + Kajiya-Kay shifting Angel Ring +
 * deep #140E0C root/crevice AO + Fresnel sunset/noir rim light) fully compatible with applySiteLight().
 */
export function createAnimeHair3DMaterial(o: AnimeHair3DMatOpts): THREE.ShaderMaterial {
  const baseC = new THREE.Color(o.color);
  const autoHi = baseC.clone().lerp(new THREE.Color("#FFE4C4"), 0.58);
  const hiHex = o.highlightColor ?? `#${autoHi.getHexString()}`;
  const mat = new THREE.ShaderMaterial({
    vertexShader: ANIME_HAIR_VERT,
    fragmentShader: ANIME_HAIR_FRAG,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: rgb(o.color) },
      uShadowColor: { value: new THREE.Vector3(...(o.shadowTint ?? [0.68, 0.58, 0.66])) },
      uDeepColor: { value: rgb(o.deepColor ?? "#140E0C") },
      uHighlightColor: { value: rgb(hiHex) },
      uRimColor: { value: rgb(o.rimColor ?? "#FFD08A") },
      uRimStrength: { value: o.rimStrength ?? 0.36 },
      uAngelRingStrength: { value: o.angelRingStrength ?? 1.0 },
      uMicroGrain: { value: o.microGrain ?? 0 },
      uSkinFadeColor: { value: rgb(o.skinFadeColor ?? "#E6C7AE") },
      uFadeStart: { value: o.fadeStart ?? 0 },
      uLight: { value: new THREE.Vector3(...o.light).normalize() },
      uLightColor: { value: new THREE.Vector3(1, 1, 1) },
      uAmbient: { value: new THREE.Vector3(1, 1, 1) },
      uPLP: { value: [new THREE.Vector3(), new THREE.Vector3()] },
      uPLC: { value: [new THREE.Vector3(), new THREE.Vector3()] },
      uPLF: { value: [0, 0] },
      uPLR: { value: [1, 1] },
      uLinearOutput: { value: 0 },
    },
  });
  mat.userData.animeHair3DMaterial = true;
  mat.userData.roughness = 0.88;
  return mat;
}

const canvas2d = (w: number, h: number): HTMLCanvasElement => {
  if (typeof document === "undefined") {
    const noop = () => {};
    const grad = { addColorStop: noop };
    const ctx = new Proxy(
      {
        createLinearGradient: () => grad,
        createRadialGradient: () => grad,
        measureText: () => ({ width: 0 }),
      },
      { get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : noop) }
    );
    return { width: w, height: h, getContext: () => ctx } as unknown as HTMLCanvasElement;
  }
  const c = document.createElement("canvas"); c.width = w; c.height = h; return c;
};
const canvasTex = (c: HTMLCanvasElement, srgb = false): THREE.Texture => {
  if (typeof document === "undefined") {
    const dt = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    dt.needsUpdate = true;
    return dt;
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// Neutral, mipmapped comb marks. The map only modulates albedo, including on
// dark cuts where a fixed white or amber addition would wash out the colour.
let strandMap: THREE.DataTexture;
function strandTexture(){
  if(strandMap)return strandMap;
  const w=256,h=128,data=new Uint8Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const t=j/h,u=i/w,phase=2*Math.PI*u;
    const flow=u+.016*Math.sin(t*4+Math.sin(phase))+.008*Math.cos(phase*3-t*2);
    const groove=(n:number,sharp:number)=>Math.pow(.5+.5*Math.cos(2*Math.PI*n*flow),sharp);
    const v=Math.round(253-52*groove(4,4)-51*groove(16,6)-21*groove(23,3));
    data.set([v,v,v,255],4*(j*w+i));
  }
  strandMap=new THREE.DataTexture(data,w,h);
  strandMap.wrapS=THREE.RepeatWrapping;
  strandMap.generateMipmaps=true;
  strandMap.minFilter=THREE.LinearMipMapLinearFilter;
  strandMap.magFilter=THREE.LinearFilter;
  strandMap.needsUpdate=true;
  return strandMap;
}

/** Subtle combed matte hair-strand texture (Upgrade 2: eliminates flat plastic blob hair, Node-safe!). */
const hairTexCache = new Map<string, THREE.Texture>();
export function hairStrandTex(baseColor: string): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const cached = hairTexCache.get(baseColor);
  if (cached) return cached;
  const W = 256, H = 256, c = canvas2d(W, H), x = c.getContext("2d")!;
  x.fillStyle = baseColor;
  x.fillRect(0, 0, W, H);
  // Subtle darker root & gentle crown tonal lift
  const grad = x.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, "rgba(255,235,215,0.08)");
  grad.addColorStop(0.55, "rgba(0,0,0,0)");
  grad.addColorStop(1.0, "rgba(18,10,6,0.18)");
  x.fillStyle = grad;
  x.fillRect(0, 0, W, H);
  // Fine organic combed hair strands (matte, subtle — never glossy!)
  for (let i = 0; i < 84; i++) {
    const sx = (i / 84) * W + ((i * 19) % 7) - 3;
    x.strokeStyle = i % 3 === 0 ? "rgba(255,232,205,0.07)" : "rgba(20,10,6,0.14)";
    x.lineWidth = 1.4 + (i % 3) * 0.7;
    x.beginPath();
    x.moveTo(sx, 0);
    x.bezierCurveTo(sx + Math.sin(i * 1.7) * 5, H * 0.35, sx - Math.cos(i * 1.3) * 5, H * 0.7, sx, H);
    x.stroke();
  }
  const t = canvasTex(c, false);
  t.wrapT = THREE.ClampToEdgeWrapping;
  hairTexCache.set(baseColor, t);
  return t;
}

/**
 * Reusable procedural PBR cloth wrinkle normal map (`256x256`, Linear/NoColorSpace, Node-safe!):
 *  - Soft radial tension folds pulling inward from both armpit/shoulder seams
 *  - Gentle horizontal/diagonal drape folds across mid & lower torso
 *  - Soft fabric bunching right above tucked waistband/belt or untucked hem
 *  - Fine subtle woven cotton micro-grain
 */
const clothNormalCache = new Map<string, THREE.DataTexture>();
export function clothWrinkleNormalTex(mode: "tucked" | "untucked" | "sweat" = "untucked"): THREE.DataTexture {
  const hit = clothNormalCache.get(mode);
  if (hit) return hit;

  const S = 256;
  const h = new Float32Array(S * S);
  const strength = mode === "sweat" ? 1.25 : 1.0;

  for (let iy = 0; iy < S; iy++) {
    const v = iy / (S - 1);
    for (let ix = 0; ix < S; ix++) {
      const u = ix / (S - 1);
      let z = 0;

      // 1) Soft radial tension folds pulling inward from left & right armpit seams (smooth, zero moire!)
      for (const au of [0.30, 0.70]) {
        const du = u - au;
        const dv = v - 0.76;
        const dist = Math.hypot(du * 1.4, dv);
        const ang = Math.atan2(dv, du);
        const env = Math.exp(-dist * dist * 14.0);
        z += Math.sin(ang * 3.0 + dist * 9.0) * env * 0.28;
      }

      // 2) Gentle smooth diagonal drape folds across mid & lower torso
      const midEnv = Math.exp(-Math.pow((v - 0.48) / 0.17, 2));
      const frontEnv = Math.exp(-Math.pow((u - 0.50) / 0.28, 2));
      z += Math.sin(v * 14.0 + (u - 0.5) * 5.0) * midEnv * (0.45 + 0.55 * frontEnv) * 0.24;

      // 3) Soft fabric bunching right above tucked waistband or gentle drape near untucked hem
      if (mode === "tucked") {
        const waistEnv = Math.exp(-Math.pow((v - 0.36) / 0.06, 2));
        z += Math.sin(v * 28.0 + Math.sin(u * 12.0) * 1.0) * waistEnv * 0.26;
      } else {
        const hemEnv = Math.exp(-Math.pow((v - 0.34) / 0.10, 2));
        z += Math.sin(u * Math.PI * 6.0) * hemEnv * 0.20;
      }
      // Zero high-frequency diagonal grid sin(180u)/cos(140u) -> eliminates all moire artifacts!
      h[iy * S + ix] = z * strength;
    }
  }

  const data = new Uint8Array(S * S * 4);
  const scale = 1.05; // dialed back ~70% from 3.4 for smooth, clean, crisp fabric shading!
  for (let iy = 0; iy < S; iy++) {
    const ym = Math.max(0, iy - 1), yp = Math.min(S - 1, iy + 1);
    for (let ix = 0; ix < S; ix++) {
      const xm = (ix - 1 + S) % S, xp = (ix + 1) % S;
      const dx = (h[iy * S + xp] - h[iy * S + xm]) * scale;
      const dy = (h[yp * S + ix] - h[ym * S + ix]) * scale;
      const nx = -dx, ny = -dy, nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const off = (iy * S + ix) * 4;
      data[off] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      data[off + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      data[off + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      data[off + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  clothNormalCache.set(mode, tex);
  return tex;
}

export function matteHairMaterial(color:string){
  const mat=new THREE.MeshStandardMaterial({color,map:strandTexture(),roughness:.92,
    metalness:0,envMapIntensity:.2,side:THREE.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 hairLocal;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nhairLocal=position;");
    shader.fragmentShader="varying vec3 hairLocal;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
      // Approximate the comb direction from the strand UVs. Keep the Kajiya-Kay
      // response inside one crown band and cap the relative gain at 11%.
      vec3 tangent = normalize(dFdx(vViewPosition)*dFdy(vMapUv.x)
                             - dFdy(vViewPosition)*dFdx(vMapUv.x)+vec3(1e-7));
      vec3 keyDir=mat3(viewMatrix)*normalize(vec3(-.65,.66,.38));
      vec3 halfDir=normalize(normalize(vViewPosition)+keyDir);
      float d=dot(tangent,halfDir);
      float band=1.-smoothstep(.012,.065,abs(hairLocal.y-.377+.024*hairLocal.x));
      float ring=band*pow(max(0.,1.-d*d),12.);
      vec3 lit=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
      vec3 matte=mix(diffuseColor.rgb,clamp(lit,diffuseColor.rgb*.38,diffuseColor.rgb*1.55),.62);
      // Keep low-value strand detail readable under filmic tone mapping.
      outgoingLight=matte*1.29*(1.+.11*ring);
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>"matte-combed-hair-v1";
  return mat;
}

/** Matte woven cotton roughness map (`0.88–0.95`, Linear/NoColorSpace, Node-safe!). */
let clothRoughCache: THREE.DataTexture | null = null;
export function clothRoughnessTex(): THREE.DataTexture {
  if (clothRoughCache) return clothRoughCache;
  const S = 128;
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const weave = 0.5 + 0.5 * Math.sin(x * 1.4 + y * 0.9) * Math.cos(x * 0.8 - y * 1.3);
      const r = Math.round((0.88 + weave * 0.07) * 255);
      const o = (y * S + x) * 4;
      data[o] = r; data[o + 1] = r; data[o + 2] = r; data[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  clothRoughCache = t;
  return t;
}

/** Matching 3D sleeve / shorts texture inheriting plaid, stripes, or solid + subtle Telltale/anime fold lines & cuff top-stitching! */
export function sleeveTex(opts: {
  baseColor: string;
  plaid?: { base: string; stripe: string; accent?: string };
  stripes?: { a: string; b: string };
  cuffColor?: string;
  cuffFrac?: number;
  folds?: boolean;
  stitch?: boolean;
  isShorts?: boolean;
}): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const W = 256, H = 256, c = canvas2d(W, H), x = c.getContext("2d")!;
  if (opts.plaid) {
    x.fillStyle = opts.plaid.base;
    x.fillRect(0, 0, W, H);
    x.save();
    x.globalAlpha = 0.52;
    x.fillStyle = opts.plaid.stripe;
    for (let i = 0; i < W; i += 64) x.fillRect(i, 0, 24, H);
    for (let j = 0; j < H; j += 64) x.fillRect(0, j, W, 22);
    if (opts.plaid.accent) {
      x.globalAlpha = 0.68;
      x.fillStyle = opts.plaid.accent;
      for (let i = 32; i < W; i += 64) x.fillRect(i, 0, 6, H);
      for (let j = 32; j < H; j += 64) x.fillRect(0, j, W, 6);
    }
    x.restore();
  } else if (opts.stripes) {
    x.fillStyle = opts.stripes.b;
    x.fillRect(0, 0, W, H);
    x.fillStyle = opts.stripes.a;
    for (let j = 0; j < H; j += 64) x.fillRect(0, j, W, 32);
  } else {
    x.fillStyle = opts.baseColor;
    x.fillRect(0, 0, W, H);
  }

  if (opts.folds) {
    x.save();
    x.fillStyle = "rgba(30,20,16,0.42)";
    x.strokeStyle = "rgba(30,20,16,0.42)";
    if (opts.isShorts) {
      // Clean, subtle thigh drape crease lines (zero muddy cross-hatch!)
      penStroke(x, W * 0.18, H * 0.30, W * 0.38, H * 0.40, W * 0.56, H * 0.35, 2.2);
      penStroke(x, W * 0.54, H * 0.54, W * 0.72, H * 0.62, W * 0.86, H * 0.58, 2.0);
    } else {
      penStroke(x, W * 0.18, H * 0.30, W * 0.42, H * 0.40, W * 0.62, H * 0.35, 2.1);
      penStroke(x, W * 0.50, H * 0.56, W * 0.70, H * 0.62, W * 0.86, H * 0.58, 1.9);
    }
    x.restore();
  }

  if (opts.cuffColor) {
    const cf = Math.max(0.12, Math.min(0.32, opts.cuffFrac ?? 0.20));
    const y0 = Math.round(H * (1 - cf));
    x.fillStyle = opts.cuffColor;
    x.fillRect(0, y0, W, H - y0);
    x.strokeStyle = CLOTH_INK;
    x.lineWidth = 5.5;
    x.beginPath();
    x.moveTo(0, y0);
    x.lineTo(W, y0);
    x.stroke();
  }
  if (opts.stitch || opts.folds) {
    const sy = Math.round(H * (opts.cuffColor ? 1 - (opts.cuffFrac ?? 0.20) + 0.045 : 0.89));
    x.save();
    x.strokeStyle = "rgba(30,20,16,0.34)";
    x.lineWidth = 2.0;
    x.setLineDash([7, 5]);
    x.beginPath();
    x.moveTo(0, sy);
    x.lineTo(W, sy);
    x.stroke();
    x.restore();
  }
  const t = canvasTex(c, false);
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Striped shirt around the torso: u = around (0.5 = front), v = height (0 = hem). 0.2 D stripes like hoops (sheet §7). */
export function stripesTex(a: string, b: string, len: number, button?: string): THREE.Texture {
  const W = 512, H = 1024, c = canvas2d(W, H), x = c.getContext("2d")!;
  x.fillStyle = b; x.fillRect(0, 0, W, H);
  const period = 0.215, band = 0.116; // D: ~5 coloured stripes over a 1.08 D torso (sheet §7)
  x.fillStyle = a;
  for (let s = -0.045; s < len; s += period) {
    const y1 = H * (1 - s / len), y0 = H * (1 - (s + band) / len);
    x.fillRect(0, y0, W, y1 - y0);
  }
  if (button) { // test mark for the turn: a button on the front line
    x.fillStyle = button; x.beginPath();
    x.ellipse(W * 0.5, H * (1 - 0.5 / len), W * 0.05 / (2 * Math.PI * 0.33), H * 0.05 / len, 0, 0, Math.PI * 2); x.fill();
  }
  return canvasTex(c);
}

const rand = (i: number) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

/** Polka-dot bandana over the skull cap: u = around, v = 1 at the top and 0 at the edge. Painted: darker towards the edge, tone patches and uneven dots. */
export function bandanaTex(color: string, dotColor: string, radius: number, thetaMax: number, edge?: (u: number) => number): THREE.Texture {
  // with `edge` (edge theta per u) the bandana drops at the back: the canvas covers 2·thetaMax and its top half is the same as always
  const W = 1024, H = 512, HT = edge ? 2 * H : H, c = canvas2d(W, HT), x = c.getContext("2d")!;
  x.fillStyle = color; x.fillRect(0, 0, W, HT);
  for (let j = 0; j < 128; j++) { // gradient towards the edge, column by column (the edge drops at the back)
    const L = H * ((edge ? edge((j + 0.5) / 128) : thetaMax) / thetaMax);
    const g = x.createLinearGradient(0, 0, 0, L); g.addColorStop(0, "rgba(255,225,190,0.16)"); g.addColorStop(0.45, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(70,0,40,0.26)");
    x.fillStyle = g; x.fillRect(j * 8, 0, 8, HT);
  }
  for (let i = 0; i < 5; i++) { // brush patches
    const cx = rand(i) * W, cy = (0.45 + 0.5 * rand(i + 9)) * H, r = 90 + 80 * rand(i + 20);
    for (const k of [-1, 0, 1]) { const m = x.createRadialGradient(cx + k * W, cy, 4, cx + k * W, cy, r); m.addColorStop(0, i % 2 ? "rgba(70,0,40,0.16)" : "rgba(255,220,180,0.13)"); m.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = m; x.fillRect(0, 0, W, H); }
  }
  x.fillStyle = dotColor;
  const rows: [number, number, number][] = [[0.22, 3, 0.1], [0.6, 5, 0.0], [0.98, 7, 0.45], [1.3, 8, 0.1]]; // theta, how many, offset
  if (edge) rows.push([1.64, 8, 0.55], [1.98, 7, 0.2], [2.3, 5, 0.6]); // dots on the back drop
  let q = 0;
  for (const [theta0, n, offset] of rows) {
    for (let i = 0; i < n; i++) {
      q++;
      const theta = theta0 + 0.07 * (rand(q) - 0.5), r = 0.029 * (0.75 + 0.55 * rand(q + 50)); // D: ~0.06 D dot, uneven
      const u = ((i + offset + 0.37 + 0.25 * (rand(q + 80) - 0.5)) / n) % 1;
      if (theta > (edge ? edge(u) : thetaMax) - 0.08) continue;
      const y = H * (theta / thetaMax), ry = (r / (radius * thetaMax)) * H, rx = (r / (2 * Math.PI * radius * Math.sin(theta))) * W;
      for (const k of [-1, 0, 1]) { x.beginPath(); x.ellipse((u + k) * W, y, rx, ry, 0, 0, Math.PI * 2); x.fill(); }
    }
  }
  return canvasTex(c);
}

/** Clothes in layers over the torso of revolution (sheet §7: 2-4 big shapes): ang = around in rad (0 = front, + = the character's left), s = height in D from the hem. */
export type Layer =
  | { t: "plain"; color: string }
  | { t: "stripes"; a: string; b: string }
  | { t: "plaid"; base: string; stripe: string; accent?: string }
  | { t: "band"; s0: number; s1: number; color: string }
  | { t: "open"; s0: number; s1: number; a0: number; a1: number; inner: string }   // garment open at the front: gap of half-width a0 at the bottom and a1 at the top
  | { t: "collar"; color: string; trim?: string; s?: number }
  | { t: "panel"; s0: number; s1: number; a: number; color: string }                   // cloth panel at the front (apron)
  | { t: "pocket"; ang: number; s: number; w: number; h: number; color: string }
  | { t: "badge"; ang: number; s: number; w: number; h: number; bg: string; border?: string; text: string; textColor?: string }
  | { t: "belt"; s: number; h: number; color: string; buckle?: string }
  | { t: "suspenders"; color: string; buckle?: string }
  | { t: "tail"; ang: number; s0: number; s1: number; width: number; color: string }   // hanging end of a sash
  | { t: "buttons"; ang: number; s0: number; s1: number; n: number; r: number; color: string }
  | { t: "placket"; s0: number; s1: number; width?: number; color?: string }
  | { t: "wrinkles"; mode?: "tucked" | "untucked" | "sweat"; intensity?: number }
  | { t: "ribs"; s0: number; s1: number; n: number; color: string };              // small curved lines on the sides (skinny body)
export function clothesTex(layers: Layer[], len: number): THREE.Texture {
  const W = 1024, H = 640, c = canvas2d(W, H), x = c.getContext("2d")!;
  const X = (a: number) => W * (a / (2 * Math.PI) + 0.5), Y = (s: number) => H * (1 - s / len), T = (0.024 * H) / len, PX = W / (2 * Math.PI * 0.35);
  x.lineJoin = "round"; x.lineCap = "round"; x.strokeStyle = INK; x.lineWidth = T;
  for (const k of layers) {
    if (k.t === "plain") { x.fillStyle = k.color; x.fillRect(0, 0, W, H); }
    else if (k.t === "stripes") {
      x.fillStyle = k.b; x.fillRect(0, 0, W, H); x.fillStyle = k.a;
      for (let s = -0.045; s < len; s += 0.215) x.fillRect(0, Y(s + 0.116), W, Y(s) - Y(s + 0.116));
    } else if (k.t === "plaid") {
      x.fillStyle = k.base; x.fillRect(0, 0, W, H);
      x.save(); x.globalAlpha = 0.52; x.fillStyle = k.stripe;
      for (let i = 0; i < W; i += 96) x.fillRect(i, 0, 38, H);
      for (let j = 0; j < H; j += 88) x.fillRect(0, j, W, 34);
      if (k.accent) {
        x.globalAlpha = 0.65; x.fillStyle = k.accent;
        for (let i = 48; i < W; i += 96) x.fillRect(i, 0, 8, H);
        for (let j = 44; j < H; j += 88) x.fillRect(0, j, W, 7);
      }
      x.restore();
    } else if (k.t === "band") {
      x.fillStyle = k.color; x.fillRect(0, Y(k.s1), W, Y(k.s0) - Y(k.s1));
      for (const s of [k.s0, k.s1]) if (s > 0.02 && s < len - 0.02) { x.beginPath(); x.moveTo(-9, Y(s)); x.lineTo(W + 9, Y(s)); x.stroke(); }
    } else if (k.t === "open") {
      const am = (k.a0 + k.a1) / 2 + 0.05, sm = (k.s0 + k.s1) / 2;
      x.fillStyle = k.inner; x.beginPath(); x.moveTo(X(-k.a0), Y(k.s0)); x.quadraticCurveTo(X(-am), Y(sm), X(-k.a1), Y(k.s1)); x.lineTo(X(k.a1), Y(k.s1)); x.quadraticCurveTo(X(am), Y(sm), X(k.a0), Y(k.s0)); x.closePath(); x.fill(); x.stroke();
    } else if (k.t === "collar") {
      const sTop = k.s ?? 1.07;
      x.save(); x.fillStyle = k.color; x.lineWidth = T * 0.85;
      for (const sg of [-1, 1]) {
        x.beginPath();
        x.moveTo(X(0), Y(sTop - 0.14));
        x.lineTo(X(sg * 0.44), Y(sTop - 0.10));
        x.lineTo(X(sg * 0.56), Y(sTop + 0.04));
        x.lineTo(X(0), Y(sTop + 0.02));
        x.closePath(); x.fill(); x.stroke();
      }
      if (k.trim) {
        x.strokeStyle = k.trim; x.lineWidth = T * 0.35;
        x.beginPath(); x.moveTo(X(-0.38), Y(sTop - 0.08)); x.lineTo(X(0), Y(sTop - 0.12)); x.lineTo(X(0.38), Y(sTop - 0.08)); x.stroke();
      }
      x.restore();
    } else if (k.t === "pocket") {
      const cx = X(k.ang), cy = Y(k.s), pw = k.w * PX, ph = (k.h * H) / len;
      x.save(); x.fillStyle = k.color; x.lineWidth = T * 0.7;
      x.beginPath(); x.moveTo(cx - pw / 2, cy - ph / 2); x.lineTo(cx + pw / 2, cy - ph / 2); x.lineTo(cx + pw / 2, cy + ph * 0.32); x.lineTo(cx, cy + ph / 2); x.lineTo(cx - pw / 2, cy + ph * 0.32); x.closePath();
      x.fill(); x.stroke(); x.restore();
    } else if (k.t === "badge") {
      const cx = X(k.ang), cy = Y(k.s), bw = k.w * PX, bh = (k.h * H) / len;
      x.save(); x.fillStyle = k.bg; x.lineWidth = T * 0.65;
      x.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
      x.strokeStyle = k.border ?? INK; x.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
      x.fillStyle = k.textColor ?? INK; x.font = `bold ${Math.max(14, Math.round(bh * 0.56))}px Arial, sans-serif`;
      x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(k.text, cx, cy + 1);
      x.restore();
    } else if (k.t === "belt") {
      const yTop = Y(k.s + k.h / 2), bh = (k.h * H) / len;
      x.save(); x.fillStyle = k.color; x.fillRect(0, yTop, W, bh);
      x.beginPath(); x.moveTo(-9, yTop); x.lineTo(W + 9, yTop); x.moveTo(-9, yTop + bh); x.lineTo(W + 9, yTop + bh); x.stroke();
      if (k.buckle) {
        const bx = X(0), bw = 0.14 * PX;
        x.fillStyle = k.buckle; x.fillRect(bx - bw / 2, yTop - 3, bw, bh + 6);
        x.strokeRect(bx - bw / 2, yTop - 3, bw, bh + 6);
      }
      x.restore();
    } else if (k.t === "suspenders") {
      x.save(); x.fillStyle = k.color; x.lineWidth = T * 0.7;
      const sw = 0.085 * PX;
      for (const sg of [-1, 1]) {
        const sx = X(sg * 0.36);
        x.fillRect(sx - sw / 2, Y(1.22), sw, Y(0.36) - Y(1.22));
        x.strokeRect(sx - sw / 2, Y(1.22), sw, Y(0.36) - Y(1.22));
        if (k.buckle) {
          x.fillStyle = k.buckle; x.fillRect(sx - sw * 0.6, Y(0.68), sw * 1.2, 18); x.strokeRect(sx - sw * 0.6, Y(0.68), sw * 1.2, 18);
          x.fillStyle = k.color;
        }
      }
      x.restore();
    } else if (k.t === "panel") {
      x.fillStyle = k.color; x.beginPath(); x.moveTo(X(-k.a), Y(k.s1)); x.lineTo(X(k.a), Y(k.s1)); x.quadraticCurveTo(X(k.a * 1.08), Y((k.s0 + k.s1) / 2), X(k.a * 0.9), Y(k.s0) + 20); x.lineTo(X(-k.a * 0.9), Y(k.s0) + 20); x.quadraticCurveTo(X(-k.a * 1.08), Y((k.s0 + k.s1) / 2), X(-k.a), Y(k.s1)); x.closePath(); x.fill(); x.stroke();
    } else if (k.t === "tail") {
      const x0 = X(k.ang), w = k.width * PX, y1 = Y(k.s1), y0 = Y(k.s0);
      x.fillStyle = k.color; x.beginPath(); x.moveTo(x0 - w * 0.5, y1 - 4); x.lineTo(x0 + w * 0.5, y1 - 4); x.quadraticCurveTo(x0 + w * 0.95, (y0 + y1) / 2, x0 + w * 0.7, y0); x.quadraticCurveTo(x0 + w * 0.1, y0 - w * 0.35, x0 - w * 0.45, y0 - w * 0.1); x.quadraticCurveTo(x0 - w * 0.75, (y0 + y1) / 2, x0 - w * 0.5, y1 - 4); x.closePath(); x.fill(); x.stroke();
    } else if (k.t === "buttons") {
      x.fillStyle = k.color; x.lineWidth = T * 0.6;
      for (let i = 0; i < k.n; i++) { const s = k.n > 1 ? k.s0 + ((k.s1 - k.s0) * i) / (k.n - 1) : k.s0; x.beginPath(); x.ellipse(X(k.ang), Y(s), k.r * PX, (k.r * H) / len, 0, 0, Math.PI * 2); x.fill(); x.stroke(); }
      x.lineWidth = T;
    } else if (k.t === "placket") {
      const pw = (k.width ?? 0.085) * PX;
      const cx = X(0);
      x.save();
      x.fillStyle = k.color ?? "#ECEAE2";
      x.lineWidth = T * 0.55;
      x.fillRect(cx - pw / 2, Y(k.s1), pw, Y(k.s0) - Y(k.s1));
      x.strokeRect(cx - pw / 2, Y(k.s1), pw, Y(k.s0) - Y(k.s1));
      x.restore();
    } else if (k.t === "wrinkles") {
      const mode = k.mode ?? "untucked";
      const alpha = Math.min(0.50, Math.max(0.38, k.intensity ?? 0.44));
      x.save();
      // Optional soft damp sweat-stain patches for pahenante work tee (chest & underarms)
      if (mode === "sweat") {
        for (const [angS, sS, rX, rY] of [[0.0, 0.72, 0.40, 0.18], [-0.86, 0.82, 0.32, 0.16], [0.86, 0.82, 0.32, 0.16]] as const) {
          const cx = X(angS), cy = Y(sS), rx = rX * PX, ry = (rY * H) / len;
          const gr = x.createRadialGradient(cx, cy, rx * 0.1, cx, cy, Math.max(rx, ry));
          gr.addColorStop(0, "rgba(28,22,18,0.22)");
          gr.addColorStop(0.6, "rgba(28,22,18,0.10)");
          gr.addColorStop(1, "rgba(28,22,18,0.0)");
          x.fillStyle = gr;
          x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill();
        }
      }
      const crease = (a0: number, s0: number, ac: number, sc: number, a1: number, s1: number, wPx: number) => {
        x.fillStyle = `rgba(30,20,16,${alpha.toFixed(2)})`;
        x.strokeStyle = `rgba(30,20,16,${alpha.toFixed(2)})`;
        penStroke(x, X(a0), Y(s0), X(ac), Y(sc), X(a1), Y(s1), wPx);
      };
      // 4-5 crisp, subtle tapered Telltale/anime fold lines near armpits & waist drape (zero clutter!)
      crease(-0.90, 0.88, -0.60, 0.81, -0.34, 0.77, 2.8);
      crease( 0.90, 0.88,  0.60, 0.81,  0.34, 0.77, 2.8);
      if (mode === "tucked") {
        crease(-0.54, 0.50, -0.18, 0.45,  0.14, 0.47, 2.6);
        crease( 0.56, 0.46,  0.22, 0.43, -0.06, 0.44, 2.4);
      } else {
        crease(-0.52, 0.58, -0.10, 0.53,  0.24, 0.55, 2.6);
        crease( 0.56, 0.46,  0.18, 0.43, -0.20, 0.45, 2.5);
        crease(-0.78, 0.72, -0.54, 0.68, -0.36, 0.65, 2.2);
      }
      x.restore();
    } else if (k.t === "ribs") {
      x.save(); x.strokeStyle = k.color; x.lineWidth = T * 0.7;
      for (let i = 0; i < k.n; i++) { const s = k.s0 + ((k.s1 - k.s0) * i) / Math.max(1, k.n - 1); for (const sg of [-1, 1]) { x.beginPath(); x.moveTo(X(sg * 0.12), Y(s)); x.quadraticCurveTo(X(sg * 0.5), Y(s - 0.05), X(sg * 0.95), Y(s + 0.01)); x.stroke(); } }
      x.restore();
    }
  }
  return canvasTex(c);
}

/** Soft blob for the contact shadow. */
export function blobTex(): THREE.Texture {
  const c = canvas2d(128, 128), x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.55, "rgba(255,255,255,0.75)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Face mark: at most one per character (sheet §12). side: +1 = the character's left eye (right of the image). */
export type Mark = { t: "scar" | "slash" | "patch" | "noEye" | "slashV"; side: 1 | -1 } | { t: "stubble" } | { t: "mustache" } | { t: "stitched" };   // slashV: vertical scar over the eye (opens with face.markEye); stitched: horizontal stitched scar under the eyes
type Ctx = CanvasRenderingContext2D;
/** Brush stroke with pressure: thick in the middle and thin at the ends (sheet §3: only the face features taper). */
function penStroke(x: Ctx, ax: number, ay: number, cx: number, cy: number, bx: number, by: number, w: number) {
  let nx = -(by - ay), ny = bx - ax; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
  x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(cx + nx * w, cy + ny * w, bx, by); x.quadraticCurveTo(cx - nx * w, cy - ny * w, ax, ay); x.closePath(); x.fill();
  x.save(); x.lineWidth = w * 0.45; x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(cx, cy, bx, by); x.stroke(); x.restore();
}

/** Eye of the vertical scar: closed (lid) or open with a crimson iris and a red glow; the scar runs behind the eye. */
function slashEye(x: Ctx, face: Face, side: number, noSlash = false) {
  const o = face.markEye, ab = o ? Math.min(1, Math.max(0, o.open)) : 0, e = o?.scale ?? 1, b = o?.glow ?? 0;
  if (b > 0.01) { const r = 0.34 * (0.6 + 0.4 * b), g = x.createRadialGradient(0, 0, 0.02, 0, 0, r); g.addColorStop(0, `rgba(255,40,50,${0.62 * b})`); g.addColorStop(0.45, `rgba(225,16,40,${0.3 * b})`); g.addColorStop(1, "rgba(200,0,30,0)"); x.save(); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill(); x.restore(); }
  if (!noSlash) x.save(), x.fillStyle = "#3a1a20", x.strokeStyle = "#3a1a20", penStroke(x, side * 0.014, -0.225, -side * 0.016, -0.02, side * 0.01, 0.19, 0.0125), x.restore();
  if (ab < 0.06) { penStroke(x, -0.092, -0.012, 0, 0.034, 0.092, -0.004, 0.03); return; }
  // EXACTLY the kit's normal "moon" eye (lid + half moon, same measurements), with the half moon RED instead of ink
  x.save(); penStroke(x, -0.096 * e, 0, 0, -0.006, 0.096 * e, 0, 0.033);
  x.fillStyle = "#D9141E"; x.beginPath(); x.ellipse(0, 0.004, 0.068 * e, 0.1 * 0.75 * e * ab, 0, 0, Math.PI); x.fill(); x.restore();
}
/** Cigar in the corner of the mouth: base, direction and length in D on the face canvas. */
function cigarGeo(face: Face, dx: number, dy: number, comp: number) {
  const pu = face.cigar!, l = pu.side ?? 1, g = face.mouthTilt ?? 0, mx = 1.43 * dx + (face.mouthX ?? 0) * comp, my = 0.158 + dy * 1.1, a = -0.3 + (pu.ang ?? 0);
  const ux = l * Math.cos(a) * (0.6 + 0.4 * comp), uy = Math.sin(a);
  return { bx: mx + l * 0.085 * comp * Math.cos(g), by: my + 0.014 + l * 0.085 * Math.sin(g), ang: Math.atan2(uy, ux), L: (pu.kind === "cigarette" ? 0.2 : 0.29) * Math.hypot(ux, uy) };
}
/** Tip of the cigar (D, on the face canvas: x to the right of the image, y down): the smoke comes out of here. */
export function cigarTip(face: Face, dx: number, dy: number, comp: number): [number, number] { const q = cigarGeo(face, dx, dy, comp); return [q.bx + Math.cos(q.ang) * q.L, q.by + Math.sin(q.ang) * q.L]; }

/** The face: few ink features, thin and clean (sheet §6). The canvas covers 1.05 D; dx, dy = eye slide in D; comp = compression when turning. */
export function drawFace(face: Face, dx: number, dy: number, comp: number, skin: string, mark?: Mark): HTMLCanvasElement {
  const N = 512, c = canvas2d(N, N), x = c.getContext("2d")!;
  const k = N / 1.05; // px per D
  x.translate(N / 2, N / 2); x.scale(k, k);
  x.save(); x.beginPath(); x.ellipse(0, 0, 0.488, 0.488 * 0.93, 0, 0, Math.PI * 2); x.clip();
  x.lineCap = "round"; x.lineJoin = "round"; x.strokeStyle = FACE_INK; x.fillStyle = FACE_INK;
  const ey = (face.eyesY ?? 0.0) + dy, sep = 0.285 * comp, blink = Math.min(1, Math.max(0, face.blink ?? 0));
  if (mark && mark.t === "patch") { // the patch strap crosses the head
    const ex = dx + (mark.side * sep) / 2; x.lineWidth = 0.02; x.beginPath(); x.moveTo(ex - mark.side * 0.8, ey - 0.3); x.lineTo(ex + mark.side * 0.4, ey + 0.15); x.stroke();
  }
  function glint(cx: number, cy: number, radius: number, openness: number) {
    x.save();
    x.fillStyle = "#FFFFFF";
    x.beginPath();
    x.ellipse(cx, cy, radius * Math.sqrt(openness), radius * openness, 0, 0, Math.PI * 2);
    x.fill();
    x.restore();
  }
  for (const side of [-1, 1]) {
    const ex = dx + (side * sep) / 2, m = mark && mark.t !== "stubble" && mark.t !== "mustache" && mark.t !== "stitched" && mark.side === side ? mark.t : null;
    if (m === "noEye") continue;
    x.save(); x.translate(ex, ey); x.scale(comp, 1);
    if (m === "patch") { x.beginPath(); x.ellipse(0, 0.005, 0.1, 0.09, 0, 0, Math.PI * 2); x.fill(); x.restore(); continue; }
    const ab = 1 - blink;
    if (m === "slashV") { slashEye(x, face, side); x.restore(); continue; }
    if (face.brows && m !== "slash") { // no brow over the slash: brow + lid + scar read as a double cross
      x.save(); x.translate(0, -0.118 - face.brows.height); x.rotate(side * face.brows.ang);
      penStroke(x, -0.085, 0.004, 0, -0.014, 0.085, 0.004, 0.027); x.restore();
    }
    const kind = m === "slash" ? "slash" : blink > 0.92 ? "line" : face.eyes;
    if (kind === "slash") {
      // closed eye of the slash: lid curved downwards and the long scar, thin and slightly tilted, pushed outwards (a line + a line read as a cross)
      penStroke(x, -0.092, -0.012, 0, 0.034, 0.092, -0.004, 0.03);
      x.save(); x.lineWidth = 0.008; penStroke(x, side * 0.085, -0.25, side * 0.045, -0.02, side * 0.035, 0.215, 0.011); x.restore();
    } else if (kind === "moon" || kind === "line") {
      penStroke(x, -0.096, 0, 0, -0.006, 0.096, 0, 0.033);
      if (kind === "moon") { x.beginPath(); x.ellipse(0, 0.004, 0.068, 0.1 * (face.lid ?? 0.75) * ab, 0, 0, Math.PI); x.fill(); }
      const lid = face.lid ?? 0.75;
      if (kind === "moon" && ab > 0.35 && lid > 0.1) {
        glint(-0.024, 0.004 + 0.032 * lid * ab, Math.min(0.0105, lid * 0.024), ab);
      }
    } else if (kind === "chevron") {
      // the vertex points at the centre of the face: > <
      penStroke(x, side * 0.085, -0.075 * ab, side * 0.005, -0.0375 * ab, -side * 0.075, 0, 0.03); penStroke(x, -side * 0.075, 0, side * 0.005, 0.0375 * ab, side * 0.085, 0.075 * ab, 0.03);
    } else if (kind === "O") {
      // wide-open eyes: tall narrow oval with a thin stroke and a big low pupil (round thick rings read as glasses)
      x.lineWidth = 0.015; x.fillStyle = "#FBFBF6"; x.beginPath(); x.ellipse(0, 0, 0.068, 0.098 * Math.max(ab, 0.1), 0, 0, Math.PI * 2); x.fill(); x.stroke();
      x.fillStyle = FACE_INK; x.beginPath(); x.ellipse(0, 0.018 * ab, 0.036, 0.046 * ab, 0, 0, Math.PI * 2); x.fill();
      glint(-0.012, 0.001 * ab, 0.012, ab);
      glint(0.013, 0.036 * ab, 0.0058, ab);
    } else if (kind === "arc") {
      penStroke(x, -0.09, 0.035 * ab, 0, -0.105 * ab, 0.09, 0.035 * ab, 0.032);
    } else if (kind === "blank") {
      // BLANK eyes: round without a pupil, thin stroke (fainted)
      x.save(); x.lineWidth = 0.016; x.fillStyle = "#fbfbf4"; x.beginPath(); x.ellipse(0, 0, 0.078, 0.092 * Math.max(ab, 0.1), 0, 0, Math.PI * 2); x.fill(); x.stroke(); x.restore();
    } else if (kind === "ring") {
      // open, staring eye with a crimson ring iris and a small pupil
      x.save(); x.lineWidth = 0.016; x.fillStyle = "#fbfbf4"; x.beginPath(); x.ellipse(0, 0, 0.082, 0.07 * Math.max(ab, 0.1), 0, 0, Math.PI * 2); x.fill(); x.stroke();
      x.strokeStyle = "#E0101A"; x.lineWidth = 0.02; x.beginPath(); x.ellipse(0, 0, 0.036, 0.036 * ab, 0, 0, Math.PI * 2); x.stroke();
      x.fillStyle = FACE_INK; x.beginPath(); x.ellipse(0, 0, 0.016, 0.016 * ab, 0, 0, Math.PI * 2); x.fill();
      if (ab > 0.35) glint(-0.005, -0.005 * ab, 0.0055, ab);
      x.restore();
    }
    else if (kind === "big") {
      // huge shiny eyes: light eyeball, sky-blue iris, big pupil and two highlights
      const ry = 0.118 * Math.max(ab, 0.08), mi = face.look ?? [0, 0];
      x.save(); x.lineWidth = 0.016; x.fillStyle = "#F1FAF6"; x.beginPath(); x.ellipse(0, 0, 0.112, ry, 0, 0, Math.PI * 2); x.fill(); x.save(); x.clip();
      const ix = 0.03 * mi[0], iy = 0.012 + 0.03 * mi[1];
      x.fillStyle = "#8FD6E4"; x.beginPath(); x.arc(ix, iy, 0.088, 0, Math.PI * 2); x.fill();
      x.fillStyle = FACE_INK; x.beginPath(); x.arc(ix * 1.25, iy, 0.055, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#ffffff"; x.beginPath(); x.arc(ix - 0.034, iy - 0.04, 0.024, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(ix + 0.034, iy + 0.034, 0.011, 0, Math.PI * 2); x.fill();
      x.restore(); x.beginPath(); x.ellipse(0, 0, 0.112, ry, 0, 0, Math.PI * 2); x.stroke(); x.restore();
    }
    if (m === "scar") {   // under the eye: a thin CURVED stroke with TWO cross stitches; it lives on the face canvas, so it turns and slides with the face
      x.save(); x.strokeStyle = "#2a1410"; x.lineCap = "round"; x.lineWidth = 0.0125; x.beginPath(); x.translate(side * 0.05, 0); x.moveTo(-0.046, 0.1); x.quadraticCurveTo(0.002, 0.136, 0.046, 0.096); x.stroke();   // on the cheek under the eye and outwards: it must not touch the eye or the mouth corner
      x.lineWidth = 0.0105; for (const [px, py, a] of [[-0.018, 0.1125, 0.22], [0.02, 0.1115, -0.24]]) { x.beginPath(); x.moveTo(px - 0.019 * Math.sin(a), py - 0.019 * Math.cos(a)); x.lineTo(px + 0.019 * Math.sin(a), py + 0.019 * Math.cos(a)); x.stroke(); }
      x.restore(); }
    x.restore();
  }
  if (face.markEye && face.markEye.side && face.markEye.open >= 0.06) {   // glowing eye on a HEALTHY eye: covers the normal eye and paints the open one on top
    x.save(); x.translate(dx + (face.markEye.side * sep) / 2, ey); x.scale(comp, 1); x.fillStyle = skin; x.beginPath(); x.ellipse(0, -0.005, 0.125, 0.1, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = FACE_INK; slashEye(x, face, face.markEye.side, true); x.restore();
  }
  if (face.locks) {   // loose locks falling from the hair over the forehead and temple
    x.save(); x.fillStyle = face.locks; x.strokeStyle = face.locks;
    penStroke(x, dx - 0.05 * comp, -0.5, dx - 0.2 * comp, -0.3, dx - 0.115 * comp, ey - 0.165, 0.06);
    penStroke(x, dx + 0.16 * comp, -0.5, dx + 0.31 * comp, -0.33, dx + 0.235 * comp, ey - 0.14, 0.052);
    penStroke(x, dx + 0.02 * comp, -0.5, dx + 0.07 * comp, -0.36, dx + 0.035 * comp, ey - 0.225, 0.04);
    penStroke(x, dx - 0.36 * comp - 0.1, -0.36, dx - 0.4 * comp - 0.08, -0.12, dx - 0.36 * comp - 0.085, ey + 0.035, 0.046);
    x.restore();
  }
  if (mark && mark.t === "stitched") {   // horizontal stitched scar from side to side under the eyes; it slides with the face
    // ONE scar from cheek to cheek across the bridge of the nose, with 14 short perpendicular stitches; frown and eye bags marked
    const w = 0.445 * (0.5 + 0.5 * comp), y0 = ey + 0.098, ya = y0 + 0.03, yb = y0 - 0.03, yc = y0 + 0.022;
    x.save(); x.strokeStyle = "#3a1a20"; x.lineWidth = 0.0115; x.beginPath(); x.moveTo(dx - w, ya); x.quadraticCurveTo(dx, yb, dx + w, yc); x.stroke(); x.lineWidth = 0.0085;
    for (let i = 0; i < 14; i++) { const t = (i + 0.5) / 14, u = 1 - t, px = dx - w + 2 * w * t, py = u * u * ya + 2 * u * t * yb + t * t * yc, tx = 2 * w, ty = 2 * u * (yb - ya) + 2 * t * (yc - yb), tl = Math.hypot(tx, ty), nx = -ty / tl, ny = tx / tl, h = 0.0155 + 0.003 * (i % 3); x.beginPath(); x.moveTo(px - nx * h, py - ny * h); x.lineTo(px + nx * h, py + ny * h); x.stroke(); }
    x.strokeStyle = FACE_INK; x.lineWidth = 0.0085; x.globalAlpha = 0.8;
    for (const l of [-1, 1]) { x.beginPath(); x.moveTo(dx + l * 0.022 * comp, ey - 0.15); x.quadraticCurveTo(dx + l * 0.012 * comp, ey - 0.12, dx + l * 0.026 * comp, ey - 0.085); x.stroke();   // frown
      x.beginPath(); x.moveTo(dx + l * (sep / 2 - 0.07 * comp), ey + 0.058); x.quadraticCurveTo(dx + l * sep / 2, ey + 0.074, dx + l * (sep / 2 + 0.075 * comp), ey + 0.05); x.stroke(); }   // eye bag
    x.restore();
  }
  if (face.patch) {   // eye patch with strap: a face piece that moves from one eye to the other; the strap continues behind in 3D (build.ts)
    const q = face.patch, px = dx + (q.p * sep) / 2, py = ey - (q.raise ?? 0) + 0.004, k = 0.64 * Math.max(-1, Math.min(1, q.p));
    x.save(); x.strokeStyle = "#1F1A22"; x.lineWidth = 0.026; x.beginPath(); x.moveTo(px - 0.75, py - 0.75 * k); x.lineTo(px + 0.75, py + 0.75 * k); x.stroke();
    x.translate(px, py); x.rotate((q.tilt ?? 0) + Math.atan(k) * 0.5); x.scale(comp, 1);
    x.fillStyle = "#1F1A22"; x.beginPath(); x.moveTo(-0.108, -0.06); x.quadraticCurveTo(0, -0.095, 0.108, -0.06); x.quadraticCurveTo(0.112, 0.06, 0, 0.108); x.quadraticCurveTo(-0.112, 0.06, -0.108, -0.06); x.closePath(); x.fill();
    x.strokeStyle = "rgba(255,255,255,0.2)"; x.lineWidth = 0.011; x.beginPath(); x.moveTo(-0.075, -0.035); x.quadraticCurveTo(-0.02, -0.062, 0.05, -0.05); x.stroke();
    x.restore();
  }
  // mouth: slides 1.43 times as far as the eyes
  const w0: Record<string, number> = { smirk: 0.07, line: 0.1, wavy: 0.2, teeth: 0.25, o: 0.07, laugh: 0.24, smile: 0.2, talk: 1 };
  const w = w0[face.mouth] * (face.mouthScale ?? 1), open = face.mouthOpen ?? 1;
  x.save(); x.translate(1.43 * dx + (face.mouthX ?? 0) * comp, 0.158 + dy * 1.1); x.rotate(face.mouthTilt ?? 0); x.scale(comp, 1);
  if (mark?.t==="stubble") {
    x.save(); x.fillStyle="#613521"; x.strokeStyle="#613521"; x.lineWidth=.008;
    for (const side of [-1,1]){
      penStroke(x,side*.148,-.035,side*.19,-.018,side*.193,.031,.009);
      for(let i=0;i<22;i++){
        const px=side*(.022+(i%8)*.035+.009*Math.sin(16*i)),py=.104+.033*Math.floor(i/8)-.67*px*px+.007*Math.cos(i*5);
        x.beginPath();x.moveTo(px,py);x.lineTo(px+side*.009,py+.016);x.stroke();
      }
    }
    x.restore();
  }
  if (mark && mark.t === "mustache") for (const sg of [-1, 1]) { // handlebar mustache: works as the nose (sheet §6)
    x.beginPath(); x.moveTo(0, -0.08); x.bezierCurveTo(sg * 0.06, -0.105, sg * 0.15, -0.06, sg * 0.2, -0.112); x.bezierCurveTo(sg * 0.19, -0.03, sg * 0.08, -0.022, 0, -0.048); x.closePath(); x.fill();
  }
  x.fillStyle = "#5C2027"; x.lineWidth = 0.024;
  if (face.mouth === "smirk") { x.fillStyle = FACE_INK; penStroke(x, -w / 2, 0.008, 0, -0.018, w / 2, 0.01, 0.028); }
  else if (face.mouth === "line") { x.fillStyle = FACE_INK; penStroke(x, -w / 2, 0, 0, 0.003, w / 2, 0, 0.026); }
  else if (face.mouth === "smile") { x.fillStyle = FACE_INK; penStroke(x, -w / 2, -0.01, 0, 0.07, w / 2, -0.02, 0.026); }
  else if (face.mouth === "wavy") {
    x.beginPath(); x.moveTo(-w / 2, 0.01); x.bezierCurveTo(-w * 0.3, -0.05, -w * 0.15, -0.05, 0, 0); x.bezierCurveTo(w * 0.15, 0.05, w * 0.3, 0.05, w / 2, -0.01); x.stroke();
  } else if (face.mouth === "o") { x.beginPath(); x.ellipse(0, 0.01, w / 2, 0.045 * open, 0, 0, Math.PI * 2); x.fill(); x.stroke(); }
  else if (face.mouth === "talk") {
    const h = face.talk ?? { w: 0.12, h: 0 }, a = h.w / 2;
    if (h.h < 0.015) { x.fillStyle = FACE_INK; penStroke(x, -a, 0, 0, 0.004, a, 0, 0.026); }
    else {
      const shape = () => { x.beginPath(); if (h.round) x.ellipse(0, h.h * 0.4, a, h.h / 2, 0, 0, Math.PI * 2); else { x.moveTo(-a, 0); x.quadraticCurveTo(0, -0.014, a, 0); x.quadraticCurveTo(a * 0.85, h.h, 0, h.h); x.quadraticCurveTo(-a * 0.85, h.h, -a, 0); x.closePath(); } };
      shape(); x.fill(); x.save(); shape(); x.clip();
      if (h.tongue) { x.fillStyle = "#E69A9C"; x.beginPath(); x.ellipse(0.01, h.h * 1.02, a * 0.62, h.h * 0.42, 0, 0, Math.PI * 2); x.fill(); }
      if (h.teeth) { x.fillStyle = skin; x.fillRect(-a, -0.03, 2 * a, 0.03 + Math.min(0.032, h.h * 0.38)); }
      x.restore(); shape(); x.stroke();
    }
  }
  else if (face.mouth === "teeth" || face.mouth === "laugh") {
    const depth = (face.mouth === "laugh" ? 0.2 : 0.13) * open;
    const shape = () => { x.beginPath(); x.moveTo(-w / 2, -0.012); x.quadraticCurveTo(0, 0.012, w / 2, -0.03); x.quadraticCurveTo(w * 0.28, depth, -w * 0.08, depth * 0.86); x.quadraticCurveTo(-w * 0.4, depth * 0.62, -w / 2, -0.012); x.closePath(); };
    shape(); x.fill();
    x.save(); shape(); x.clip();
    if (face.mouth === "laugh") { x.fillStyle = "#E69A9C"; x.beginPath(); x.ellipse(w * 0.06, depth * 1.02, w * 0.3, depth * 0.42, 0, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = skin; const toothH = face.mouth === "laugh" ? 0.03 : 0.052;
    x.beginPath(); x.moveTo(-w / 2, -0.04); x.lineTo(w / 2, -0.05); x.lineTo(w / 2, toothH - 0.012); x.quadraticCurveTo(0, toothH + 0.022, -w / 2, toothH); x.closePath(); x.fill();
    if (face.mouth === "teeth") { x.lineWidth = 0.009; for (let i = -1; i <= 2; i++) { x.beginPath(); x.moveTo((i * w) / 5.2, -0.03); x.lineTo((i * w) / 5.2, toothH + 0.03); x.stroke(); } }
    x.restore();
    x.lineWidth = 0.024; shape(); x.stroke();
  }
  x.restore();
  x.restore();   // outside the head clip: the cigar may stick out of the outline
  if (face.cigar) {   // fat cigar or cigarette BITTEN in the mouth corner: shaded cylinder, detailed leaf/paper, ember and ash, and the lips on top
    const pu = face.cigar, cig = pu.kind === "cigarette", q = cigarGeo(face, dx, dy, comp), L = q.L, l2 = pu.side ?? 1;
    const G = cig ? 0.034 : 0.07, br = pu.unlit ? 0 : Math.min(1, Math.max(0, pu.ember ?? 0)), lit = !pu.unlit;
    if (!cig) { x.strokeStyle = FACE_INK; x.lineWidth = 0.02; x.lineCap = "round"; x.beginPath(); x.moveTo(q.bx - l2 * 0.21 * comp, q.by - 0.002); x.quadraticCurveTo(q.bx - l2 * 0.1 * comp, q.by + 0.014, q.bx + l2 * 0.012, q.by - 0.004); x.stroke(); }   // the bored mouth reaches the cigar
    x.save(); x.translate(q.bx, q.by); x.rotate(q.ang); x.lineCap = "butt"; x.lineJoin = "round";
    const cylGrad = (c0: string, c1: string, c2: string, h: number) => { const gr = x.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, c0); gr.addColorStop(0.3, c1); gr.addColorStop(1, c2); return gr; };
    const segment = (a0: number, a1: number, h0: number, h1: number) => { x.beginPath(); x.moveTo(a0, -h0 / 2); x.lineTo(a1, -h1 / 2); x.lineTo(a1, h1 / 2); x.lineTo(a0, h0 / 2); x.closePath(); };
    const h0 = G * (cig ? 1 : 0.86), fc = cig ? (lit ? L * 0.9 : L) : (lit ? L * 0.8 : L), hAt = (u: number) => h0 + (G - h0) * (u / L);
    // soft shadow of the cigar on the skin, only next to the mouth (inside the head)
    { const sg = x.createLinearGradient(0, G * 0.35, 0, G * 0.35 + 0.045); sg.addColorStop(0, "rgba(70,32,22,0.30)"); sg.addColorStop(1, "rgba(70,32,22,0)"); x.fillStyle = sg; x.beginPath(); x.moveTo(-0.01, G * 0.3); x.lineTo(0.1, G * 0.3); x.lineTo(0.08, G * 0.35 + 0.045); x.lineTo(0, G * 0.35 + 0.045); x.closePath(); x.fill(); }
    // ink outline of the whole body
    x.fillStyle = FACE_INK; segment(0, L + 0.012, h0 + 0.024, G + 0.024); x.fill();
    if (cig) {   // white paper with a cream filter and its line
      x.fillStyle = cylGrad("#FFFFFF", "#F4F1EC", "#BDB7B0", G); segment(0.004, fc, h0, G); x.fill();
      x.fillStyle = cylGrad("#F6E7C4", "#E6CF9A", "#B79A62", G); segment(0.004, L * 0.3, h0, hAt(L * 0.3)); x.fill();
      x.fillStyle = "rgba(150,110,60,0.55)"; for (const [px, py] of [[0.02, -0.006], [0.035, 0.007], [0.05, -0.002], [0.012, 0.009]]) { x.beginPath(); x.arc(px * L / 0.2, py, 0.0025, 0, 7); x.fill(); }
      x.strokeStyle = "rgba(120,90,50,0.8)"; x.lineWidth = 0.004; x.beginPath(); x.moveTo(L * 0.3, -G / 2); x.lineTo(L * 0.3, G / 2); x.stroke();
    } else {   // tobacco leaf: brown with a top highlight, spiral wraps of the wrapper and a light vein
      x.fillStyle = cylGrad("#B27A4E", "#7E4A2A", "#3E2213", G); segment(0.004, fc, h0, hAt(fc)); x.fill();
      x.save(); segment(0.004, fc, h0, hAt(fc)); x.clip();
      x.strokeStyle = "rgba(48,24,12,0.5)"; x.lineWidth = 0.005; for (let u = 0.1; u < fc; u += 0.042) { x.beginPath(); x.moveTo(u, -G / 2); x.quadraticCurveTo(u + 0.012, 0, u + 0.03, G / 2); x.stroke(); }
      x.strokeStyle = "rgba(255,214,170,0.35)"; x.lineWidth = 0.006; x.beginPath(); x.moveTo(0.1, -G * 0.24); x.quadraticCurveTo(fc * 0.55, -G * 0.3, fc, -G * 0.2); x.stroke();
      x.fillStyle = "rgba(40,20,10,0.25)"; for (const [px, py, pr] of [[0.15, 0.012, 0.006], [0.2, -0.004, 0.004], [0.13, -0.014, 0.004]]) { x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill(); }
      x.restore();
      // cigar band: red ring with gold edges next to the mouth
      const v0 = 0.045, v1 = 0.085; x.fillStyle = cylGrad("#E0484A", "#A3262A", "#5E1014", G); segment(v0, v1, hAt(v0) + 0.004, hAt(v1) + 0.004); x.fill();
      x.fillStyle = cylGrad("#FFE9A0", "#E2B23A", "#8A6414", G); segment(v0, v0 + 0.008, hAt(v0) + 0.006, hAt(v0) + 0.006); x.fill(); segment(v1 - 0.008, v1, hAt(v1) + 0.006, hAt(v1) + 0.006); x.fill();
      x.fillStyle = "#F1C94E"; x.beginPath(); x.arc((v0 + v1) / 2, -G * 0.05, 0.007, 0, 7); x.fill();
    }
    if (lit) {   // ember (a ring that glows with the puff) and grey ash with streaks and a jagged tip
      const e0 = fc - 0.012, glo = br > 0.02 ? `rgb(255,${Math.round(110 + 100 * br)},${Math.round(40 + 70 * br)})` : "#C9481F";
      x.fillStyle = cylGrad("#FF9B4A", glo, "#7A1E0C", G); segment(e0, fc + 0.004, hAt(e0), hAt(fc)); x.fill();
      x.fillStyle = cylGrad("#E6E2DD", "#BDB8B2", "#77726E", G); segment(fc + 0.004, L, hAt(fc) * 0.97, G * 0.95); x.fill();
      x.strokeStyle = "rgba(90,86,84,0.7)"; x.lineWidth = 0.004; for (let k = 0; k < 3; k++) { const u = fc + 0.01 + k * (L - fc) / 3.2; x.beginPath(); x.moveTo(u, -G / 2); x.quadraticCurveTo(u + 0.008, 0, u - 0.004, G / 2); x.stroke(); }
      x.fillStyle = FACE_INK; x.beginPath(); x.ellipse(L + 0.003, 0, G * 0.2 + 0.01, G * 0.5 + 0.01, 0, 0, 7); x.fill();
      x.fillStyle = "#CFCAC4"; x.beginPath(); x.ellipse(L + 0.003, 0, G * 0.2, G * 0.48, 0, 0, 7); x.fill();
      x.fillStyle = "#8F8A86"; for (const [ay, ar] of [[-G * 0.25, G * 0.13], [G * 0.18, G * 0.15], [0, G * 0.09]]) { x.beginPath(); x.arc(L + 0.005, ay, ar, 0, 7); x.fill(); }
      if (br > 0.02) { const gl = x.createRadialGradient(fc, 0, 0.004, fc, 0, 0.14); gl.addColorStop(0, `rgba(255,150,40,${0.75 * br})`); gl.addColorStop(1, "rgba(255,90,20,0)"); x.fillStyle = gl; x.beginPath(); x.arc(fc, 0, 0.14, 0, Math.PI * 2); x.fill(); }
    } else {   // unlit: the cut tobacco shows
      x.fillStyle = FACE_INK; x.beginPath(); x.ellipse(L + 0.002, 0, G * 0.2 + 0.008, G * 0.5 + 0.008, 0, 0, 7); x.fill();
      x.fillStyle = cig ? "#A0703F" : "#5A3219"; x.beginPath(); x.ellipse(L + 0.002, 0, G * 0.2, G * 0.48, 0, 0, 7); x.fill();
    }
    // lips that BITE: flesh of the mouth corner over the end, ink above and below, and their shadow on the cigar
    const lw = cig ? 0.016 : 0.022, hb = h0 / 2;
    x.fillStyle = "rgba(40,18,10,0.35)"; segment(0.012, 0.034, h0, h0); x.fill();   // lip shadow on the cigar
    x.fillStyle = FACE_INK; x.beginPath(); x.ellipse(0.004, 0, cig ? 0.011 : 0.014, hb + (cig ? 0.008 : 0.01), 0, 0, Math.PI * 2); x.fill();   // half-open mouth: the end goes inside
    x.strokeStyle = FACE_INK; x.lineCap = "round";
    x.lineWidth = cig ? 0.011 : 0.014; x.beginPath(); x.moveTo(-lw, -hb * 0.35); x.quadraticCurveTo(0.002, -hb - (cig ? 0.014 : 0.019), lw, -hb - 0.002); x.stroke();   // upper lip squeezing
    x.lineWidth = cig ? 0.009 : 0.012; x.beginPath(); x.moveTo(-lw, hb * 0.35); x.quadraticCurveTo(0.002, hb + (cig ? 0.012 : 0.016), lw, hb + 0.002); x.stroke();     // lower lip, thinner
    x.lineWidth = cig ? 0.011 : 0.014; x.beginPath(); x.moveTo(-lw - 0.016, 0); x.lineTo(-0.006, 0); x.stroke();   // the mouth line reaches the cigar
    x.restore();
  }
  return c;
}
export function faceTex(face: Face, dx: number, dy: number, comp: number, skin: string, mark?: Mark): THREE.Texture {
  const t = new THREE.CanvasTexture(drawFace(face, dx, dy, comp, skin, mark));
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Crisp miniature 3D School ID card texture (Filipino DepEd Elementary ID) — Node-safe! */
const schoolIdTexCache = new Map<string, THREE.Texture>();
export function schoolIdTex(opts: { accentColor?: string; cardColor?: string; schoolName?: string; label?: string } = {}): THREE.Texture {
  const key = JSON.stringify(opts);
  const hit = schoolIdTexCache.get(key);
  if (hit) return hit;
  const W = 256, H = 360, c = canvas2d(W, H), x = c.getContext("2d")!;
  const accent = opts.accentColor ?? "#1F4F96";
  x.fillStyle = opts.cardColor ?? "#F8F6EE";
  x.fillRect(0, 0, W, H);
  // Header banner
  x.fillStyle = accent;
  x.fillRect(0, 0, W, 74);
  x.fillStyle = "#F5C942";
  x.fillRect(0, 74, W, 12);
  x.fillStyle = "#FFFFFF";
  x.textAlign = "center";
  x.font = "900 24px Arial, sans-serif";
  x.fillText(opts.schoolName ?? "DEPED ELEM", W / 2, 46);
  // Portrait frame + miniature smiling student face
  x.fillStyle = "#D8E8F8";
  x.fillRect(62, 102, 132, 132);
  x.strokeStyle = INK;
  x.lineWidth = 6;
  x.strokeRect(62, 102, 132, 132);
  x.fillStyle = "#FAF2EA";
  x.beginPath(); x.arc(128, 162, 38, 0, Math.PI * 2); x.fill(); x.stroke();
  x.fillStyle = "#261B15";
  x.beginPath(); x.arc(128, 150, 38, Math.PI, Math.PI * 2); x.fill();
  x.fillStyle = INK;
  x.beginPath(); x.arc(115, 164, 4.5, 0, Math.PI * 2); x.arc(141, 164, 4.5, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.arc(128, 174, 11, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
  // Student label & barcode
  x.fillStyle = "#182438";
  x.font = "900 24px Arial, sans-serif";
  x.fillText(opts.label ?? "GRADE 4", W / 2, 274);
  x.fillStyle = "#2B3440";
  for (let bx = 46; bx < 210; bx += 9) {
    x.fillRect(bx, 298, (bx % 3 === 0) ? 5 : 2.5, 36);
  }
  x.strokeStyle = INK;
  x.lineWidth = 10;
  x.strokeRect(5, 5, W - 10, H - 10);
  const t = canvasTex(c, false);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  schoolIdTexCache.set(key, t);
  return t;
}

/** Site light for the character and its props (the set exposes it per frame, see examples/pirate_ship/lights.ts). No fields = neutral (the approved look).
 *  color: colour of the key light (tints the lit side; e.g. an orange evening sun or a blue moon); ambient: multiplier of the shaded side;
 *  lamps: up to 2 lights {pos, color, strength (0-1.5), reach (D)} that warm the side facing them (amber lantern, match). Values per frame. */
export interface Lamp { pos: [number, number, number]; color: string; strength: number; reach: number }
/** sun through a barred hatch, in world METRES: opening from x0 to x1 and from −z to z at height y, n bars of width `bar` (m) along x, slats at z = −0.3/0/0.3 if `slats`; dir = where the light goes (normalised) */
export interface Grate { x0: number; x1: number; z: number; y: number; n: number; bar: number; slats?: boolean; dir: [number, number, number]; color: string; strength: number }
/** point light in world METRES with a strong falloff 1/(1+(r/r0)²): match, candle */
export interface Spot { pos: [number, number, number]; color: string; strength: number; r0: number }
export interface SiteLight {
  rim?: {dir: [number,number,number]; color: string; strength: number};
  color?: string; ambient?: string; lamps?: Lamp[]; grate?: Grate; spot?: Spot;
  /** Decode sRGB paint into the linear composer input. */
  linearOutput?: boolean;
}
const linear = (h: string) => rgb(h);
/** Puts the site light on every painted material of an object (character, hat, props). Pure function of the value: call it every frame. */
export function applySiteLight(obj: THREE.Object3D, l?: SiteLight) {
  const col = l?.color ? linear(l.color) : new THREE.Vector3(1, 1, 1), amb = l?.ambient ? linear(l.ambient) : new THREE.Vector3(1, 1, 1), pl = (l?.lamps ?? []).slice(0, 2);
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined; const u = m?.uniforms; if (!u?.uLightColor) return;
    u.uLightColor.value.copy(col); u.uAmbient.value.copy(amb);
    if (u.uEdgeColor) {
      u.uEdgeDir.value.set(...(l?.rim?.dir ?? [0,0,0] as const)).normalize();
      u.uEdgeColor.value.copy(rgb(l?.rim?.color ?? "#000000")).multiplyScalar(l?.rim?.strength ?? 0);
    }
    if (u.uLinearOutput) u.uLinearOutput.value = l?.linearOutput ? 1 : 0;
    for (let i = 0; i < 2; i++) { const p = pl[i]; u.uPLF.value[i] = p ? p.strength : 0; if (p) { u.uPLP.value[i].set(...p.pos); u.uPLC.value[i].copy(linear(p.color)); u.uPLR.value[i] = p.reach; } }
    if (!u.uGrB) return; const rj = l?.grate, fo = l?.spot;
    u.uGrB.value.set(rj?.n ?? 0, rj?.bar ?? 0, rj ? rj.strength : 0, rj?.slats ? 1 : 0); if (rj) { u.uGrA.value.set(rj.x0, rj.x1, rj.z, rj.y); u.uGrDir.value.set(...rj.dir).normalize(); u.uGrC.value.copy(linear(rj.color)); }
    u.uSpotF.value = fo ? fo.strength : 0; if (fo) { u.uSpotP.value.set(...fo.pos); u.uSpotC.value.copy(linear(fo.color)); u.uSpotR.value = fo.r0; }
  });
}
