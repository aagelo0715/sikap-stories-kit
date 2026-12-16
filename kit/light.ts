// KIT · LIGHT AND PALETTE — built once, used by every video.
// Strong sun with a crisp shadow (radius 1.5, 4096 map) and a LOW blue fill (dark blue shadows); L.fit(cam, far) every frame
// tightens the shadow box to the frame (≈1 cm per texel in a courtyard).
// NOTE: setSky removes the HDRI sun from the environment light (otherwise it lights everything with no shadow and the shadows vanish).
// Usage:
//   const PAL = palette("#f3f6fa", "#56657a", "#c62828");            // white, steel shadow, ONE accent
//   const L = mountLight(scene, gl, PAL, { sun: [-0.55, 0.62, 0.55] }); // sun with a soft shadow + blue fill + bounce
//   paintedSky(scene, PAL, L.sunDir); fog(scene, PAL, 14, 160);        // painted sky and air depth
//   contactShadow(parent, x, y, z, rx, rz, k, PAL)                      // pool of shadow under feet, wheels and legs
//   L.fit(cam, far) every frame: the shadow box follows the shot (crisp shadow near and far)
//   worldMat(color, { shine }) world material WITHOUT ink (standard material, slight sheen), with shadows.
import * as THREE from "three";

export type Palette = { white: THREE.Color; steel: THREE.Color; accent: THREE.Color; skyTop: THREE.Color; horizon: THREE.Color; shadow: THREE.Color; hex: { white: string; steel: string; accent: string } };

/** short three-colour palette per video; the rest is derived (sky, horizon, shadow colour) */
export const palette = (white: string, steel: string, accent: string): Palette => {
  const N = new THREE.Color(white), A = new THREE.Color(steel), R = new THREE.Color(accent);
  return {
    white: N, steel: A, accent: R,
    skyTop: new THREE.Color("#3f78c8"),
    horizon: new THREE.Color("#c9dcf0"),
    shadow: new THREE.Color("#3d63b0"),
    hex: { white, steel, accent },
  };
};

export type Light = { sun: THREE.DirectionalLight; sky: THREE.HemisphereLight; sunDir: THREE.Vector3; follow: (focus: THREE.Vector3, radius?: number) => void;
  fit: (cam: THREE.PerspectiveCamera, far?: number, ceiling?: number) => void;
  /** moves the sun to another direction (change of time of day inside a shot); call it BEFORE fit */
  move: (dir: THREE.Vector3) => void };

/** Warm golden-hour directional sunlight (#FFE2B0) + crisp 2048x2048 PCFSoftShadowMap (RTX 2050 4GB VRAM optimal)
 *  + ACESFilmicToneMapping + warm ground bounce HemisphereLight. */
export const applyFilmicDefaults = (gl: THREE.WebGLRenderer, exposure = 1.04) => {
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = exposure;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
};

export const mountLight = (scene: THREE.Scene, gl: THREE.WebGLRenderer, P: Palette, o: { sun?: [number, number, number]; strength?: number; fill?: number; map?: number; warm?: string; soft?: number; skyCol?: string; groundCol?: string; exposure?: number; toneMapping?: THREE.ToneMapping } = {}): Light => {
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  gl.toneMapping = o.toneMapping ?? THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = o.exposure ?? 1.04;
  const sunDir = new THREE.Vector3(...(o.sun ?? [-0.62, 0.54, 0.56])).normalize();
  const sun = new THREE.DirectionalLight(new THREE.Color(o.warm ?? "#FFE2B0"), o.strength ?? 3.2);
  const N = o.map ?? 2048;
  sun.castShadow = true;
  sun.shadow.mapSize.set(N, N);
  sun.shadow.radius = o.soft ?? 1.6; sun.shadow.blurSamples = 8;
  sun.shadow.bias = -0.00018; sun.shadow.normalBias = 0.018;
  scene.add(sun, sun.target);
  const sky = new THREE.HemisphereLight(new THREE.Color(o.skyCol ?? "#CFE4FF"), new THREE.Color(o.groundCol ?? "#E8C396"), o.fill ?? 0.65);
  scene.add(sky);
  const follow = (focus: THREE.Vector3, radius = 12) => {
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(sunDir, 120);
    const c = sun.shadow.camera;
    c.left = -radius; c.right = radius; c.top = radius; c.bottom = -radius; c.near = 1; c.far = 260;
    c.updateProjectionMatrix();
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  };
  // light basis (x, y perpendicular to the ray) to fit the shadow box to what the camera sees
  const ez = sunDir.clone(), ex = new THREE.Vector3(0, 1, 0).cross(ez).normalize(), ey = ez.clone().cross(ex).normalize();
  const tmp = new THREE.Vector3();
  /** FIT TO THE FRAME: the shadow box covers exactly what the camera sees up to `far` metres (and up to `ceiling` m high),
   *  rounded to the size of a texel so the shadow does not shimmer when the camera moves. Call it every frame. */
  const fit = (cam: THREE.PerspectiveCamera, far = 42, ceiling = 13) => {
    cam.updateMatrixWorld();
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let i = 0; i <= 6; i++) {
      const d = Math.max(cam.near, 0.2) + (far - 0.2) * (i / 6) ** 1.5;
      tmp.set(sx * t * cam.aspect * d, sy * t * d, -d).applyMatrix4(cam.matrixWorld);
      for (const yy of [THREE.MathUtils.clamp(tmp.y, -0.5, ceiling), 0]) { const q = new THREE.Vector3(tmp.x, yy, tmp.z), lx = q.dot(ex), ly = q.dot(ey), lz = q.dot(ez);
        x0 = Math.min(x0, lx); x1 = Math.max(x1, lx); y0 = Math.min(y0, ly); y1 = Math.max(y1, ly); z0 = Math.min(z0, lz); z1 = Math.max(z1, lz); }
    }
    // tall things cast shadow from outside the frame: margin towards the sun; include ez center so multi-set offsets (X=200/400/600) stay centered in [near, far]!
    const hx = Math.ceil(((x1 - x0) / 2 + 2.0) * 2) / 2, hy = Math.ceil(((y1 - y0) / 2 + 2.0) * 2) / 2, tx = (2 * hx) / N, ty = (2 * hy) / N;
    const cx = Math.round((x0 + x1) / 2 / tx) * tx, cy = Math.round((y0 + y1) / 2 / ty) * ty, cz = (z0 + z1) / 2;
    const focus = new THREE.Vector3().addScaledVector(ex, cx).addScaledVector(ey, cy).addScaledVector(ez, cz);
    sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(sunDir, 48);
    const c = sun.shadow.camera;
    c.left = -hx; c.right = hx; c.top = hy; c.bottom = -hy; c.near = 1; c.far = 115; c.updateProjectionMatrix();
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  };
  const move = (dir: THREE.Vector3) => { sunDir.copy(dir).normalize(); ez.copy(sunDir); ex.set(0, 1, 0).cross(ez).normalize(); ey.copy(ez).cross(ex).normalize(); };
  follow(new THREE.Vector3());
  return { sun, sky, sunDir, follow, fit, move };
};

/** painted sky: gradient from a milky horizon to steel blue, sun halo (HDR, it blooms with a bloom pass) */
export const paintedSky = (scene: THREE.Scene, P: Palette, sunDir: THREE.Vector3, o: { halo?: number } = {}) => {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uA: { value: P.skyTop }, uH: { value: P.horizon }, uS: { value: sunDir }, uK: { value: o.halo ?? 1 } },
    vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }",
    fragmentShader: `uniform vec3 uA; uniform vec3 uH; uniform vec3 uS; uniform float uK; varying vec3 vD;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * ns(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){ vec3 d = normalize(vD); float h = clamp(d.y, 0.0, 1.0); vec3 c = mix(uH, uA, pow(max(h,1e-4), 0.45));
        float s = clamp(dot(d, normalize(uS)), 1e-4, 1.0);
        // clouds: painted cumulus, white with a blue-grey base, thinner towards the horizon; the sun gilds their edge
        vec2 uv = d.xz / max(d.y + 0.12, 0.05) * 1.3;
        float n = fbm(uv * 0.9 + vec2(3.1, 1.7)), m = smoothstep(0.52, 0.72, n) * smoothstep(0.0, 0.12, d.y);
        vec3 cloud = mix(vec3(0.62, 0.68, 0.82), vec3(1.05, 1.02, 0.98), smoothstep(0.55, 0.85, fbm(uv * 1.7 + 4.0)));
        cloud += vec3(0.6, 0.42, 0.2) * pow(s, 6.0) * 0.8;
        c = mix(c, cloud, m * 0.9);
        c += uK * (vec3(1.0, 0.85, 0.6) * (0.45 * pow(s, 6.0) + 0.9 * pow(s, 48.0)) + vec3(5.0, 4.2, 3.2) * smoothstep(0.9993, 0.9997, s));
        if (d.y < 0.0) c = uH; gl_FragColor = vec4(c, 1.0); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m);
  s.frustumCulled = false; s.renderOrder = -10;
  scene.add(s);
  return s;
};

/** air depth: far things melt into the sky's horizon */
export const fog = (scene: THREE.Scene, P: Palette, near = 14, far = 160) => { scene.fog = new THREE.Fog(P.horizon.clone(), near, far); };

const blobTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t || typeof document === "undefined") return t;
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d")!, gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.45, "rgba(255,255,255,0.75)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    t = new THREE.CanvasTexture(c); return t;
  };
})();
/** contact shadow: a soft dark bluish pool stuck to the ground (nobody floats) */
export const contactShadow = (parent: THREE.Object3D, x: number, y: number, z: number, rx: number, rz: number, k = 0.55, P?: Palette) => {
  const m = new THREE.MeshBasicMaterial({ color: P ? P.shadow.clone().multiplyScalar(0.35) : new THREE.Color("#1c2436"), alphaMap: blobTex(), transparent: true, opacity: k, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const me = new THREE.Mesh(new THREE.PlaneGeometry(2 * rx, 2 * rz), m);
  me.rotation.x = -Math.PI / 2; me.position.set(x, y + 0.006, z); me.renderOrder = 0;
  parent.add(me);
  return me;
};

/** world material: no ink, almost flat colour; with the HDRI sky (scene.environment) it gets the sky's blue fill
 *  and a soft reflection. shine 0 = matte (earth, wood), 1 = paint or polished metal */
export const worldMat = (color: string | THREE.Color, o: { shine?: number; map?: THREE.Texture | null; emissive?: string; e?: number } = {}) => {
  const b = o.shine ?? 0;
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(color as THREE.ColorRepresentation), map: o.map ?? null, roughness: 0.92 - 0.6 * b, metalness: 0.12 * b,
    ...(o.emissive ? { emissive: new THREE.Color(o.emissive), emissiveIntensity: o.e ?? 1 } : {}) });
};

// ---------------- HDRI SKY (Poly Haven CC0) + TIME-OF-DAY PRESETS ----------------
// A photo sky at 2k is the background and the environment light (blue fill in the shadows, soft reflections); the kit's
// directional sun still gives the crisp long shadow. The sky is rotated so its sun falls where the kit's sun is.
//   const L = mountLight(scene, gl, PAL, preset.light);  fog(scene, PAL, ...preset.fog)
//   await setSky(scene, gl, staticFile(preset.hdr), L.sunDir, preset)   (inside delayRender)
export type Preset = { hdr: string; light: { sun: [number, number, number]; strength: number; fill: number; warm: string; soft: number };
  env: number; bg: number; blur: number; fog: [number, number]; fogColor: string; shadow: string; satur: number };
/** loads the HDRI, rotates it to line its sun up with sunDir and sets it as background and environment light */
export const setSky = async (scene: THREE.Scene, gl: THREE.WebGLRenderer, url: string, sunDir: THREE.Vector3, pre: Pick<Preset, "env" | "bg" | "blur"> & { envCap?: number }) => {
  const { RGBELoader } = await import("three/examples/jsm/loaders/RGBELoader.js");
  const tex = await new RGBELoader().setDataType(THREE.FloatType).loadAsync(url);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  // HDRI sun = brightest pixel (in the top half)
  const img = tex.image as unknown as { data: Float32Array; width: number; height: number };
  let best = -1, bi = 0;
  for (let i = 0; i < img.width * img.height; i++) { const l = img.data[i * 4] + img.data[i * 4 + 1] + img.data[i * 4 + 2]; if (l > best) { best = l; bi = i; } }
  const u = ((bi % img.width) + 0.5) / img.width;
  const azH = (u - 0.5) * 2 * Math.PI, azK = Math.atan2(sunDir.z, sunDir.x);
  const rot = new THREE.Euler(0, azH - azK, 0);
  // ENVIRONMENT LIGHT WITHOUT THE SUN: the HDRI sun disc (thousands of times brighter than the sky) lit everything WITHOUT shadow
  // and erased the shadows of the kit's sun. For the environment each pixel is capped at `envCap` (the sky's blue fill remains).
  const cap = (pre as { envCap?: number }).envCap ?? 3, d2 = new Float32Array(img.data.length);
  for (let i = 0; i < d2.length; i++) d2[i] = Math.min(img.data[i], cap);
  const noSun = new THREE.DataTexture(d2, img.width, img.height, THREE.RGBAFormat, THREE.FloatType); noSun.mapping = THREE.EquirectangularReflectionMapping; noSun.colorSpace = THREE.LinearSRGBColorSpace;
  noSun.minFilter = THREE.LinearFilter; noSun.magFilter = THREE.LinearFilter; noSun.flipY = tex.flipY; noSun.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(gl); const env = pm.fromEquirectangular(noSun).texture; pm.dispose(); noSun.dispose();
  scene.environment = env; scene.environmentIntensity = pre.env; scene.environmentRotation.copy(rot);
  scene.background = tex; scene.backgroundIntensity = pre.bg; scene.backgroundBlurriness = pre.blur; scene.backgroundRotation.copy(rot);
  return { tex, env, rot };
};

// ---------------- SEVERAL LIGHTS OF ONE SET + TWO BLENDED SKIES ----------------
// skyBlend loads several HDRIs, keeps ONE as environment light (without its sun) and paints the background on a dome that blends two skies,
// each one rotated so its sun falls where the kit's sun is:  const C = await skyBlend(scene, gl, urls);  C.set(sideA, sideB, k).
export type SkySide = { url: string; sunDir: THREE.Vector3; bg: number; tint?: THREE.Color };
export type SkyBlend = { dome: THREE.Mesh; env: THREE.Texture; set: (a: SkySide, b: SkySide, k: number) => void };
export const skyBlend = async (scene: THREE.Scene, gl: THREE.WebGLRenderer, urls: string[], o: { envCap?: number; envFrom?: number } = {}): Promise<SkyBlend> => {
  const { RGBELoader } = await import("three/examples/jsm/loaders/RGBELoader.js");
  const uniq = [...new Set(urls)];
  const tex = await Promise.all(uniq.map((u) => new RGBELoader().setDataType(THREE.FloatType).loadAsync(u)));
  const azH = tex.map((t) => { const img = t.image as unknown as { data: Float32Array; width: number; height: number }; let best = -1, bi = 0;
    for (let i = 0; i < img.width * img.height; i++) { const l = img.data[i * 4] + img.data[i * 4 + 1] + img.data[i * 4 + 2]; if (l > best) { best = l; bi = i; } }
    t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return (((bi % img.width) + 0.5) / img.width - 0.5) * 2 * Math.PI; });
  // environment light: a single sky, without its sun disc (see setSky)
  const e = o.envFrom ?? 0, img = tex[e].image as unknown as { data: Float32Array; width: number; height: number }, cap = o.envCap ?? 3, d2 = new Float32Array(img.data.length);
  for (let i = 0; i < d2.length; i++) d2[i] = Math.min(img.data[i], cap);
  const noSun = new THREE.DataTexture(d2, img.width, img.height, THREE.RGBAFormat, THREE.FloatType); noSun.mapping = THREE.EquirectangularReflectionMapping; noSun.colorSpace = THREE.LinearSRGBColorSpace;
  noSun.minFilter = THREE.LinearFilter; noSun.magFilter = THREE.LinearFilter; noSun.flipY = tex[e].flipY; noSun.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(gl); const env = pm.fromEquirectangular(noSun).texture; pm.dispose(); noSun.dispose();
  scene.environment = env; scene.background = null;
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { tA: { value: tex[0] }, tB: { value: tex[0] }, uOA: { value: 0 }, uOB: { value: 0 }, uCA: { value: new THREE.Vector3(1, 1, 1) }, uCB: { value: new THREE.Vector3(1, 1, 1) }, uK: { value: 0 } },
    vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }",
    fragmentShader: `uniform sampler2D tA; uniform sampler2D tB; uniform float uOA, uOB, uK; uniform vec3 uCA, uCB; varying vec3 vD;
      vec3 skyAt(sampler2D t, vec3 d, float o){ return texture2D(t, vec2((atan(d.z, d.x) + o) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5)).rgb; }
      void main(){ vec3 d = normalize(vD); vec3 a = skyAt(tA, d, uOA) * uCA; vec3 c = uK > 0.001 ? mix(a, skyAt(tB, d, uOB) * uCB, uK) : a; gl_FragColor = vec4(c, 1.0); }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  const az = (v: THREE.Vector3) => Math.atan2(v.z, v.x), U = m.uniforms;
  const set = (a: SkySide, b: SkySide, k: number) => {
    const ia = uniq.indexOf(a.url), ib = uniq.indexOf(b.url);
    U.tA.value = tex[Math.max(0, ia)]; U.tB.value = tex[Math.max(0, ib)]; U.uOA.value = azH[Math.max(0, ia)] - az(a.sunDir); U.uOB.value = azH[Math.max(0, ib)] - az(b.sunDir); U.uK.value = k;
    const ca = a.tint ?? new THREE.Color(1, 1, 1), cb = b.tint ?? new THREE.Color(1, 1, 1);
    U.uCA.value.set(ca.r, ca.g, ca.b).multiplyScalar(a.bg); U.uCB.value.set(cb.r, cb.g, cb.b).multiplyScalar(b.bg);
    // the environment turns with the sun (blend of the two azimuths)
    scene.environmentRotation.set(0, azH[e] - (az(a.sunDir) * (1 - k) + az(b.sunDir) * k), 0);
  };
  return { dome, env, set };
};

/**
 * Soft radial-gradient glowing golden dust motes (Upgrade 4: ZERO polygon edges!).
 * Uses a smooth Canvas radial-gradient sprite texture rendered via THREE.Points + custom ShaderMaterial
 * with per-mote opacity (0.15-0.45), size attenuation, gentle drift, and additive blending (1 draw call!).
 */
export interface DustMotesRig {
  points: THREE.Points;
  /** Back-compat alias */
  mesh: THREE.Points;
  update: (frame: number, fps?: number) => void;
  dispose: () => void;
}

const softDustSpriteTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t || typeof document === "undefined") return t;
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);
    gr.addColorStop(0.0, "rgba(255, 246, 220, 1.0)");
    gr.addColorStop(0.28, "rgba(255, 232, 181, 0.72)");
    gr.addColorStop(0.62, "rgba(255, 214, 145, 0.22)");
    gr.addColorStop(1.0, "rgba(255, 200, 120, 0.0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
})();

export function createFloatingDustMotes(
  parent: THREE.Object3D,
  opts: { count?: number; center?: [number, number, number]; spread?: [number, number, number]; color?: string; opacity?: number; seed?: number; sizePx?: number } = {}
): DustMotesRig {
  const count = Math.min(opts.count ?? 48, 80);
  const center = opts.center ?? [0, 1.4, 0];
  const spread = opts.spread ?? [4.2, 2.2, 3.8];
  const seed = opts.seed ?? 17;
  const rnd = (i: number) => {
    const v = Math.sin(seed * 91.7 + i * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };

  const seeds = Array.from({ length: count }, (_, i) => ({
    x: center[0] + (rnd(i * 5 + 1) - 0.5) * spread[0],
    y: center[1] + (rnd(i * 5 + 2) - 0.5) * spread[1],
    z: center[2] + (rnd(i * 5 + 3) - 0.5) * spread[2],
    ph: rnd(i * 5 + 4) * Math.PI * 2,
    size: (opts.sizePx ?? 24) * (0.55 + rnd(i * 5 + 5) * 0.95),
    alpha: 0.15 + rnd(i * 5 + 6) * 0.30, // varying opacity 0.15 - 0.45!
  }));

  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = seeds[i].x;
    positions[i * 3 + 1] = seeds[i].y;
    positions[i * 3 + 2] = seeds[i].z;
    sizes[i] = seeds[i].size;
    alphas[i] = seeds[i].alpha;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));

  const tex = softDustSpriteTex();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMap: { value: tex },
      uColor: { value: new THREE.Color(opts.color ?? "#FFE8B5") },
      uOpacity: { value: opts.opacity ?? 0.85 },
      uHasMap: { value: tex ? 1.0 : 0.0 },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (2.6 / max(0.5, -mv.z)), 3.0, 44.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uHasMap;
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord;
        float dist = length(uv - vec2(0.5)) * 2.0;
        float soft = smoothstep(1.0, 0.0, dist);
        soft = soft * soft;
        vec4 s = uHasMap > 0.5 ? texture2D(uMap, uv) : vec4(1.0, 1.0, 1.0, soft);
        float a = s.a * soft * vAlpha * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(uColor * s.rgb, a);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.userData.noInk = true;
  points.userData.softDustSprites = true;
  points.renderOrder = 14;
  parent.add(points);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const alphaAttr = geo.attributes.aAlpha as THREE.BufferAttribute;

  const update = (frame: number, fps = 30) => {
    const t = frame / fps;
    for (let i = 0; i < count; i++) {
      const p = seeds[i];
      posAttr.setXYZ(
        i,
        p.x + Math.sin(t * 0.58 + p.ph) * 0.14,
        p.y + Math.cos(t * 0.38 + p.ph) * 0.10,
        p.z + Math.sin(t * 0.48 + p.ph * 1.4) * 0.12
      );
      alphaAttr.setX(i, p.alpha * (0.72 + 0.28 * Math.sin(t * 1.6 + p.ph)));
    }
    posAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
  };

  update(0);
  return {
    points,
    mesh: points,
    update,
    dispose: () => {
      parent.remove(points);
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Reusable additive volumetric god-ray light shafts with Fresnel edge fade (Upgrade 4).
 */
export function createVolumetricSunbeams(
  parent: THREE.Object3D,
  beams: Array<{ pos: [number, number, number]; rot: [number, number, number]; width?: number; length?: number }>,
  opts: { color?: string; opacity?: number; slats?: number } = {}
): { group: THREE.Group; update: (frame: number, fps?: number) => void } {
  const group = new THREE.Group();
  group.name = "volumetric_sunbeams";
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(opts.color ?? "#FFE8B5") },
      uTime: { value: 0 },
      uOpacity: { value: opts.opacity ?? 0.16 },
      uSlats: { value: opts.slats ?? 15.7 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vFade;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        float mvLen = max(length(mv.xyz), 1e-4);
        vec3 v = -mv.xyz / mvLen;
        vFade = pow(clamp(abs(dot(n, v)), 1e-4, 1.0), 0.82);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uSlats;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        float along = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float across = pow(max(1e-4, sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265)), 1.6);
        float slatMod = 0.58 + 0.42 * sin(vUv.x * uSlats + 0.3);
        float shimmer = 0.92 + 0.08 * sin(vUv.y * 12.0 - uTime * 0.9 + vUv.x * 6.0);
        float a = clamp(along * across * slatMod * shimmer * vFade * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  for (const b of beams) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b.width ?? 1.75, b.length ?? 4.5), mat);
    mesh.position.set(...b.pos);
    mesh.rotation.set(...b.rot);
    mesh.renderOrder = 11;
    mesh.userData.noInk = true;
    group.add(mesh);
  }
  parent.add(group);
  return {
    group,
    update: (frame: number, fps = 30) => {
      mat.uniforms.uTime.value = frame / fps;
    },
  };
}

/**
 * Baked room corner ambient occlusion gradients (Upgrade 2): places subtle zero-cost shadow strips
 * along floor-wall junctions, ceiling-wall junctions, and vertical corners for real Cycles-like depth.
 */
const cornerAoTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t || typeof document === "undefined") return t;
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 128;
    const g = c.getContext("2d")!;
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0.0, "rgba(255,255,255,0.95)");
    gr.addColorStop(0.32, "rgba(255,255,255,0.42)");
    gr.addColorStop(0.70, "rgba(255,255,255,0.10)");
    gr.addColorStop(1.0, "rgba(255,255,255,0.0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 128);
    t = new THREE.CanvasTexture(c);
    return t;
  };
})();

export function addFurnitureLegShadows(parent:THREE.Object3D,halfWidth:number,halfDepth:number,y=0){
  for(const x of [-halfWidth,halfWidth])for(const z of [-halfDepth,halfDepth]){
    const m=contactShadow(parent,x,y,z,.107,.102,.54);
    m.userData.furnitureContactShadow=m.userData.noInk=true;
  }
}
export function addRoomCornerAO(
  parent: THREE.Object3D,
  opts: { width: number; height: number; depth: number; color?: string; opacity?: number; bandM?: number }
): THREE.Group {
  const aoGroup = new THREE.Group();
  aoGroup.name = "room_corner_ao";
  aoGroup.userData.noInk = true;
  const hw = opts.width / 2 - 0.09;
  const hd = opts.depth / 2 - 0.09;
  const h = opts.height;
  const band = opts.bandM ?? 0.42;
  const mat = new THREE.MeshBasicMaterial({
    color: opts.color ?? "#241710",
    alphaMap: cornerAoTex(),
    transparent: true,
    opacity: opts.opacity ?? 0.36,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const strip = (w: number, bh: number, pos: [number, number, number], rot: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, bh), mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    m.userData.noInk = true;
    m.renderOrder = 1;
    aoGroup.add(m);
  };

  // Floor perimeter AO strips (back, front, left, right walls meeting floor)
  strip(opts.width, band, [0, 0.008, -hd + band / 2], [-Math.PI / 2, 0, 0]);
  strip(opts.width, band, [0, 0.008, hd - band / 2], [-Math.PI / 2, 0, Math.PI]);
  strip(opts.depth, band, [-hw + band / 2, 0.008, 0], [-Math.PI / 2, 0, -Math.PI / 2]);
  strip(opts.depth, band, [hw - band / 2, 0.008, 0], [-Math.PI / 2, 0, Math.PI / 2]);

  // Ceiling perimeter AO strips (walls meeting ceiling)
  strip(opts.width, band * 1.15, [0, h - band * 0.575, -hd + 0.015], [0, 0, 0]);
  strip(opts.depth, band * 1.15, [hw - 0.015, h - band * 0.575, 0], [0, -Math.PI / 2, 0]);
  strip(opts.depth, band * 1.15, [-hw + 0.015, h - band * 0.575, 0], [0, Math.PI / 2, 0]);

  // Vertical corner crease AO (back-left & back-right room corners)
  strip(h, band * 0.85, [-hw + band * 0.42, h / 2, -hd + 0.018], [0, 0, Math.PI / 2]);
  strip(h, band * 0.85, [hw - band * 0.42, h / 2, -hd + 0.018], [0, 0, -Math.PI / 2]);

  parent.add(aoGroup);
  return aoGroup;
}
