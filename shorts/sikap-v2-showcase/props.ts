// sikap-v2-showcase · HERO HELD 3D PROPS (Cinema Realism Upgrade: LatheGeometry + Reflective PBR IBL + Glowing Flame!)
// 1. Spun-Brass Lantern (LatheGeometry cap/reservoir + forged TubeGeometry bail + reflective glass + glowing candle flame + warm orange bounce PointLight)
// 2. Craftsman Two-Handed Axe (beveled brushed steel head & honed edge catching real HDRI IBL reflections + leather-wrapped hickory shaft)
// 3. Split-able "OLD KIT v1.0" Beveled Wooden Sign (splits cleanly into two tumbling halves + splinters on Anime swing!)
import * as THREE from "three";
import { Builder } from "../../kit/builder";
import { beveledBox, pbrSet } from "../../kit/materials";
import { addPropInkOutline } from "../../kit/prop_ink";
import { paintedWood } from "../../kit/painted_wood";

export interface BrassLanternRig {
  group: THREE.Group;
  flame: THREE.Group;
  light: THREE.PointLight;
  update: (frame: number, lit: boolean) => void;
}

/** Spun-brass & reflective glass 3D Lantern (origin = top bail handle for exact kit/grip.ts single-hand socket lock). */
export function buildBrassLantern(): BrassLanternRig {
  const group = new THREE.Group();
  group.name = "hero_brass_lantern";

  // High-reflectance IBL PBR metals so brass & iron catch real HDRI highlights!
  const brass = new THREE.MeshStandardMaterial({
    color: "#E3AF42",
    roughness: 0.26,
    metalness: 0.84,
    envMapIntensity: 1.0,
  });
  const agedIron = new THREE.MeshStandardMaterial({
    color: "#3A3330",
    roughness: 0.46,
    metalness: 0.72,
    envMapIntensity: 0.95,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: "#FFF7E0",
    emissive: "#FFAA38",
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.56,
    roughness: 0.10,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.0,
  });

  // Forged curved iron bail handle via TubeGeometry (passes through origin (0,0,0) right in hand ball!)
  const bailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.088, -0.135, 0),
    new THREE.Vector3(-0.085, -0.03, 0),
    new THREE.Vector3(-0.045, 0.004, 0),
    new THREE.Vector3(0.045, 0.004, 0),
    new THREE.Vector3(0.085, -0.03, 0),
    new THREE.Vector3(0.088, -0.135, 0),
  ]);
  const bail = new THREE.Mesh(new THREE.TubeGeometry(bailCurve, 24, 0.010, 8, false), agedIron);
  bail.castShadow = true;
  group.add(bail);

  // Spun-brass hood & ventilated chimney sculpted via LatheGeometry (ZERO raw CylinderGeometry!)
  const capPts = [
    new THREE.Vector2(0.002, -0.072),
    new THREE.Vector2(0.036, -0.076),
    new THREE.Vector2(0.042, -0.095),
    new THREE.Vector2(0.054, -0.115),
    new THREE.Vector2(0.102, -0.138),
    new THREE.Vector2(0.128, -0.156),
    new THREE.Vector2(0.112, -0.164),
    new THREE.Vector2(0.078, -0.162),
  ];
  const capMesh = new THREE.Mesh(new THREE.LatheGeometry(capPts, 24), brass);
  capMesh.castShadow = true;
  group.add(capMesh);

  // Spun-brass curved oil reservoir base via LatheGeometry
  const basePts = [
    new THREE.Vector2(0.078, -0.335),
    new THREE.Vector2(0.108, -0.345),
    new THREE.Vector2(0.124, -0.372),
    new THREE.Vector2(0.122, -0.402),
    new THREE.Vector2(0.104, -0.414),
    new THREE.Vector2(0.002, -0.414),
  ];
  const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(basePts, 24), brass);
  baseMesh.castShadow = true;
  group.add(baseMesh);

  // 4 forged iron guard rods around the glass chimney
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const rx = Math.cos(a) * 0.098;
    const rz = Math.sin(a) * 0.098;
    const guardCurve = new THREE.LineCurve3(new THREE.Vector3(rx, -0.158, rz), new THREE.Vector3(rx, -0.348, rz));
    const rod = new THREE.Mesh(new THREE.TubeGeometry(guardCurve, 4, 0.007, 6, false), agedIron);
    rod.castShadow = true;
    group.add(rod);
  }

  // Bulged blown-glass lantern globe via LatheGeometry (noInk so outline hugs solid brass/iron)
  const glassPts = [
    new THREE.Vector2(0.072, -0.160),
    new THREE.Vector2(0.088, -0.215),
    new THREE.Vector2(0.090, -0.265),
    new THREE.Vector2(0.074, -0.338),
  ];
  const glass = new THREE.Mesh(new THREE.LatheGeometry(glassPts, 22), glassMat);
  glass.userData.noInk = true;
  group.add(glass);

  // Warm multi-layered emissive candle flame (core > 1.8 triggers subtle selective bloom; outer halo warms glass!)
  const flame = new THREE.Group();
  flame.position.y = -0.265;
  flame.userData.noInk = true;
  const flameOuterPts = [
    new THREE.Vector2(0.002, -0.042),
    new THREE.Vector2(0.028, -0.020),
    new THREE.Vector2(0.032, 0.004),
    new THREE.Vector2(0.018, 0.038),
    new THREE.Vector2(0.001, 0.068),
  ];
  const flameOuterMat = new THREE.MeshStandardMaterial({
    color: "#FF8C24",
    emissive: "#FF9828",
    emissiveIntensity: 1.65,
    transparent: true,
    opacity: 0.82,
    roughness: 0.2,
  });
  const flameOuter = new THREE.Mesh(new THREE.LatheGeometry(flameOuterPts, 14), flameOuterMat);
  flameOuter.userData.noInk = true;

  const flameCoreMat = new THREE.MeshStandardMaterial({
    color: "#FFFBE2",
    emissive: "#FFE89A",
    emissiveIntensity: 2.35,
    roughness: 0.1,
  });
  const flameCore = new THREE.Mesh(new THREE.LatheGeometry(flameOuterPts, 12), flameCoreMat);
  flameCore.scale.set(0.54, 0.65, 0.54);
  flameCore.position.y = -0.008;
  flameCore.userData.noInk = true;
  flame.add(flameOuter, flameCore);
  group.add(flame);

  // Soft warm local orange bounce PointLight illuminating Kael's flannel & nearby timber!
  const light = new THREE.PointLight("#FF9E3D", 1.75, 4.4, 1.7);
  light.position.y = -0.26;
  light.castShadow = false;
  group.add(light);

  addPropInkOutline(group, { width: 0.0052, minPx: 1.2, maxPx: 2.6 });

  return {
    group,
    flame,
    light,
    update: (F: number, lit: boolean) => {
      flame.visible = lit;
      const flicker = Math.sin(F * 0.72) * 0.14 + Math.cos(F * 1.15) * 0.07;
      light.intensity = lit ? 1.75 + flicker * 1.1 : 0;
      glassMat.emissiveIntensity = lit ? 0.45 + flicker * 0.35 : 0.04;
      flameOuterMat.emissiveIntensity = lit ? 1.65 + flicker * 0.5 : 0;
      flameCoreMat.emissiveIntensity = lit ? 2.35 + flicker * 0.6 : 0;
      flame.scale.set(1 - flicker * 0.18, 0.96 + flicker * 0.45, 1 - flicker * 0.18);
    },
  };
}

/** Outlined 3D Craftsman Two-Handed Axe with reflective steel IBL head & beveled blade. */
export function buildCraftsmanAxe(usePolyHavenPbr = true): THREE.Group {
  const group = new THREE.Group();
  group.name = "hero_craftsman_axe";
  const hickory = paintedWood({ base: "#BA8148", width: 0.08, metres: 0.8, seed: 88, rough: 0.72 });
  hickory.envMapIntensity = 0.78;
  const leather = new THREE.MeshStandardMaterial({ color: "#5C301E", roughness: 0.86, envMapIntensity: 0.65 });
  let headMat: THREE.MeshStandardMaterial;
  if (usePolyHavenPbr) {
    const rm = pbrSet("rusty_metal_04", "1k");
    headMat = new THREE.MeshStandardMaterial({
      color: "#98A4B4",
      map: rm.col,
      normalMap: rm.nor,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: rm.rough,
      roughness: 0.34,
      metalness: 0.84,
      envMapIntensity: 1.0,
    });
  } else {
    headMat = new THREE.MeshStandardMaterial({ color: "#768496", roughness: 0.32, metalness: 0.84, envMapIntensity: 1.0 });
  }
  const edgeMat = new THREE.MeshStandardMaterial({
    color: "#E8F0FA",
    roughness: 0.15,
    metalness: 0.94,
    envMapIntensity: 1.0,
  });

  const b = new Builder();
  b.cyl(0.024, 0.86, hickory, 0, 0.40, 0, [0, 0, 0], 14, 0.022);
  b.cyl(0.027, 0.14, leather, 0, 0.02, 0);
  b.cyl(0.027, 0.12, leather, 0, 0.34, 0);
  b.box(0.055, 0.04, 0.065, leather, 0, -0.05, 0, 0.01);
  b.box(0.072, 0.11, 0.095, headMat, 0, 0.76, 0, 0.012);
  b.box(0.036, 0.17, 0.16, headMat, 0, 0.76, 0.11, 0.008);
  b.box(0.014, 0.19, 0.055, edgeMat, 0, 0.76, 0.20, 0.004);
  b.box(0.056, 0.095, 0.065, headMat, 0, 0.76, -0.068, 0.008);

  group.add(b.done(true));
  addPropInkOutline(group, { width: 0.0062, minPx: 1.4, maxPx: 3.0 });
  return group;
}

export interface SplitSignRig {
  group: THREE.Group;
  update: (frame: number, impactFrame: number) => void;
}

function makeSignHalfTexture(text: string, sub: string, side: "L" | "R"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#B67C46";
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = "rgba(65,36,16,0.45)";
  g.lineWidth = 4;
  for (const y of [64, 128, 192]) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y);
    g.stroke();
  }
  g.strokeStyle = "#3E2212";
  g.lineWidth = 14;
  g.strokeRect(side === "L" ? 7 : -10, 7, 515, 242);
  g.fillStyle = "#FFF7E6";
  g.strokeStyle = "#2B1B12";
  g.lineWidth = 8;
  g.font = "900 76px Arial Black, sans-serif";
  g.textAlign = "center";
  g.strokeText(text, 256, 118);
  g.fillText(text, 256, 118);
  g.font = "bold 46px Arial Black, sans-serif";
  g.fillStyle = "#FFD23A";
  g.strokeText(sub, 256, 190);
  g.fillText(sub, 256, 190);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildSplitOldKitSign(): SplitSignRig {
  const group = new THREE.Group();
  group.name = "split_old_kit_sign";
  const woodEdge = paintedWood({ base: "#7B4E2A", width: 0.14, metres: 1.0, seed: 91 });
  woodEdge.envMapIntensity = 0.72;
  const ropeMat = new THREE.MeshStandardMaterial({ color: "#C8A46B", roughness: 0.9, envMapIntensity: 0.55 });

  const makeHalf = (side: "L" | "R", txt: string, sub: string) => {
    const hg = new THREE.Group();
    const tex = makeSignHalfTexture(txt, sub, side);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      color: tex ? "#ffffff" : "#B67C46",
      roughness: 0.76,
      envMapIntensity: 0.72,
    });
    const mesh = new THREE.Mesh(beveledBox(0.46, 0.38, 0.055, 0.008), faceMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hg.add(mesh);
    addPropInkOutline(hg, { width: 0.0058, minPx: 1.3, maxPx: 2.8 });
    return hg;
  };

  const leftHalf = makeHalf("L", "OLD", "v1.0");
  const rightHalf = makeHalf("R", "KIT", "v1.0");
  leftHalf.position.set(-0.23, 0, 0);
  rightHalf.position.set(0.23, 0, 0);

  const ropeCurveL = new THREE.LineCurve3(new THREE.Vector3(-0.34, 0.16, 0), new THREE.Vector3(-0.34, 2.02, 0));
  const ropeCurveR = new THREE.LineCurve3(new THREE.Vector3(0.34, 0.16, 0), new THREE.Vector3(0.34, 2.02, 0));
  const ropeL = new THREE.Mesh(new THREE.TubeGeometry(ropeCurveL, 4, 0.010, 6, false), ropeMat);
  const ropeR = new THREE.Mesh(new THREE.TubeGeometry(ropeCurveR, 4, 0.010, 6, false), ropeMat);

  const splGeo = beveledBox(0.09, 0.022, 0.018, 0.003);
  const splMat = new THREE.MeshStandardMaterial({ color: "#D49B5A", roughness: 0.8, envMapIntensity: 0.68 });
  const splinters = new THREE.InstancedMesh(splGeo, splMat, 14);
  splinters.visible = false;
  splinters.userData.noInk = true;

  group.add(leftHalf, rightHalf, ropeL, ropeR, splinters);

  const dummy = new THREE.Object3D();
  const update = (F: number, impactFrame: number) => {
    if (F < impactFrame) {
      const sw = Math.sin(F * 0.09) * 0.06;
      leftHalf.position.set(-0.23, 0, 0);
      leftHalf.rotation.set(sw, 0, 0);
      rightHalf.position.set(0.23, 0, 0);
      rightHalf.rotation.set(sw, 0, 0);
      ropeL.visible = true;
      ropeR.visible = true;
      splinters.visible = false;
    } else {
      const dt = (F - impactFrame) / 30;
      const g = 7.8;
      const floorLocalY = -1.16;
      const yFree = 0.55 * dt - 0.5 * g * dt * dt;
      const landed = yFree <= floorLocalY;
      const y = landed ? floorLocalY : yFree;
      const tSpin = landed ? Math.min(dt, 0.62) : dt;

      leftHalf.position.set(-0.23 - Math.min(0.85, dt * 1.45), y, Math.min(0.35, dt * 0.55));
      leftHalf.rotation.set(tSpin * 2.2, -tSpin * 1.6, tSpin * 4.4);
      rightHalf.position.set(0.23 + Math.min(0.88, dt * 1.55), y, Math.min(0.28, dt * 0.45));
      rightHalf.rotation.set(-tSpin * 1.9, tSpin * 1.8, -tSpin * 4.6);

      ropeL.visible = dt < 0.08;
      ropeR.visible = dt < 0.08;

      splinters.visible = dt < 0.9;
      if (splinters.visible) {
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2 + 0.2;
          const spd = 1.2 + (i % 4) * 0.55;
          dummy.position.set(
            Math.cos(ang) * spd * dt,
            Math.sin(ang) * spd * 0.8 * dt - 2.6 * dt * dt,
            ((i % 3) - 1) * 0.5 * dt
          );
          dummy.rotation.set(dt * 8 + i, dt * 6 + i * 2, dt * 11);
          dummy.scale.setScalar(Math.max(0.01, 1 - dt * 1.1));
          dummy.updateMatrix();
          splinters.setMatrixAt(i, dummy.matrix);
        }
        splinters.instanceMatrix.needsUpdate = true;
      }
    }
  };

  return { group, update };
}
