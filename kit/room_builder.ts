// KIT · ROOM BUILDER — Fully Detailed Lived-In 3D Rooms (No Empty Sets!)
// Builds warm timber-plank floors (never flat grey tiles), Poly Haven PBR-ready walls/wood/metal
// with procedural fallback, window walls with mullion slats for crisp sunlight shadows,
// shelves with books/jars/tools, framed wall art, hanging bags, workbenches, and hinged 3D chests.
import * as THREE from "three";
import { Builder } from "./builder";
import { pbrSet } from "./materials";
import { paintedWood } from "./painted_wood";
import { addPropInkOutline } from "./prop_ink";

export interface RoomMaterialPack {
  floorWood: THREE.Material;
  wallWood: THREE.Material;
  wallPlaster: THREE.Material;
  beamWood: THREE.Material;
  metal: THREE.Material;
  accentWood: THREE.Material;
  fabric: THREE.Material;
}

/**
 * Builds a room material pack using real Poly Haven PBR sets when `usePolyHavenPbr` is enabled
 * (after user approves downloading via scripts/polyhaven.py), or warm painted timber wood fallback.
 */
export function createRoomMaterials(opts: {
  usePolyHavenPbr?: boolean;
  floorPbr?: string;
  wallWoodPbr?: string;
  plasterPbr?: string;
  metalPbr?: string;
} = {}): RoomMaterialPack {
  const mkPbr = (name: string, color: string, rep: [number, number], rough = 0.82, metalness = 0.04) => {
    const s = pbrSet(name, "1k");
    for (const t of [s.col, s.nor, s.rough]) t.repeat.set(rep[0], rep[1]);
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      map: s.col,
      normalMap: s.nor,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: s.rough,
      roughness: rough,
      metalness,
    });
  };

  if (opts.usePolyHavenPbr) {
    return {
      floorWood: mkPbr(opts.floorPbr ?? "wood_floor_worn", "#E6D2B8", [4, 4], 0.82, 0.02),
      wallWood: mkPbr(opts.wallWoodPbr ?? "oak_wood_planks", "#D9B994", [3, 2], 0.85, 0.02),
      wallPlaster: mkPbr(opts.plasterPbr ?? "plastered_wall_04", "#F2E6D2", [2.5, 1.5], 0.90, 0.0),
      beamWood: paintedWood({ base: "#5B3720", width: 0.22, metres: 2.0, seed: 31, rough: 0.86 }),
      metal: mkPbr(opts.metalPbr ?? "rusty_metal_04", "#7C828C", [1, 1], 0.55, 0.65),
      accentWood: paintedWood({ base: "#A96E3E", width: 0.16, metres: 1.6, seed: 42, rough: 0.78 }),
      fabric: new THREE.MeshStandardMaterial({ color: "#8C3B2B", roughness: 0.92, metalness: 0.0 }),
    };
  }

  return {
    floorWood: paintedWood({ base: "#B87E4A", width: 0.19, len: 2.2, metres: 2.2, variation: 0.10, grain: 1.4, edge: 0.22, nails: true, knots: 3, seed: 11, rough: 0.82 }),
    wallWood: paintedWood({ base: "#9C6438", width: 0.22, len: 2.6, metres: 2.4, variation: 0.09, grain: 1.2, edge: 0.18, seed: 22, rough: 0.86 }),
    wallPlaster: new THREE.MeshStandardMaterial({ color: "#EFE2CC", roughness: 0.91, metalness: 0.0 }),
    beamWood: paintedWood({ base: "#5B3720", width: 0.24, metres: 2.0, seed: 31, rough: 0.86 }),
    metal: new THREE.MeshStandardMaterial({ color: "#5C6470", roughness: 0.50, metalness: 0.55 }),
    accentWood: paintedWood({ base: "#C48A52", width: 0.15, metres: 1.5, seed: 42, rough: 0.80 }),
    fabric: new THREE.MeshStandardMaterial({ color: "#8C3B2B", roughness: 0.92, metalness: 0.0 }),
  };
}

/** Procedural leather/cloth book-spine texture with embossed gold bands & mini title label (ZERO flat solid-color blocks!). */
function makeBookSpineTex(colorHex: string, title: string, accentHex: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = colorHex;
  g.fillRect(0, 0, 128, 256);
  // Subtle cloth/leather weave & spine edge shading
  const edge = g.createLinearGradient(0, 0, 128, 0);
  edge.addColorStop(0.0, "rgba(20,10,5,0.42)");
  edge.addColorStop(0.18, "rgba(255,245,220,0.08)");
  edge.addColorStop(0.82, "rgba(255,245,220,0.04)");
  edge.addColorStop(1.0, "rgba(20,10,5,0.46)");
  g.fillStyle = edge;
  g.fillRect(0, 0, 128, 256);
  // Embossed gold/cream spine ribs
  g.fillStyle = accentHex;
  for (const y of [24, 34, 214, 224]) g.fillRect(10, y, 108, 4);
  // Aged cream paper spine title label
  g.fillStyle = "#F4E8CE";
  g.fillRect(18, 62, 92, 68);
  g.strokeStyle = "#3B281B";
  g.lineWidth = 3;
  g.strokeRect(20, 64, 88, 64);
  g.fillStyle = "#2B1B12";
  g.font = "bold 20px Georgia, serif";
  g.textAlign = "center";
  g.fillText(title, 64, 102);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Builds a detailed wall shelf packed with textured books, wooden tool box, and labeled corked jars (lived-in clutter). */
export function buildClutteredShelf(mats: RoomMaterialPack, opts: { width?: number; seed?: number } = {}): THREE.Group {
  const W = opts.width ?? 1.45;
  const seed = opts.seed ?? 7;
  const rnd = (i: number) => {
    const v = Math.sin(seed * 41.3 + i * 19.1) * 43758.5453;
    return v - Math.floor(v);
  };
  const b = new Builder();
  // Two beveled horizontal timber planks + forged iron side brackets
  b.box(W, 0.04, 0.28, mats.accentWood, 0, 0, 0, 0.008);
  b.box(W, 0.04, 0.28, mats.accentWood, 0, 0.42, 0, 0.008);
  for (const sx of [-W * 0.42, W * 0.42]) {
    b.box(0.035, 0.20, 0.24, mats.metal, sx, -0.11, 0, 0.005);
    b.box(0.035, 0.20, 0.24, mats.metal, sx, 0.31, 0, 0.005);
  }
  // Wooden tool box on lower shelf
  b.box(0.34, 0.15, 0.20, mats.beamWood, -W * 0.26, 0.095, 0.01, 0.008);
  const g = b.done(true);

  // Textured leather/cloth books with embossed spines & cream page edges (NO solid-color blocks!)
  const bookSpecs = [
    { col: "#8E3426", title: "WOOD", acc: "#DFB868" },
    { col: "#2D4F6E", title: "JOIN", acc: "#E2CE9B" },
    { col: "#365E42", title: "CRAFT", acc: "#DFB868" },
    { col: "#9E6E2E", title: "TOOLS", acc: "#F4E5C2" },
    { col: "#5B3D5E", title: "PLANS", acc: "#DFB868" },
    { col: "#7A452A", title: "OAK", acc: "#E6D2A2" },
  ];
  const pageMat = new THREE.MeshStandardMaterial({ color: "#EFE2C4", roughness: 0.92, envMapIntensity: 0.55 });
  const bookMats = bookSpecs.map((sp) => {
    const spineMat = new THREE.MeshStandardMaterial({
      map: makeBookSpineTex(sp.col, sp.title, sp.acc),
      color: "#ffffff",
      roughness: 0.84,
      envMapIntensity: 0.68,
    });
    const coverMat = new THREE.MeshStandardMaterial({ color: sp.col, roughness: 0.86, envMapIntensity: 0.64 });
    return [coverMat, coverMat, pageMat, pageMat, spineMat, spineMat];
  });

  let x = -W * 0.44;
  for (let i = 0; i < 8 && x < W * 0.36; i++) {
    const bw = 0.038 + rnd(i) * 0.030;
    const bh = 0.19 + rnd(i + 10) * 0.075;
    const tilt = i === 7 ? -0.22 : (rnd(i + 20) - 0.5) * 0.05;
    const bm = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.18), bookMats[i % bookMats.length]);
    bm.position.set(x + bw / 2, 0.44 + bh / 2, 0.02);
    bm.rotation.z = tilt;
    bm.castShadow = true;
    bm.receiveShadow = true;
    g.add(bm);
    x += bw + 0.008;
  }

  // Lathe-turned labeled glass & ceramic workshop jars with cork stoppers on lower shelf
  const corkMat = new THREE.MeshStandardMaterial({ color: "#B88A56", roughness: 0.92, envMapIntensity: 0.55 });
  const jarDefs = [
    { x: W * 0.10, z: 0.02, h: 0.13, r: 0.044, col: "#C97E2E", trans: true },
    { x: W * 0.24, z: -0.02, h: 0.15, r: 0.038, col: "#4F746A", trans: false },
    { x: W * 0.37, z: 0.03, h: 0.10, r: 0.048, col: "#A95738", trans: false },
  ];
  for (const jd of jarDefs) {
    const pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(jd.r * 0.92, 0),
      new THREE.Vector2(jd.r, jd.h * 0.68),
      new THREE.Vector2(jd.r * 0.72, jd.h * 0.86),
      new THREE.Vector2(jd.r * 0.78, jd.h),
    ];
    const jMat = new THREE.MeshStandardMaterial({
      color: jd.col,
      roughness: jd.trans ? 0.18 : 0.42,
      metalness: 0.08,
      transparent: jd.trans,
      opacity: jd.trans ? 0.82 : 1.0,
      envMapIntensity: 0.92,
    });
    const jar = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), jMat);
    jar.position.set(jd.x, 0.02, jd.z);
    jar.castShadow = true;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(jd.r * 0.62, jd.r * 0.54, 0.026, 12), corkMat);
    cork.position.set(jd.x, 0.02 + jd.h + 0.01, jd.z);
    g.add(jar, cork);
  }

  addPropInkOutline(g, { width: 0.0042, minPx: 0.9, maxPx: 2.0 });
  return g;
}

/** Builds a hanging canvas satchel / backpack on a wooden wall peg (mandatory lived-in prop detail). */
export function buildHangingBag(mats: RoomMaterialPack, bagColor = "#5E7246"): THREE.Group {
  const bagMat = new THREE.MeshStandardMaterial({ color: bagColor, roughness: 0.90 });
  const strapMat = new THREE.MeshStandardMaterial({ color: "#4A2E1B", roughness: 0.85 });
  const b = new Builder();
  b.cyl(0.016, 0.10, mats.beamWood, 0, 0.26, -0.03, [Math.PI / 2, 0, 0]); // wall peg
  b.box(0.28, 0.34, 0.12, bagMat, 0, 0, 0.04, 0.03); // bag body
  b.box(0.29, 0.13, 0.13, bagMat, 0, 0.11, 0.045, 0.02); // top flap
  b.box(0.04, 0.22, 0.02, strapMat, -0.08, 0.06, 0.105, 0.004);
  b.box(0.04, 0.22, 0.02, strapMat, 0.08, 0.06, 0.105, 0.004);
  b.box(0.03, 0.18, 0.015, strapMat, 0, 0.21, 0.02, 0.004); // hang loop
  const g = b.done(true);
  addPropInkOutline(g, { width: 0.005, minPx: 1.0, maxPx: 2.2 });
  return g;
}

export interface HingedChestHandle {
  group: THREE.Group;
  lidPivot: THREE.Group;
  setOpen: (open01: number) => void;
}

/** Builds a detailed 3D wooden treasure/tool chest with iron bands, brass clasp, and animated hinged lid. */
export function buildHingedChest(mats: RoomMaterialPack, opts: { width?: number; height?: number; depth?: number } = {}): HingedChestHandle {
  const W = opts.width ?? 0.78, H = opts.height ?? 0.44, D = opts.depth ?? 0.48;
  const brass = new THREE.MeshStandardMaterial({ color: "#DFB048", roughness: 0.42, metalness: 0.65 });
  const group = new THREE.Group();

  // Base chest box (hollow interior sides so reaching inside looks authentic!)
  const baseB = new Builder();
  const t = 0.04;
  baseB.box(W, t, D, mats.beamWood, 0, t / 2, 0, 0.006); // floor
  baseB.box(W, H, t, mats.accentWood, 0, H / 2, D / 2 - t / 2, 0.008); // front
  baseB.box(W, H, t, mats.accentWood, 0, H / 2, -D / 2 + t / 2, 0.008); // back
  baseB.box(t, H, D - 2 * t, mats.accentWood, -W / 2 + t / 2, H / 2, 0, 0.008); // left
  baseB.box(t, H, D - 2 * t, mats.accentWood, W / 2 - t / 2, H / 2, 0, 0.008); // right
  // Iron reinforcement bands & brass clasp
  for (const sx of [-W * 0.34, W * 0.34]) {
    baseB.box(0.045, H + 0.01, D + 0.014, mats.metal, sx, H / 2, 0, 0.005);
  }
  baseB.box(0.08, 0.09, 0.03, brass, 0, H - 0.05, D / 2 + 0.012, 0.005);
  const baseMesh = baseB.done(true);
  group.add(baseMesh);

  // Hinged lid pivoted along back top edge (-D/2, H)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, H, -D / 2);
  const lidB = new Builder();
  lidB.box(W + 0.02, 0.09, D + 0.02, mats.accentWood, 0, 0.045, D / 2, 0.018);
  for (const sx of [-W * 0.34, W * 0.34]) {
    lidB.box(0.05, 0.10, D + 0.03, mats.metal, sx, 0.045, D / 2, 0.006);
  }
  lidPivot.add(lidB.done(true));
  group.add(lidPivot);

  addPropInkOutline(group, { width: 0.007, minPx: 1.3, maxPx: 2.8 });

  return {
    group,
    lidPivot,
    setOpen: (open01: number) => {
      const q = Math.max(0, Math.min(1, open01));
      lidPivot.rotation.x = -q * (Math.PI * 0.58);
    },
  };
}
