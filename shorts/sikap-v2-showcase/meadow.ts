// sikap-v2-showcase · PLACE A: CINEMA-GRADE SUNLIT ALPINE MEADOW (Beat 1, 0–8.1 s)
// Complies 100% with Cinema Realism Upgrades 1–6 (ZERO ConeGeometry / ZERO raw untextured BoxGeometry!):
//  - Undulating terrain (strictly flat y=0 in hero walk corridor) with Poly Haven `grass_ground` PBR + IBL
//  - Organic S-curving `dirt_floor` PBR trail with feathered alpha shoulders + 90 sculpted pebbles
//  - Botanical multi-branch alpine spruce/pine trees: curved TubeGeometry trunks + `bark_brown_02` PBR +
//    high-density instanced alpha-tested botanical pine-needle branch sprig cards (ZERO cones!)
//  - Smooth multi-ridge displaced alpine foothills & distant snow-crested peaks under real HDRI sky dome
//  - Sculpted angular `mossy_rock` PBR boulders with grounded contact shadows
//  - Beveled rustic split-rail timber fence & beveled carved "V2 ENGINE" signpost (`beveledBox` + PBR)
//  - 640 clustered rich-green grass blades, delicate alpine wildflowers, & soft radial-gradient sunlit pollen sprites!
import * as THREE from "three";
import { beveledBox, makePbrMaterial, pbrSet } from "../../kit/materials";
import { paintedWood } from "../../kit/painted_wood";
import { addPropInkOutline } from "../../kit/prop_ink";
import { contactShadow, createFloatingDustMotes, type DustMotesRig } from "../../kit/light";

export interface MeadowRig {
  group: THREE.Group;
  update: (frame: number) => void;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function meadowHeight(x: number, z: number): number {
  const flatMaskX = THREE.MathUtils.smoothstep(Math.abs(x), 1.35, 3.8);
  const flatMaskZ = z > 1.4 ? 0 : THREE.MathUtils.smoothstep(-z, 2.0, 5.2);
  const mask = Math.max(flatMaskX, flatMaskZ);
  const roll =
    0.36 * Math.sin(x * 0.26 + 0.4) * Math.cos(z * 0.20 - 0.3) +
    0.20 * Math.sin(x * 0.58 - z * 0.42) +
    Math.max(0, (-z - 3.6) * 0.13) +
    Math.max(0, (Math.abs(x) - 3.4) * 0.11);
  return Math.max(0, roll * mask);
}

/** High-detail botanical pine-needle branch sprig texture (alpha-tested layered needles on woody twigs — ZERO cones!). */
let cachedPineSprigTex: THREE.CanvasTexture | null = null;
export function getPineSprigTexture(): THREE.CanvasTexture | null {
  if (cachedPineSprigTex || typeof document === "undefined") return cachedPineSprigTex;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 512, 512);

  const rnd = mulberry32(909);
  const drawBranchlet = (x0: number, y0: number, ang: number, len: number, needleLen: number) => {
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;
    // Woody twig spine
    g.strokeStyle = "#4A3524";
    g.lineWidth = Math.max(2, len * 0.04);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();

    // Dense sprays of individual tapered evergreen needles along both sides of the twig!
    const steps = Math.floor(len / 3.2);
    for (let s = 0; s <= steps; s++) {
      const f = s / Math.max(1, steps);
      const bx = x0 + (x1 - x0) * f;
      const by = y0 + (y1 - y0) * f;
      for (const side of [-1, 1]) {
        const na = ang + side * (0.48 + rnd() * 0.42) + (rnd() - 0.5) * 0.18;
        const nl = needleLen * (0.65 + 0.45 * Math.sin(f * Math.PI * 0.9 + 0.15)) * (0.8 + rnd() * 0.4);
        const shade = Math.floor(rnd() * 3);
        g.strokeStyle =
          shade === 0 ? "#244A29" : shade === 1 ? "#356634" : f > 0.55 ? "#5A8B45" : "#44783C";
        g.lineWidth = 2.6 + rnd() * 1.4;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx + Math.cos(na) * nl, by + Math.sin(na) * nl);
        g.stroke();
      }
    }
  };

  // Central drooping bough radiating 7 organic feathery branchlets (fan-shaped conifer spray!)
  const baseX = 256, baseY = 470;
  drawBranchlet(baseX, baseY, -Math.PI / 2, 390, 44);
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tier = Math.floor(i / 2);
    const startY = 430 - tier * 105;
    const spreadAng = -Math.PI / 2 + side * (0.42 + (2 - tier) * 0.18);
    const branchLen = 215 - tier * 34;
    drawBranchlet(baseX, startY, spreadAng, branchLen, 38 - tier * 4);
  }

  cachedPineSprigTex = new THREE.CanvasTexture(c);
  cachedPineSprigTex.colorSpace = THREE.SRGBColorSpace;
  cachedPineSprigTex.anisotropy = 8;
  return cachedPineSprigTex;
}

/** Builds a curved, drooping foliage sprig geometry (never flat 2D planes — 3D cupped bough sprays!). */
export function makeCuppedSprigGeo(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1.15, 1.15, 3, 3);
  geo.translate(0, 0.52, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const zCurve = -0.18 * (y * y) + 0.14 * Math.abs(x);
    p.setZ(i, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds a realistic botanical conifer tree: curved TubeGeometry bark trunk + 38 layered cupped pine-needle sprig sprays! */
export function buildBotanicalConifer(
  scale: number,
  barkMat: THREE.Material,
  foliageMat: THREE.Material,
  sprigGeo: THREE.BufferGeometry,
  rand: () => number,
  castShadow = true
): THREE.Group {
  const tree = new THREE.Group();
  tree.name = "botanical_spruce_tree";
  const h = 4.8 * scale;

  // Curved organic bark trunk via CatmullRomCurve3 + TubeGeometry (ZERO CylinderGeometry!)
  const leanX = (rand() - 0.5) * 0.16 * scale;
  const leanZ = (rand() - 0.5) * 0.14 * scale;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.4, h * 0.35, leanZ * 0.3),
    new THREE.Vector3(leanX * 0.9, h * 0.72, leanZ * 0.8),
    new THREE.Vector3(leanX * 1.1, h * 0.96, leanZ),
  ]);
  const trunkGeo = new THREE.TubeGeometry(curve, 12, 0.11 * scale, 8, false);
  // Taper trunk smoothly from sturdy flared root to slender crown leader!
  const tp = trunkGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i);
    const f = THREE.MathUtils.clamp(y / h, 0, 1);
    const center = curve.getPoint(f);
    const taper = f < 0.08 ? 1.55 - f * 4.5 : 1.18 * (1 - f * 0.78);
    tp.setXYZ(i, center.x + (tp.getX(i) - center.x) * taper, y, center.z + (tp.getZ(i) - center.z) * taper);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // 42 overlapping drooping botanical needle-sprig cards spiraling from lower skirt to feathered leader crown!
  const whorls = 9;
  const matrices: THREE.Matrix4[] = [];
  const colors: THREE.Color[] = [];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  for (let w = 0; w < whorls; w++) {
    const frac = w / (whorls - 1);
    const y = (0.85 + frac * 3.55) * scale;
    const center = curve.getPoint(THREE.MathUtils.clamp(y / h, 0, 1));
    const count = w === whorls - 1 ? 3 : 5 + (w % 2);
    const boughScale = (1.32 * (1 - frac * 0.72) + 0.24) * scale;

    for (let b = 0; b < count; b++) {
      const ang = (b / count) * Math.PI * 2 + w * 0.88 + (rand() - 0.5) * 0.35;
      dummy.position.set(
        center.x + Math.cos(ang) * 0.08 * scale,
        y + (rand() - 0.5) * 0.10 * scale,
        center.z + Math.sin(ang) * 0.08 * scale
      );
      // Pitch outward and slightly downward like real snow-shedding alpine spruce boughs!
      dummy.rotation.order = "YXZ";
      dummy.rotation.set(
        1.08 - frac * 0.42 + (rand() - 0.5) * 0.14,
        ang,
        (rand() - 0.5) * 0.24
      );
      dummy.scale.set(boughScale * (0.9 + rand() * 0.22), boughScale * (0.88 + rand() * 0.22), boughScale);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());

      // Shaded deep pine underneath, warm sunlit olive-green toward crown!
      col.setHSL(0.28 + (rand() - 0.5) * 0.04, 0.36 + frac * 0.12, 0.62 + frac * 0.28 + (rand() - 0.5) * 0.10);
      colors.push(col.clone());
    }
  }

  const inst = new THREE.InstancedMesh(sprigGeo, foliageMat, matrices.length);
  inst.castShadow = castShadow;
  inst.receiveShadow = true;
  for (let i = 0; i < matrices.length; i++) {
    inst.setMatrixAt(i, matrices[i]);
    inst.setColorAt(i, colors[i]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  tree.add(inst);

  return tree;
}

function makeTrailAlphaMap(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000000";
  g.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y++) {
    const ny = y / 512;
    const edgeL = 44 + Math.sin(ny * 26) * 14 + Math.cos(ny * 59) * 8;
    const edgeR = 212 + Math.cos(ny * 23 + 1.2) * 14 + Math.sin(ny * 51) * 8;
    const grad = g.createLinearGradient(edgeL - 26, 0, edgeR + 26, 0);
    grad.addColorStop(0.0, "rgba(0,0,0,0)");
    grad.addColorStop(0.16, "rgba(255,255,255,0.92)");
    grad.addColorStop(0.50, "rgba(255,255,255,1.0)");
    grad.addColorStop(0.84, "rgba(255,255,255,0.92)");
    grad.addColorStop(1.0, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function sculptOrganicGeo(geo: THREE.BufferGeometry, amp: number, freq: number, seed: number): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n =
      Math.sin(x * freq + seed) * Math.cos(y * freq * 1.3 + seed * 0.7) * Math.sin(z * freq * 0.9 - seed * 0.4) +
      0.45 * Math.cos((x + z) * freq * 2.1 + seed * 1.3);
    const s = 1 + n * amp;
    pos.setXYZ(i, x * s, y * (1 + n * amp * 0.55), z * s);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeWoodenSignTex(line1: string, line2: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#8F5A32";
  g.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 6) {
    g.fillStyle = y % 12 === 0 ? "rgba(55,28,12,0.16)" : "rgba(230,185,130,0.08)";
    g.fillRect(0, y, 512, 3);
  }
  g.strokeStyle = "#3E2212";
  g.lineWidth = 14;
  g.strokeRect(8, 8, 496, 240);
  g.fillStyle = "#2E2926";
  for (const [bx, by] of [[28, 28], [484, 28], [28, 228], [484, 228]]) {
    g.beginPath();
    g.arc(bx, by, 8, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#FFF7E8";
  g.strokeStyle = "#2B1B12";
  g.lineWidth = 9;
  g.font = "900 70px Arial Black, sans-serif";
  g.textAlign = "center";
  g.strokeText(line1, 256, 118);
  g.fillText(line1, 256, 118);
  g.fillStyle = "#FFD23A";
  g.font = "bold 44px Arial Black, sans-serif";
  g.strokeText(line2, 256, 190);
  g.fillText(line2, 256, 190);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildSunlitMeadow(): MeadowRig {
  const group = new THREE.Group();
  group.name = "cinema_sunlit_alpine_meadow";
  const rand = mulberry32(4207);

  // ---------- 1. REAL POLY HAVEN CC0 PBR MATERIALS WITH IBL ----------
  const grassMat = makePbrMaterial(pbrSet("grass_ground", "1k"), {
    color: "#88B25B",
    repeat: [11, 11],
    normalScale: 0.9,
    roughness: 0.94,
    envMapIntensity: 0.65,
  });

  const dPbr = pbrSet("dirt_floor", "1k");
  for (const t of [dPbr.col, dPbr.nor, dPbr.rough]) t.repeat.set(2, 9);
  const trailMat = new THREE.MeshStandardMaterial({
    color: "#C4A37E",
    map: dPbr.col,
    normalMap: dPbr.nor,
    normalScale: new THREE.Vector2(0.98, 0.98),
    roughnessMap: dPbr.rough,
    roughness: 0.95,
    envMapIntensity: 0.62,
    alphaMap: makeTrailAlphaMap(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const barkMat = makePbrMaterial(pbrSet("bark_brown_02", "1k"), {
    color: "#8D7058",
    repeat: [1.5, 4],
    normalScale: 1.15,
    roughness: 0.95,
    envMapIntensity: 0.68,
  });

  const rockMat = makePbrMaterial(pbrSet("mossy_rock", "1k"), {
    color: "#A4A99A",
    repeat: [1.5, 1.5],
    normalScale: 1.1,
    roughness: 0.90,
    envMapIntensity: 0.72,
  });

  const fenceWoodMat = makePbrMaterial(pbrSet("oak_wood_planks", "1k"), {
    color: "#A67C52",
    repeat: [1, 2],
    normalScale: 0.88,
    roughness: 0.88,
    envMapIntensity: 0.74,
  });

  const sprigTex = getPineSprigTexture();
  const foliageMat = new THREE.MeshStandardMaterial({
    map: sprigTex,
    color: "#ffffff",
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.65,
  });

  // ---------- 2. UNDULATING ALPINE TERRAIN (FLAT y=0 IN HERO WALK CORRIDOR) ----------
  const terrainGeo = new THREE.PlaneGeometry(52, 52, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    tPos.setY(i, meadowHeight(tPos.getX(i), tPos.getZ(i)));
  }
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, grassMat);
  terrain.name = "alpine_terrain";
  terrain.receiveShadow = true;
  group.add(terrain);

  // ---------- 3. ORGANIC CURVING DIRT FOOTPATH + PEBBLES ----------
  const trailGeo = new THREE.PlaneGeometry(1.68, 14.5, 12, 48);
  trailGeo.rotateX(-Math.PI / 2);
  const trPos = trailGeo.attributes.position;
  for (let i = 0; i < trPos.count; i++) {
    const lx = trPos.getX(i), lz = trPos.getZ(i);
    const curveX = Math.sin((lz + 0.5) * 0.30) * 0.34 * THREE.MathUtils.smoothstep(Math.abs(lz), 0.9, 3.6);
    const wx = lx + curveX;
    const wz = lz - 1.5;
    trPos.setXYZ(i, wx, meadowHeight(wx, wz) + 0.008, wz);
  }
  trailGeo.computeVertexNormals();
  const trail = new THREE.Mesh(trailGeo, trailMat);
  trail.name = "dirt_trail";
  trail.receiveShadow = true;
  group.add(trail);

  const pebGeo = sculptOrganicGeo(new THREE.DodecahedronGeometry(0.032, 0), 0.28, 12, 7);
  const pebMat = new THREE.MeshStandardMaterial({ color: "#9C988E", roughness: 0.90, envMapIntensity: 0.65 });
  const pebbles = new THREE.InstancedMesh(pebGeo, pebMat, 90);
  pebbles.name = "trail_pebbles";
  pebbles.castShadow = true;
  pebbles.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  for (let i = 0; i < 90; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const pz = -4.2 + rand() * 7.0;
    const px = side * (0.48 + rand() * 0.52) + Math.sin((pz + 1.5) * 0.30) * 0.22;
    const py = meadowHeight(px, pz) + 0.008;
    dummy.position.set(px, py, pz);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(0.5 + rand() * 1.1, 0.35 + rand() * 0.55, 0.5 + rand() * 1.1);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
    tmpCol.setHSL(0.09 + rand() * 0.05, 0.08 + rand() * 0.08, 0.44 + rand() * 0.22);
    pebbles.setColorAt(i, tmpCol);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
  group.add(pebbles);

  // ---------- 4. TEXTURED ROLLING ALPINE FOOTHILLS + DISTANT TREE-LINE SILHOUETTE + SNOW-CRESTED PEAKS ----------
  const hillPbr = pbrSet("grass_ground", "1k");
  for (const t of [hillPbr.col, hillPbr.nor, hillPbr.rough]) t.repeat.set(14, 5);
  const buildMountainRange = (
    name: string,
    zBase: number,
    width: number,
    maxH: number,
    seed: number,
    baseCol: THREE.Color,
    ridgeCol: THREE.Color,
    snowCol: THREE.Color | null,
    texturedHill = false
  ) => {
    const geo = new THREE.PlaneGeometry(width, 13, 84, 18);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const zEnv = Math.pow(Math.max(0, Math.cos((z / 6.5) * (Math.PI / 2))), 1.25);
      const ridge =
        0.46 * Math.sin(x * 0.14 + seed) +
        0.30 * Math.cos(x * 0.29 - seed * 1.4) +
        0.18 * Math.sin(x * 0.62 + z * 0.4 + seed * 2.1) +
        0.12 * Math.cos(x * 1.15 - z * 0.7);
      const h = Math.max(0, (0.50 + 0.50 * ridge) * maxH * zEnv);
      pos.setY(i, h - 0.35);
      const hNorm = THREE.MathUtils.clamp(h / Math.max(0.1, maxH), 0, 1);
      c.copy(baseCol).lerp(ridgeCol, THREE.MathUtils.smoothstep(hNorm, 0.12, 0.76));
      if (snowCol) {
        const snowThresh = 0.64 + 0.10 * Math.sin(x * 0.75 + seed) + 0.06 * Math.cos(x * 1.6);
        c.lerp(snowCol, THREE.MathUtils.smoothstep(hNorm, snowThresh, snowThresh + 0.14));
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      ...(texturedHill
        ? {
            map: hillPbr.col,
            normalMap: hillPbr.nor,
            normalScale: new THREE.Vector2(0.95, 0.95),
            roughnessMap: hillPbr.rough,
          }
        : {}),
      roughness: 0.95,
      envMapIntensity: 0.58,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.position.set(0, 0, zBase);
    mesh.receiveShadow = texturedHill;
    return mesh;
  };
  group.add(buildMountainRange("alpine_foothills", -14.8, 46, 3.6, 1.2, new THREE.Color("#6B9452"), new THREE.Color("#8DB26B"), null, true));
  group.add(buildMountainRange("alpine_distant_peaks", -25.0, 62, 9.8, 4.1, new THREE.Color("#5E7A8D"), new THREE.Color("#849CB0"), new THREE.Color("#EBF2F8"), false));

  // Distant botanical pine tree-line silhouette cresting the rolling foothills behind Kael (1 draw call!)
  const sprigGeo = makeCuppedSprigGeo();
  const treelineMat = new THREE.MeshStandardMaterial({
    map: sprigTex,
    color: "#4F785A",
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.92,
    envMapIntensity: 0.55,
  });
  const TREELINE_N = 64;
  const treeline = new THREE.InstancedMesh(sprigGeo, treelineMat, TREELINE_N);
  treeline.name = "distant_treeline_silhouette";
  for (let i = 0; i < TREELINE_N; i++) {
    const frac = i / (TREELINE_N - 1);
    const tx = -12.5 + frac * 25.0 + (rand() - 0.5) * 0.55;
    const tz = -12.5 - rand() * 3.8;
    const ridgeH = 1.15 + 0.72 * Math.sin(tx * 0.14 + 1.2) + 0.45 * Math.cos(tx * 0.29 - 1.68);
    const ty = Math.max(0.45, ridgeH);
    const sc = 1.65 + rand() * 1.25;
    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(-0.08 + (rand() - 0.5) * 0.15, (rand() - 0.5) * 0.8, (rand() - 0.5) * 0.12);
    dummy.scale.set(sc * 0.72, sc * 1.45, sc * 0.72);
    dummy.updateMatrix();
    treeline.setMatrixAt(i, dummy.matrix);
    tmpCol.setHSL(0.32 + (rand() - 0.5) * 0.05, 0.28 + rand() * 0.12, 0.62 + rand() * 0.22);
    treeline.setColorAt(i, tmpCol);
  }
  treeline.instanceMatrix.needsUpdate = true;
  if (treeline.instanceColor) treeline.instanceColor.needsUpdate = true;
  group.add(treeline);

  // ---------- 5. FLANKING BOTANICAL CONIFER FOREST (ZERO CONES!) ----------
  const spruceCoords: [number, number, number][] = [
    [-2.55, -3.75, 1.05],
    [-4.05, -5.05, 1.24],
    [-2.15, -7.05, 1.32],
    [-5.05, -2.15, 1.12],
    [2.65, -3.95, 1.08],
    [4.15, -5.30, 1.26],
    [2.40, -7.35, 1.34],
    [4.95, -2.05, 1.15],
  ];
  for (const [px, pz, sc] of spruceCoords) {
    const spruce = buildBotanicalConifer(sc, barkMat, foliageMat, sprigGeo, rand, true);
    spruce.position.set(px, meadowHeight(px, pz) - 0.04, pz);
    spruce.rotation.y = rand() * Math.PI * 2;
    group.add(spruce);
  }

  // ---------- 6. SCULPTED MOSSY BOULDERS WITH GROUNDED CONTACT SHADOWS ----------
  const boulderSpecs: [number, number, number, [number, number, number]][] = [
    [-1.42, 1.22, 0.34, [1.35, 0.76, 1.10]],
    [-1.82, 0.85, 0.21, [1.15, 0.82, 1.00]],
    [1.48, 0.92, 0.27, [1.22, 0.70, 1.05]],
    [1.82, -0.35, 0.38, [1.35, 0.78, 1.12]],
    [-2.25, -1.45, 0.44, [1.28, 0.82, 1.10]],
    [0.64, -2.35, 0.26, [1.25, 0.66, 0.95]],
  ];
  boulderSpecs.forEach(([bx, bz, br, bsc], i) => {
    const bGeo = sculptOrganicGeo(new THREE.IcosahedronGeometry(br, 2), 0.24, 4.2, 55 + i * 13);
    const rock = new THREE.Mesh(bGeo, rockMat);
    rock.name = `mossy_boulder_${i}`;
    rock.scale.set(...bsc);
    const groundY = meadowHeight(bx, bz);
    rock.position.set(bx, groundY + br * bsc[1] * 0.44, bz);
    rock.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
    contactShadow(group, bx, groundY + 0.006, bz, br * bsc[0] * 1.15, br * bsc[2] * 1.15, 0.48);
  });

  // ---------- 7. BEVELED RUSTIC SPLIT-RAIL FENCE & CARVED "V2 ENGINE" SIGNPOST ----------
  const fenceGroup = new THREE.Group();
  fenceGroup.name = "beveled_split_rail_fence";
  const postGeo = beveledBox(0.13, 0.96, 0.13, 0.018);
  const railGeo = beveledBox(1.56, 0.085, 0.065, 0.012);
  for (const fx of [-2.85, -1.45, 1.55, 2.95]) {
    const fy = meadowHeight(fx, -2.35);
    const post = new THREE.Mesh(postGeo, barkMat);
    post.position.set(fx, fy + 0.45, -2.35);
    post.rotation.set((rand() - 0.5) * 0.04, (rand() - 0.5) * 0.1, (rand() - 0.5) * 0.05);
    post.castShadow = true;
    post.receiveShadow = true;
    fenceGroup.add(post);
    contactShadow(fenceGroup, fx, fy + 0.006, -2.35, 0.18, 0.18, 0.42);
  }
  for (const [rx, ry] of [[-2.15, 0.72], [-2.15, 0.38], [2.25, 0.72], [2.25, 0.38]]) {
    const rail = new THREE.Mesh(railGeo, fenceWoodMat);
    rail.position.set(rx, meadowHeight(rx, -2.35) + ry, -2.35);
    rail.rotation.z = (rand() - 0.5) * 0.03;
    rail.castShadow = true;
    rail.receiveShadow = true;
    fenceGroup.add(rail);
  }
  group.add(fenceGroup);

  const signPost = new THREE.Mesh(beveledBox(0.11, 1.38, 0.11, 0.016), barkMat);
  signPost.name = "signpost_timber";
  signPost.position.set(0.88, 0.69, -0.95);
  signPost.castShadow = true;
  signPost.receiveShadow = true;
  group.add(signPost);

  const woodEdgeMat = paintedWood({ base: "#7A4C2A", width: 0.14, metres: 1.0, seed: 44, rough: 0.88 });
  const signTex = makeWoodenSignTex("V2 ENGINE", "SIKAP KIT");
  const signFace = new THREE.MeshStandardMaterial({
    map: signTex,
    color: signTex ? "#ffffff" : "#8F5A32",
    roughness: 0.82,
    envMapIntensity: 0.68,
  });
  const signBoard = new THREE.Mesh(beveledBox(0.84, 0.40, 0.055, 0.010), signFace);
  signBoard.name = "v2_engine_signboard";
  signBoard.position.set(0.88, 1.18, -0.91);
  signBoard.rotation.y = -0.22;
  signBoard.castShadow = true;
  signBoard.receiveShadow = true;
  // Subtle wood frame collar behind sign
  const signBack = new THREE.Mesh(beveledBox(0.86, 0.42, 0.035, 0.010), woodEdgeMat);
  signBack.position.set(0, 0, -0.02);
  signBoard.add(signBack);
  addPropInkOutline(signBoard, { width: 0.0045, minPx: 1.0, maxPx: 2.2 });
  group.add(signBoard);
  contactShadow(group, 0.88, 0.008, -0.95, 0.36, 0.36, 0.46);

  // ---------- 8. 640 CLUSTERED RICH-GREEN GRASS BLADES + DELICATE ALPINE WILDFLOWERS ----------
  const bladeGeo = new THREE.PlaneGeometry(0.024, 0.21, 1, 3);
  bladeGeo.translate(0, 0.105, 0);
  const blPos = bladeGeo.attributes.position;
  for (let i = 0; i < blPos.count; i++) {
    const y = blPos.getY(i), frac = y / 0.21;
    blPos.setX(i, blPos.getX(i) * (1 - frac * 0.90));
    blPos.setZ(i, frac * frac * 0.055);
  }
  bladeGeo.computeVertexNormals();
  const bladeMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, envMapIntensity: 0.55, side: THREE.DoubleSide });
  const GRASS_N = 640;
  const grassInst = new THREE.InstancedMesh(bladeGeo, bladeMat, GRASS_N);
  grassInst.name = "meadow_grass_tufts";
  grassInst.receiveShadow = true;
  const grassData: { x: number; y: number; z: number; ry: number; scY: number; ph: number }[] = [];
  const tuftCenters: [number, number][] = [];
  for (let t = 0; t < 128; t++) {
    if (t < 16) {
      const anchors: [number, number][] = [[0.88, -0.95], [-1.45, -2.35], [1.55, -2.35], [-1.42, 1.22], [1.48, 0.92]];
      const a = anchors[t % anchors.length];
      tuftCenters.push([a[0] + (rand() - 0.5) * 0.45, a[1] + (rand() - 0.5) * 0.45]);
    } else {
      const side = t % 2 === 0 ? -1 : 1;
      const gz = -4.5 + rand() * 6.8;
      const trailC = Math.sin((gz + 1.5) * 0.30) * 0.24;
      tuftCenters.push([trailC + side * (0.64 + Math.pow(rand(), 1.35) * 3.1), gz]);
    }
  }
  for (let i = 0; i < GRASS_N; i++) {
    const tc = tuftCenters[Math.floor(i / 5)];
    const gx = tc[0] + (rand() - 0.5) * 0.14;
    const gz = tc[1] + (rand() - 0.5) * 0.14;
    const gy = meadowHeight(gx, gz);
    const scY = 0.55 + rand() * 0.85;
    const ry = rand() * Math.PI * 2;
    const ph = rand() * Math.PI * 2;
    grassData.push({ x: gx, y: gy, z: gz, ry, scY, ph });
    dummy.position.set(gx, gy, gz);
    dummy.rotation.set(0.08 * (rand() - 0.5), ry, 0.12 * (rand() - 0.5));
    dummy.scale.set(0.85 + rand() * 0.45, scY, 1);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    tmpCol.setHSL(0.24 + rand() * 0.06, 0.48 + rand() * 0.18, 0.15 + rand() * 0.14);
    grassInst.setColorAt(i, tmpCol);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  const budGeo = new THREE.SphereGeometry(0.015, 6, 5);
  budGeo.scale(1.2, 0.55, 1.2);
  const flowerMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.86, envMapIntensity: 0.6 });
  const FLOWER_N = 160;
  const flowers = new THREE.InstancedMesh(budGeo, flowerMat, FLOWER_N);
  flowers.name = "alpine_wildflowers";
  const flowerPalette = ["#F5C836", "#FFF7DE", "#F5C836", "#F09C34", "#B89EE6", "#FFF7DE"];
  for (let i = 0; i < FLOWER_N; i++) {
    const tc = tuftCenters[(i * 3) % tuftCenters.length];
    const fx = tc[0] + (rand() - 0.5) * 0.28;
    const fz = tc[1] + (rand() - 0.5) * 0.28;
    const fy = meadowHeight(fx, fz) + 0.05 + rand() * 0.08;
    dummy.position.set(fx, fy, fz);
    dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
    const sc = 0.7 + rand() * 0.65;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    tmpCol.set(flowerPalette[i % flowerPalette.length]);
    flowers.setColorAt(i, tmpCol);
  }
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  group.add(flowers);

  // ---------- 9. LIVING DETAILS: DELICATE BUTTERFLY + SOFT RADIAL-GRADIENT SUNLIT POLLEN SPRITES ----------
  const bfly = new THREE.Group();
  bfly.name = "golden_butterfly";
  const wingGeo = new THREE.CircleGeometry(0.036, 6);
  const wingMat = new THREE.MeshBasicMaterial({ color: "#FFD23A", side: THREE.DoubleSide });
  const wingL = new THREE.Mesh(wingGeo, wingMat); wingL.position.x = -0.030; wingL.scale.set(1.15, 0.78, 1);
  const wingR = new THREE.Mesh(wingGeo, wingMat); wingR.position.x = 0.030; wingR.scale.set(1.15, 0.78, 1);
  bfly.add(wingL, wingR);
  bfly.userData.noInk = true;
  group.add(bfly);

  const pollen: DustMotesRig = createFloatingDustMotes(group, {
    count: 38,
    center: [0, 1.25, 0.1],
    spread: [4.8, 2.0, 4.5],
    color: "#FFE8B5",
    opacity: 0.75,
    sizePx: 22,
    seed: 29,
  });

  const update = (F: number) => {
    const t = F / 30;
    for (let i = 0; i < 180; i++) {
      const g = grassData[i];
      const sway = 0.12 * Math.sin(t * 2.4 + g.ph + g.x * 0.7);
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(sway * 0.4, g.ry, sway);
      dummy.scale.set(1, g.scY, 1);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);
    }
    grassInst.instanceMatrix.needsUpdate = true;

    bfly.position.set(
      -0.95 + Math.sin(t * 1.4) * 0.24,
      1.74 + Math.sin(t * 3.8) * 0.14,
      -0.55 + Math.cos(t * 1.6) * 0.28
    );
    bfly.rotation.y = Math.atan2(Math.cos(t * 1.4) * 0.4, -Math.sin(t * 1.6) * 0.4);
    const flap = Math.sin(t * 28) * 0.95;
    wingL.rotation.y = flap;
    wingR.rotation.y = -flap;
    pollen.update(F, 30);
  };

  return { group, update };
}
