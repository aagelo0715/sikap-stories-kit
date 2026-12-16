// KIT/ENVIRONMENT · TEXTURE MANAGER & SURFACE WEATHERING SYSTEM
// Deterministic, GPU-efficient multi-channel PBR procedural textures (albedo sRGB, normal Linear, roughness Linear, metalness Linear)
// with believable usage/moisture/age weathering patterns — zero uniform random noise, zero per-frame allocations.
import * as THREE from "three";

export interface PBRMapSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  metalnessMap?: THREE.DataTexture;
  normalScale: number;
}

/** Deterministic PRNG (Mulberry32) so Remotion out-of-order frame renders are 100% bit-identical */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth tileable 2D value noise in [0, 1] with exact wrap period `per` */
function hash2(ix: number, iy: number, per: number, seed: number): number {
  const x = ((ix % per) + per) % per;
  const y = ((iy % per) + per) % per;
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function tileNoise2D(u: number, v: number, per: number, seed: number): number {
  const fx = u * per;
  const fy = v * per;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = hash2(x0, y0, per, seed);
  const b = hash2(x0 + 1, y0, per, seed);
  const c = hash2(x0, y0 + 1, per, seed);
  const d = hash2(x0 + 1, y0 + 1, per, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

export function tileFbm2D(u: number, v: number, basePer: number, octaves: number, seed: number): number {
  let sum = 0, amp = 0.5, norm = 0, per = basePer;
  for (let o = 0; o < octaves; o++) {
    sum += tileNoise2D(u, v, per, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    per *= 2;
  }
  return sum / norm;
}

/** Convert a scalar height field [0..1] into a crisp tileable OpenGL tangent-space Normal DataTexture (Linear / NoColorSpace) */
export function heightFieldToNormalMap(height: Float32Array, w: number, h: number, strength = 2.0, repeat = true): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  const at = (x: number, y: number) => {
    const xx = repeat ? ((x % w) + w) % w : Math.min(w - 1, Math.max(0, x));
    const yy = repeat ? ((y % h) + h) % h : Math.min(h - 1, Math.max(0, y));
    return height[yy * w + xx];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Sobel gradient
      const tl = at(x - 1, y - 1), tc = at(x, y - 1), tr = at(x + 1, y - 1);
      const ml = at(x - 1, y), mr = at(x + 1, y);
      const bl = at(x - 1, y + 1), bc = at(x, y + 1), br = at(x + 1, y + 1);
      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
      let nx = -dx, ny = -dy, nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const idx = (y * w + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Convert a scalar channel [0..1] (roughness or metalness) into a Linear RGBA DataTexture */
export function scalarFieldToLinearTex(field: Float32Array, w: number, h: number, repeat = true): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = Math.min(255, Math.max(0, Math.round(field[i] * 255)));
    const p = i * 4;
    data[p] = v;
    data[p + 1] = v;
    data[p + 2] = v;
    data[p + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function rgbToCanvasTex(rgba: Uint8ClampedArray, w: number, h: number, repeat = true, anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const img = g.createImageData(w, h);
  img.data.set(rgba);
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/** Shared GPU-cached TextureManager + SurfaceWeatheringSystem */
class TextureManagerImpl {
  private pbrCache = new Map<string, PBRMapSet>();
  private loadedTexCache = new Map<string, THREE.Texture>();
  private stats = { hits: 0, misses: 0 };

  getStats() {
    return { ...this.stats, cachedSets: this.pbrCache.size, loadedExternal: this.loadedTexCache.size };
  }

  /** Load an external image texture once with proper color space & caching */
  loadCachedTexture(url: string, opts: { colorSpace?: THREE.ColorSpace; repeat?: [number, number]; anisotropy?: number } = {}): THREE.Texture {
    const key = `${url}|${opts.colorSpace ?? THREE.SRGBColorSpace}|${opts.repeat?.join(",") ?? "1,1"}`;
    const hit = this.loadedTexCache.get(key);
    if (hit) {
      this.stats.hits++;
      return hit;
    }
    this.stats.misses++;
    const loader = new THREE.TextureLoader();
    const tex = loader.load(url);
    tex.colorSpace = opts.colorSpace ?? THREE.SRGBColorSpace;
    tex.anisotropy = opts.anisotropy ?? 8;
    if (opts.repeat) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(opts.repeat[0], opts.repeat[1]);
    }
    this.loadedTexCache.set(key, tex);
    return tex;
  }

  private getOrCreate(key: string, build: () => PBRMapSet): PBRMapSet {
    const hit = this.pbrCache.get(key);
    if (hit) {
      this.stats.hits++;
      return hit;
    }
    this.stats.misses++;
    const built = build();
    this.pbrCache.set(key, built);
    return built;
  }

  /** Natural weathered wood (grain fibers, plank seams, worn varnish sheen, scratches) */
  woodPBR(opts: {
    base: string;
    grainColor?: string;
    planks?: number;
    roughBase?: number;
    wear?: number;
    seed?: number;
    size?: number;
  }): PBRMapSet {
    const sz = opts.size ?? 512;
    const seed = opts.seed ?? 17;
    const planks = opts.planks ?? 5;
    const roughBase = opts.roughBase ?? 0.62;
    const wear = opts.wear ?? 0.35;
    const key = `wood_${opts.base}_${opts.grainColor ?? ""}_${planks}_${roughBase}_${wear}_${seed}_${sz}`;
    return this.getOrCreate(key, () => {
      const [br, bg, bb] = hexToRgb(opts.base);
      const [gr, gg, gb] = opts.grainColor ? hexToRgb(opts.grainColor) : [br * 0.66, bg * 0.62, bb * 0.58];
      const rgba = new Uint8ClampedArray(sz * sz * 4);
      const hField = new Float32Array(sz * sz);
      const rField = new Float32Array(sz * sz);

      // Per-plank deterministic tint & offset
      const rand = mulberry32(seed * 31 + 7);
      const plankTint = Array.from({ length: planks }, () => 0.88 + rand() * 0.24);
      const plankOff = Array.from({ length: planks }, () => rand());

      for (let y = 0; y < sz; y++) {
        const v = y / sz;
        for (let x = 0; x < sz; x++) {
          const u = x / sz;
          const pIdx = Math.min(planks - 1, Math.floor(v * planks));
          const pv = (v * planks) - pIdx;
          const pu = (u + plankOff[pIdx]) % 1;

          // Long directional grain + subtle wood ring waviness
          const warp = tileFbm2D(pu, pv * 0.35, 4, 3, seed + pIdx * 13) * 0.14;
          const rings = Math.sin((pv * 9.0 + warp * 14.0) * Math.PI * 2) * 0.5 + 0.5;
          const fineFiber = tileFbm2D(pu * 1.0, pv * 6.0, 8, 3, seed + 101);
          const grain = clamp01(rings * 0.55 + fineFiber * 0.45);

          // Plank seam groove + subtle beveled edge catch
          const edgeDist = Math.min(pv, 1 - pv);
          const seam = edgeDist < 0.025 ? 1 - edgeDist / 0.025 : 0;
          const edgeChip = edgeDist < 0.065 ? (1 - edgeDist / 0.065) * wear * tileNoise2D(u, v, 24, seed + 59) : 0;

          // Center-of-plank varnish wear (smooth/polished in traffic zone, rougher near edges/scratches)
          const scratch = tileNoise2D(u * 0.5, v * 3.0, 16, seed + 211) > 0.86 ? wear * 0.35 : 0;
          const stain = (tileFbm2D(u, v, 3, 2, seed + 307) - 0.5) * 0.16 * wear;

          const tone = plankTint[pIdx] * (1 - seam * 0.42 + edgeChip * 0.12 - stain);
          const cr = clamp01((br + (gr - br) * grain * 0.52) * tone + scratch * 0.06);
          const cg = clamp01((bg + (gg - bg) * grain * 0.52) * tone + scratch * 0.05);
          const cb = clamp01((bb + (gb - bb) * grain * 0.52) * tone + scratch * 0.04);

          const idx = y * sz + x;
          const p = idx * 4;
          rgba[p] = Math.round(Math.pow(cr, 1 / 2.2) * 255);
          rgba[p + 1] = Math.round(Math.pow(cg, 1 / 2.2) * 255);
          rgba[p + 2] = Math.round(Math.pow(cb, 1 / 2.2) * 255);
          rgba[p + 3] = 255;

          hField[idx] = clamp01(0.55 + (1 - grain) * 0.22 - seam * 0.45 - scratch * 0.25);
          rField[idx] = clamp01(roughBase + grain * 0.14 + seam * 0.25 + scratch * 0.22 - (1 - wear) * 0.08);
        }
      }
      return {
        map: rgbToCanvasTex(rgba, sz, sz, true),
        normalMap: heightFieldToNormalMap(hField, sz, sz, 2.2, true),
        roughnessMap: scalarFieldToLinearTex(rField, sz, sz, true),
        normalScale: 0.75,
      };
    });
  }

  /** Weathered tropical concrete (expansion joints, trowel mottling, moisture patina, aggregate pores) */
  concretePBR(opts: {
    base: string;
    stainColor?: string;
    joints?: number;
    roughBase?: number;
    wear?: number;
    seed?: number;
    size?: number;
  }): PBRMapSet {
    const sz = opts.size ?? 512;
    const seed = opts.seed ?? 33;
    const joints = opts.joints ?? 2;
    const roughBase = opts.roughBase ?? 0.86;
    const wear = opts.wear ?? 0.45;
    const key = `conc_${opts.base}_${opts.stainColor ?? ""}_${joints}_${roughBase}_${wear}_${seed}_${sz}`;
    return this.getOrCreate(key, () => {
      const [br, bg, bb] = hexToRgb(opts.base);
      const [sr, sg, sb] = opts.stainColor ? hexToRgb(opts.stainColor) : [br * 0.72, bg * 0.74, bb * 0.76];
      const rgba = new Uint8ClampedArray(sz * sz * 4);
      const hField = new Float32Array(sz * sz);
      const rField = new Float32Array(sz * sz);

      for (let y = 0; y < sz; y++) {
        const v = y / sz;
        for (let x = 0; x < sz; x++) {
          const u = x / sz;
          const mottle = tileFbm2D(u, v, 4, 4, seed);
          const damp = Math.max(0, tileFbm2D(u, v, 2, 3, seed + 53) - 0.52) * 2.1 * wear;
          const pores = tileNoise2D(u, v, 32, seed + 91);
          const grit = tileFbm2D(u, v, 16, 2, seed + 149);

          let joint = 0;
          if (joints > 0) {
            const ju = (u * joints) % 1;
            const jv = (v * joints) % 1;
            const d = Math.min(ju, 1 - ju, jv, 1 - jv);
            if (d < 0.012) joint = 1 - d / 0.012;
          }

          const pit = pores < 0.08 ? (0.08 - pores) * 6.0 : 0;
          const dark = 1 - joint * 0.42 - pit * 0.16;
          const mixStain = clamp01(damp * 0.7 + (mottle - 0.5) * 0.35);

          const cr = clamp01((br + (sr - br) * mixStain + (grit - 0.5) * 0.04) * dark);
          const cg = clamp01((bg + (sg - bg) * mixStain + (grit - 0.5) * 0.04) * dark);
          const cb = clamp01((bb + (sb - bb) * mixStain + (grit - 0.5) * 0.04) * dark);

          const idx = y * sz + x;
          const p = idx * 4;
          rgba[p] = Math.round(Math.pow(cr, 1 / 2.2) * 255);
          rgba[p + 1] = Math.round(Math.pow(cg, 1 / 2.2) * 255);
          rgba[p + 2] = Math.round(Math.pow(cb, 1 / 2.2) * 255);
          rgba[p + 3] = 255;

          hField[idx] = clamp01(0.6 + (grit - 0.5) * 0.25 - joint * 0.48 - pit * 0.28);
          // Damp stains read slightly glossier than dry powdery concrete
          rField[idx] = clamp01(roughBase + (grit - 0.5) * 0.12 + joint * 0.1 - damp * 0.22);
        }
      }
      return {
        map: rgbToCanvasTex(rgba, sz, sz, true),
        normalMap: heightFieldToNormalMap(hField, sz, sz, 2.4, true),
        roughnessMap: scalarFieldToLinearTex(rField, sz, sz, true),
        normalScale: 0.72,
      };
    });
  }

  /** Weathered painted tropical plaster / concrete wall (vertical moisture gradient, subtle roller texture, age variation) */
  plasterWallPBR(opts: {
    base: string;
    lowerTint?: string;
    roughBase?: number;
    wear?: number;
    seed?: number;
    size?: number;
  }): PBRMapSet {
    const sz = opts.size ?? 512;
    const seed = opts.seed ?? 41;
    const roughBase = opts.roughBase ?? 0.84;
    const wear = opts.wear ?? 0.32;
    const key = `plaster_${opts.base}_${opts.lowerTint ?? ""}_${roughBase}_${wear}_${seed}_${sz}`;
    return this.getOrCreate(key, () => {
      const [br, bg, bb] = hexToRgb(opts.base);
      const [lr, lg, lb] = opts.lowerTint ? hexToRgb(opts.lowerTint) : [br * 0.82, bg * 0.84, bb * 0.83];
      const rgba = new Uint8ClampedArray(sz * sz * 4);
      const hField = new Float32Array(sz * sz);
      const rField = new Float32Array(sz * sz);

      for (let y = 0; y < sz; y++) {
        const v = y / sz;
        for (let x = 0; x < sz; x++) {
          const u = x / sz;
          const trowel = tileFbm2D(u, v, 5, 3, seed);
          const fine = tileFbm2D(u, v, 24, 2, seed + 77);
          const streak = tileFbm2D(u * 2.0, v * 0.5, 4, 3, seed + 131);
          // Subtle bottom-edge humidity patina + uneven paint fade
          const fade = clamp01((trowel - 0.45) * 0.55 * wear + (streak - 0.5) * 0.25 * wear);

          const cr = clamp01(br + (lr - br) * fade + (fine - 0.5) * 0.025);
          const cg = clamp01(bg + (lg - bg) * fade + (fine - 0.5) * 0.025);
          const cb = clamp01(bb + (lb - bb) * fade + (fine - 0.5) * 0.025);

          const idx = y * sz + x;
          const p = idx * 4;
          rgba[p] = Math.round(Math.pow(cr, 1 / 2.2) * 255);
          rgba[p + 1] = Math.round(Math.pow(cg, 1 / 2.2) * 255);
          rgba[p + 2] = Math.round(Math.pow(cb, 1 / 2.2) * 255);
          rgba[p + 3] = 255;

          hField[idx] = clamp01(0.5 + (trowel - 0.5) * 0.26 + (fine - 0.5) * 0.18);
          rField[idx] = clamp01(roughBase + (trowel - 0.5) * 0.14 + (fine - 0.5) * 0.06);
        }
      }
      return {
        map: rgbToCanvasTex(rgba, sz, sz, true),
        normalMap: heightFieldToNormalMap(hField, sz, sz, 1.4, true),
        roughnessMap: scalarFieldToLinearTex(rField, sz, sz, true),
        normalScale: 0.48,
      };
    });
  }

  /** Ceramic / linoleum tiles with recessed grout normals, semi-gloss sheen, and natural foot-traffic scuffing */
  ceramicTilePBR(opts: {
    colorA: string;
    colorB?: string;
    groutColor?: string;
    tiles?: number;
    diamondAccent?: string;
    roughTile?: number;
    seed?: number;
    size?: number;
  }): PBRMapSet {
    const sz = opts.size ?? 512;
    const seed = opts.seed ?? 55;
    const tiles = opts.tiles ?? 4;
    const roughTile = opts.roughTile ?? 0.36;
    const key = `tile_${opts.colorA}_${opts.colorB ?? ""}_${opts.groutColor ?? ""}_${tiles}_${opts.diamondAccent ?? ""}_${roughTile}_${seed}_${sz}`;
    return this.getOrCreate(key, () => {
      const [ar, ag, ab] = hexToRgb(opts.colorA);
      const [br, bg, bb] = opts.colorB ? hexToRgb(opts.colorB) : [ar * 0.94, ag * 0.95, ab * 0.94];
      const [gr, gg, gb] = hexToRgb(opts.groutColor ?? "#556066");
      const [dr, dg, db] = opts.diamondAccent ? hexToRgb(opts.diamondAccent) : [ar * 0.78, ag * 0.80, ab * 0.82];
      const rgba = new Uint8ClampedArray(sz * sz * 4);
      const hField = new Float32Array(sz * sz);
      const rField = new Float32Array(sz * sz);

      for (let y = 0; y < sz; y++) {
        const v = y / sz;
        for (let x = 0; x < sz; x++) {
          const u = x / sz;
          const tx = Math.floor(u * tiles), ty = Math.floor(v * tiles);
          const fu = (u * tiles) - tx, fv = (v * tiles) - ty;
          const even = (tx + ty) % 2 === 0;
          const tileVar = 0.96 + ((tx * 7 + ty * 13 + seed) % 5) * 0.018;

          const edge = Math.min(fu, 1 - fu, fv, 1 - fv);
          const grout = edge < 0.028 ? 1 - edge / 0.028 : 0;
          const bevel = edge < 0.065 ? (edge - 0.028) / 0.037 : 1;

          let cr = (even ? ar : br) * tileVar;
          let cg = (even ? ag : bg) * tileVar;
          let cb = (even ? ab : bb) * tileVar;

          if (opts.diamondAccent) {
            const manh = Math.abs(fu - 0.5) + Math.abs(fv - 0.5);
            if (manh < 0.34) {
              const f = even ? 0.88 : 0.74;
              cr = dr * f; cg = dg * f; cb = db * f;
            }
          }

          // Subtle foot scuffing & ceramic micro-mottle
          const scuff = tileFbm2D(u, v, 6, 3, seed + 19);
          const fine = tileNoise2D(u, v, 32, seed + 43);
          const m = 0.94 + scuff * 0.10;
          cr = clamp01((cr * m) * (1 - grout) + gr * grout);
          cg = clamp01((cg * m) * (1 - grout) + gg * grout);
          cb = clamp01((cb * m) * (1 - grout) + gb * grout);

          const idx = y * sz + x;
          const p = idx * 4;
          rgba[p] = Math.round(Math.pow(cr, 1 / 2.2) * 255);
          rgba[p + 1] = Math.round(Math.pow(cg, 1 / 2.2) * 255);
          rgba[p + 2] = Math.round(Math.pow(cb, 1 / 2.2) * 255);
          rgba[p + 3] = 255;

          hField[idx] = clamp01(grout > 0 ? 0.15 * (1 - grout) : 0.65 + clamp01(bevel) * 0.25 + (fine - 0.5) * 0.03);
          rField[idx] = clamp01(grout > 0.2 ? 0.92 : roughTile + (scuff - 0.5) * 0.22);
        }
      }
      return {
        map: rgbToCanvasTex(rgba, sz, sz, true),
        normalMap: heightFieldToNormalMap(hField, sz, sz, 2.6, true),
        roughnessMap: scalarFieldToLinearTex(rField, sz, sz, true),
        normalScale: 0.68,
      };
    });
  }

  /** Corrugated galvanized iron (yero) with sinusoidal steel ribs, sheet seam, and realistic oxidized rust patches */
  corrugatedMetalPBR(opts: {
    base: string;
    rustColor?: string;
    ribs?: number;
    rustAmount?: number;
    seed?: number;
    size?: number;
  }): PBRMapSet {
    const sz = opts.size ?? 512;
    const seed = opts.seed ?? 71;
    const ribs = opts.ribs ?? 16;
    const rustAmount = opts.rustAmount ?? 0.32;
    const key = `yero_${opts.base}_${opts.rustColor ?? ""}_${ribs}_${rustAmount}_${seed}_${sz}`;
    return this.getOrCreate(key, () => {
      const [br, bg, bb] = hexToRgb(opts.base);
      const [rr, rg, rb] = hexToRgb(opts.rustColor ?? "#7D492C");
      const rgba = new Uint8ClampedArray(sz * sz * 4);
      const hField = new Float32Array(sz * sz);
      const rField = new Float32Array(sz * sz);
      const mField = new Float32Array(sz * sz);

      for (let y = 0; y < sz; y++) {
        const v = y / sz;
        for (let x = 0; x < sz; x++) {
          const u = x / sz;
          const wave = Math.sin(u * ribs * Math.PI * 2) * 0.5 + 0.5;
          // Horizontal sheet overlap seam at v=0.50
          const seamDist = Math.abs(v - 0.50);
          const seamShadow = seamDist < 0.014 ? 1 - seamDist / 0.014 : 0;

          // Galvanized zinc spangle + realistic drip-line rust concentrated below seam & lower splash zone
          const spangle = tileFbm2D(u, v, 14, 3, seed);
          const dripNoise = tileFbm2D(u * 2.5, v * 0.7, 6, 3, seed + 83);
          const nearSeam = v > 0.49 && v < 0.68 ? Math.exp(-(v - 0.49) * 14) : 0;
          const nearBottom = v > 0.80 ? (v - 0.80) / 0.20 : 0;
          const rustMask = clamp01(((nearSeam * 0.85 + nearBottom * 0.75 + 0.22) * dripNoise - (0.58 - rustAmount * 0.45)) * 3.8);

          const shade = (0.76 + wave * 0.32) * (0.90 + spangle * 0.20) * (1 - seamShadow * 0.48);
          const cr = clamp01((br * shade) * (1 - rustMask) + rr * (0.75 + dripNoise * 0.4) * rustMask);
          const cg = clamp01((bg * shade) * (1 - rustMask) + rg * (0.75 + dripNoise * 0.4) * rustMask);
          const cb = clamp01((bb * shade) * (1 - rustMask) + rb * (0.75 + dripNoise * 0.4) * rustMask);

          const idx = y * sz + x;
          const p = idx * 4;
          rgba[p] = Math.round(Math.pow(cr, 1 / 2.2) * 255);
          rgba[p + 1] = Math.round(Math.pow(cg, 1 / 2.2) * 255);
          rgba[p + 2] = Math.round(Math.pow(cb, 1 / 2.2) * 255);
          rgba[p + 3] = 255;

          hField[idx] = clamp01(wave * 0.82 - seamShadow * 0.35 + (spangle - 0.5) * 0.06 + rustMask * 0.08);
          rField[idx] = clamp01((0.36 + (1 - spangle) * 0.16) * (1 - rustMask) + 0.90 * rustMask);
          mField[idx] = clamp01(0.68 * (1 - rustMask) + 0.06 * rustMask);
        }
      }
      return {
        map: rgbToCanvasTex(rgba, sz, sz, true),
        normalMap: heightFieldToNormalMap(hField, sz, sz, 3.2, true),
        roughnessMap: scalarFieldToLinearTex(rField, sz, sz, true),
        metalnessMap: scalarFieldToLinearTex(mField, sz, sz, true),
        normalScale: 1.05,
      };
    });
  }

  /** Woven cloth / carpet / tarp PBR with directional warp-weft micro-normal and subtle fabric fold wear */
  fabricPBR(opts: {
    base: string;
    weaveScale?: number;
    roughBase?: number;
    seed?: number;
    size?: number;
  }): PBRMapSet {
    const sz = opts.size ?? 256;
    const seed = opts.seed ?? 89;
    const weave = opts.weaveScale ?? 40;
    const roughBase = opts.roughBase ?? 0.86;
    const key = `fab_${opts.base}_${weave}_${roughBase}_${seed}_${sz}`;
    return this.getOrCreate(key, () => {
      const [br, bg, bb] = hexToRgb(opts.base);
      const rgba = new Uint8ClampedArray(sz * sz * 4);
      const hField = new Float32Array(sz * sz);
      const rField = new Float32Array(sz * sz);

      for (let y = 0; y < sz; y++) {
        const v = y / sz;
        for (let x = 0; x < sz; x++) {
          const u = x / sz;
          const wx = Math.sin(u * weave * Math.PI * 2) * 0.5 + 0.5;
          const wy = Math.sin(v * weave * Math.PI * 2) * 0.5 + 0.5;
          const thread = (wx + wy) * 0.5;
          const crease = tileFbm2D(u, v, 3, 3, seed);
          const shade = 0.88 + thread * 0.14 + (crease - 0.5) * 0.14;

          const idx = y * sz + x;
          const p = idx * 4;
          rgba[p] = Math.round(Math.pow(clamp01(br * shade), 1 / 2.2) * 255);
          rgba[p + 1] = Math.round(Math.pow(clamp01(bg * shade), 1 / 2.2) * 255);
          rgba[p + 2] = Math.round(Math.pow(clamp01(bb * shade), 1 / 2.2) * 255);
          rgba[p + 3] = 255;

          hField[idx] = clamp01(0.4 + thread * 0.38 + (crease - 0.5) * 0.22);
          rField[idx] = clamp01(roughBase + (1 - thread) * 0.08 + (crease - 0.5) * 0.08);
        }
      }
      return {
        map: rgbToCanvasTex(rgba, sz, sz, true),
        normalMap: heightFieldToNormalMap(hField, sz, sz, 1.8, true),
        roughnessMap: scalarFieldToLinearTex(rField, sz, sz, true),
        normalScale: 0.60,
      };
    });
  }

  /** Painted or weathered steel / iron with subtle brushed micro-grain and edge wear */
  paintedMetalPBR(opts: {
    base: string;
    roughBase?: number;
    metalBase?: number;
    wear?: number;
    seed?: number;
    size?: number;
  }): PBRMapSet {
    const sz = opts.size ?? 256;
    const seed = opts.seed ?? 103;
    const roughBase = opts.roughBase ?? 0.42;
    const metalBase = opts.metalBase ?? 0.52;
    const wear = opts.wear ?? 0.25;
    const key = `pmetal_${opts.base}_${roughBase}_${metalBase}_${wear}_${seed}_${sz}`;
    return this.getOrCreate(key, () => {
      const [br, bg, bb] = hexToRgb(opts.base);
      const rgba = new Uint8ClampedArray(sz * sz * 4);
      const hField = new Float32Array(sz * sz);
      const rField = new Float32Array(sz * sz);
      const mField = new Float32Array(sz * sz);

      for (let y = 0; y < sz; y++) {
        const v = y / sz;
        for (let x = 0; x < sz; x++) {
          const u = x / sz;
          const brush = tileFbm2D(u * 3.0, v * 0.6, 8, 3, seed);
          const patina = tileFbm2D(u, v, 4, 3, seed + 61);
          const scuff = Math.max(0, patina - 0.68) * 3.0 * wear;
          const shade = 0.90 + brush * 0.14 - scuff * 0.16;

          const idx = y * sz + x;
          const p = idx * 4;
          rgba[p] = Math.round(Math.pow(clamp01(br * shade), 1 / 2.2) * 255);
          rgba[p + 1] = Math.round(Math.pow(clamp01(bg * shade), 1 / 2.2) * 255);
          rgba[p + 2] = Math.round(Math.pow(clamp01(bb * shade), 1 / 2.2) * 255);
          rgba[p + 3] = 255;

          hField[idx] = clamp01(0.5 + (brush - 0.5) * 0.22 - scuff * 0.18);
          rField[idx] = clamp01(roughBase + (patina - 0.5) * 0.18 + scuff * 0.28);
          mField[idx] = clamp01(metalBase - scuff * 0.22);
        }
      }
      return {
        map: rgbToCanvasTex(rgba, sz, sz, true),
        normalMap: heightFieldToNormalMap(hField, sz, sz, 1.5, true),
        roughnessMap: scalarFieldToLinearTex(rField, sz, sz, true),
        metalnessMap: scalarFieldToLinearTex(mField, sz, sz, true),
        normalScale: 0.45,
      };
    });
  }

  disposeAll() {
    for (const set of this.pbrCache.values()) {
      set.map.dispose();
      set.normalMap.dispose();
      set.roughnessMap.dispose();
      set.metalnessMap?.dispose();
    }
    this.pbrCache.clear();
    for (const t of this.loadedTexCache.values()) t.dispose();
    this.loadedTexCache.clear();
  }
}

export const TextureManager = new TextureManagerImpl();
