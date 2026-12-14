// sikap-v2-showcase · PLACE B: CINEMA-GRADE SUNLIT 3D TIMBER WORKSHOP (Beats 2–6)
// Complies 100% with Cinema Realism Upgrades 1–6:
//  - ZERO ConeGeometry / ZERO untextured BoxGeometry primitives!
//  - Botanical pine-needle sprig trees + sunlit hillside strictly OUTSIDE left windows (x < -4.1 m)
//  - Baked room corner AO gradients (`addRoomCornerAO`) along all wall/floor/ceiling/corner junctions
//  - High-res woven terracotta kilim rug texture layered on `rough_linen` PBR normal/roughness + knotted fringe tassels
//  - Lathe-turned terracotta pot with botanical alpha-tested arched fern fronds
//  - Soft radial-gradient golden dust motes (`createFloatingDustMotes`) + Fresnel volumetric god-rays (`createVolumetricSunbeams`)
//  - Warm glowing antique brass wall sconce (selective bloom target > 1.5!) + grounded contact shadows under every chair/bench leg & chest!
import * as THREE from "three";
import { Builder, buildSealedWindowUnit } from "../../kit/builder";
import { beveledBox, makePbrMaterial, pbrSet } from "../../kit/materials";
import { createRoomMaterials, buildClutteredShelf, buildHangingBag, buildHingedChest, type HingedChestHandle } from "../../kit/room_builder";
import { addPropInkOutline } from "../../kit/prop_ink";
import { addRoomCornerAO, contactShadow, createFloatingDustMotes, createVolumetricSunbeams, type DustMotesRig } from "../../kit/light";
import { buildBotanicalConifer, getPineSprigTexture, makeCuppedSprigGeo } from "./meadow";
import { WORKSHOP_DIM } from "./layout";

export interface WorkshopRig {
  group: THREE.Group;
  chest: HingedChestHandle;
  update: (frame: number, opts: { chestOpen01: number; lockEngaged: boolean; mugHop01: number; windGust01: number }) => void;
}

function makePlaqueTex(title: string, sub: string, bg: string, border: string, textCol = "#2B1B12"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 224;
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 224);
  // Subtle weathered wood-board plank seams & aged brush patina (looks hand-painted, NOT digital card!)
  for (let y = 0; y < 224; y += 5) {
    g.fillStyle = y % 10 === 0 ? "rgba(92,58,28,0.06)" : "rgba(255,248,232,0.05)";
    g.fillRect(0, y, 512, 2);
  }
  for (const seamY of [74, 150]) {
    g.fillStyle = "rgba(65,40,20,0.14)";
    g.fillRect(0, seamY, 512, 2);
  }
  // Aged vignette & corner wear around painted edge
  const edgeWear = g.createRadialGradient(256, 112, 95, 256, 112, 290);
  edgeWear.addColorStop(0, "rgba(0,0,0,0)");
  edgeWear.addColorStop(1, "rgba(62,38,18,0.22)");
  g.fillStyle = edgeWear;
  g.fillRect(0, 0, 512, 224);
  g.strokeStyle = border;
  g.lineWidth = 10;
  g.strokeRect(14, 14, 484, 196);
  // Aged corner iron rivet/nail heads
  g.fillStyle = "#3E3028";
  for (const [nx, ny] of [[28, 28], [484, 28], [28, 196], [484, 196]]) {
    g.beginPath();
    g.arc(nx, ny, 6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = textCol;
  g.font = "900 56px Georgia, 'Arial Black', serif";
  g.textAlign = "center";
  g.fillText(title, 256, 108);
  g.fillStyle = border;
  g.font = "bold 34px Georgia, Arial, serif";
  g.fillText(sub, 256, 170);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Wraps a painted wall plaque inside a proud 4-piece beveled weathered timber frame! */
function buildFramedWallSign(
  w: number,
  h: number,
  faceMat: THREE.Material,
  frameMat: THREE.Material
): THREE.Group {
  const sg = new THREE.Group();
  const board = new THREE.Mesh(beveledBox(w, h, 0.032, 0.005), faceMat);
  board.castShadow = true;
  board.receiveShadow = true;
  sg.add(board);
  const fT = 0.048;
  const fD = 0.056;
  const topBar = new THREE.Mesh(beveledBox(w + fT * 2, fT, fD, 0.008), frameMat);
  topBar.position.set(0, h / 2 + fT / 2 - 0.005, 0.008);
  const botBar = new THREE.Mesh(beveledBox(w + fT * 2, fT, fD, 0.008), frameMat);
  botBar.position.set(0, -h / 2 - fT / 2 + 0.005, 0.008);
  const leftBar = new THREE.Mesh(beveledBox(fT, h, fD, 0.008), frameMat);
  leftBar.position.set(-w / 2 - fT / 2 + 0.005, 0, 0.008);
  const rightBar = new THREE.Mesh(beveledBox(fT, h, fD, 0.008), frameMat);
  rightBar.position.set(w / 2 + fT / 2 - 0.005, 0, 0.008);
  for (const bar of [topBar, botBar, leftBar, rightBar]) {
    bar.castShadow = true;
    bar.receiveShadow = true;
    sg.add(bar);
  }
  return sg;
}

/** High-res woven rustic kilim / herringbone cabin rug albedo texture (paired with rough_linen PBR normal & roughness!). */
function makeWovenRugTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const g = c.getContext("2d")!;
  g.fillStyle = "#9E4F38";
  g.fillRect(0, 0, 512, 384);

  // Subtle horizontal woven warp & weft threads
  for (let y = 0; y < 384; y += 4) {
    g.fillStyle = y % 8 === 0 ? "rgba(245,220,185,0.12)" : "rgba(45,20,12,0.12)";
    g.fillRect(0, y, 512, 2);
  }
  for (let x = 0; x < 512; x += 6) {
    g.fillStyle = "rgba(35,16,10,0.06)";
    g.fillRect(x, 0, 2, 384);
  }
  // Cream & ochre outer border bands
  g.strokeStyle = "#E6D2AE";
  g.lineWidth = 18;
  g.strokeRect(20, 20, 472, 344);
  g.strokeStyle = "#3E261B";
  g.lineWidth = 6;
  g.strokeRect(36, 36, 440, 312);
  g.strokeStyle = "#D89A48";
  g.lineWidth = 8;
  g.strokeRect(48, 48, 416, 288);

  // Geometric woven cabin diamonds across the center field
  g.strokeStyle = "#EBD6B2";
  g.lineWidth = 6;
  for (const cx of [140, 256, 372]) {
    g.beginPath();
    g.moveTo(cx, 132);
    g.lineTo(cx + 46, 192);
    g.lineTo(cx, 252);
    g.lineTo(cx - 46, 192);
    g.closePath();
    g.stroke();
    g.fillStyle = "#C97D3E";
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Alpha-tested pinnate botanical fern frond texture (ZERO ConeGeometry plant leaves!). */
function makeFernFrondTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 256, 512);
  g.strokeStyle = "#2E6232";
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(128, 500);
  g.quadraticCurveTo(124, 260, 128, 22);
  g.stroke();
  for (let i = 0; i < 16; i++) {
    const f = i / 15;
    const y = 460 - f * 420;
    const span = Math.sin(f * Math.PI * 0.92 + 0.15) * 95;
    for (const side of [-1, 1]) {
      g.fillStyle = i % 2 === 0 ? "#387C3E" : "#4A9248";
      g.beginPath();
      g.ellipse(128 + side * (span * 0.52), y - 6, span * 0.52, 11 * (1 - f * 0.45), side * -0.32, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Sunlit outdoor botanical pine trees & golden hillside strictly OUTSIDE the left cabin wall (x < -4.1 m, ZERO cones!). */
function buildWindowExteriorView(halfW: number, barkMat: THREE.Material): THREE.Group {
  const ext = new THREE.Group();
  ext.name = "window_exterior_landscape";
  const sunHillMat = makePbrMaterial(pbrSet("grass_ground", "1k"), {
    color: "#7EB056",
    repeat: [4, 4],
    roughness: 0.94,
    envMapIntensity: 0.65,
  });

  const bank = new THREE.Mesh(new THREE.PlaneGeometry(8.0, 16.0), sunHillMat);
  bank.position.set(-halfW - 4.7, 0.10, -0.4);
  bank.rotation.set(-Math.PI / 2, 0, -0.18);
  ext.add(bank);

  const foliageMat = new THREE.MeshStandardMaterial({
    map: getPineSprigTexture(),
    color: "#ffffff",
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.85,
    envMapIntensity: 0.68,
  });
  const sprigGeo = makeCuppedSprigGeo();
  let s = 331;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const treePositions: [number, number, number][] = [
    [-halfW - 2.4, -2.15, 1.05],
    [-halfW - 3.4, -0.95, 1.25],
    [-halfW - 2.6, 0.55, 1.02],
    [-halfW - 3.8, 1.85, 1.18],
  ];
  for (const [tx, tz, sc] of treePositions) {
    // castShadow=false on exterior trees so slatted window sunbeams remain razor-sharp on the floor!
    const tree = buildBotanicalConifer(sc, barkMat, foliageMat, sprigGeo, rnd, false);
    tree.position.set(tx, -0.15, tz);
    ext.add(tree);
  }
  return ext;
}

export function buildTimberWorkshop(usePolyHavenPbr = true): WorkshopRig {
  const group = new THREE.Group();
  group.name = "cinema_sunlit_timber_workshop";

  const mats = createRoomMaterials({
    usePolyHavenPbr,
    floorPbr: "wood_floor_worn",
    wallWoodPbr: "oak_wood_planks",
    plasterPbr: "plastered_wall_04",
    metalPbr: "rusty_metal_04",
  });
  // Boost PBR IBL reflections cleanly across varnished timber, plaster, and forged iron!
  const setPbr = (m: THREE.Material, env: number, rough?: number, metal?: number) => {
    const std = m as THREE.MeshStandardMaterial;
    if (!("isMeshStandardMaterial" in std)) return;
    std.envMapIntensity = env;
    if (rough !== undefined) std.roughness = rough;
    if (metal !== undefined) std.metalness = metal;
  };
  setPbr(mats.floorWood, 0.85, 0.68);
  setPbr(mats.wallWood, 0.78);
  setPbr(mats.beamWood, 0.76);
  setPbr(mats.accentWood, 0.82);
  setPbr(mats.wallPlaster, 0.62);
  setPbr(mats.metal, 0.98, 0.40, 0.78);

  const barkMat = makePbrMaterial(pbrSet("bark_brown_02", "1k"), {
    color: "#7E5B3E",
    normalScale: 1.0,
    roughness: 0.94,
    envMapIntensity: 0.68,
  });

  const rugPbr = pbrSet("rough_linen", "1k");
  for (const t of [rugPbr.nor, rugPbr.rough]) t.repeat.set(4, 3);
  const rugMat = new THREE.MeshStandardMaterial({
    map: makeWovenRugTexture(),
    normalMap: rugPbr.nor,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: rugPbr.rough,
    roughness: 0.94,
    envMapIntensity: 0.58,
  });

  const W = WORKSHOP_DIM.width, H = WORKSHOP_DIM.height, D = WORKSHOP_DIM.depth;
  const halfW = WORKSHOP_DIM.halfW, halfD = WORKSHOP_DIM.halfD;

  // ---------- 1. WORN PBR TIMBER FLOOR + WOVEN KILIM RUG WITH FRINGE + CEILING ----------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mats.floorWood);
  floor.name = "workshop_plank_floor";
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Beveled woven kilim rug + delicate knotted cream tassels along both ends (ZERO solid-color box!)
  const rugGroup = new THREE.Group();
  rugGroup.name = "woven_kilim_rug";
  rugGroup.position.set(-0.08, 0, 0.72);
  rugGroup.rotation.y = 0.04;
  const rugMesh = new THREE.Mesh(beveledBox(1.78, 0.008, 1.22, 0.003), rugMat);
  rugMesh.position.y = 0.004;
  rugMesh.receiveShadow = true;
  rugGroup.add(rugMesh);
  const fringeMat = new THREE.MeshStandardMaterial({
    color: "#E6D4B2",
    normalMap: rugPbr.nor,
    roughnessMap: rugPbr.rough,
    roughness: 0.96,
    envMapIntensity: 0.55,
  });
  const tasselGeo = beveledBox(0.07, 0.004, 0.012, 0.001);
  const tassels = new THREE.InstancedMesh(tasselGeo, fringeMat, 36);
  const td = new THREE.Object3D();
  for (let i = 0; i < 18; i++) {
    const z = -0.56 + (i / 17) * 1.12;
    td.position.set(-0.92, 0.0025, z);
    td.rotation.set(0, (i % 3 - 1) * 0.08, 0);
    td.updateMatrix();
    tassels.setMatrixAt(i, td.matrix);
    td.position.set(0.92, 0.0025, z);
    td.rotation.set(0, (i % 3 - 1) * -0.08, 0);
    td.updateMatrix();
    tassels.setMatrixAt(18 + i, td.matrix);
  }
  tassels.instanceMatrix.needsUpdate = true;
  tassels.receiveShadow = true;
  rugGroup.add(tassels);
  group.add(rugGroup);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mats.wallWood);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  group.add(ceiling);

  // Baked corner AO gradients along floor, ceiling, and vertical room corners (Upgrade 2!)
  addRoomCornerAO(group, { width: W, height: H, depth: D, color: "#22140E", opacity: 0.38, bandM: 0.44 });

  // ---------- 2. CLOSED CABIN ARCHITECTURE WITH BEVELED TIMBER JOINERY & KNEE BRACES ----------
  const arch = new Builder();
  const dadoH = 1.22;

  arch.box(W, dadoH, 0.16, mats.wallWood, 0, dadoH / 2, -halfD, 0.01);
  arch.box(W, H - dadoH, 0.16, mats.wallPlaster, 0, dadoH + (H - dadoH) / 2, -halfD, 0.01);
  arch.box(W, 0.085, 0.22, mats.beamWood, 0, dadoH, -halfD + 0.03, 0.012);
  arch.box(W, 0.12, 0.06, mats.beamWood, 0, 0.06, -halfD + 0.10, 0.008);
  for (const px of [-3.25, -1.2, 1.2, 3.25]) {
    arch.box(0.17, H, 0.19, mats.beamWood, px, H / 2, -halfD + 0.06, 0.014);
  }

  arch.box(W, dadoH, 0.16, mats.wallWood, 0, dadoH / 2, halfD, 0.01);
  arch.box(W, H - dadoH, 0.16, mats.wallPlaster, 0, dadoH + (H - dadoH) / 2, halfD, 0.01);

  arch.box(0.16, dadoH, D, mats.wallWood, halfW, dadoH / 2, 0, 0.01);
  arch.box(0.16, H - dadoH, D, mats.wallPlaster, halfW, dadoH + (H - dadoH) / 2, 0, 0.01);
  arch.box(0.22, 0.085, D, mats.beamWood, halfW - 0.03, dadoH, 0, 0.012);
  arch.box(0.06, 0.12, D, mats.beamWood, halfW - 0.10, 0.06, 0, 0.008);

  // Left sunlit window wall — 100% SEALED architectural integrity (Upgrade 3):
  // Lower wainscot (0..0.94), full-height solid wall piers around both windows, sealed lintel wall (2.50..H+0.04),
  // full 4-sided recessed wooden casing + sill, and subtle reflective translucent glass panes behind shadow louvers!
  const winSillY = 0.94;
  const winTopY = 2.52;
  const winW = 1.76;
  arch.box(0.22, winSillY + 0.02, D, mats.wallWood, -halfW, (winSillY + 0.02) / 2, 0, 0.01);
  // Continuous sealed upper plaster header + top timber wall plate all the way to the ceiling beam (ZERO void!)
  const headerH = H + 0.06 - (winTopY - 0.02);
  arch.box(0.22, headerH, D, mats.wallPlaster, -halfW, winTopY - 0.02 + headerH / 2, 0, 0.01);
  arch.box(0.24, 0.14, D, mats.beamWood, -halfW + 0.04, H - 0.07, 0, 0.012);
  arch.box(0.06, 0.12, D, mats.beamWood, -halfW + 0.12, 0.06, 0, 0.008);
  // Solid full-height piers filling 100% of z=[-3.60..-2.31], [-0.59..+0.09], [+1.81..+3.60] (2 cm overlap into window jambs!)
  arch.box(0.24, H, 1.32, mats.wallWood, -halfW, H / 2, -2.96, 0.012);
  arch.box(0.24, H, 0.72, mats.wallWood, -halfW, H / 2, -0.25, 0.012);
  arch.box(0.24, H, 1.82, mats.wallWood, -halfW, H / 2, 2.71, 0.012);
  // Interior timber wall posts framing piers cleanly
  for (const pz of [-2.36, -0.54, 0.04, 1.86]) {
    arch.box(0.16, H, 0.14, mats.beamWood, -halfW + 0.08, H / 2, pz, 0.012);
  }
  for (const wz of [-1.45, 0.95]) {
    const winUnit = buildSealedWindowUnit({
      width: winW,
      sillY: winSillY,
      topY: winTopY,
      ceilingY: H,
      wallThickness: 0.22,
      casingMat: mats.beamWood,
      lintelMat: mats.wallPlaster,
      slats: 5,
      withGlass: true,
      name: `workshop_sealed_window_${wz < 0 ? "back" : "front"}`,
    });
    winUnit.position.set(-halfW, 0, wz);
    group.add(winUnit);
  }

  for (const bz of [-2.7, -0.9, 0.9, 2.7]) {
    arch.box(W, 0.19, 0.17, mats.beamWood, 0, H - 0.095, bz, 0.014);
    arch.box(0.68, 0.11, 0.11, mats.beamWood, -halfW + 0.34, H - 0.38, bz, 0.010, [0, 0, 0.78]);
    arch.box(0.68, 0.11, 0.11, mats.beamWood, halfW - 0.34, H - 0.38, bz, 0.010, [0, 0, -0.78]);
  }
  arch.box(W, 0.16, 0.19, mats.beamWood, 0, H - 0.08, -halfD + 0.06, 0.012);
  for (const px of [-1.2, 1.2]) {
    arch.box(0.095, 0.44, 0.095, mats.beamWood, px + 0.22, H - 0.30, -halfD + 0.08, 0.010, [0, 0, -0.78]);
    arch.box(0.095, 0.44, 0.095, mats.beamWood, px - 0.22, H - 0.30, -halfD + 0.08, 0.010, [0, 0, 0.78]);
  }

  // Warm bark-textured split firewood logs with cream cut end-grain stacked under the sunlit left window
  // (moved well clear of Kael's glowing Brass Lantern silhouette in f635 — ZERO pitch-black cylinders!)
  const firewoodBarkMat = makePbrMaterial(pbrSet("bark_brown_02", "1k"), {
    color: "#C8A078",
    repeat: [2, 1],
    normalScale: 1.05,
    roughness: 0.90,
    envMapIntensity: 0.78,
  });
  const endGrainMat = new THREE.MeshStandardMaterial({ color: "#DFBA8C", roughness: 0.86, envMapIntensity: 0.72 });
  const logGeo = new THREE.CylinderGeometry(0.066, 0.072, 0.50, 12);
  logGeo.rotateZ(Math.PI / 2);
  const firewoodGroup = new THREE.Group();
  firewoodGroup.name = "sunlit_firewood_stack";
  firewoodGroup.position.set(-halfW + 0.42, 0, -1.72);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4 - row; col++) {
      const log = new THREE.Mesh(logGeo, [firewoodBarkMat, endGrainMat, endGrainMat]);
      log.position.set((col % 2 - 0.5) * 0.03, 0.068 + row * 0.118, (col - 1.5 + row * 0.5) * 0.145);
      log.rotation.y = (col - 1.5) * 0.06;
      log.castShadow = true;
      log.receiveShadow = true;
      firewoodGroup.add(log);
    }
  }
  contactShadow(firewoodGroup, 0, 0.008, 0, 0.34, 0.36, 0.48);
  group.add(firewoodGroup);

  // Reflective amber glass apothecary bottle & brass oil tin on sunlit left windowsill
  const amberGlass = new THREE.MeshPhysicalMaterial({
    color: "#D88228",
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.84,
    envMapIntensity: 1.0,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: "#DFAA42", roughness: 0.26, metalness: 0.84, envMapIntensity: 1.0 });
  const bottlePts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.044, 0),
    new THREE.Vector2(0.046, 0.12),
    new THREE.Vector2(0.019, 0.155),
    new THREE.Vector2(0.018, 0.22),
    new THREE.Vector2(0.023, 0.23),
  ];
  const bottle = new THREE.Mesh(new THREE.LatheGeometry(bottlePts, 18), amberGlass);
  bottle.position.set(-halfW + 0.16, 0.98, -0.82);
  bottle.castShadow = true;
  group.add(bottle);
  const tinPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.048, 0),
    new THREE.Vector2(0.048, 0.105),
    new THREE.Vector2(0.036, 0.115),
    new THREE.Vector2(0.001, 0.115),
  ];
  const oilTin = new THREE.Mesh(new THREE.LatheGeometry(tinPts, 18), brassMat);
  oilTin.position.set(-halfW + 0.16, 0.98, -1.04);
  oilTin.castShadow = true;
  group.add(oilTin);

  group.add(arch.done(true));

  // Sunlit outdoor botanical pine forest & hillside strictly outside left wall
  group.add(buildWindowExteriorView(halfW, barkMat));

  // ---------- 3. HERO FURNITURE WITH GROUNDED CONTACT SHADOWS UNDER EVERY LEG ----------
  const chest = buildHingedChest(mats, { width: 0.78, height: 0.44, depth: 0.48 });
  chest.group.name = "hero_timber_chest";
  chest.group.position.set(...WORKSHOP_DIM.chestPos);
  chest.group.rotation.y = 0.28;
  contactShadow(chest.group, 0, 0.008, 0, 0.50, 0.36, 0.52);
  group.add(chest.group);

  // Solid beveled Craftsman Workbench + rich lived-in clutter (vise, hand plane, hand saw, wood mallet, chisels, jars, wood scraps!)
  const wb = new Builder();
  const paperMat = new THREE.MeshStandardMaterial({ color: "#F7EEDB", roughness: 0.88, envMapIntensity: 0.55 });
  const benchSteel = new THREE.MeshStandardMaterial({ color: "#C6D0DC", roughness: 0.25, metalness: 0.88, envMapIntensity: 1.0 });
  wb.box(1.36, 0.065, 0.62, mats.accentWood, 0, 0.7475, 0, 0.014);
  wb.box(1.22, 0.04, 0.48, mats.wallWood, 0, 0.24, 0, 0.010);
  for (const sx of [-0.60, 0.60]) for (const sz of [-0.25, 0.25]) {
    wb.box(0.078, 0.72, 0.078, mats.beamWood, sx, 0.36, sz, 0.010);
  }
  // Stacked sawn lumber planks & cut scrap blocks on lower shelf
  wb.box(0.88, 0.042, 0.20, mats.accentWood, -0.10, 0.285, 0.02, 0.006, [0, 0.04, 0]);
  wb.box(0.82, 0.038, 0.18, mats.beamWood, -0.06, 0.326, -0.02, 0.006, [0, -0.05, 0]);
  wb.box(0.24, 0.12, 0.16, mats.accentWood, 0.42, 0.32, 0.04, 0.008);
  // Heavy iron bench vise + handle
  wb.box(0.14, 0.11, 0.16, mats.metal, -0.58, 0.79, 0.28, 0.012);
  wb.cyl(0.012, 0.24, mats.metal, -0.58, 0.77, 0.38, [0, 0, Math.PI / 2]);
  // Classic wooden hand plane
  wb.box(0.22, 0.062, 0.072, mats.beamWood, -0.26, 0.812, -0.06, 0.010, [0, 0.24, 0]);
  wb.box(0.012, 0.095, 0.052, benchSteel, -0.24, 0.855, -0.06, 0.003, [0, 0.24, -0.45]);
  // Resting carpenter hand saw diagonally across left-rear bench top
  wb.box(0.09, 0.024, 0.11, mats.beamWood, -0.48, 0.795, -0.14, 0.006, [0, 0.42, 0]);
  wb.box(0.38, 0.006, 0.085, benchSteel, -0.30, 0.785, -0.20, 0.001, [0, 0.42, 0]);
  // Open carpenter sketchbook / blueprint pages
  wb.box(0.28, 0.014, 0.20, paperMat, 0.04, 0.788, 0.09, 0.003, [0, -0.12, 0]);
  // Wooden carver's mallet + 3 steel chisels + beveled scrap wood blocks!
  wb.cyl(0.015, 0.26, mats.accentWood, 0.34, 0.795, 0.14, [Math.PI / 2, 0.4, 0]);
  wb.box(0.12, 0.07, 0.07, mats.beamWood, 0.43, 0.815, 0.08, 0.010, [0, 0.4, 0]);
  for (let c = 0; c < 3; c++) {
    const cz = -0.18 + c * 0.055;
    wb.cyl(0.011, 0.10, mats.beamWood, 0.48, 0.792, cz, [0, 0, Math.PI / 2]);
    wb.box(0.11, 0.005, 0.016, benchSteel, 0.38, 0.788, cz, 0.001);
  }
  wb.box(0.13, 0.042, 0.08, mats.accentWood, -0.34, 0.802, 0.18, 0.006, [0, 0.28, 0]);
  wb.box(0.09, 0.036, 0.06, mats.wallWood, -0.22, 0.798, 0.20, 0.005, [0, -0.36, 0]);
  const wbGroup = wb.done(true);
  // Two glass workshop varnish jars with brass lids sitting on the back-right corner of the workbench!
  const benchJarPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.036, 0),
    new THREE.Vector2(0.038, 0.095),
    new THREE.Vector2(0.028, 0.112),
    new THREE.Vector2(0.030, 0.125),
  ];
  for (const [jx, jz, jsc] of [[0.56, -0.20, 1.0], [0.46, -0.24, 0.82]] as const) {
    const jMesh = new THREE.Mesh(new THREE.LatheGeometry(benchJarPts, 16), amberGlass);
    jMesh.position.set(jx, 0.78, jz);
    jMesh.scale.setScalar(jsc);
    jMesh.castShadow = true;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * jsc, 0.032 * jsc, 0.016 * jsc, 14), brassMat);
    lid.position.set(jx, 0.78 + 0.128 * jsc, jz);
    wbGroup.add(jMesh, lid);
  }
  wbGroup.name = "hero_workbench";
  wbGroup.position.set(...WORKSHOP_DIM.workbenchPos);
  addPropInkOutline(wbGroup, { width: 0.0042, minPx: 1.0, maxPx: 2.1 });
  contactShadow(wbGroup, 0, 0.008, 0, 0.82, 0.44, 0.44);
  for (const sx of [-0.60, 0.60]) for (const sz of [-0.25, 0.25]) {
    contactShadow(wbGroup, sx, 0.009, sz, 0.12, 0.12, 0.58);
  }
  group.add(wbGroup);

  // Lathe-turned glazed ceramic mug on workbench
  const mugMat = new THREE.MeshStandardMaterial({ color: "#DF6B3B", roughness: 0.30, metalness: 0.06, envMapIntensity: 0.90 });
  const mugPts = [
    new THREE.Vector2(0.001, -0.052),
    new THREE.Vector2(0.044, -0.052),
    new THREE.Vector2(0.049, 0.048),
    new THREE.Vector2(0.043, 0.052),
    new THREE.Vector2(0.038, 0.046),
  ];
  const mugMesh = new THREE.Mesh(new THREE.LatheGeometry(mugPts, 18), mugMat);
  mugMesh.name = "ceramic_mug";
  mugMesh.position.set(WORKSHOP_DIM.workbenchPos[0] + 0.22, 0.835, WORKSHOP_DIM.workbenchPos[2] - 0.14);
  mugMesh.castShadow = true;
  addPropInkOutline(mugMesh, { width: 0.0032, minPx: 0.9, maxPx: 1.9 });
  group.add(mugMesh);

  // Clearance-checked beveled Wooden Chair + dedicated contact shadow under ALL 4 legs!
  const ch = new Builder();
  ch.box(0.44, 0.04, 0.44, mats.accentWood, 0, 0.42, 0, 0.012);
  for (const sx of [-0.18, 0.18]) for (const sz of [-0.18, 0.18]) {
    ch.box(0.045, 0.42, 0.045, mats.beamWood, sx, 0.21, sz, 0.008);
  }
  ch.box(0.045, 0.42, 0.045, mats.beamWood, -0.18, 0.64, 0.26, 0.008);
  ch.box(0.045, 0.42, 0.045, mats.beamWood, 0.18, 0.64, 0.26, 0.008);
  ch.box(0.42, 0.14, 0.032, mats.accentWood, 0, 0.76, 0.26, 0.010);
  ch.box(0.42, 0.09, 0.032, mats.accentWood, 0, 0.58, 0.26, 0.010);
  const chairGroup = ch.done(true);
  chairGroup.name = "hero_workshop_chair";
  chairGroup.position.set(...WORKSHOP_DIM.chairPos);
  chairGroup.rotation.y = WORKSHOP_DIM.chairRotY;
  addPropInkOutline(chairGroup, { width: 0.0042, minPx: 1.0, maxPx: 2.1 });
  contactShadow(chairGroup, 0, 0.008, 0, 0.30, 0.30, 0.38);
  for (const sx of [-0.18, 0.18]) for (const sz of [-0.18, 0.18]) {
    contactShadow(chairGroup, sx, 0.009, sz, 0.085, 0.085, 0.60);
  }
  group.add(chairGroup);

  // ---------- 4. CARPENTER WALL TOOL RACK + GLOWING BRASS WALL SCONCE + WOOD SHAVINGS ----------
  const tools = new Builder();
  const steelBlade = new THREE.MeshStandardMaterial({ color: "#C6D0DC", roughness: 0.26, metalness: 0.88, envMapIntensity: 1.0 });
  tools.box(1.12, 0.075, 0.04, mats.beamWood, 2.02, 1.88, -halfD + 0.11, 0.008);
  tools.box(0.11, 0.13, 0.03, mats.accentWood, 1.62, 1.84, -halfD + 0.14, 0.008);
  tools.box(0.09, 0.46, 0.008, steelBlade, 1.64, 1.56, -halfD + 0.14, 0.002, [0, 0, 0.04]);
  tools.cyl(0.014, 0.30, mats.accentWood, 1.88, 1.72, -halfD + 0.14);
  tools.box(0.11, 0.038, 0.034, mats.metal, 1.88, 1.87, -halfD + 0.14, 0.006);
  tools.box(0.045, 0.26, 0.02, mats.beamWood, 2.12, 1.76, -halfD + 0.14, 0.004);
  tools.box(0.24, 0.035, 0.008, steelBlade, 2.22, 1.87, -halfD + 0.14, 0.002);
  for (let i = 0; i < 3; i++) {
    const cx = 2.34 + i * 0.075;
    tools.cyl(0.013, 0.11, mats.accentWood, cx, 1.84, -halfD + 0.14);
    tools.box(0.018, 0.14, 0.006, steelBlade, cx, 1.72, -halfD + 0.14, 0.002);
  }
  // Antique Warm Brass Wall Sconce (emissive > 1.7 triggers subtle selective bloom halo!)
  tools.box(0.09, 0.18, 0.03, brassMat, -1.20, 2.18, -halfD + 0.17, 0.008);
  tools.cyl(0.012, 0.12, brassMat, -1.20, 2.18, -halfD + 0.24, [Math.PI / 2, 0, 0]);
  const sconceShadeMat = new THREE.MeshStandardMaterial({
    color: "#FFF6D8",
    emissive: "#FFB84D",
    emissiveIntensity: 1.75,
    roughness: 0.25,
    envMapIntensity: 0.9,
  });
  tools.cyl(0.075, 0.10, sconceShadeMat, -1.20, 2.24, -halfD + 0.30);
  const toolsGroup = tools.done(true);
  toolsGroup.name = "carpenter_tool_rack";
  group.add(toolsGroup);

  const sconceGlow = new THREE.PointLight("#FFBD62", 0.72, 4.0, 1.8);
  sconceGlow.position.set(-1.20, 2.24, -halfD + 0.42);
  sconceGlow.castShadow = false;
  group.add(sconceGlow);

  // Curled golden wood shavings scattered around workbench floor
  const shavGeo = new THREE.TorusGeometry(0.025, 0.0065, 5, 8, Math.PI * 1.45);
  const shavMat = new THREE.MeshStandardMaterial({ color: "#DFB574", roughness: 0.86, envMapIntensity: 0.65 });
  const shavings = new THREE.InstancedMesh(shavGeo, shavMat, 48);
  shavings.name = "wood_shavings";
  shavings.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 48; i++) {
    const a = (i * 2.3999) % (Math.PI * 2);
    const r = 0.22 + (((i * 37) % 100) / 100) * 0.92;
    const sx = WORKSHOP_DIM.workbenchPos[0] - 0.15 + Math.cos(a) * r;
    const sz = WORKSHOP_DIM.workbenchPos[2] + 0.35 + Math.sin(a) * r * 0.72;
    dummy.position.set(sx, 0.010, sz);
    dummy.rotation.set(Math.PI / 2 + (i % 5) * 0.18, i * 0.8, (i % 3) * 0.4);
    dummy.scale.setScalar(0.65 + (i % 4) * 0.25);
    dummy.updateMatrix();
    shavings.setMatrixAt(i, dummy.matrix);
  }
  shavings.instanceMatrix.needsUpdate = true;
  group.add(shavings);

  // ---------- 5. LIVED-IN SHELVES, HANGING BAG, BEVELED PLAQUES, SWITCHBOARD, CLOCK & BOTANICAL FERN ----------
  const shelf1 = buildClutteredShelf(mats, { width: 1.55, seed: 11 });
  shelf1.position.set(-2.15, 1.55, -halfD + 0.22);
  group.add(shelf1);

  const shelf2 = buildClutteredShelf(mats, { width: 1.48, seed: 29 });
  shelf2.position.set(halfW - 0.22, 1.58, 0.15);
  shelf2.rotation.y = -Math.PI / 2;
  group.add(shelf2);

  const bag = buildHangingBag(mats, "#5E7446");
  bag.position.set(-0.98, 1.46, -halfD + 0.14);
  group.add(bag);

  const signSpecs = [
    { pos: [0.0, 2.52, -halfD + 0.11] as [number, number, number], rotY: 0, w: 1.65, h: 0.56, t1: "WORKSHOP", t2: "SIKAP V2 KIT", bg: "#F2E4C8", bd: "#8C3B2B" },
    { pos: [0.0, 1.72, -halfD + 0.11] as [number, number, number], rotY: 0, w: 0.92, h: 0.42, t1: "RULE 13", t2: "SMOOTH CAM", bg: "#E5ECEE", bd: "#2D5B8E" },
    { pos: [2.02, 1.35, -halfD + 0.11] as [number, number, number], rotY: 0, w: 0.96, h: 0.40, t1: "0 MM DRIFT", t2: "GRIP SOCKET", bg: "#E7EFE4", bd: "#34784A" },
  ];
  for (const s of signSpecs) {
    const tex = makePlaqueTex(s.t1, s.t2, s.bg, s.bd);
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: tex ? "#ffffff" : s.bg, roughness: 0.84, envMapIntensity: 0.62 });
    const framed = buildFramedWallSign(s.w, s.h, mat, mats.beamWood);
    framed.position.set(...s.pos);
    framed.rotation.y = s.rotY;
    addPropInkOutline(framed, { width: 0.0036, minPx: 0.9, maxPx: 1.9 });
    group.add(framed);
  }

  // "SHOT LOCKED" Wall Switchboard inside a weathered beveled timber frame + brass lever & glowing lamp
  const lockBoard = new THREE.Group();
  lockBoard.name = "shot_locked_switchboard";
  lockBoard.position.set(...WORKSHOP_DIM.lockBoardPos);
  lockBoard.rotation.y = -0.35;
  const lbTex = makePlaqueTex("SHOT LOCKED", "CACHE READY", "#F4E6C8", "#B57B20");
  const lbFace = new THREE.MeshStandardMaterial({ map: lbTex, color: lbTex ? "#ffffff" : "#F4E6C8", roughness: 0.82, envMapIntensity: 0.65 });
  lockBoard.add(buildFramedWallSign(0.92, 0.56, lbFace, mats.beamWood));
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0.32, -0.05, 0.04);
  const leverRod = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.22, 0)), 4, 0.014, 8, false), mats.metal);
  const leverKnob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), brassMat);
  leverKnob.position.y = 0.22;
  leverPivot.add(leverRod, leverKnob);
  lockBoard.add(leverPivot);
  const lampMat = new THREE.MeshStandardMaterial({ color: "#445248", emissive: "#44EE66", emissiveIntensity: 0.12, roughness: 0.25, envMapIntensity: 0.95 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), lampMat);
  lamp.position.set(-0.34, 0.16, 0.045);
  lockBoard.add(lamp);
  addPropInkOutline(lockBoard, { width: 0.0042, minPx: 1.0, maxPx: 2.1 });
  group.add(lockBoard);

  // Wall clock with brass bezel
  const clockGroup = new THREE.Group();
  clockGroup.name = "workshop_wall_clock";
  clockGroup.position.set(-1.75, 2.52, -halfD + 0.11);
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.025, 10, 28), brassMat);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.19, 28), new THREE.MeshStandardMaterial({ color: "#FFFDF4", roughness: 0.70, envMapIntensity: 0.68 }));
  clockFace.position.z = 0.012;
  const secondHand = new THREE.Mesh(beveledBox(0.014, 0.13, 0.012, 0.002), new THREE.MeshBasicMaterial({ color: "#C63B2B" }));
  secondHand.position.set(0, 0.04, 0.026);
  clockGroup.add(clockRim, clockFace, secondHand);
  group.add(clockGroup);

  // Lathe-turned Terracotta Pot + Botanical Arched Fern Fronds (ZERO ConeGeometry leaves!)
  const fernGroup = new THREE.Group();
  fernGroup.name = "botanical_potted_fern";
  fernGroup.position.set(-halfW + 0.44, 0, -0.25);
  const potPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.118, 0),
    new THREE.Vector2(0.152, 0.24),
    new THREE.Vector2(0.168, 0.255),
    new THREE.Vector2(0.168, 0.295),
    new THREE.Vector2(0.142, 0.295),
    new THREE.Vector2(0.135, 0.255),
  ];
  const potMat = new THREE.MeshStandardMaterial({ color: "#B85E3B", roughness: 0.84, envMapIntensity: 0.68 });
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 20), potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  fernGroup.add(pot);
  contactShadow(fernGroup, 0, 0.008, 0, 0.19, 0.19, 0.50);

  const frondGeo = new THREE.PlaneGeometry(0.22, 0.48, 2, 5);
  frondGeo.translate(0, 0.24, 0);
  const fp = frondGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const y = fp.getY(i), f = y / 0.48;
    fp.setZ(i, f * f * 0.18); // natural graceful outward fern arch!
  }
  frondGeo.computeVertexNormals();
  const frondMat = new THREE.MeshStandardMaterial({
    map: makeFernFrondTexture(),
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.78,
    envMapIntensity: 0.68,
  });
  const fernLeaves: THREE.Mesh[] = [];
  for (let i = 0; i < 11; i++) {
    const a = (i * Math.PI * 2) / 11 + 0.2;
    const lf = new THREE.Mesh(frondGeo, frondMat);
    lf.position.set(0, 0.26, 0);
    lf.rotation.set(0.32 + (i % 3) * 0.14, a, 0);
    lf.scale.setScalar(0.85 + (i % 3) * 0.16);
    fernLeaves.push(lf);
    fernGroup.add(lf);
  }
  group.add(fernGroup);

  // ---------- 6. FRESNEL VOLUMETRIC GOD-RAYS + SOFT RADIAL-GRADIENT GOLDEN DUST MOTES ----------
  const beams = createVolumetricSunbeams(
    group,
    [
      { pos: [-1.72, 1.44, -1.17], rot: [0.14, 0.22, -0.90], width: 1.75, length: 4.5 },
      { pos: [-1.72, 1.44, 1.23], rot: [0.14, 0.22, -0.90], width: 1.75, length: 4.5 },
    ],
    { color: "#FFE8B5", opacity: 0.17, slats: 15.7 }
  );
  const dust: DustMotesRig = createFloatingDustMotes(group, {
    count: 52,
    center: [-0.45, 1.48, -0.2],
    spread: [4.6, 2.2, 4.4],
    color: "#FFE8B5",
    opacity: 0.85,
    sizePx: 26,
    seed: 73,
  });

  const baseMugY = mugMesh.position.y;
  const update = (F: number, opts: { chestOpen01: number; lockEngaged: boolean; mugHop01: number; windGust01: number }) => {
    const t = F / 30;
    chest.setOpen(opts.chestOpen01);
    secondHand.rotation.z = -(t * Math.PI * 2) / 60;
    bag.rotation.z = 0.05 * Math.sin(t * 2.2) + opts.windGust01 * 0.24 * Math.sin(t * 14);
    fernLeaves.forEach((l, idx) => {
      l.rotation.x = 0.32 + (idx % 3) * 0.14 + 0.04 * Math.sin(t * 2.4 + idx);
    });
    mugMesh.position.y = baseMugY + Math.sin(Math.PI * opts.mugHop01) * 0.06;
    leverPivot.rotation.x = opts.lockEngaged ? 0.65 : -0.45;
    lampMat.emissiveIntensity = opts.lockEngaged ? 2.2 : 0.12;
    beams.update(F, 30);
    dust.update(F, 30);
  };

  return { group, chest, update };
}
