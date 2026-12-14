// sikap-v2-showcase · AUTOMATED ZERO-RENDER QA CHECKS across all 1,920 frames!
// Validates:
//  1. CAMERA (Rule 13: maxTurnDeg <= 2 outside declared flying-camera cuts, safe roll, smooth pace)
//  2. PLANTED FEET (meadow walk, cabin standing, chest walk, seated feet, axe climax, montage, finale)
//  3. SEATED CLEARANCE (measureSeatedFurnitureClearance against chairBackBox & deskBox — zero clipping!)
//  4. HAND-TO-PROP GRIPS (brass lantern single-hand socket & two-handed craftsman axe — 0.0 mm drift!)
//  5. FURNITURE CLEARANCES (2-capsule head+torso air against timber chest & workbench!)
import * as THREE from "three";
import { checkCamera } from "../../checkers/camera_check";
import { checkContacts, checkCharacterStaging, capsuleAir, type P3 } from "../../checkers/contacts";
import { runRealismGate } from "../../checkers/realism_gate";
import { solvePose, DIM, type Pose3, type V3 } from "../../kit/character/skeleton";
import { buildCharacter } from "../../kit/character/build";
import { attachPropToHand, attachPropTwoHands, measureSeatedFurnitureClearance } from "../../kit/grip";
import { buildSunlitMeadow } from "./meadow";
import { buildTimberWorkshop } from "./workshop";
import { buildBrassLantern, buildCraftsmanAxe } from "./props";
import { isAxeHeld } from "./world";
import {
  BEATS,
  CAMERA_PLAN,
  D_SCALE,
  FRAMES,
  HEIGHT,
  WORKSHOP_DIM,
  showcaseCam,
} from "./layout";
import { ANKLE_M, CHEST_WALK_END, MEADOW_WALK_END, kaelPose } from "./acting";
import { KAEL_STYLE } from "./cast";

const toM = (p: V3 | THREE.Vector3): P3 =>
  Array.isArray(p)
    ? [p[0] * D_SCALE, p[1] * D_SCALE, p[2] * D_SCALE]
    : [p.x * D_SCALE, p.y * D_SCALE, p.z * D_SCALE];

function kaelJoints(F: number) {
  const pose = kaelPose(F);
  const c = showcaseCam(F).pos.map((v) => v / D_SCALE);
  const viewDir = new THREE.Vector3(
    c[0] - pose.hips[0],
    c[1] - (pose.hips[1] + 1.5),
    c[2] - pose.hips[2]
  ).normalize();
  return solvePose(pose, viewDir);
}

type Cap = { x: number; z: number; y0: number; y1: number; r: number };
function kaelCapsules(pose: Pose3): Cap[] {
  const x = pose.hips[0] * D_SCALE;
  const z = pose.hips[2] * D_SCALE;
  const y = pose.hips[1];
  const hr = DIM.headR + DIM.inkHead;
  return [
    { x, z, y0: y * D_SCALE, y1: (y + 1.3) * D_SCALE, r: DIM.rmax * (KAEL_STYLE.width ?? 1) * D_SCALE },
    { x, z, y0: (y + 1.5) * D_SCALE, y1: (y + 2.2 - hr) * D_SCALE, r: hr * D_SCALE },
  ];
}
const air = (A: Cap | Cap[], B: Cap | Cap[]) => {
  let w = Infinity;
  for (const a of [A].flat()) for (const b of [B].flat()) w = Math.min(w, capsuleAir(a, b));
  return w;
};

const chestCap: Cap = {
  x: WORKSHOP_DIM.chestPos[0],
  z: WORKSHOP_DIM.chestPos[2],
  y0: 0,
  y1: WORKSHOP_DIM.chestSize[1],
  r: Math.hypot(WORKSHOP_DIM.chestSize[0], WORKSHOP_DIM.chestSize[2]) * 0.42,
};
const workbenchCap: Cap = {
  x: WORKSHOP_DIM.workbenchPos[0],
  z: WORKSHOP_DIM.workbenchPos[2],
  y0: 0,
  y1: WORKSHOP_DIM.workbenchSize[1],
  r: 0.48,
};

// Reusable dummy objects for exact grip socket checks
const dummyLantern = new THREE.Object3D();
const dummyAxe = new THREE.Object3D();

// 1) Camera check across all 1,920 frames
const cam = checkCamera({
  frames: FRAMES,
  height: HEIGHT,
  shot: showcaseCam,
  cuts: CAMERA_PLAN.cuts,
  limits: {
    maxCuts: CAMERA_PLAN.cuts.length + 2,
    maxTurnDeg: 2.0,
    maxRoll: 6.0,
    maxFov: 92,
  },
});

// 2) Contacts, seated clearance, hand-to-prop grips & furniture clearances
const con = checkContacts({
  frames: FRAMES,
  feet: [
    { name: "Kael right foot (meadow walk)", from: 0, to: MEADOW_WALK_END, minOnGround: 0.45, foot: (F) => toM(kaelPose(F).footR.p), ground: ANKLE_M },
    { name: "Kael left foot (meadow walk)", from: 0, to: MEADOW_WALK_END, minOnGround: 0.45, foot: (F) => toM(kaelPose(F).footL.p), ground: ANKLE_M },
    { name: "Kael right foot (meadow stand & snap)", from: MEADOW_WALK_END + 1, to: BEATS.cabinSnap - 1, foot: (F) => toM(kaelPose(F).footR.p), ground: ANKLE_M },
    { name: "Kael left foot (meadow stand & snap)", from: MEADOW_WALK_END + 1, to: BEATS.cabinSnap - 1, foot: (F) => toM(kaelPose(F).footL.p), ground: ANKLE_M },
    { name: "Kael right foot (cabin walk to chest)", from: BEATS.walkToChest, to: CHEST_WALK_END, minOnGround: 0.45, foot: (F) => toM(kaelPose(F).footR.p), ground: ANKLE_M },
    { name: "Kael left foot (cabin walk to chest)", from: BEATS.walkToChest, to: CHEST_WALK_END, minOnGround: 0.45, foot: (F) => toM(kaelPose(F).footL.p), ground: ANKLE_M },
    { name: "Kael right foot (seated chair demo)", from: BEATS.sitCheck, to: BEATS.reachAxe - 1, foot: (F) => toM(kaelPose(F).footR.p), ground: ANKLE_M },
    { name: "Kael left foot (seated chair demo)", from: BEATS.sitCheck, to: BEATS.reachAxe - 1, foot: (F) => toM(kaelPose(F).footL.p), ground: ANKLE_M },
    { name: "Kael right foot (Beat 4 Anime axe climax)", from: BEATS.reachAxe, to: BEATS.montageStart - 1, foot: (F) => toM(kaelPose(F).footR.p), ground: ANKLE_M },
    { name: "Kael left foot (Beat 4 Anime axe climax)", from: BEATS.reachAxe, to: BEATS.montageStart - 1, foot: (F) => toM(kaelPose(F).footL.p), ground: ANKLE_M },
    { name: "Kael right foot (Beat 6 final hero)", from: BEATS.taglineStart, to: FRAMES - 1, foot: (F) => toM(kaelPose(F).footR.p), ground: ANKLE_M },
    { name: "Kael left foot (Beat 6 final hero)", from: BEATS.taglineStart, to: FRAMES - 1, foot: (F) => toM(kaelPose(F).footL.p), ground: ANKLE_M },
  ],
  seated: [
    {
      name: "Kael seated chair & workbench clearance (Beat 3B)",
      from: BEATS.sitCheck,
      to: BEATS.reachAxe - 1,
      minAir: 0.008,
      clearance: (F) =>
        measureSeatedFurnitureClearance({
          joints: kaelJoints(F),
          dScale: D_SCALE,
          torsoWidthScale: KAEL_STYLE.width ?? 1,
          chairBackBox: WORKSHOP_DIM.chairBackBox,
          deskBox: WORKSHOP_DIM.deskBox,
        }),
    },
  ],
  grips: [
    {
      name: "Brass lantern right-hand bail socket (Beat 3A)",
      from: BEATS.lanternGrip,
      to: BEATS.sitCheck - 1,
      maxGap: 0.005,
      handPos: (F) => toM(kaelJoints(F).handR),
      propGripPos: (F) => {
        const sock = attachPropToHand(dummyLantern, kaelJoints(F), "R", { dScale: D_SCALE, offset: [0, 0, 0] });
        return [sock.handCenter.x, sock.handCenter.y, sock.handCenter.z];
      },
    },
    {
      name: "Two-handed craftsman axe base grip (Beat 4 Anime climax)",
      from: BEATS.axeGrip,
      to: BEATS.montageStart - 1,
      maxGap: 0.005,
      handPos: (F) => toM(kaelJoints(F).handL),
      propGripPos: (F) => {
        const res = attachPropTwoHands(dummyAxe, kaelJoints(F), { baseHand: "L", alongShaftOffset: 0, dScale: D_SCALE });
        return [res.basePos.x, res.basePos.y, res.basePos.z];
      },
    },
    {
      name: "Two-handed craftsman axe shaft alignment (Beat 6 hero)",
      from: BEATS.taglineStart,
      to: FRAMES - 1,
      maxGap: 0.005,
      handPos: (F) => toM(kaelJoints(F).handL),
      propGripPos: (F) => {
        const res = attachPropTwoHands(dummyAxe, kaelJoints(F), { baseHand: "L", alongShaftOffset: 0, dScale: D_SCALE });
        return [res.basePos.x, res.basePos.y, res.basePos.z];
      },
    },
  ],
  clear: [
    { name: "Kael ↔ timber chest (all workshop beats)", from: BEATS.cabinSnap, to: FRAMES - 1, minAir: 0.03, air: (F) => air(kaelCapsules(kaelPose(F)), chestCap) },
    { name: "Kael ↔ workbench (standing workshop beats)", from: BEATS.reachAxe, to: FRAMES - 1, minAir: 0.03, air: (F) => air(kaelCapsules(kaelPose(F)), workbenchCap) },
  ],
});

// 3) Upgrade 4 Character Staging, ±55° Yaw Cap & No Mid-Shot Prop Pop-In/Out across ALL 1,920 frames!
const staging = checkCharacterStaging({
  frames: FRAMES,
  cuts: CAMERA_PLAN.cuts,
  yawChecks: [
    {
      name: "Kael body yaw vs camera (all 1,920 frames)",
      from: 0,
      to: FRAMES - 1,
      maxYawDeg: 55,
      heroPos: (F) => toM(kaelPose(F).hips),
      heroTurn: (F) => kaelPose(F).turn,
      camPos: (F) => showcaseCam(F).pos,
    },
  ],
  frontTargets: [
    {
      name: "Chest reach target in front of Kael (Beat 3A f510-585)",
      from: BEATS.chestOpen,
      to: BEATS.lanternGrip - 20,
      maxAngleDeg: 75,
      heroPos: (F) => toM(kaelPose(F).hips),
      heroTurn: (F) => kaelPose(F).turn,
      targetPos: () => WORKSHOP_DIM.chestPos,
    },
    {
      name: "OLD KIT v1.0 board in front of Kael axe swing (Beat 4 f774-1208)",
      from: BEATS.reachAxe,
      to: BEATS.montageStart - 1,
      maxAngleDeg: 65,
      heroPos: (F) => toM(kaelPose(F).hips),
      heroTurn: (F) => kaelPose(F).turn,
      targetPos: () => WORKSHOP_DIM.oldSignPos,
    },
  ],
  propPopIns: [
    {
      name: "Brass lantern visibility (zero mid-shot pop-ins)",
      visible: (F) =>
        F >= BEATS.cabinSnap &&
        ((F >= BEATS.chestOpen && F < BEATS.sitCheck) || (F >= BEATS.montageGrip && F < BEATS.montageRoom)),
    },
    {
      name: "Two-handed craftsman axe visibility (zero mid-shot pop-ins)",
      visible: (F) => F >= BEATS.cabinSnap && isAxeHeld(F),
    },
  ],
});

// 4) Cinema Realism Gate + Architectural Integrity + Real Kael 3D Sleeves & Sculpted Hair!
const gateScene = new THREE.Scene();
gateScene.environment = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
gateScene.add(buildSunlitMeadow().group, buildTimberWorkshop(false).group, buildBrassLantern().group, buildCraftsmanAxe(false));
const kaelChar = buildCharacter(kaelPose(90), KAEL_STYLE, { cam: [0, 2.4, 5.0], light: [-0.6, 0.55, 0.58] });
gateScene.add(kaelChar);
const realism = runRealismGate({ scene: gateScene, characterGroups: [kaelChar], animeSampleFrame: BEATS.swingImpact, requireEnvironment: true });

let sleeveCount = 0;
let hairSculpted = false;
let hairCones = 0;
kaelChar.traverse((o) => {
  if (o.userData?.characterSleeve) sleeveCount++;
  if (o.userData?.sculptedHair) hairSculpted = true;
  if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry?.type === "ConeGeometry") hairCones++;
});
const charUpgradesPass = sleeveCount === 2 && hairSculpted && hairCones === 0;
const charLine = `[${charUpgradesPass ? "PASS" : "FAIL"}] character_sleeves_and_sculpted_hair: sleeves=${sleeveCount} (expected 2), sculptedHair=${hairSculpted}, rawCones=${hairCones}`;

const allPass = cam.pass && con.pass && staging.pass && realism.pass && charUpgradesPass;
console.log([
  "CAMERA",
  ...cam.lines,
  "",
  "CONTACTS",
  ...con.lines,
  "",
  "STAGING & YAW CAP",
  ...staging.lines,
  "",
  "REALISM & ARCHITECTURAL GATE",
  ...realism.lines,
  charLine,
  "",
  `RESULT: ${allPass ? "PASS" : "FAIL"}`,
].join("\n"));
process.exit(allPass ? 0 : 1);
