// PHASE 2 & 12 · SHARED PBR TEXTURE CACHE, PROCEDURAL WEATHERING, INSTANCING & GLTF/KTX2 HOOKS
// Optimised for RTX 2050 4 GB VRAM: capped texture resolution (512-1024 px), shared material instances,
// deterministic procedural normal/roughness/weathering maps (works offline without missing textures),
// optional GLB/glTF + KTX2 loader hooks, and deterministic GPU disposal.
import * as THREE from "three";
import { createRng } from "../version";

export interface ProceduralPbrSpec {
  id: string;
  baseColor: string;
  secondaryColor?: string;
  kind: "narra_wood" | "concrete_tile" | "painted_plaster" | "chalkboard" | "burlap_sako" | "paper_grid" | "capiz_frame";
  /** Resolution cap (512 for 4GB VRAM default, 1024 for master) */
  size?: number;
  repeat?: [number, number];
  weathering?: number; // 0..1
  roughnessRange?: [number, number];
  seed?: number;
}

export interface CachedPbrMaterial {
  id: string;
  material: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
}

const materialCache = new Map<string, CachedPbrMaterial>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

/** Converts a height/grayscale canvas into a tangent-space normal map CanvasTexture. */
function heightCanvasToNormalTex(heightCanvas: HTMLCanvasElement, strength = 2.0): THREE.CanvasTexture {
  const w = heightCanvas.width, h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext("2d")!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [outCanvas, outCtx] = makeCanvas(w, h);
  const out = outCtx.createImageData(w, h);
  const sample = (x: number, y: number) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const i = (y * w + x) * 4;
      out.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      out.data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      out.data[i + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      out.data[i + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function getProceduralPbrMaterial(spec: ProceduralPbrSpec): THREE.MeshStandardMaterial {
  const key = JSON.stringify(spec);
  const existing = materialCache.get(key);
  if (existing) return existing.material;

  // In Node.js (headless math QA), document is undefined -> return lightweight standard material.
  if (typeof document === "undefined") {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.baseColor),
      roughness: spec.roughnessRange ? (spec.roughnessRange[0] + spec.roughnessRange[1]) / 2 : 0.78,
      metalness: 0.04,
    });
    materialCache.set(key, { id: spec.id, material: mat, textures: [] });
    return mat;
  }

  const size = Math.min(spec.size ?? 512, 1024);
  const rng = createRng(spec.seed ?? 42);
  const weather = spec.weathering ?? 0.35;
  const [rMin, rMax] = spec.roughnessRange ?? [0.65, 0.92];

  const [colC, colG] = makeCanvas(size, size);
  const [hgtC, hgtG] = makeCanvas(size, size);
  const [rghC, rghG] = makeCanvas(size, size);

  colG.fillStyle = spec.baseColor;
  colG.fillRect(0, 0, size, size);
  hgtG.fillStyle = "#808080";
  hgtG.fillRect(0, 0, size, size);
  const rMid = Math.round(((rMin + rMax) * 0.5) * 255);
  rghG.fillStyle = `rgb(${rMid},${rMid},${rMid})`;
  rghG.fillRect(0, 0, size, size);

  if (spec.kind === "narra_wood") {
    const planks = 6;
    const ph = size / planks;
    const base = new THREE.Color(spec.baseColor);
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const tint = base.clone().offsetHSL((rng() - 0.5) * 0.015, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.08);
      colG.fillStyle = `#${tint.getHexString()}`;
      colG.fillRect(0, y, size, ph);
      // Grain strokes
      for (let g = 0; g < 18; g++) {
        const gy = y + rng() * ph;
        colG.strokeStyle = `rgba(42,20,10,${0.08 + rng() * 0.14})`;
        colG.lineWidth = 1 + rng() * 2;
        colG.beginPath();
        colG.moveTo(0, gy);
        colG.bezierCurveTo(size * 0.33, gy + (rng() - 0.5) * 8, size * 0.66, gy + (rng() - 0.5) * 8, size, gy);
        colG.stroke();
        hgtG.strokeStyle = `rgba(110,110,110,0.35)`;
        hgtG.beginPath();
        hgtG.moveTo(0, gy);
        hgtG.lineTo(size, gy);
        hgtG.stroke();
      }
      // Plank seam
      colG.fillStyle = "rgba(32,16,8,0.55)";
      colG.fillRect(0, y, size, 2.5);
      hgtG.fillStyle = "#202020";
      hgtG.fillRect(0, y, size, 3);
      // Scratches / school-desk weathering
      for (let s = 0; s < Math.round(12 * weather); s++) {
        const sx = rng() * size, sy = y + rng() * ph;
        colG.strokeStyle = `rgba(240,210,170,${0.14 * weather})`;
        colG.lineWidth = 1;
        colG.beginPath();
        colG.moveTo(sx, sy);
        colG.lineTo(sx + (rng() - 0.5) * 28, sy + (rng() - 0.5) * 6);
        colG.stroke();
        const rv = Math.round(rMax * 255);
        rghG.fillStyle = `rgba(${rv},${rv},${rv},0.4)`;
        rghG.fillRect(sx - 4, sy - 2, 10, 4);
      }
    }
  } else if (spec.kind === "concrete_tile") {
    const tiles = 4;
    const ts = size / tiles;
    const base = new THREE.Color(spec.baseColor);
    for (let ty = 0; ty < tiles; ty++) {
      for (let tx = 0; tx < tiles; tx++) {
        const c = base.clone().offsetHSL(0, 0, (rng() - 0.5) * 0.045);
        colG.fillStyle = `#${c.getHexString()}`;
        colG.fillRect(tx * ts, ty * ts, ts, ts);
        // Subtle terrazzo speckles
        for (let k = 0; k < 28; k++) {
          colG.fillStyle = rng() > 0.5 ? "rgba(255,255,255,0.12)" : "rgba(65,58,52,0.14)";
          colG.fillRect(tx * ts + rng() * ts, ty * ts + rng() * ts, 2 + rng() * 3, 2 + rng() * 3);
        }
      }
    }
    colG.strokeStyle = "rgba(70,64,58,0.45)";
    colG.lineWidth = 3;
    hgtG.strokeStyle = "#303030";
    hgtG.lineWidth = 4;
    for (let i = 0; i <= tiles; i++) {
      colG.beginPath(); colG.moveTo(i * ts, 0); colG.lineTo(i * ts, size); colG.stroke();
      colG.beginPath(); colG.moveTo(0, i * ts); colG.lineTo(size, i * ts); colG.stroke();
      hgtG.beginPath(); hgtG.moveTo(i * ts, 0); hgtG.lineTo(i * ts, size); hgtG.stroke();
      hgtG.beginPath(); hgtG.moveTo(0, i * ts); hgtG.lineTo(size, i * ts); hgtG.stroke();
    }
    // Floor scuff wear
    for (let w = 0; w < Math.round(45 * weather); w++) {
      const rx = rng() * size, ry = rng() * size, rad = 10 + rng() * 30;
      const gr = colG.createRadialGradient(rx, ry, 2, rx, ry, rad);
      gr.addColorStop(0, `rgba(92,82,70,${0.12 * weather})`);
      gr.addColorStop(1, "rgba(92,82,70,0)");
      colG.fillStyle = gr;
      colG.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
    }
  } else if (spec.kind === "painted_plaster") {
    // Classic Filipino classroom two-tone painted concrete wall with subtle trowel texture & humidity patina
    for (let i = 0; i < 160; i++) {
      const x = rng() * size, y = rng() * size, r = 12 + rng() * 44;
      const g = colG.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, rng() > 0.5 ? `rgba(255,250,240,${0.06 * weather})` : `rgba(110,98,82,${0.07 * weather})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      colG.fillStyle = g;
      colG.fillRect(x - r, y - r, r * 2, r * 2);
      hgtG.fillStyle = rng() > 0.5 ? "rgba(142,142,142,0.16)" : "rgba(112,112,112,0.16)";
      hgtG.beginPath(); hgtG.arc(x, y, r * 0.4, 0, Math.PI * 2); hgtG.fill();
    }
  } else if (spec.kind === "chalkboard") {
    // Slate green chalkboard with erased chalk dust clouds & crisp Filipino/English lesson text
    for (let i = 0; i < 36; i++) {
      const x = rng() * size, y = rng() * size, rx = 30 + rng() * 90, ry = 14 + rng() * 36;
      const g = colG.createRadialGradient(x, y, 2, x, y, rx);
      g.addColorStop(0, `rgba(235,244,235,${0.06 + 0.08 * weather})`);
      g.addColorStop(1, "rgba(235,244,235,0)");
      colG.fillStyle = g;
      colG.fillRect(x - rx, y - ry, rx * 2, ry * 2);
    }
    colG.strokeStyle = "rgba(244,248,242,0.82)";
    colG.fillStyle = "rgba(244,248,242,0.88)";
    colG.font = `bold ${Math.round(size * 0.065)}px Georgia, serif`;
    colG.fillText("ARALING PANLIPUNAN", size * 0.08, size * 0.22);
    colG.lineWidth = 2;
    colG.beginPath(); colG.moveTo(size * 0.08, size * 0.25); colG.lineTo(size * 0.88, size * 0.25); colG.stroke();
    colG.font = `${Math.round(size * 0.048)}px Comic Sans MS, sans-serif`;
    colG.fillText("1. Bayanihan & Teamwork", size * 0.10, size * 0.40);
    colG.fillText("2. Honesty in Small Things", size * 0.10, size * 0.53);
    colG.fillText("3. Today: Science Quiz!", size * 0.10, size * 0.66);
    colG.font = `italic ${Math.round(size * 0.042)}px Georgia, serif`;
    colG.fillStyle = "rgba(255,235,175,0.85)";
    colG.fillText("— Mabuhay, Grade 6!", size * 0.46, size * 0.82);
  } else if (spec.kind === "burlap_sako") {
    // Woven burlap / rice sack texture with red & green printed sack stripe
    const step = Math.max(4, Math.round(size / 64));
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const weave = ((x / step + y / step) % 2 === 0) ? 14 : -14;
        colG.fillStyle = weave > 0 ? "rgba(255,242,215,0.16)" : "rgba(85,58,32,0.18)";
        colG.fillRect(x, y, step - 1, step - 1);
        hgtG.fillStyle = weave > 0 ? "#a4a4a4" : "#5c5c5c";
        hgtG.fillRect(x, y, step - 1, step - 1);
      }
    }
    // Traditional Philippine rice sack red/green band
    colG.fillStyle = "rgba(182,42,34,0.75)";
    colG.fillRect(0, size * 0.42, size, size * 0.06);
    colG.fillStyle = "rgba(42,118,58,0.72)";
    colG.fillRect(0, size * 0.50, size, size * 0.04);
    colG.fillStyle = "rgba(48,34,22,0.78)";
    colG.font = `bold ${Math.round(size * 0.075)}px Arial, sans-serif`;
    colG.fillText("BIGAS 25 KG", size * 0.22, size * 0.37);
  } else if (spec.kind === "paper_grid") {
    // Lined school notebook page
    colG.fillStyle = "#FBF8F0";
    colG.fillRect(0, 0, size, size);
    colG.strokeStyle = "rgba(70,130,210,0.45)";
    colG.lineWidth = 2;
    const lines = 16;
    for (let i = 2; i < lines; i++) {
      const y = (i / lines) * size;
      colG.beginPath(); colG.moveTo(0, y); colG.lineTo(size, y); colG.stroke();
    }
    colG.strokeStyle = "rgba(210,75,75,0.55)";
    colG.beginPath(); colG.moveTo(size * 0.14, 0); colG.lineTo(size * 0.14, size); colG.stroke();
    // Handwritten pencil notes
    colG.strokeStyle = "rgba(45,45,55,0.55)";
    colG.lineWidth = 2;
    for (let i = 3; i < 11; i++) {
      const y = (i / lines) * size - 6;
      colG.beginPath();
      colG.moveTo(size * 0.18, y);
      colG.lineTo(size * (0.45 + rng() * 0.38), y);
      colG.stroke();
    }
  } else if (spec.kind === "capiz_frame") {
    // Translucent capiz shell grid patina
    const cells = 4;
    const cs = size / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const gr = colG.createLinearGradient(x * cs, y * cs, (x + 1) * cs, (y + 1) * cs);
        gr.addColorStop(0, "#F8F3E4");
        gr.addColorStop(0.5, "#ECE3CB");
        gr.addColorStop(1, "#F5EFE0");
        colG.fillStyle = gr;
        colG.fillRect(x * cs + 3, y * cs + 3, cs - 6, cs - 6);
      }
    }
  }

  const colTex = new THREE.CanvasTexture(colC);
  colTex.colorSpace = THREE.SRGBColorSpace;
  colTex.wrapS = colTex.wrapT = THREE.RepeatWrapping;
  colTex.anisotropy = 4;

  const norTex = heightCanvasToNormalTex(hgtC, spec.kind === "burlap_sako" ? 2.6 : 1.5);
  const rghTex = new THREE.CanvasTexture(rghC);
  rghTex.wrapS = rghTex.wrapT = THREE.RepeatWrapping;

  if (spec.repeat) {
    for (const t of [colTex, norTex, rghTex]) t.repeat.set(spec.repeat[0], spec.repeat[1]);
  }

  const mat = new THREE.MeshStandardMaterial({
    map: colTex,
    normalMap: norTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: rghTex,
    roughness: 1.0,
    metalness: 0.04,
  });

  materialCache.set(key, { id: spec.id, material: mat, textures: [colTex, norTex, rghTex] });
  return mat;
}

/** Instanced mesh helper reducing draw calls across repeating props (desks, chairs, window slats, books). */
export function buildInstancedCopies(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  transforms: { pos: [number, number, number]; rot?: [number, number, number]; scale?: [number, number, number] }[],
  opts: { castShadow?: boolean; receiveShadow?: boolean } = {}
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geometry, material, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach((tr, i) => {
    dummy.position.set(...tr.pos);
    dummy.rotation.set(...(tr.rot ?? [0, 0, 0]));
    dummy.scale.set(...(tr.scale ?? [1, 1, 1]));
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = opts.castShadow ?? false;
  inst.receiveShadow = opts.receiveShadow ?? true;
  return inst;
}

/**
 * Optional GLB/glTF + KTX2 loader hook for external CC0 models.
 * Automatically configures KTX2Loader when a renderer and transcoder path are supplied.
 */
export async function loadGltfAsset(
  url: string,
  gl?: THREE.WebGLRenderer,
  ktx2TranscoderPath = "/basis/"
): Promise<THREE.Group> {
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
  const loader = new GLTFLoader();
  if (gl) {
    try {
      const { KTX2Loader } = await import("three/examples/jsm/loaders/KTX2Loader.js");
      const ktx2 = new KTX2Loader().setTranscoderPath(ktx2TranscoderPath).detectSupport(gl);
      loader.setKTX2Loader(ktx2);
    } catch {
      // KTX2 optional when transcoder assets are absent; gracefully continue with standard glTF textures
    }
  }
  const gltf = await loader.loadAsync(url);
  return gltf.scene;
}

/** Disposes all cached procedural PBR textures & materials cleanly (4 GB VRAM hygiene). */
export function disposePbrCache(): void {
  for (const entry of materialCache.values()) {
    entry.material.dispose();
    for (const t of entry.textures) t.dispose();
  }
  materialCache.clear();
}

export function getPbrCacheStats(): { materialCount: number; textureCount: number } {
  let textureCount = 0;
  for (const e of materialCache.values()) textureCount += e.textures.length;
  return { materialCount: materialCache.size, textureCount };
}
