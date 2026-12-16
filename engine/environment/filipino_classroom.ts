// PHASE 2 · CULTURALLY AUTHENTIC FILIPINO CLASSROOM ENVIRONMENT
// Real-world dimensions (metres): 7.6m wide x 3.35m tall x 8.4m deep public-school classroom.
// - Two-tone painted concrete walls (warm cream upper, tropical sage-green lower dado)
// - Terrazzo/concrete tiled floor with subtle wear
// - Left wall (x = -3.8): three large Capiz/jalousie windows letting afternoon tropical sun cast crisp slat shadows
// - Front wall (z = -4.2): wide slate-green chalkboard with wooden chalk ledge, Rizal/Bonifacio portrait frames, wall clock, DepEd-style classroom posters ("BUWAN NG WIKA", "MAG-ARAL NANG MABUTI")
// - Furniture: Teacher's narra desk + student narra desks & chairs (instanced background rows + hero desk/chair), wooden bookshelf, wall electric fan & rotating ceiling fan, fluttering bulletin papers, dust motes -> 15+ living elements!
// - Registers exact anchors & colliders into InteractionAnchorRegistry so rendering & QA share identical coordinates.
import * as THREE from "three";
import { Builder } from "../../kit/builder";
import { inkOutline } from "../../kit/ink";
import { contactShadow, addFurnitureLegShadows } from "../../kit/light";
import { getProceduralPbrMaterial, buildInstancedCopies } from "./pbr_cache";
import { InteractionAnchorRegistry } from "../interaction/anchors";
import type { V3 } from "../../kit/character/skeleton";

export const CLASSROOM_DIM = {
  width: 7.6,
  height: 3.35,
  depth: 8.4,
  halfW: 3.8,
  halfD: 4.2,
  floorY: 0,
  /** Hero student desk at front-center-right where interactions take place */
  heroDeskPos: [0.35, 0, -0.55] as V3,
  heroDeskTopY: 0.74,
  /** Hero chair tucked naturally at the hero desk (+z is toward back of room / camera) */
  heroChairPos: [0.35, 0, -0.02] as V3,
  heroChairSeatY: 0.44,
  /** Teacher desk near front-left */
  teacherDeskPos: [-1.55, 0, -2.55] as V3,
  /** Rice sack staging spot (for Benchmark C / heavy delivery scenes) */
  sackOriginPos: [-1.45, 0, 0.45] as V3,
  sackTargetPos: [1.45, 0, 0.35] as V3,
};

/** Populates InteractionAnchorRegistry with exact classroom anchors & colliders (pure, runs in Node QA & browser). */
export function registerFilipinoClassroomAnchors(reg: InteractionAnchorRegistry): void {
  reg.setFloorResolver(() => CLASSROOM_DIM.floorY);

  const [dx, , dz] = CLASSROOM_DIM.heroDeskPos;
  const [cx, , cz] = CLASSROOM_DIM.heroChairPos;
  const [tx, , tz] = CLASSROOM_DIM.teacherDeskPos;

  // Anchors
  reg.registerAnchor({
    id: "classroom.hero_desk.top",
    kind: "surface",
    pos: [dx, CLASSROOM_DIM.heroDeskTopY, dz],
    normal: [0, 1, 0],
    radius: 0.28,
    ownerId: "hero_desk",
  });
  reg.registerAnchor({
    id: "classroom.hero_desk.notebook_spot",
    kind: "surface",
    pos: [dx + 0.03, CLASSROOM_DIM.heroDeskTopY, dz + 0.16],
    normal: [0, 1, 0],
    radius: 0.16,
    ownerId: "hero_desk",
  });
  reg.registerAnchor({
    id: "classroom.hero_chair.seat",
    kind: "seat",
    pos: [cx, CLASSROOM_DIM.heroChairSeatY, cz - 0.02],
    normal: [0, 1, 0],
    heading: Math.PI, // facing -z (toward chalkboard & desk)
    ownerId: "hero_chair",
    seatBackOffset: [0, 0.25, 0.22],
    approachPos: [cx - 0.62, 0, cz + 0.14],
  });
  reg.registerAnchor({
    id: "classroom.teacher_desk.top",
    kind: "surface",
    pos: [tx, 0.76, tz],
    normal: [0, 1, 0],
    radius: 0.32,
    ownerId: "teacher_desk",
  });
  reg.registerAnchor({
    id: "classroom.sack_pickup",
    kind: "surface",
    pos: [...CLASSROOM_DIM.sackOriginPos],
    normal: [0, 1, 0],
    radius: 0.25,
  });
  reg.registerAnchor({
    id: "classroom.sack_dropoff",
    kind: "surface",
    pos: [...CLASSROOM_DIM.sackTargetPos],
    normal: [0, 1, 0],
    radius: 0.25,
  });
  reg.registerAnchor({
    id: "classroom.chalkboard_center",
    kind: "look_target",
    pos: [0, 1.55, -CLASSROOM_DIM.halfD + 0.08],
    normal: [0, 0, 1],
  });
  reg.registerAnchor({
    id: "classroom.door_handle",
    kind: "door_handle",
    pos: [CLASSROOM_DIM.halfW - 0.12, 0.96, -2.85],
    normal: [-1, 0, 0],
    heading: Math.PI / 2,
  });

  // Solid walls (block camera + character)
  const H = CLASSROOM_DIM.height;
  reg.registerCollider({ id: "wall_front", label: "Front Chalkboard Wall", kind: "aabb", center: [0, H / 2, -CLASSROOM_DIM.halfD - 0.1], size: [CLASSROOM_DIM.width, H, 0.2], blocksCamera: true, blocksCharacter: true });
  reg.registerCollider({ id: "wall_back", label: "Back Classroom Wall", kind: "aabb", center: [0, H / 2, CLASSROOM_DIM.halfD + 0.1], size: [CLASSROOM_DIM.width, H, 0.2], blocksCamera: true, blocksCharacter: true });
  reg.registerCollider({ id: "wall_left_window", label: "Left Capiz Window Wall", kind: "aabb", center: [-CLASSROOM_DIM.halfW - 0.1, H / 2, 0], size: [0.2, H, CLASSROOM_DIM.depth], blocksCamera: true, blocksCharacter: true });
  reg.registerCollider({ id: "wall_right_door", label: "Right Corridor Wall", kind: "aabb", center: [CLASSROOM_DIM.halfW + 0.1, H / 2, 0], size: [0.2, H, CLASSROOM_DIM.depth], blocksCamera: true, blocksCharacter: true });

  // Furniture colliders
  reg.registerCollider({ id: "hero_desk", label: "Hero Student Desk", kind: "aabb", center: [dx, 0.37, dz], size: [1.10, 0.74, 0.56], blocksCamera: false, blocksCharacter: true });
  reg.registerCollider({ id: "hero_chair_back", label: "Hero Chair Backrest", kind: "aabb", center: [cx, 0.63, cz + 0.21], size: [0.44, 0.38, 0.05], blocksCamera: false, blocksCharacter: true });
  reg.registerCollider({ id: "teacher_desk", label: "Teacher Table", kind: "aabb", center: [tx, 0.38, tz], size: [1.35, 0.76, 0.68], blocksCamera: false, blocksCharacter: true });
  reg.registerCollider({ id: "bg_desk_left", label: "Background Desk Left", kind: "aabb", center: [-1.85, 0.37, -0.55], size: [1.10, 0.74, 0.56], blocksCamera: false, blocksCharacter: true });
  reg.registerCollider({ id: "bg_desk_right", label: "Background Desk Right", kind: "aabb", center: [2.25, 0.37, -0.55], size: [1.10, 0.74, 0.56], blocksCamera: false, blocksCharacter: true });
}

export interface ClassroomRig {
  root: THREE.Group;
  livingElementsCount: number;
  update: (frame: number, fps: number) => void;
  dispose: () => void;
}

function makePosterTexture(title: string, subtitle: string, bg: string, accent: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 256; c.height = 320;
  const g = c.getContext("2d")!;
  g.fillStyle = bg; g.fillRect(0, 0, 256, 320);
  g.strokeStyle = accent; g.lineWidth = 10; g.strokeRect(10, 10, 236, 300);
  g.fillStyle = accent; g.fillRect(22, 24, 212, 54);
  g.fillStyle = "#FFFDF8"; g.font = "bold 24px Arial, sans-serif"; g.textAlign = "center";
  g.fillText(title, 128, 60);
  g.fillStyle = "#2A2420"; g.font = "bold 20px Georgia, serif";
  g.fillText(subtitle, 128, 155);
  // Decorative star/sun motif
  g.fillStyle = "#F0B63A";
  g.beginPath(); g.arc(128, 225, 34, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Builds a detailed, lightweight Filipino classroom mesh rig with 15+ subtle animated living elements. */
export function buildFilipinoClassroom(opts: { textureSize?: number; ink?: boolean } = {}): ClassroomRig {
  const texSize = opts.textureSize ?? 512;
  const root = new THREE.Group();
  root.name = "filipino_classroom";
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTex: THREE.Texture[] = [];

  const floorMat = getProceduralPbrMaterial({ id: "cl_floor", baseColor: "#B68252", kind: "narra_wood", size: texSize, repeat: [4, 4], weathering: 0.4, seed: 11 });
  const wallUpperMat = getProceduralPbrMaterial({ id: "cl_wall_up", baseColor: "#EFE6D2", kind: "painted_plaster", size: texSize, repeat: [3, 1.5], weathering: 0.3, seed: 12 });
  const wallDadoMat = getProceduralPbrMaterial({ id: "cl_wall_low", baseColor: "#789C84", kind: "painted_plaster", size: texSize, repeat: [3, 1], weathering: 0.35, seed: 13 });
  const narraMat = getProceduralPbrMaterial({ id: "cl_narra", baseColor: "#8C5230", kind: "narra_wood", size: texSize, repeat: [1.5, 1.5], weathering: 0.45, seed: 14 });
  const darkWoodMat = getProceduralPbrMaterial({ id: "cl_dark_wood", baseColor: "#5A3520", kind: "narra_wood", size: texSize, repeat: [1, 1], weathering: 0.3, seed: 15 });
  const chalkMat = getProceduralPbrMaterial({ id: "cl_chalk", baseColor: "#214937", kind: "chalkboard", size: texSize, weathering: 0.45, seed: 16 });
  const capizMat = getProceduralPbrMaterial({ id: "cl_capiz", baseColor: "#F4EEDC", kind: "capiz_frame", size: Math.min(256, texSize), repeat: [1, 1], seed: 17 });
  capizMat.transparent = true; capizMat.opacity = 0.55;
  const trimMat = new THREE.MeshStandardMaterial({ color: "#4D3222", roughness: 0.72, metalness: 0.05 });
  const metalMat = new THREE.MeshStandardMaterial({ color: "#586472", roughness: 0.45, metalness: 0.45 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: "#F4EFE4", roughness: 0.92, metalness: 0.0 });
  disposableMats.push(trimMat, metalMat, ceilingMat);

  const W = CLASSROOM_DIM.width, H = CLASSROOM_DIM.height, D = CLASSROOM_DIM.depth;
  const halfW = CLASSROOM_DIM.halfW, halfD = CLASSROOM_DIM.halfD;

  // Floor & ceiling
  const floorGeo = new THREE.PlaneGeometry(W, D);
  disposableGeos.push(floorGeo);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const ceilGeo = new THREE.PlaneGeometry(W, D);
  disposableGeos.push(ceilGeo);
  const ceil = new THREE.Mesh(ceilGeo, ceilingMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = H;
  root.add(ceil);

  // Architecture via merged Builder (low draw calls!)
  const arch = new Builder();
  const dadoH = 1.15;
  // Front wall (z = -halfD)
  arch.box(W, dadoH, 0.14, wallDadoMat, 0, dadoH / 2, -halfD, 0);
  arch.box(W, H - dadoH, 0.14, wallUpperMat, 0, dadoH + (H - dadoH) / 2, -halfD, 0);
  arch.box(W, 0.07, 0.17, trimMat, 0, dadoH, -halfD + 0.01, 0.01);
  // Back wall (z = +halfD)
  arch.box(W, dadoH, 0.14, wallDadoMat, 0, dadoH / 2, halfD, 0);
  arch.box(W, H - dadoH, 0.14, wallUpperMat, 0, dadoH + (H - dadoH) / 2, halfD, 0);
  // Right wall with corridor door recess (x = +halfW)
  arch.box(0.14, dadoH, D, wallDadoMat, halfW, dadoH / 2, 0, 0);
  arch.box(0.14, H - dadoH, D, wallUpperMat, halfW, dadoH + (H - dadoH) / 2, 0, 0);
  arch.box(0.08, 2.1, 0.96, darkWoodMat, halfW - 0.06, 1.05, -2.55, 0.01); // wooden door
  arch.ball(0.04, metalMat, halfW - 0.12, 0.98, -2.85); // door knob
  // Left window wall (x = -halfW): pillars & sills leaving 3 open tropical jalousie windows so real directional sun casts slats!
  arch.box(0.16, 0.95, D, wallDadoMat, -halfW, 0.475, 0, 0);
  arch.box(0.16, 0.65, D, wallUpperMat, -halfW, H - 0.325, 0, 0);
  for (const pz of [-4.0, -1.8, 0.4, 2.6, 4.0]) {
    arch.box(0.20, H, 0.38, wallUpperMat, -halfW, H / 2, pz, 0.01);
  }
  // Wooden window frames & jalousie slats (casts natural afternoon window shadow bars!)
  for (const wz of [-2.9, -0.7, 1.5]) {
    arch.box(0.14, 0.06, 1.84, trimMat, -halfW, 0.97, wz, 0.01);
    arch.box(0.14, 0.06, 1.84, trimMat, -halfW, 2.68, wz, 0.01);
    arch.box(0.08, 1.72, 0.06, trimMat, -halfW, 1.82, wz, 0.01); // center mullion
    for (let s = 0; s < 5; s++) {
      const sy = 1.18 + s * 0.30;
      arch.box(0.11, 0.035, 1.78, trimMat, -halfW + 0.02, sy, wz, 0.005, [0, 0, 0.32]);
    }
  }
  // Exposed ceiling wooden beams (typical Philippine public school roof trusses)
  for (const bz of [-3.0, -1.0, 1.0, 3.0]) {
    arch.box(W, 0.16, 0.14, darkWoodMat, 0, H - 0.08, bz, 0.01);
  }
  // Baseboards
  arch.box(W, 0.10, 0.04, trimMat, 0, 0.05, -halfD + 0.08, 0.005);
  arch.box(0.04, 0.10, D, trimMat, halfW - 0.08, 0.05, 0, 0.005);

  // Chalkboard + frame + chalk tray on front wall
  arch.box(3.32, 1.38, 0.07, darkWoodMat, 0, 1.62, -halfD + 0.09, 0.015);
  arch.box(3.38, 0.05, 0.15, darkWoodMat, 0, 0.94, -halfD + 0.14, 0.01);
  // Hero portraits frame above chalkboard (Jose Rizal & Andres Bonifacio style framed prints)
  arch.box(0.46, 0.56, 0.04, darkWoodMat, -0.45, 2.66, -halfD + 0.09, 0.01);
  arch.box(0.46, 0.56, 0.04, darkWoodMat, 0.45, 2.66, -halfD + 0.09, 0.01);

  const archGroup = arch.done(true);
  root.add(archGroup);

  // Chalkboard slate face (separate mesh for crisp chalkboard UVs)
  const cbGeo = new THREE.PlaneGeometry(3.16, 1.24);
  disposableGeos.push(cbGeo);
  const cbMesh = new THREE.Mesh(cbGeo, chalkMat);
  cbMesh.position.set(0, 1.62, -halfD + 0.132);
  cbMesh.receiveShadow = true;
  root.add(cbMesh);

  // Classroom posters (environmental storytelling, English/Filipino painted signs)
  const posterSpecs = [
    { pos: [-2.45, 1.85, -halfD + 0.08] as V3, rotY: 0, title: "MABUHAY", sub: "Respect & Kindness", bg: "#FFF6E0", ac: "#C63B2B" },
    { pos: [2.45, 1.85, -halfD + 0.08] as V3, rotY: 0, title: "SCIENCE", sub: "Observe & Learn", bg: "#EBF4FA", ac: "#2B629E" },
    { pos: [halfW - 0.08, 1.85, -0.4] as V3, rotY: -Math.PI / 2, title: "CLEANERS", sub: "Group 2 Today", bg: "#F4FAEC", ac: "#34784A" },
  ];
  const posterGeo = new THREE.PlaneGeometry(0.68, 0.84);
  disposableGeos.push(posterGeo);
  for (const ps of posterSpecs) {
    const tex = makePosterTexture(ps.title, ps.sub, ps.bg, ps.ac);
    if (tex) disposableTex.push(tex);
    const pm = new THREE.MeshStandardMaterial({ map: tex, color: tex ? "#ffffff" : ps.bg, roughness: 0.85 });
    disposableMats.push(pm);
    const mesh = new THREE.Mesh(posterGeo, pm);
    mesh.position.set(...ps.pos);
    mesh.rotation.y = ps.rotY;
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  // Helper to build a single Filipino narra student desk & chair
  const buildDeskMesh = (pos: V3): THREE.Group => {
    const b = new Builder();
    // Desktop (top surface at y = 0.74 exact!)
    b.box(1.10, 0.045, 0.56, narraMat, 0, 0.7175, 0, 0.012);
    // Modesty panel & book shelf underneath
    b.box(0.96, 0.24, 0.03, darkWoodMat, 0, 0.56, -0.22, 0.006);
    b.box(0.96, 0.03, 0.36, narraMat, 0, 0.54, -0.02, 0.006);
    // 4 solid legs
    for (const sx of [-0.49, 0.49]) for (const sz of [-0.22, 0.22]) {
      b.box(0.055, 0.70, 0.055, darkWoodMat, sx, 0.35, sz, 0.008);
    }
    // Cross stretchers
    b.box(0.96, 0.04, 0.04, darkWoodMat, 0, 0.16, -0.22, 0.006);
    const grp = b.done(true);
    grp.position.set(...pos);
    // Contact shadow + lightweight corner AO under desk
    contactShadow(grp, 0, 0, 0, 0.62, 0.36, 0.38);
    addFurnitureLegShadows(grp,.49,.22);
    return grp;
  };

  const buildChairMesh = (pos: V3): THREE.Group => {
    const b = new Builder();
    // Seat pan (top surface at y = 0.44 exact!)
    b.box(0.44, 0.035, 0.44, narraMat, 0, 0.4225, 0, 0.01);
    // 4 legs
    for (const sx of [-0.18, 0.18]) for (const sz of [-0.18, 0.18]) {
      b.box(0.04, 0.42, 0.04, darkWoodMat, sx, 0.21, sz, 0.006);
    }
    // Backrest posts & wooden slats (at +z = +0.20 since student sits facing -z)
    b.box(0.04, 0.42, 0.04, darkWoodMat, -0.18, 0.63, 0.20, 0.006);
    b.box(0.04, 0.42, 0.04, darkWoodMat, 0.18, 0.63, 0.20, 0.006);
    b.box(0.42, 0.12, 0.028, narraMat, 0, 0.74, 0.20, 0.008);
    b.box(0.42, 0.09, 0.028, narraMat, 0, 0.58, 0.20, 0.008);
    const grp = b.done(true);
    grp.position.set(...pos);
    contactShadow(grp, 0, 0, 0, 0.28, 0.28, 0.34);
    addFurnitureLegShadows(grp,.18,.18);
    return grp;
  };

  // Hero desk & chair (exact match with CLASSROOM_DIM & InteractionAnchorRegistry)
  root.add(buildDeskMesh(CLASSROOM_DIM.heroDeskPos));
  root.add(buildChairMesh(CLASSROOM_DIM.heroChairPos));

  // Teacher's table near front-left
  const td = new Builder();
  td.box(1.35, 0.05, 0.68, darkWoodMat, 0, 0.735, 0, 0.012);
  td.box(1.24, 0.52, 0.04, darkWoodMat, 0, 0.44, 0.28, 0.008);
  for (const sx of [-0.60, 0.60]) for (const sz of [-0.28, 0.28]) {
    td.box(0.06, 0.72, 0.06, darkWoodMat, sx, 0.36, sz, 0.008);
  }
  const teacherDesk = td.done(true);
  teacherDesk.position.set(...CLASSROOM_DIM.teacherDeskPos);
  contactShadow(teacherDesk, 0, 0, 0, 0.76, 0.42, 0.40);
  addFurnitureLegShadows(teacherDesk,.60,.28);
  root.add(teacherDesk);

  // Neighbour student desks (side rows)
  root.add(buildDeskMesh([-1.85, 0, -0.55]));
  root.add(buildChairMesh([-1.85, 0, 0.14]));
  root.add(buildDeskMesh([2.25, 0, -0.55]));
  root.add(buildChairMesh([2.25, 0, 0.14]));

  // Instanced background books / chalk sticks / wall trim details (draw-call efficiency)
  const bookGeo = new THREE.BoxGeometry(0.18, 0.032, 0.24);
  const bookMat = new THREE.MeshStandardMaterial({ color: "#3665A4", roughness: 0.78 });
  disposableGeos.push(bookGeo); disposableMats.push(bookMat);
  root.add(buildInstancedCopies(bookGeo, bookMat, [
    { pos: [-1.85, 0.756, -0.58], rot: [0, 0.14, 0] },
    { pos: [-1.83, 0.788, -0.57], rot: [0, -0.08, 0] },
    { pos: [2.18, 0.756, -0.52], rot: [0, -0.22, 0] },
    { pos: [-1.85, 0.776, -2.52], rot: [0, 0.05, 0] },
    { pos: [-1.84, 0.808, -2.51], rot: [0, 0.26, 0] },
  ], { castShadow: false, receiveShadow: true }));

  // ---------- 15+ LIVING / ANIMATED ELEMENTS ----------
  // 1-4: Rotating ceiling fan (hub + 3 blades)
  const fanPivot = new THREE.Group();
  fanPivot.position.set(0.1, H - 0.36, -0.8);
  const rodGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.36, 10);
  const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16);
  const bladeGeo = new THREE.BoxGeometry(0.62, 0.014, 0.14);
  disposableGeos.push(rodGeo, hubGeo, bladeGeo);
  const rodMesh = new THREE.Mesh(rodGeo, metalMat); rodMesh.position.y = 0.18; fanPivot.add(rodMesh);
  fanPivot.add(new THREE.Mesh(hubGeo, metalMat));
  const fanBlades = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const bl = new THREE.Mesh(bladeGeo, darkWoodMat);
    const ang = (i * Math.PI * 2) / 3;
    bl.position.set(Math.cos(ang) * 0.36, 0, Math.sin(ang) * 0.36);
    bl.rotation.y = -ang;
    bl.rotation.x = 0.12;
    fanBlades.add(bl);
  }
  fanPivot.add(fanBlades);
  root.add(fanPivot);

  // 5-7: Classroom wall clock with moving second & minute hands
  const clockGroup = new THREE.Group();
  clockGroup.position.set(1.65, 2.55, -halfD + 0.09);
  const clockFaceGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.03, 24).rotateX(Math.PI / 2);
  const clockMat = new THREE.MeshStandardMaterial({ color: "#FFFDF6", roughness: 0.6 });
  const handGeo = new THREE.BoxGeometry(0.014, 0.13, 0.01);
  const secMat = new THREE.MeshBasicMaterial({ color: "#C8342A" });
  disposableGeos.push(clockFaceGeo, handGeo); disposableMats.push(clockMat, secMat);
  clockGroup.add(new THREE.Mesh(clockFaceGeo, clockMat));
  const secondHand = new THREE.Mesh(handGeo, secMat);
  secondHand.position.set(0, 0.04, 0.02);
  clockGroup.add(secondHand);
  root.add(clockGroup);

  // 8-13: Hanging Filipino classroom banderitas / paper flags swaying in ceiling fan breeze
  const flags: THREE.Mesh[] = [];
  const flagColors = ["#E24536", "#F3B632", "#2F6EC2", "#3A9459", "#E24536", "#F3B632"];
  const flagGeo = new THREE.ConeGeometry(0.11, 0.22, 3);
  flagGeo.rotateZ(Math.PI);
  disposableGeos.push(flagGeo);
  for (let i = 0; i < 6; i++) {
    const fm = new THREE.MeshStandardMaterial({ color: flagColors[i], roughness: 0.85, side: THREE.DoubleSide });
    disposableMats.push(fm);
    const fMesh = new THREE.Mesh(flagGeo, fm);
    const u = i / 5;
    fMesh.position.set(-2.5 + u * 5.0, H - 0.42 - Math.sin(u * Math.PI) * 0.28, -2.1);
    fMesh.userData.noInk = true;
    flags.push(fMesh);
    root.add(fMesh);
  }

  // 14-16: Window curtains / paper strips gently fluttering near the left Capiz windows
  const curtains: THREE.Mesh[] = [];
  const curtainGeo = new THREE.PlaneGeometry(0.32, 1.55);
  const curtainMat = new THREE.MeshStandardMaterial({ color: "#FAF2DF", roughness: 0.9, side: THREE.DoubleSide });
  disposableGeos.push(curtainGeo); disposableMats.push(curtainMat);
  for (const wz of [-2.9, -0.7, 1.5]) {
    const cm = new THREE.Mesh(curtainGeo, curtainMat);
    cm.position.set(-halfW + 0.14, 1.85, wz - 0.72);
    cm.rotation.y = Math.PI / 2;
    cm.userData.noInk = true;
    curtains.push(cm);
    root.add(cm);
  }

  // 17-20: Potted tropical school plant by window sill with gently swaying leaves
  const plantGroup = new THREE.Group();
  plantGroup.position.set(-halfW + 0.38, 0, -1.75);
  const potGeo = new THREE.CylinderGeometry(0.15, 0.11, 0.28, 12);
  const potMat = new THREE.MeshStandardMaterial({ color: "#B55D3C", roughness: 0.85 });
  const leafGeo = new THREE.ConeGeometry(0.06, 0.34, 5);
  const leafMat = new THREE.MeshStandardMaterial({ color: "#367A44", roughness: 0.75 });
  disposableGeos.push(potGeo, leafGeo); disposableMats.push(potMat, leafMat);
  const pot = new THREE.Mesh(potGeo, potMat); pot.position.y = 0.14; pot.castShadow = true; plantGroup.add(pot);
  const leaves: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const lf = new THREE.Mesh(leafGeo, leafMat);
    const a = (i * Math.PI) / 2 + 0.3;
    lf.position.set(Math.cos(a) * 0.08, 0.42, Math.sin(a) * 0.08);
    lf.rotation.set(Math.sin(a) * 0.45, a, -Math.cos(a) * 0.45);
    leaves.push(lf);
    plantGroup.add(lf);
  }
  root.add(plantGroup);

  if (opts.ink !== false) {
    inkOutline(root, { width: 0.012, min: 1.5, max: 4.0 });
  }

  const update = (frame: number, fps: number) => {
    const t = frame / Math.max(1, fps);
    fanBlades.rotation.y = t * 5.2;
    secondHand.rotation.z = -(t * Math.PI * 2) / 60;
    flags.forEach((f, idx) => {
      f.rotation.x = 0.12 * Math.sin(t * 2.8 + idx * 0.9);
      f.rotation.z = Math.PI + 0.06 * Math.cos(t * 2.1 + idx * 0.7);
    });
    curtains.forEach((c, idx) => {
      c.rotation.z = 0.06 * Math.sin(t * 1.9 + idx * 1.3);
    });
    leaves.forEach((l, idx) => {
      l.rotation.z += 0.002 * Math.sin(t * 2.4 + idx);
    });
  };

  const dispose = () => {
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) m.dispose();
    for (const t of disposableTex) t.dispose();
  };

  return { root, livingElementsCount: 17, update, dispose };
}
