// KIT/ENVIRONMENT · PBR MATERIAL FACTORY & ENVIRONMENT ASSET REGISTRY
// Produces cached, GPU-friendly MeshStandardMaterial / MeshPhysicalMaterial instances
// with correct color spaces, repeat scaling, and full disposal tracking.
import * as THREE from "three";
import { TextureManager, type PBRMapSet } from "./textures";
import { getQualityProfile, type QualityProfile } from "./profiles";

function cloneWithRepeat<T extends THREE.Texture>(tex: T, rx: number, ry: number): T {
  if (rx === 1 && ry === 1) return tex;
  const c = tex.clone() as T;
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  c.needsUpdate = true;
  return c;
}

class PBRMaterialFactoryImpl {
  private matCache = new Map<string, THREE.Material>();
  private ownedClones: THREE.Texture[] = [];
  private profile: QualityProfile = getQualityProfile("production");

  setProfile(profile: QualityProfile) {
    this.profile = profile;
  }

  getProfile(): QualityProfile {
    return this.profile;
  }

  getRegistryStats() {
    return {
      materials: this.matCache.size,
      clonedRepeats: this.ownedClones.length,
      textures: TextureManager.getStats(),
    };
  }

  private wrapMaps(key: string, maps: PBRMapSet, rx: number, ry: number, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
    const hit = this.matCache.get(key) as THREE.MeshStandardMaterial | undefined;
    if (hit) return hit;

    const usePBR = this.profile.enablePBRMaps;
    const map = cloneWithRepeat(maps.map, rx, ry);
    const normalMap = usePBR ? cloneWithRepeat(maps.normalMap, rx, ry) : null;
    const roughnessMap = usePBR ? cloneWithRepeat(maps.roughnessMap, rx, ry) : null;
    const metalnessMap = usePBR && maps.metalnessMap ? cloneWithRepeat(maps.metalnessMap, rx, ry) : null;

    if (rx !== 1 || ry !== 1) {
      this.ownedClones.push(map);
      if (normalMap) this.ownedClones.push(normalMap);
      if (roughnessMap) this.ownedClones.push(roughnessMap);
      if (metalnessMap) this.ownedClones.push(metalnessMap);
    }

    const mat = new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(maps.normalScale, maps.normalScale),
      roughnessMap,
      roughness: 1.0, // modulated directly by roughnessMap!
      metalnessMap,
      metalness: metalnessMap ? 1.0 : (extra.metalness ?? 0.0),
      envMapIntensity: extra.envMapIntensity ?? this.profile.envIntensityScale,
      ...extra,
    });
    mat.userData.envPBR = true;
    this.matCache.set(key, mat);
    return mat;
  }

  wood(opts: {
    base: string;
    grainColor?: string;
    planks?: number;
    rough?: number;
    wear?: number;
    repeat?: [number, number];
    seed?: number;
  }): THREE.MeshStandardMaterial {
    const [rx, ry] = opts.repeat ?? [1, 1];
    const sz = this.profile.textureSize;
    const wear = this.profile.enableWeathering ? (opts.wear ?? 0.35) : 0.1;
    const key = `m_wood_${opts.base}_${opts.grainColor ?? ""}_${opts.planks ?? 5}_${opts.rough ?? 0.62}_${wear}_${rx}_${ry}_${opts.seed ?? 17}_${sz}`;
    const maps = TextureManager.woodPBR({
      base: opts.base,
      grainColor: opts.grainColor,
      planks: opts.planks,
      roughBase: opts.rough,
      wear,
      seed: opts.seed,
      size: sz,
    });
    return this.wrapMaps(key, maps, rx, ry);
  }

  concrete(opts: {
    base: string;
    stainColor?: string;
    joints?: number;
    rough?: number;
    wear?: number;
    repeat?: [number, number];
    seed?: number;
  }): THREE.MeshStandardMaterial {
    const [rx, ry] = opts.repeat ?? [1, 1];
    const sz = this.profile.textureSize;
    const wear = this.profile.enableWeathering ? (opts.wear ?? 0.45) : 0.12;
    const key = `m_conc_${opts.base}_${opts.stainColor ?? ""}_${opts.joints ?? 2}_${opts.rough ?? 0.86}_${wear}_${rx}_${ry}_${opts.seed ?? 33}_${sz}`;
    const maps = TextureManager.concretePBR({
      base: opts.base,
      stainColor: opts.stainColor,
      joints: opts.joints,
      roughBase: opts.rough,
      wear,
      seed: opts.seed,
      size: sz,
    });
    return this.wrapMaps(key, maps, rx, ry);
  }

  plasterWall(opts: {
    base: string;
    lowerTint?: string;
    rough?: number;
    wear?: number;
    repeat?: [number, number];
    seed?: number;
  }): THREE.MeshStandardMaterial {
    const [rx, ry] = opts.repeat ?? [1, 1];
    const sz = this.profile.textureSize;
    const wear = this.profile.enableWeathering ? (opts.wear ?? 0.32) : 0.1;
    const key = `m_plaster_${opts.base}_${opts.lowerTint ?? ""}_${opts.rough ?? 0.84}_${wear}_${rx}_${ry}_${opts.seed ?? 41}_${sz}`;
    const maps = TextureManager.plasterWallPBR({
      base: opts.base,
      lowerTint: opts.lowerTint,
      roughBase: opts.rough,
      wear,
      seed: opts.seed,
      size: sz,
    });
    return this.wrapMaps(key, maps, rx, ry);
  }

  ceramicTile(opts: {
    colorA: string;
    colorB?: string;
    groutColor?: string;
    tiles?: number;
    diamondAccent?: string;
    roughTile?: number;
    repeat?: [number, number];
    seed?: number;
  }): THREE.MeshStandardMaterial {
    const [rx, ry] = opts.repeat ?? [4, 4];
    const sz = this.profile.textureSize;
    const key = `m_tile_${opts.colorA}_${opts.colorB ?? ""}_${opts.groutColor ?? ""}_${opts.tiles ?? 4}_${opts.diamondAccent ?? ""}_${opts.roughTile ?? 0.36}_${rx}_${ry}_${opts.seed ?? 55}_${sz}`;
    const maps = TextureManager.ceramicTilePBR({
      colorA: opts.colorA,
      colorB: opts.colorB,
      groutColor: opts.groutColor,
      tiles: opts.tiles,
      diamondAccent: opts.diamondAccent,
      roughTile: opts.roughTile,
      seed: opts.seed,
      size: sz,
    });
    return this.wrapMaps(key, maps, rx, ry);
  }

  corrugatedMetal(opts: {
    base: string;
    rustColor?: string;
    ribs?: number;
    rustAmount?: number;
    repeat?: [number, number];
    seed?: number;
  }): THREE.MeshStandardMaterial {
    const [rx, ry] = opts.repeat ?? [4, 2];
    const sz = this.profile.textureSize;
    const rust = this.profile.enableWeathering ? (opts.rustAmount ?? 0.32) : 0.12;
    const key = `m_yero_${opts.base}_${opts.rustColor ?? ""}_${opts.ribs ?? 16}_${rust}_${rx}_${ry}_${opts.seed ?? 71}_${sz}`;
    const maps = TextureManager.corrugatedMetalPBR({
      base: opts.base,
      rustColor: opts.rustColor,
      ribs: opts.ribs,
      rustAmount: rust,
      seed: opts.seed,
      size: sz,
    });
    return this.wrapMaps(key, maps, rx, ry, { envMapIntensity: this.profile.envIntensityScale * 1.15 });
  }

  fabric(opts: {
    base: string;
    weaveScale?: number;
    rough?: number;
    repeat?: [number, number];
    side?: THREE.Side;
    seed?: number;
  }): THREE.MeshStandardMaterial {
    const [rx, ry] = opts.repeat ?? [2, 2];
    const sz = Math.min(256, this.profile.textureSize);
    const key = `m_fab_${opts.base}_${opts.weaveScale ?? 40}_${opts.rough ?? 0.86}_${rx}_${ry}_${opts.side ?? THREE.FrontSide}_${opts.seed ?? 89}_${sz}`;
    const maps = TextureManager.fabricPBR({
      base: opts.base,
      weaveScale: opts.weaveScale,
      roughBase: opts.rough,
      seed: opts.seed,
      size: sz,
    });
    return this.wrapMaps(key, maps, rx, ry, { side: opts.side ?? THREE.FrontSide });
  }

  paintedMetal(opts: {
    base: string;
    rough?: number;
    metal?: number;
    wear?: number;
    repeat?: [number, number];
    seed?: number;
  }): THREE.MeshStandardMaterial {
    const [rx, ry] = opts.repeat ?? [1, 1];
    const sz = Math.min(256, this.profile.textureSize);
    const wear = this.profile.enableWeathering ? (opts.wear ?? 0.25) : 0.08;
    const key = `m_pmetal_${opts.base}_${opts.rough ?? 0.42}_${opts.metal ?? 0.52}_${wear}_${rx}_${ry}_${opts.seed ?? 103}_${sz}`;
    const maps = TextureManager.paintedMetalPBR({
      base: opts.base,
      roughBase: opts.rough,
      metalBase: opts.metal,
      wear,
      seed: opts.seed,
      size: sz,
    });
    return this.wrapMaps(key, maps, rx, ry, { envMapIntensity: this.profile.envIntensityScale * 1.15 });
  }

  /** Glossy painted vehicle body (GPU-efficient MeshStandardMaterial in preview/production, MeshPhysicalMaterial clearcoat in cinematic!) */
  vehiclePaint(opts: { base: string; clearcoat?: number; rough?: number; metal?: number; seed?: number }): THREE.MeshStandardMaterial {
    const usePhysical = this.profile.name === "cinematic";
    const key = `m_veh_${usePhysical ? "phys" : "std"}_${opts.base}_${opts.clearcoat ?? 0.75}_${opts.rough ?? 0.30}_${opts.metal ?? 0.32}_${opts.seed ?? 121}`;
    const hit = this.matCache.get(key) as THREE.MeshStandardMaterial | undefined;
    if (hit) return hit;
    const maps = TextureManager.paintedMetalPBR({
      base: opts.base,
      roughBase: opts.rough ?? 0.30,
      metalBase: opts.metal ?? 0.32,
      wear: this.profile.enableWeathering ? 0.18 : 0.05,
      seed: opts.seed ?? 121,
      size: Math.min(256, this.profile.textureSize),
    });
    const baseParams: THREE.MeshStandardMaterialParameters = {
      map: maps.map,
      normalMap: this.profile.enablePBRMaps ? maps.normalMap : null,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: this.profile.enablePBRMaps ? maps.roughnessMap : null,
      roughness: 1.0,
      metalness: opts.metal ?? 0.32,
      envMapIntensity: this.profile.envIntensityScale * 1.35,
    };
    const mat = usePhysical
      ? new THREE.MeshPhysicalMaterial({ ...baseParams, clearcoat: opts.clearcoat ?? 0.75, clearcoatRoughness: 0.22 })
      : new THREE.MeshStandardMaterial(baseParams);
    mat.userData.envPBR = true;
    this.matCache.set(key, mat);
    return mat;
  }

  /** Architectural / vehicle glass (GPU-efficient reflective glass with crisp sky specular highlights) */
  architecturalGlass(opts: { color?: string; opacity?: number; rough?: number } = {}): THREE.MeshStandardMaterial {
    const usePhysical = this.profile.name === "cinematic";
    const key = `m_glass_${usePhysical ? "phys" : "std"}_${opts.color ?? "#8CC2E8"}_${opts.opacity ?? 0.34}_${opts.rough ?? 0.12}`;
    const hit = this.matCache.get(key) as THREE.MeshStandardMaterial | undefined;
    if (hit) return hit;
    const baseParams: THREE.MeshStandardMaterialParameters = {
      color: new THREE.Color(opts.color ?? "#8CC2E8"),
      transparent: (opts.opacity ?? 0.34) < 0.99,
      opacity: opts.opacity ?? 0.34,
      roughness: opts.rough ?? 0.12,
      metalness: 0.18,
      envMapIntensity: this.profile.envIntensityScale * 1.4,
    };
    const mat = usePhysical
      ? new THREE.MeshPhysicalMaterial({ ...baseParams, reflectivity: 0.9, clearcoat: 1.0, clearcoatRoughness: 0.08 })
      : new THREE.MeshStandardMaterial(baseParams);
    mat.userData.envPBR = true;
    this.matCache.set(key, mat);
    return mat;
  }

  disposeAll() {
    for (const m of this.matCache.values()) m.dispose();
    this.matCache.clear();
    for (const t of this.ownedClones) t.dispose();
    this.ownedClones = [];
    TextureManager.disposeAll();
  }
}

export const PBRMaterialFactory = new PBRMaterialFactoryImpl();
