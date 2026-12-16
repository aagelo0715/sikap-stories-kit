// KIT · GLTF/GLB MODEL LOADER WITH DRACO SUPPORT, AUTOMATIC GROUNDING & IBL WIRING
// Loads real CC0 Poly Haven GLTF/GLB models (trees, plants, lantern, books, tools, crates, chairs, rocks)
// with automatic Box3 grounding (box3.min.y = 0), real-world scale normalization, and PBR envMapIntensity wiring.
// Always ask the user before downloading new Poly Haven models via scripts/polyhaven.py!
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

export interface GltfLoadOpts {
  /** Normalize model height to this exact real-world metre height (optional) */
  targetHeightM?: number;
  /** Normalize model max horizontal footprint to this metre width (optional) */
  targetWidthM?: number;
  /** Shift geometry/root so bounding box bottom sits strictly at local y = 0 (default true) */
  ground?: boolean;
  /** Center X and Z around local origin (default true) */
  centerXZ?: boolean;
  /** PBR IBL environment reflection multiplier (default 0.85; metals boosted to >= 0.95) */
  envMapIntensity?: number;
  /** Cast shadows (default true) */
  castShadow?: boolean;
  /** Receive shadows (default true) */
  receiveShadow?: boolean;
  /** Optional custom Draco decoder directory path */
  dracoPath?: string;
}

const templateCache = new Map<string, Promise<THREE.Group | null>>();
let sharedLoader: GLTFLoader | null = null;

function getLoader(dracoPath?: string): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath(dracoPath ?? "https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
    sharedLoader.setDRACOLoader(draco);
  }
  return sharedLoader;
}

/** Grounds any Object3D so its world/local bounding box bottom rests strictly at y = 0 (zero floating!). */
export function groundObjectToZero(obj: THREE.Object3D, centerXZ = true): THREE.Box3 {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) return box;
  const center = new THREE.Vector3();
  box.getCenter(center);
  if (centerXZ) {
    obj.position.x -= center.x;
    obj.position.z -= center.z;
  }
  obj.position.y -= box.min.y;
  obj.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(obj);
}

/** Wires PBR reflections (IBL envMapIntensity), shadow flags, and anisotropy across all meshes in a model. */
export function configurePbrModel(
  root: THREE.Object3D,
  opts: { envMapIntensity?: number; castShadow?: boolean; receiveShadow?: boolean } = {}
): void {
  const baseEnv = THREE.MathUtils.clamp(opts.envMapIntensity ?? .82,.65,1);
  const cast = opts.castShadow ?? true;
  const recv = opts.receiveShadow ?? true;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = cast;
    mesh.receiveShadow = recv;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (!std || !("isMeshStandardMaterial" in std)) continue;
      const isMetallic = (std.metalness ?? 0) > 0.35;
      std.envMapIntensity = isMetallic ? Math.max(0.95, baseEnv) : baseEnv;
      for (const map of [std.map, std.normalMap, std.roughnessMap, std.aoMap, std.metalnessMap]) {
        if (map) map.anisotropy = 8;
      }
      std.needsUpdate = true;
    }
  });
}

/**
 * Loads a CC0 Poly Haven GLTF/GLB model, normalizes scale & grounds box3.min.y = 0, caches the template,
 * and returns a fresh ready-to-place clone (or null cleanly if the local asset isn't downloaded yet).
 */
export async function loadPolyHavenGltf(url: string, opts: GltfLoadOpts = {}): Promise<THREE.Group | null> {
  let pending = templateCache.get(url);
  if (!pending) {
    pending = (async () => {
      try {
        const gltf = await getLoader(opts.dracoPath).loadAsync(url);
        const wrapper = new THREE.Group();
        wrapper.name = `gltf:${url.split("/").pop() ?? "model"}`;
        wrapper.add(gltf.scene);
        wrapper.userData.sourceGltf = url;
        return wrapper;
      } catch {
        return null;
      }
    })();
    templateCache.set(url, pending);
  }

  const template = await pending;
  if (!template) return null;

  const inst = template.clone(true);
  if (opts.targetHeightM || opts.targetWidthM) {
    inst.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inst);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    let sc = 1;
    if (opts.targetHeightM && sz.y > 1e-4) sc = opts.targetHeightM / sz.y;
    else if (opts.targetWidthM && Math.max(sz.x, sz.z) > 1e-4) sc = opts.targetWidthM / Math.max(sz.x, sz.z);
    inst.scale.multiplyScalar(sc);
  }

  if (opts.ground !== false) {
    groundObjectToZero(inst, opts.centerXZ !== false);
  }
  configurePbrModel(inst, {
    envMapIntensity: opts.envMapIntensity,
    castShadow: opts.castShadow,
    receiveShadow: opts.receiveShadow,
  });
  return inst;
}

/**
 * Convenience mount helper: attempts to load a CC0 Poly Haven GLTF model into `slot`;
 * if the model hasn't been downloaded yet, mounts the high-detail sculpted fallback cleanly.
 */
export async function mountGltfOrSculpted(
  slot: THREE.Group,
  url: string,
  opts: GltfLoadOpts,
  fallbackBuilder: () => THREE.Object3D
): Promise<{ usedGltf: boolean; object: THREE.Object3D }> {
  const loaded = await loadPolyHavenGltf(url, opts);
  const obj = loaded ?? fallbackBuilder();
  if (!loaded && opts.ground !== false) {
    groundObjectToZero(obj, false);
  }
  slot.add(obj);
  return { usedGltf: Boolean(loaded), object: obj };
}
