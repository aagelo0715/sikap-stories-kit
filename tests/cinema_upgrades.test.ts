// AUTOMATED VERIFICATION SUITE FOR ALL 6 PART-1 `sikap-storiesv2` UPGRADES
// Verifies: (1) kit/grip.ts + kit/prop_ink.ts + contacts.ts seated clearance,
//           (2) kit/light.ts ACESFilmic + #FFE2B0 + dust motes,
//           (3) kit/room_builder.ts lived-in clutter & wood floor,
//           (4) kit/character matte hair, 3/4 backness fix, #2B1B12 warm brown ink,
//           (5) kit/camera_moves.ts Rule 13 flying cameras + kit/anime_mode.ts 3-frame flash/shake,
//           (6) kit/shot_lock.ts shots_lock.json partial re-render + centered y=70% captions.
import * as THREE from "three";
import {sikapHairTests} from "./sikap_hair.test";
import {cinemaTests} from "./cinema.test";
import {actionTests} from "./action.test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { solvePose, type Pose3 } from "../kit/character/skeleton";
import { INK, HAND_INK, paintMat } from "../kit/character/paint";
import { backness } from "../kit/character/hats";
import { buildCharacter, type Style3 } from "../kit/cinema/build";
import { ANIME_HAIR,makeSculptedHair, type HairPreset } from "../kit/cinema/hair";
import { buildSealedWindowUnit } from "../kit/builder";
import { attachPropToHand, attachPropTwoHands, measureSeatedFurnitureClearance } from "../kit/grip";
import { PROP_INK_HEX, addPropInkOutline } from "../kit/prop_ink";
import { checkContacts, checkCharacterStaging } from "../checkers/contacts";
import { checkCamera } from "../checkers/camera_check";
import { composeFlyingShots, flyCraneDrop, flyDollyZoom, flyHeroLowAngle } from "../kit/camera_moves";
import { applyAnimeRimShift, buildEdgeFramedSpeedWedges, evaluateAnimeMode, type AnimeModeCue } from "../kit/anime_mode";
import { loadShotsLock, planLockedShotRenders, saveShotsLock, setShotLocked, type ShotsLockFile } from "../kit/shot_lock";
import { groundObjectToZero, configurePbrModel } from "../kit/gltf_loader";
import { createFloatingDustMotes } from "../kit/light";
import { runRealismGate } from "../checkers/realism_gate";

interface Check { name: string; pass: boolean; metric: string }
const checks: Check[] = [];
const record = (name: string, pass: boolean, metric: string) => checks.push({ name, pass, metric });

// Build a clean seated test pose
const seatedPose: Pose3 = {
  hips: [0.7, 0.90, -0.08],
  turn: Math.PI,
  footR: { p: [0.48, 0.034, -0.64], heading: Math.PI },
  footL: { p: [0.92, 0.034, -0.64], heading: Math.PI },
  handR: [0.42, 1.48, -0.62],
  handL: [0.96, 1.48, -0.62],
  face: { eyes: "O", mouth: "smile" },
};
const jt = solvePose(seatedPose, new THREE.Vector3(0, 0.1, 1).normalize());

// 1A. Hand-to-prop grip socket (single-hand & two-hand axe)
const prop1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.12), new THREE.MeshStandardMaterial());
const sock1 = attachPropToHand(prop1, jt, "R", { offset: [0, 0.04, 0], dScale: 0.5 });
const gripErrM = prop1.position.distanceTo(sock1.pos);
const prop2 = new THREE.Group();
const twoHand = attachPropTwoHands(prop2, jt, { dScale: 0.5, alongShaftOffset: 0.05 });
record("1A_grip_socket_single_and_two_hand", gripErrM < 1e-6 && twoHand.gripSpan > 0.1, `singleErr=${(gripErrM * 1000).toFixed(3)}mm, twoHandSpan=${(twoHand.gripSpan * 100).toFixed(1)}cm`);

// 1B. Warm dark-brown prop ink (#2B1B12)
const inkRes = addPropInkOutline(prop1, { width: 0.006 });
record("1B_prop_ink_warm_brown", PROP_INK_HEX === "#2B1B12" && inkRes.outlines.length === 1, `color=${PROP_INK_HEX}, outlines=${inkRes.outlines.length}`);
inkRes.dispose();

// 1C. contacts.ts seated clearance check (PASS when clear, FAIL when clipping chair back!)
const chairBackClear = { center: [0.35, 0.63, 0.25] as [number, number, number], size: [0.44, 0.38, 0.05] as [number, number, number] };
const chairBackClip = { center: [0.35, 0.63, -0.02] as [number, number, number], size: [0.44, 0.38, 0.05] as [number, number, number] };
const deskClear = { center: [0.35, 0.37, -0.82] as [number, number, number], size: [1.1, 0.74, 0.44] as [number, number, number] };
const seatPassRes = checkContacts({
  frames: 10,
  seated: [{ name: "hero seated clear", clearance: () => measureSeatedFurnitureClearance({ joints: jt, dScale: 0.5, chairBackBox: chairBackClear, deskBox: deskClear }), minAir: 0.005 }],
  grips: [{ name: "right hand prop", handPos: () => [sock1.pos.x, sock1.pos.y, sock1.pos.z], propGripPos: () => [prop1.position.x, prop1.position.y, prop1.position.z], maxGap: 0.01 }],
});
const seatFailRes = checkContacts({
  frames: 10,
  seated: [{ name: "hero clipping chair", clearance: () => measureSeatedFurnitureClearance({ joints: jt, dScale: 0.5, chairBackBox: chairBackClip }), minAir: 0.005 }],
});
record("1C_contacts_seated_and_grip_checks", seatPassRes.pass && !seatFailRes.pass, `clearPass=${seatPassRes.pass}, clipCaught=${!seatFailRes.pass}`);

// 4. Character polish: warm dark-brown #2B1B12 ink, matte hair roughness >= 0.85 -> uSheen = 0, clean 3/4 backness
const matteHairMat = paintMat({ color: "#2A1C14", sheen: 0.45, roughness: 0.90, light: [0, 1, 0] });
const backAt95Deg = backness((95 * Math.PI) / 180); // 3/4 turn cheek must have 0 backness!
const backAt140Deg = backness((140 * Math.PI) / 180);
record(
  "4_character_matte_hair_ink_34turn",
  INK === "#2B1B12" && HAND_INK === "#2B1B12" && matteHairMat.uniforms.uSheen.value === 0 && backAt95Deg === 0 && backAt140Deg > 0.9,
  `ink=${INK}, matteHairSheen=${matteHairMat.uniforms.uSheen.value}, back95deg=${backAt95Deg.toFixed(2)}, back140deg=${backAt140Deg.toFixed(2)}`
);
matteHairMat.dispose();

// 5A. Flying cameras pass Rule 13 (maxTurnDeg <= 2)
const flying = composeFlyingShots([
  { id: "crane", from: 0, to: 59, evalFrame: flyCraneDrop({ fromPos: [1.8, 2.5, 2.8], toPos: [1.1, 1.35, 1.9], fromTarget: [0, 1.0, 0], toTarget: [0, 1.05, 0] }) },
  { id: "dolly_zoom", from: 60, to: 119, evalFrame: flyDollyZoom({ target: [0, 1.05, 0], startDir: [-0.85, 0.12, 0.65], distFrom: 2.4, distTo: 1.5, fovFrom: 50, fovTo: 74 }) },
  { id: "hero_low", from: 120, to: 179, evalFrame: flyHeroLowAngle({ heroFeet: [0, 0, 0], heroHead: [0, 1.35, 0], yaw: 0.45 }) },
]);
const camQa = checkCamera({ frames: 179, height: 1920, shot: flying.shot, cuts: flying.cuts, sweeps: flying.sweeps, limits: { maxCuts: 4, maxTurnDeg: 2.0, maxStillPct: 8 } });
record("5A_flying_cameras_rule13", camQa.pass, camQa.lines.filter((l) => l.includes("TURN") || l.includes("STILL")).join(" | "));

// 5B. Anime Mode module: inactive outside cue, 3-frame impact flash, deterministic shake & rim light shift
const animeCue: AnimeModeCue = { enabled: true, fromFrame: 20, toFrame: 50, impactFrame: 35, flashFrames: 3 };
const stBefore = evaluateAnimeMode(10, animeCue);
const stHit0 = evaluateAnimeMode(35, animeCue);
const stHit2 = evaluateAnimeMode(37, animeCue);
const stAfterFlash = evaluateAnimeMode(38, animeCue);
const sun = new THREE.DirectionalLight("#FFE2B0", 3.0);
applyAnimeRimShift(sun, "#FFE2B0", 3.0, stHit0);
record(
  "5B_anime_mode_flash_shake_rim",
  !stBefore.active && stHit0.active && stHit0.isImpactFlash && stHit2.isImpactFlash && !stAfterFlash.isImpactFlash && sun.intensity > 5.0,
  `hit0Flash=${stHit0.flashOpacity.toFixed(2)}, hit2Flash=${stHit2.flashOpacity.toFixed(2)}, afterFlash=${stAfterFlash.flashOpacity.toFixed(2)}, rimBoosted=${sun.intensity.toFixed(2)}`
);

// 6. shots_lock.json workflow: locked shots reuse cached clip, unlocked shots re-render
const tmpDir = join(tmpdir(), "sikap_v2_shot_lock_test");
rmSync(tmpDir, { recursive: true, force: true });
mkdirSync(join(tmpDir, "cache"), { recursive: true });
writeFileSync(join(tmpDir, "cache", "shot_01.mp4"), "stub-mp4-data");
writeFileSync(join(tmpDir, "cache", "shot_02.mp4"), "stub-mp4-data");
const lockPath = join(tmpDir, "shots_lock.json");
const lockDoc: ShotsLockFile = {
  version: "1.0.0",
  shortId: "sikap-v2-showcase",
  composition: "Showcase",
  entry: "shorts/sikap-v2-showcase/index.ts",
  fps: 30,
  scale: 0.5,
  updatedAt: new Date().toISOString(),
  shots: [
    { id: "shot_01", from: 0, to: 179, locked: true, hash: "aaa", clip: "cache/shot_01.mp4" },
    { id: "shot_02", from: 180, to: 389, locked: false, hash: "bbb", clip: "cache/shot_02.mp4" },
  ],
};
saveShotsLock(lockPath, lockDoc);
const loaded = loadShotsLock(lockPath)!;
const plan1 = planLockedShotRenders(loaded, (c) => join(tmpDir, c));
setShotLocked(loaded, "shot_02", true, "user");
const plan2 = planLockedShotRenders(loaded, (c) => join(tmpDir, c));
rmSync(tmpDir, { recursive: true, force: true });
record(
  "6_shots_lock_partial_rerender",
  plan1[0].action === "reuse_locked" && plan1[1].action === "render_shot" && plan2.every((p) => p.action === "reuse_locked"),
  `beforeLock=[${plan1.map((p) => p.action).join(",")}], afterLock=[${plan2.map((p) => p.action).join(",")}]`
);

// 7. Cinema Realism Upgrade 1 & 2: GLTF grounding (box3.min.y === 0) + PBR IBL envMapIntensity wiring
const floatProp = new THREE.Group();
const pMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.8, 0.4), new THREE.MeshStandardMaterial({ metalness: 0.7, roughness: 0.3 }));
pMesh.position.y = 1.4; // floating!
floatProp.add(pMesh);
const groundedBox = groundObjectToZero(floatProp, true);
configurePbrModel(floatProp, { envMapIntensity: 0.85 });
const metalEnv = (pMesh.material as THREE.MeshStandardMaterial).envMapIntensity;
record(
  "7_gltf_grounding_and_ibl",
  Math.abs(groundedBox.min.y) < 1e-4 && metalEnv >= 0.95,
  `groundedMinY=${groundedBox.min.y.toFixed(4)}m, metalEnvMapIntensity=${metalEnv.toFixed(2)}`
);

// 8. Cinema Realism Gate negative tests: catches flat cone trees, missing IBL, missing foot shadow & polygon dust!
const badScene = new THREE.Scene();
const badTree = new THREE.Group();
badTree.name = "pine_tree_bad";
badTree.add(new THREE.Mesh(new THREE.ConeGeometry(1, 2, 8), new THREE.MeshStandardMaterial({ flatShading: true })));
badScene.add(badTree);
const badDust = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 4), new THREE.MeshBasicMaterial());
badDust.name = "dust_motes_bad";
badScene.add(badDust);
const badChar = new THREE.Group();
const badReport = runRealismGate({ scene: badScene, characterGroups: [badChar], requireEnvironment: true });
record(
  "8_realism_gate_catches_defects",
  !badReport.pass &&
    badReport.checks.find((c) => c.id === "1_no_lowpoly_primitives")?.status === "FAIL" &&
    badReport.checks.find((c) => c.id === "2_ibl_reflections")?.status === "FAIL" &&
    badReport.checks.find((c) => c.id === "3_foot_contact_shadows")?.status === "FAIL" &&
    badReport.checks.find((c) => c.id === "4a_soft_dust_sprites")?.status === "FAIL",
  `caughtAll4Defects=${!badReport.pass}`
);

// 9. Cinema Realism positive test: soft sprite dust motes + edge-framed Anime Mode oval clear zone
const goodScene = new THREE.Scene();
goodScene.environment = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
const goodChar = new THREE.Group();
const fShad = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial());
fShad.userData.footContactShadow = true;
goodChar.add(fShad);
goodScene.add(goodChar);
const dustRig = createFloatingDustMotes(goodScene, { count: 16 });
const goodReport = runRealismGate({ scene: goodScene, characterGroups: [goodChar], animeSampleFrame: 1142, requireEnvironment: true });
const minOval = buildEdgeFramedSpeedWedges(1142, 1.0, "#FFE066").reduce((m, w) => Math.min(m, w.innerNormDist), Infinity);
dustRig.dispose();
record(
  "9_realism_gate_passes_clean_cinema_setup",
  goodReport.pass && minOval >= 1.0,
  `gatePass=${goodReport.pass}, minAnimeOvalDist=${minOval.toFixed(3)}`
);

// 10. Upgrade 1: 3D Upper-Arm Sleeves attached to both shoulders inheriting plaid/polo/tee shirt pattern
const sleeveSty: Style3 = {
  stripeA: "#FFFFFF",
  stripeB: "#F0F4F8",
  bandana: "#224466",
  dots: "#FFFFFF",
  skin: "#F4D6B8",
  skinShade: [0.87, 0.80, 0.86],
  hat: null,
  hair: { preset: "side_part_neat", color: "#221A16" },
  sleeves: { lengthFrac: 0.48, cuffColor: "#E5ECF4" },
  clothes: [{ t: "plain", color: "#FFFFFF" }],
};
const builtChar = buildCharacter(seatedPose, sleeveSty, { cam: [0, 2, 5], light: [-0.5, 0.6, 0.5] });
let foundSleeves = 0;
builtChar.traverse((o) => {
  if (o.userData?.characterSleeve) foundSleeves++;
});
record("10_sleeves_attached_and_shirt_inherited", foundSleeves === 2, `sleeves=${foundSleeves}`);

// 11. Upgrade 2: Snug Sculpted 3D Hairstyles — all 4 presets build cleanly with 0 mm skull gap & 0 raw ConeGeometry
const presets: HairPreset[] = ["short_textured", "spiky_layered", "side_part_neat", "braided_pigtails"];
let presetsOk = true;
let totalCones = 0;
for (const pr of presets) {
  const h = makeSculptedHair({ preset: pr, color: "#2A1B14" }, [-0.5, 0.6, 0.5]);
  if (!h.userData.sculptedHair || h.userData.skullGapMm !== 0 || (h.userData.hairRoughness ?? 0) < 0.85) presetsOk = false;
  h.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry?.type === "ConeGeometry") totalCones++;
  });
}
record("11_sculpted_hair_4_presets_zero_cones", presetsOk && totalCones === 0, `presets=${presets.length}, rawCones=${totalCones}`);

// Read the rendered materials and actual vertex positions, independently of metadata.
for(const preset of [...ANIME_HAIR,...presets]){
  const short=(!preset.includes("female")&&!preset.includes("curtain")&&!preset.includes("braid"))||preset.endsWith("pixie");
  let matte=true,compact=true,blades=0,contours=0,sections=true,maxRadius=0;
  for(const frame of [0,27,1068]){
    const hair=makeSculptedHair({preset,color:"#261924"},[-1,1,0],frame);
    hair.updateMatrixWorld(true);
    hair.traverse(m=>{
      if(!(m instanceof THREE.Mesh))return;
      const mat=m.material;
      if(mat instanceof THREE.MeshBasicMaterial){
        contours++;
        matte &&= m.name==="cap_ink"&&mat.color.getHex()===0x1a110e;
      }else matte &&=mat instanceof THREE.MeshStandardMaterial&&mat.roughness>=.88&&mat.metalness===0&&mat.envMapIntensity<=.25;
      const p=m.geometry.attributes.position,v=new THREE.Vector3();
      if(short)for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
        if(v.y>=0)maxRadius=Math.max(maxRadius,Math.hypot(v.x,v.y/.93,v.z));
      }
      if(m.name!=="creased_lock")return;
      blades++;
      const at=(i:number)=>new THREE.Vector3().fromBufferAttribute(p,i);
      for(let i=0;i<p.count;i+=5){
        const across=at(i+3).sub(at(i)),width=across.length();
        const ratio=at(i+2).sub(at(i+4)).cross(across).length()/(width*width);
        sections &&= ratio>=.25&&ratio<=.35;
      }
    });
  }
  compact=!short||maxRadius<=.540001;
  record("hair "+preset,matte&&compact&&sections&&blades>0&&contours===3,
    `matte=${matte} blades=${sections} contours=${contours/3}`+(short?` upper lift=${((maxRadius/.5-1)*100).toFixed(2)}%`:""));
}

// 12. Upgrade 3: Architectural Integrity Gate — sealed window passes, unsealed header void fails!
const archOkScene = new THREE.Scene();
archOkScene.environment = goodScene.environment;
const sealedWin = buildSealedWindowUnit({
  width: 1.7,
  sillY: 0.94,
  topY: 2.52,
  ceilingY: 3.4,
  casingMat: new THREE.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.8 }),
  lintelMat: new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.7 }),
  withGlass: true,
});
archOkScene.add(sealedWin);
const archPassRep = runRealismGate({ scene: archOkScene, requireEnvironment: true });
const archBadScene = new THREE.Scene();
archBadScene.environment = goodScene.environment;
const badWin = new THREE.Group();
badWin.name = "unsealed_window";
badWin.userData.architecturalOpening = { kind: "window", lintelSealed: false, openingTopY: 2.52, lintelBottomY: 2.85, casingSides: 2, hasBacking: false };
archBadScene.add(badWin);
const archFailRep = runRealismGate({ scene: archBadScene, requireEnvironment: true });
const archCaught = archFailRep.checks.find((c) => c.id === "5_architectural_integrity")?.status === "FAIL";
record("12_architectural_integrity_gate", archPassRep.pass && archCaught, `sealedPass=${archPassRep.pass}, voidCaught=${archCaught}`);

// 13. Upgrade 4: Character Staging Gate — catches >55° yaw, behind-back target & mid-shot prop pop-in!
const stgBad = checkCharacterStaging({
  frames: 10,
  cuts: [0],
  yawChecks: [{ name: "90deg_bad", heroPos: () => [0, 0, 0], heroTurn: () => Math.PI / 2, camPos: () => [0, 1, 3], maxYawDeg: 55 }],
  frontTargets: [{ name: "behind_bad", heroPos: () => [0, 0, 0.5], heroTurn: () => 0, targetPos: () => [0, 1, -0.5] }],
  propPopIns: [{ name: "pop_bad", visible: (F) => F >= 5 }],
});
const stgGood = checkCharacterStaging({
  frames: 10,
  cuts: [0, 5],
  yawChecks: [{ name: "30deg_ok", heroPos: () => [0, 0, 0], heroTurn: () => 0.5, camPos: () => [0, 1, 3], maxYawDeg: 55 }],
  frontTargets: [{ name: "front_ok", heroPos: () => [0, 0, 0], heroTurn: () => 0, targetPos: () => [0.1, 1, 0.7] }],
  propPopIns: [{ name: "cut_ok", visible: (F) => F >= 5 }],
});
record("13_staging_yaw_front_target_no_popin", !stgBad.pass && stgGood.pass, `badCaught=${!stgBad.pass}, goodPass=${stgGood.pass}`);

async function run(){
actionTests(record,sleeveSty);
await cinemaTests(record);
sikapHairTests(record);
console.log("=== SIKAP-STORIESV2 PART 1 + CINEMA REALISM UPGRADES QA ===");
for (const c of checks) console.log(`[${c.pass ? "PASS" : "FAIL"}] ${c.name}: ${c.metric}`);
const allPass = checks.every((c) => c.pass);
console.log(`RESULT: ${allPass ? "PASS" : "FAIL"} (${checks.filter((c) => c.pass).length}/${checks.length})`);
process.exitCode=allPass?0:1;
}
run().catch(error=>{console.error(error);process.exitCode=1;});
