// KIT/ENVIRONMENT · CINEMATIC LIGHTING, SIMULATED BOUNCE GI, CONTACT SHADOWS & LIGHTWEIGHT SUN SHAFTS
// 100% deterministic Three.js real-time lighting & grounding system (zero offline baking, zero ray tracing).
import * as THREE from "three";
import type { QualityProfile } from "./profiles";

// ---------- Shared Contact Shadow Decal Texture Cache ----------
let cachedRectShadowTex: THREE.CanvasTexture | null = null;
let cachedEllipseShadowTex: THREE.CanvasTexture | null = null;

function getEllipseShadowTex(): THREE.CanvasTexture {
  if (cachedEllipseShadowTex) return cachedEllipseShadowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, "rgba(255,255,255,1.0)");
  gr.addColorStop(0.38, "rgba(255,255,255,0.72)");
  gr.addColorStop(0.72, "rgba(255,255,255,0.22)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  cachedEllipseShadowTex = new THREE.CanvasTexture(c);
  return cachedEllipseShadowTex;
}

function getRectShadowTex(): THREE.CanvasTexture {
  if (cachedRectShadowTex) return cachedRectShadowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 128, 128);
  // Soft rounded rectangular contact AO pad (darker center core, feathered edges)
  for (let i = 10; i >= 1; i--) {
    const pad = i * 4.2;
    const alpha = i === 1 ? 0.42 : 0.085;
    g.fillStyle = `rgba(255,255,255,${alpha})`;
    const x = pad, y = pad, w = 128 - pad * 2, h = 128 - pad * 2, r = Math.min(18, w * 0.25);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.fill();
  }
  cachedRectShadowTex = new THREE.CanvasTexture(c);
  return cachedRectShadowTex;
}

/** Add a soft elliptical contact shadow decal directly beneath furniture, wheels, pots, or props */
export function addContactShadowEllipse(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  opacity = 0.48,
  tint = "#162030"
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(tint),
    alphaMap: getEllipseShadowTex(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y + 0.005, z);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.renderOrder = 1;
  mesh.userData.contactShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Add a soft rounded-rectangle contact AO shadow decal beneath tables, desks, pallets, stages, or trucks */
export function addContactShadowRect(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  opacity = 0.45,
  tint = "#162030",
  ry = 0
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(tint),
    alphaMap: getRectShadowTex(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  mesh.rotation.order = "YXZ";
  mesh.rotation.set(-Math.PI / 2, ry, 0);
  mesh.position.set(x, y + 0.005, z);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.renderOrder = 1;
  mesh.userData.contactShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Reusable dynamic character foot/grounding contact shadow pool (zero per-frame allocation!) */
export interface CharacterShadowHandle {
  group: THREE.Group;
  update: (
    visible: boolean,
    worldX: number,
    groundY: number,
    worldZ: number,
    radiusX: number,
    radiusZ: number,
    liftAboveGround?: number,
    baseOpacity?: number,
    slopeZ?: number
  ) => void;
  dispose: () => void;
}

export function createCharacterFootShadow(parent: THREE.Object3D, tint = "#161E2E"): CharacterShadowHandle {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(tint),
    alphaMap: getEllipseShadowTex(),
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 2;
  mesh.userData.contactShadow = true;
  group.add(mesh);
  group.visible = false;
  parent.add(group);

  return {
    group,
    update(visible, worldX, groundY, worldZ, radiusX, radiusZ, liftAboveGround = 0, baseOpacity = 0.42, slopeZ = 0) {
      group.visible = visible;
      if (!visible) return;
      const liftFade = Math.max(0.15, 1 - Math.max(0, liftAboveGround) * 1.4);
      const spread = 1 + Math.max(0, liftAboveGround) * 0.45;
      group.position.set(worldX, groundY + 0.008, worldZ);
      group.rotation.set(0, 0, slopeZ);
      mesh.scale.set(radiusX * 2 * spread, radiusZ * 2 * spread, 1);
      mat.opacity = baseOpacity * liftFade;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      parent.remove(group);
    },
  };
}

// ---------- Simulated Bounce Lighting (Zero-shadow localized indirect fill!) ----------
export interface BounceLightSpec {
  pos: [number, number, number];
  color: string;
  intensity: number;
  distance: number;
  decay?: number;
}

export function addSimulatedBounceLights(parent: THREE.Object3D, specs: BounceLightSpec[], profile: QualityProfile): THREE.PointLight[] {
  if (!profile.enableBounceLights) return [];
  const lights: THREE.PointLight[] = [];
  for (const s of specs) {
    const l = new THREE.PointLight(new THREE.Color(s.color), s.intensity, s.distance, s.decay ?? 1.4);
    l.position.set(...s.pos);
    l.castShadow = false; // Strictly non-shadow-casting to protect RTX 2050 1-shadow-light budget!
    l.userData.bounceLight = true;
    parent.add(l);
    lights.push(l);
  }
  return lights;
}

// ---------- Lightweight Procedural Sunlight Shafts (Zero ray marching, deterministic!) ----------
let cachedShaftTex: THREE.CanvasTexture | null = null;

function getSunShaftTex(): THREE.CanvasTexture {
  if (cachedShaftTex) return cachedShaftTex;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 128, 256);
  // Soft vertical beam fading cleanly on all 4 edges (never a hard plane edge!)
  const vGrad = g.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0.0, "rgba(255,255,255,0.0)");
  vGrad.addColorStop(0.16, "rgba(255,255,255,0.92)");
  vGrad.addColorStop(0.62, "rgba(255,255,255,0.36)");
  vGrad.addColorStop(1.0, "rgba(255,255,255,0.0)");
  g.fillStyle = vGrad;
  g.fillRect(0, 0, 128, 256);

  // Horizontal edge feather via destination-in composite
  g.globalCompositeOperation = "destination-in";
  const hGrad = g.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0.0, "rgba(255,255,255,0.0)");
  hGrad.addColorStop(0.28, "rgba(255,255,255,1.0)");
  hGrad.addColorStop(0.72, "rgba(255,255,255,1.0)");
  hGrad.addColorStop(1.0, "rgba(255,255,255,0.0)");
  g.fillStyle = hGrad;
  g.fillRect(0, 0, 128, 256);
  g.globalCompositeOperation = "source-over";

  cachedShaftTex = new THREE.CanvasTexture(c);
  return cachedShaftTex;
}

export function addSunbeamShaft(
  parent: THREE.Object3D,
  opts: {
    pos: [number, number, number];
    size: [number, number];
    rot: [number, number, number];
    color?: string;
    opacity?: number;
  },
  profile: QualityProfile
): THREE.Mesh | null {
  if (!profile.enableSunShafts) return null;
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(opts.color ?? "#FFF2CC"),
    alphaMap: getSunShaftTex(),
    transparent: true,
    opacity: opts.opacity ?? 0.11,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(opts.size[0], opts.size[1]), mat);
  mesh.position.set(...opts.pos);
  mesh.rotation.set(...opts.rot);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 4;
  mesh.userData.sunShaft = true;
  parent.add(mesh);
  return mesh;
}

/** Configure a scene's primary directional shadow light cleanly per quality profile */
export function tunePrimaryShadowLight(sun: THREE.DirectionalLight, profile: QualityProfile) {
  sun.castShadow = true;
  sun.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
  sun.shadow.radius = profile.shadowRadius;
  sun.shadow.blurSamples = profile.shadowBlurSamples;
  sun.shadow.bias = -0.00018;
  sun.shadow.normalBias = 0.022;
}

export function disposeSharedShadowTextures() {
  cachedRectShadowTex?.dispose();
  cachedRectShadowTex = null;
  cachedEllipseShadowTex?.dispose();
  cachedEllipseShadowTex = null;
  cachedShaftTex?.dispose();
  cachedShaftTex = null;
}
