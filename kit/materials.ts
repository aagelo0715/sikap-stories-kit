// KIT · MATERIALS: beveled architectural geometry & PHOTO PBR texture sets (Poly Haven CC0, 1k/2k + optional AO map).
// Rule (Cinema Realism Upgrade 1): NEVER use razor-sharp 90° BoxGeometry for custom architectural beams, frames, tables, or signs!
// Always use beveledBox() / roundedBox() + real PBR maps (map + normalMap + roughnessMap + aoMap) + IBL envMapIntensity!
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Box with smooth beveled edges (radius capped at a quarter of the smallest side). */
export const roundedBox = (w: number, h: number, d: number, r = 0.024, segs = 2) =>
  new RoundedBoxGeometry(w, h, d, segs, Math.min(r, Math.min(w, h, d) * 0.25));

/** Alias emphasizing beveled architectural pieces (beams, walls, window frames, signs, tables). */
export const beveledBox = roundedBox;

let BASE = "";
const PENDING: Promise<unknown>[] = [];
/** Folder (URL) where the maps live; call it once before building the set. */
export const texBase = (url: string) => {
  BASE = url.endsWith("/") ? url : url + "/";
};
/** Promise that resolves when every map requested so far has loaded (await it inside delayRender). */
export const texturesReady = () => Promise.all(PENDING);

export type PBRSet = {
  col: THREE.Texture;
  nor: THREE.Texture;
  rough: THREE.Texture;
  ao?: THREE.Texture;
  lum: { value: number };
};

const sets = new Map<string, PBRSet>();

const meanLum = (img: CanvasImageSource) => {
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0, 16, 16);
  const d = g.getImageData(0, 0, 16, 16).data;
  let s = 0;
  const lin = (v: number) => Math.pow(v / 255, 2.2);
  for (let i = 0; i < d.length; i += 4) s += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
  return Math.max(0.02, s / 256);
};

export const pbrSet = (name: string, res = "1k", opts: { withAo?: boolean } = {}): PBRSet => {
  const key = `${name}@${res}${opts.withAo ? "+ao" : ""}`;
  let j = sets.get(key);
  if (j) return j;
  const L = new THREE.TextureLoader();
  const lum = { value: 0.2 };
  const load = (kind: string, srgb: boolean, optional = false) => {
    if (typeof document === "undefined") {
      const dummy = new THREE.Texture();
      dummy.wrapS = dummy.wrapT = THREE.RepeatWrapping;
      return dummy;
    }
    let ok: () => void = () => {};
    PENDING.push(new Promise<void>((r) => { ok = r; }));
    const t = L.load(
      `${BASE}${name}_${kind}_${res}.jpg`,
      (tt) => {
        if (srgb) lum.value = meanLum(tt.image as CanvasImageSource);
        ok();
      },
      undefined,
      (e) => {
        if (!optional) console.error("missing texture (run scripts/polyhaven.py):", name, kind, e);
        ok();
      }
    );
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  j = {
    col: load("col", true),
    nor: load("nor", false),
    rough: load("rough", false),
    ao: opts.withAo ? load("ao", false, true) : undefined,
    lum,
  };
  sets.set(key, j);
  return j;
};

/** Helper to construct an IBL-ready MeshStandardMaterial from a Poly Haven PBRSet (envMapIntensity 0.65–1.0). */
export function makePbrMaterial(
  pbr: PBRSet,
  opts: {
    color?: string;
    roughness?: number;
    metalness?: number;
    normalScale?: number;
    envMapIntensity?: number;
    aoMapIntensity?: number;
    repeat?: [number, number];
  } = {}
): THREE.MeshStandardMaterial {
  if (opts.repeat) {
    for (const t of [pbr.col, pbr.nor, pbr.rough, pbr.ao]) {
      if (t) t.repeat.set(opts.repeat[0], opts.repeat[1]);
    }
  }
  const ns = opts.normalScale ?? 0.9;
  return new THREE.MeshStandardMaterial({
    color: opts.color ?? "#ffffff",
    map: pbr.col,
    normalMap: pbr.nor,
    normalScale: new THREE.Vector2(ns, ns),
    roughnessMap: pbr.rough,
    roughness: opts.roughness ?? 0.85,
    metalness: opts.metalness ?? 0.0,
    ...(pbr.ao ? { aoMap: pbr.ao, aoMapIntensity: opts.aoMapIntensity ?? 0.85 } : {}),
    envMapIntensity: opts.envMapIntensity ?? ((opts.metalness ?? 0) > 0.35 ? 0.98 : 0.78),
  });
}
