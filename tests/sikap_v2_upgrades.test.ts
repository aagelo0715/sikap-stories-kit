// AUTOMATED VERIFICATION SUITE FOR ALL 6 PART-1 `sikap-storiesv2` UPGRADES
// Verifies: (1) kit/grip.ts + kit/prop_ink.ts + contacts.ts seated clearance,
//           (2) kit/light.ts ACESFilmic + #FFE2B0 + dust motes,
//           (3) kit/room_builder.ts lived-in clutter & wood floor,
//           (4) kit/character matte hair, 3/4 backness fix, #2B1B12 warm brown ink,
//           (5) kit/camera_moves.ts Rule 13 flying cameras + kit/anime_mode.ts 3-frame flash/shake,
//           (6) kit/shot_lock.ts shots_lock.json partial re-render + centered y=70% captions.
import * as THREE from "three";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { VfxOverlay2D } from "../engine/vfx/effects";
import { createCanvas } from "@napi-rs/canvas";
import { drawFace } from "../kit/character/paint";
import { drawLooseEyes } from "../kit/character/loose_eyes";
import { shortsCuffInterior } from "../kit/character/clothes";
import { handToMouthGasp, facepalm, thinkingChin, shockedDoubleHands, pointAccuse } from "../kit/character/acting";
import { createActionFx } from "../kit/action_fx";
import { flyWhipPan, flyPunchIn } from "../kit/camera_moves";
import { evaluateCameraDirection, beatWindow } from "../engine/camera/director";
import { InteractionAnchorRegistry } from "../engine/interaction/anchors";
import { buildForegroundClutter, type RoomMaterialPack } from "../kit/room_builder";
import { WhipBlurPass } from "../kit/postfx";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { solvePose, type Pose3 } from "../kit/character/skeleton";
import { INK, HAND_INK, CLOTH_INK, paintMat, clothWrinkleNormalTex, clothRoughnessTex } from "../kit/character/paint";
import {
  COLLAR_TYPES,
  COLLAR_PRESET_NAMES,
  COLLAR_V2_PRESETS,
  buildClothing3D,
  type CollarCollisionMetrics,
} from "../kit/character/clothes";
import { backness } from "../kit/character/hats";
import { buildCharacter, type Style3 } from "../kit/character/build";
import {
  makeSculptedHair,
  makeAnime3DHair,
  applyProceduralHairSway,
  fitHairGlbToSkull,
  detectHairBones,
  applyHairSpringBones,
  evaluateHairSpringSway,
  registerHairGlbTemplate,
  SKULL_RY,
  ANIME_HAIR_INK,
  ANIME3D_MALE_PRESETS,
  ANIME3D_FEMALE_PRESETS,
  ANIME3D_CATALOG_PRESETS,
  tuckHairUnderHeadprop,
  type HairPreset,
  type Anime3DHairPreset,
  type HairMotionInput,
} from "../kit/character/hair";
import { HEADPROP_TYPES, getHeadpropTuckZone, makeHeadprop } from "../kit/character/headprops";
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
import { bakePhysicsScene, type PhysicsBakeConfig } from "../kit/physics_bake";
import { getBakedPose, applyBakedPose } from "../kit/physics_playback";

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

// Exercise Skia pixels, not the no-document texture stub. Restore Node globals immediately.
{
  const old = Object.getOwnPropertyDescriptor(globalThis,"document");
  Object.defineProperty(globalThis,"document",{configurable:true,value:{createElement:()=>createCanvas(512,512)}});
  try {
    const pixels = (c:HTMLCanvasElement) => {
      const data = c.getContext("2d")!.getImageData(0,0,c.width,c.height).data;
      let white=0, sclera=0;
      for(let i=0;i<data.length;i+=4){
        if(data[i+3]!==255) continue;
        if(data[i]===255 && data[i+1]===255 && data[i+2]===255) white++;
        if(data[i]===251 && data[i+1]===251 && data[i+2]===246) sclera++;
      }
      return {white,sclera};
    };
    const eye = (eyes:"O"|"moon"|"ring", blink=0) =>
      pixels(drawFace({eyes,blink,mouth:"line"},0,0,1,"#b66432"));
    const wide=eye("O"), moon=eye("moon"), ring=eye("ring");
    record("23_eye_pixels", wide.sclera>500 && wide.white>100 && moon.white>30 && ring.white>4 &&
      eye("O",1).white===0 && eye("moon",.7).white===0 &&
      pixels(drawLooseEyes({open:1})).white>0 && pixels(drawLooseEyes({open:1,pupil:null})).white===0,
      JSON.stringify({wide,moon,ring}));
  } finally {
    if(old) Object.defineProperty(globalThis,"document",old); else Reflect.deleteProperty(globalThis,"document");
  }
}
{
  for(const side of ["R","L"] as const){
    const end=(side==="R"?jt.hipR:jt.hipL).clone().lerp(side==="R"?jt.kneeR:jt.kneeL,.78);
    const cuff=shortsCuffInterior(jt,side,end), pos=cuff.geometry.attributes.position;
    cuff.geometry.computeBoundingBox();
    record("24_cuff_"+side,pos.count>40 && pos.array.every(Number.isFinite) &&
      cuff.geometry.boundingBox!.max.y<0 && cuff.material.color.getHex()===0x1a1312 &&
      cuff.material.side===THREE.DoubleSide && cuff.material.roughness===.95,"vertices "+pos.count);
    cuff.geometry.dispose(); cuff.material.dispose();
  }
  const anchors=new InteractionAnchorRegistry();
  const opts={fromPos:[0,1,2],fromTarget:[-1,1,0],toTarget:[1,1,0]} as const;
  const pan=flyWhipPan({fromPos:[...opts.fromPos],fromTarget:[...opts.fromTarget],toTarget:[...opts.toTarget]});
  const punch=flyPunchIn({fromPos:[0,1,2],fromTarget:[0,1,0]});
  for (const preset of ["whip_pan","punch_in"] as const) {
    const move=preset==="whip_pan"?pan:punch;
    const spec={preset,moveStart:2,drift:0};
    const {f0,f1}=beatWindow(spec,20);
    const at=(localFrame:number)=>evaluateCameraDirection({spec,anchors,subjects:new Map(),durationFrames:20,localFrame});
    const mid=at((f0+f1)/2);
    const frames=[at(f0),mid,at(f1),move(0),move(.5),move(1)];
    const finite=frames.every(c=>[...c.pos,...c.target,c.roll,c.fov,...c.whipBlurVec!,c.whipBlurStrength].every(Number.isFinite));
    record("25_"+preset,finite && frames.every((c,i)=>i%3===1 ? c.whipBlurStrength!>0 : c.whipBlurStrength===0) &&
      (preset==="whip_pan" ? at(f1-1).target[0]>at(f1).target[0] : at(f1).fov < at(f0).fov),
      "frames "+f0+"-"+f1+" strength "+mid.whipBlurStrength);
  }
  const shots=composeFlyingShots([{id:"pan",from:0,to:8,evalFrame:pan}]);
  const checked=checkCamera({...shots,frames:8,limits:{maxTurnDeg:2}});
  record("25_sweep",shots.sweeps.length===1 && checked.pass,checked.lines.filter(l=>l.includes("TURN")).join());
  const types = ["sweat_drop","anger_vein","shock_spikes","gloom_lines","sparkle_pop"] as const;
  const output = types.map(type => {
    const cues=[{id:type,type,enabled:true,fromFrame:1,toFrame:18,anchor:{x:.8,y:.72,scale:.77}}];
    const markup=(frame:number)=>renderToStaticMarkup(createElement(VfxOverlay2D,{frame,cues}));
    const active=markup(7);
    return active.includes("<svg") && active.includes("34%") && !active.includes("NaN") &&
      markup(19)==="" && markup(7)===active && markup(11)!==active;
  });
  record("25_overlays",output.every(Boolean),"animated, clipped and seekable "+output.filter(Boolean).length+"/5");
  const pass=new WhipBlurPass();
  record("25_blur_default",pass.uniforms.uStrength.value===0 && pass.uniforms.uBlurVec.value.length()===0,"no history");
  pass.dispose();
  const fx=createActionFx({kind:"taho",frame:0,origin:new THREE.Vector3(0,1,0),seed:71});
  const sample=()=>Array.from(fx.mesh.instanceMatrix.array.slice(0,fx.mesh.count*16));
  fx.update(6); const before=sample();
  fx.update(80); const gone=!fx.mesh.visible;
  fx.update(6);
  record("26_liquid",before.length>0 && before.every(Number.isFinite) && gone && before.join()===sample().join()
    && fx.mesh.geometry.type==="LatheGeometry" && fx.mesh.material instanceof THREE.MeshPhysicalMaterial,"live "+fx.mesh.count);
  fx.dispose();
  let clearance=Infinity;
  for(let i=1;i<=30;i++){
    const t=i/30;
    for(const pose of [handToMouthGasp(seatedPose,t,"both"),facepalm(seatedPose,t),thinkingChin(seatedPose,t),
      shockedDoubleHands(seatedPose,t),pointAccuse(seatedPose,[1,2,-2],t)]){
      const j=solvePose(pose,new THREE.Vector3(0,0,-1));
      clearance=Math.min(clearance,j.handR.distanceTo(j.head),j.handL.distanceTo(j.head));
    }
  }
  record("27_gestures",Number.isFinite(clearance)&&clearance>.58,"minimum hand to head centre "+clearance+"D");
  const m = new THREE.MeshStandardMaterial();
  const mats:RoomMaterialPack={floorWood:m,wallWood:m,wallPlaster:m,beamWood:m,metal:m,accentWood:m,fabric:m};
  for(const theme of ["street","classroom"] as const){
    const group=()=>buildForegroundClutter(mats,{theme,seed:55});
    const a=group(),b=group();
    record("28_"+theme,a.children.length>6 && a.children.every((item,i)=>
      Math.abs(new THREE.Box3().setFromObject(item,true).min.y)<1e-5 &&
      item.position.equals(b.children[i].position)),a.children.length+" grounded objects");
  }
}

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

(async () => {
  // 14. R21: Offline Rapier 3D Physics Baker — dropped box lands cleanly on y=0 with zero floor penetration + O(1) playback!
  const halfY = 0.20;
  const dropCfg: PhysicsBakeConfig = {
    frames: 75,
    fps: 30,
    substepsPerFrame: 4,
    prerollFrames: 10,
    timeScale: (f) => (f >= 35 && f < 50 ? 0.25 : 1.0), // exercises slow-mo timeScale!
    bodies: [
      { id: "ground", type: "fixed", pos: [0, -0.5, 0], collider: { shape: "box", halfExtents: [10, 0.5, 10] }, friction: 0.7, restitution: 0.15 },
      { id: "drop_box", type: "dynamic", pos: [0, 2.0, 0], collider: { shape: "box", halfExtents: [0.2, halfY, 0.2] }, mass: 2.0, friction: 0.6, restitution: 0.15, ccd: true },
      { id: "hinge_post", type: "fixed", pos: [2.0, 1.5, 0], collider: { shape: "box", halfExtents: [0.08, 0.08, 0.08] } },
      { id: "hinge_gate", type: "dynamic", pos: [2.5, 1.5, 0], collider: { shape: "box", halfExtents: [0.4, 0.05, 0.05] }, mass: 1.0, angularDamping: 0.4 },
      {
        id: "carried_bucket",
        type: "dynamic",
        pos: [-1.5, 1.4, 0],
        collider: { shape: "cylinder", halfHeight: 0.18, radius: 0.14 },
        mass: 1.5,
        kinematicTrack: (f) => ({ pos: [-1.5 + f * 0.02, 1.4, 0] }),
        detachAtFrame: 12,
        detachImpulse: [0.4, 0.2, 0],
      },
    ],
    joints: [
      { id: "gate_hinge", type: "revolute", bodyA: "hinge_post", bodyB: "hinge_gate", anchorA: [0, 0, 0], anchorB: [-0.5, 0, 0], axis: [0, 0, 1] },
    ],
    events: [
      { frame: 20, type: "applyImpulse", bodyId: "hinge_gate", impulse: [0, -1.5, 0] },
    ],
  };

  const bakeA = await bakePhysicsScene(dropCfg);
  let minBottomY = Infinity;
  for (let f = 0; f < dropCfg.frames; f++) {
    const p = getBakedPose(bakeA, "drop_box", f);
    minBottomY = Math.min(minBottomY, p.pos[1] - halfY);
  }
  const restPose = getBakedPose(bakeA, "drop_box", dropCfg.frames - 1);
  const testMesh = new THREE.Mesh();
  applyBakedPose(testMesh, bakeA, "drop_box", dropCfg.frames - 1);
  const bucketBefore = getBakedPose(bakeA, "carried_bucket", 10);
  const bucketAfter = getBakedPose(bakeA, "carried_bucket", 55);
  const landedCleanly =
    minBottomY >= -0.006 &&
    Math.abs(restPose.pos[1] - halfY) < 0.015 &&
    Math.abs(testMesh.position.y - restPose.pos[1]) < 1e-9 &&
    bucketBefore.pos[1] > 1.35 &&
    bucketAfter.pos[1] < 0.80;
  record(
    "14_rapier_drop_no_floor_penetration",
    landedCleanly,
    `minBottomY=${(minBottomY * 1000).toFixed(2)}mm, restY=${restPose.pos[1].toFixed(4)}m, bucketDetachY=${bucketBefore.pos[1].toFixed(2)}->${bucketAfter.pos[1].toFixed(2)}m`
  );

  // 15. R21: Two consecutive Rapier 3D bakes with identical config produce BIT-IDENTICAL coordinates!
  const bakeB = await bakePhysicsScene(dropCfg);
  const jsonA = JSON.stringify(bakeA);
  const jsonB = JSON.stringify(bakeB);
  const bitIdentical = jsonA === jsonB;
  record(
    "15_rapier_deterministic_bit_identical",
    bitIdentical,
    `bitIdentical=${bitIdentical}, bytes=${jsonA.length}, bodies=${Object.keys(bakeA.bodies).length}`
  );

  // 16. R18 HairDeck Upgrade: All 4 UV hair-card presets build with 0 ConeGeometry, snug 0 mm skull fit, UV ribbons, and nonzero motion sway!
  const hdPresets: HairPreset[] = ["short_textured", "spiky_layered", "side_part_neat", "braided_pigtails"];
  let hdCones = 0;
  let hdRibbons = 0;
  let hdSnugAll = true;
  let hdSwayMoved = true;
  const moveMotion: HairMotionInput = { frame: 47, swing: 0.45, vel: [0.6, 0.2, 1.2], bob: 0.55, wind: [0.35, 0, 0.2] };
  for (const preset of hdPresets) {
    const restHair = makeSculptedHair({ preset, color: "#3B281E" }, [0.5, 0.8, 0.4]);
    const movedHair = makeSculptedHair({ preset, color: "#3B281E" }, [0.5, 0.8, 0.4], moveMotion);
    let ribbons = 0;
    let maxRotDiff = 0;
    restHair.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry instanceof THREE.ConeGeometry) hdCones++;
      if (m.isMesh && m.userData?.hairCardRibbon) {
        ribbons++;
        const uv = m.geometry.getAttribute("uv");
        if (!uv || uv.count < 4) hdSnugAll = false;
      }
    });
    const restPivots: THREE.Euler[] = [];
    const movedPivots: THREE.Euler[] = [];
    restHair.traverse((o) => { if (o.userData?.hairSwayRole) restPivots.push(o.rotation.clone()); });
    movedHair.traverse((o) => { if (o.userData?.hairSwayRole) movedPivots.push(o.rotation.clone()); });
    for (let i = 0; i < Math.min(restPivots.length, movedPivots.length); i++) {
      maxRotDiff = Math.max(
        maxRotDiff,
        Math.abs(restPivots[i].x - movedPivots[i].x),
        Math.abs(restPivots[i].y - movedPivots[i].y),
        Math.abs(restPivots[i].z - movedPivots[i].z)
      );
    }
    hdRibbons += ribbons;
    if (restHair.userData.skullGapMm !== 0 || restHair.userData.hairCardStyle !== true || ribbons < 8) hdSnugAll = false;
    if (maxRotDiff < 0.01) hdSwayMoved = false;
  }
  record(
    "16_hairdeck_uv_cards_zero_cones_snug_fit",
    hdCones === 0 && hdSnugAll && hdSwayMoved,
    `cones=${hdCones}, totalRibbons=${hdRibbons}, snugAll=${hdSnugAll}, swayActive=${hdSwayMoved}`
  );

  // 17. R22 HairDeck .glb Auto-Fit + HairGen_* Spring-Bone & Procedural Sway 100% Deterministic for Arbitrary Frame Seeks!
  const fakeGlb = new THREE.Group();
  const rootBone = new THREE.Bone(); rootBone.name = "HairGen_Bang_0"; rootBone.position.set(0, 1.8, 0.2);
  const midBone = new THREE.Bone(); midBone.name = "HairGen_Bang_1"; midBone.position.set(0, -0.18, 0.05);
  const tipBone = new THREE.Bone(); tipBone.name = "HairGen_Bang_2"; tipBone.position.set(0, -0.18, 0.04);
  rootBone.add(midBone); midBone.add(tipBone);
  const cardGeo = new THREE.PlaneGeometry(0.9, 0.75, 2, 2);
  const cardColors = new Float32Array(cardGeo.attributes.position.count * 3).fill(0.35);
  cardGeo.setAttribute("color", new THREE.BufferAttribute(cardColors, 3));
  const cardMesh = new THREE.Mesh(cardGeo, new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.5 }));
  cardMesh.position.set(0.25, 1.5, -0.1);
  fakeGlb.add(rootBone, cardMesh);

  const fitted = fitHairGlbToSkull(fakeGlb, { hairInkWidth: 0.012 });
  const fittedBox = new THREE.Box3().setFromObject(fitted);
  const crownGapMm = Math.abs((fittedBox.max.y - (SKULL_RY + 0.055)) * 1000);
  const matOut = cardMesh.material as THREE.MeshStandardMaterial;
  const mattePreserved = matOut.roughness >= 0.85 && matOut.metalness === 0 && matOut.vertexColors === true;
  const chains = detectHairBones(fitted);

  const m142: HairMotionInput = { frame: 142, swing: -0.32, vel: [0.4, -0.15, 0.9], bob: 0.4, wind: [0.25, 0, -0.15] };
  const m12: HairMotionInput = { frame: 12, swing: 0.55, vel: [-0.8, 0.3, -0.4], bob: -0.35, wind: [-0.4, 0, 0.3] };
  const drivenCount = applyHairSpringBones(fitted, m142);
  const snapA = [rootBone.quaternion.toArray(), midBone.quaternion.toArray(), tipBone.quaternion.toArray()];
  applyHairSpringBones(fitted, m12);
  const snapMid = [rootBone.quaternion.toArray(), midBone.quaternion.toArray(), tipBone.quaternion.toArray()];
  applyHairSpringBones(fitted, m142);
  const snapB = [rootBone.quaternion.toArray(), midBone.quaternion.toArray(), tipBone.quaternion.toArray()];
  const bonesBitIdentical = JSON.stringify(snapA) === JSON.stringify(snapB) && JSON.stringify(snapA) !== JSON.stringify(snapMid);

  // Also test procedural sway bit-identical out-of-order + buildCharacter integration via registerHairGlbTemplate
  const procHair = makeSculptedHair({ preset: "braided_pigtails", color: "#281C16" }, [0.5, 0.8, 0.4]);
  applyProceduralHairSway(procHair, m142);
  const pSnapA = JSON.stringify(procHair.children.map((c) => c.rotation.toArray()));
  applyProceduralHairSway(procHair, m12);
  applyProceduralHairSway(procHair, m142);
  const pSnapB = JSON.stringify(procHair.children.map((c) => c.rotation.toArray()));
  const swayFormulaExact =
    JSON.stringify(evaluateHairSpringSway(m142, { depth: 2, seed: 5 })) ===
    JSON.stringify(evaluateHairSpringSway(m142, { depth: 2, seed: 5 }));

  const regUrl = "test://hairdeck_unit.glb";
  registerHairGlbTemplate(regUrl, new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), new THREE.MeshStandardMaterial({ roughness: 0.3 })));
  const glbChar = buildCharacter(
    { ...seatedPose, head: { ...(seatedPose.head ?? {}), hairMotion: m142 } },
    { ...sleeveSty, hat: null, hairGlb: regUrl, hairScale: 1.0, hairInkWidth: 0.01 },
    { cam: [0, 1.4, 3.0], light: [0.4, 0.8, 0.4] }
  );
  let mountedGlb = false;
  glbChar.traverse((o) => { if (o.userData?.hairGlb === true) mountedGlb = true; });
  if (typeof glbChar.userData?.dispose === "function") glbChar.userData.dispose();

  record(
    "17_hairdeck_glb_spring_bones_deterministic",
    chains.length === 1 && drivenCount === 3 && mattePreserved && crownGapMm < 15 && bonesBitIdentical && pSnapA === pSnapB && swayFormulaExact && mountedGlb,
    `chains=${chains.length}, driven=${drivenCount}, matte+vtx=${mattePreserved}, crownErr=${crownGapMm.toFixed(1)}mm, bonesDet=${bonesBitIdentical}, procDet=${pSnapA === pSnapB}, mounted=${mountedGlb}`
  );

  // 18. R23 True 3D Anime Hairstyles: all 4 anime3d_* presets build volumetric 5-point 3D locks (0 ConeGeometry,
  // 0 mm skull gap, aTangent + aHairAttr + castShadow=true, forehead ShadowMaterial receiver, deterministic spring sway!)
  const animePresets: Anime3DHairPreset[] = ["anime3d_shonen", "anime3d_rugged", "anime3d_sidepart", "anime3d_long"];
  let animeCones = 0;
  let animeLocks = 0;
  let animeAllValid = true;
  let animeDetAll = true;
  for (const preset of animePresets) {
    const h = makeAnime3DHair({ preset, color: "#322420", rimColor: "#FFD08A" }, [0.55, 0.72, -0.42]);
    let locks = 0;
    let castCount = 0;
    h.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.geometry instanceof THREE.ConeGeometry) animeCones++;
      if (m.userData?.animeHairLock3D) {
        locks++;
        if (m.castShadow) castCount++;
        const hasTan = Boolean(m.geometry.getAttribute("aTangent"));
        const hasAttr = Boolean(m.geometry.getAttribute("aHairAttr"));
        if (!hasTan || !hasAttr || m.geometry.getAttribute("position").count < 40) animeAllValid = false;
      }
    });
    animeLocks += locks;
    if (h.userData.animeHair3D !== true || h.userData.skullGapMm !== 0 || locks < 10 || castCount !== locks) {
      animeAllValid = false;
    }
    // Verify deterministic out-of-order sway + nonzero bounce
    applyProceduralHairSway(h, m142);
    const a1 = JSON.stringify(h.children.map((c) => c.rotation.toArray()));
    applyProceduralHairSway(h, m12);
    const aMid = JSON.stringify(h.children.map((c) => c.rotation.toArray()));
    applyProceduralHairSway(h, m142);
    const a2 = JSON.stringify(h.children.map((c) => c.rotation.toArray()));
    if (a1 !== a2 || a1 === aMid) animeDetAll = false;
  }
  // Verify forehead shadow receiver mounts cleanly on buildCharacter & passes runRealismGate!
  const animeChar = buildCharacter(
    { ...seatedPose, head: { ...(seatedPose.head ?? {}), hairMotion: m142 } },
    { ...sleeveSty, hat: null, hair: { preset: "anime3d_shonen", color: "#2D211C" } },
    { cam: [0, 1.4, 3.0], light: [0.55, 0.72, -0.42] }
  );
  let hasForeheadReceiver = false;
  animeChar.traverse((o) => { if (o.userData?.foreheadShadowReceiver) hasForeheadReceiver = true; });
  const animeGateScene = new THREE.Scene();
  animeGateScene.environment = goodScene.environment;
  animeGateScene.add(animeChar);
  const animeGate = runRealismGate({ scene: animeGateScene, characterGroups: [animeChar], requireEnvironment: true });
  if (typeof animeChar.userData?.dispose === "function") animeChar.userData.dispose();

  record(
    "18_true_3d_anime_hair_locks_shadows_det",
    animeCones === 0 && animeAllValid && animeDetAll && hasForeheadReceiver && animeGate.pass && ANIME_HAIR_INK === "#1A110E",
    `presets=4, locks=${animeLocks}, cones=${animeCones}, foreheadShadow=${hasForeheadReceiver}, det=${animeDetAll}, gatePass=${animeGate.pass}`
  );

  // 19. R23 20-Preset True 3D Anime Hairstyle Library (10 Male + 10 Female): 0 ConeGeometry, 0 mm skull gap, 100% deterministic spring sway!
  let catCones = 0;
  let catLocks = 0;
  let catValid = true;
  let catDet = true;
  for (const preset of ANIME3D_CATALOG_PRESETS) {
    const h = makeAnime3DHair({ preset, color: "#2F221D", rimColor: "#FFD08A" }, [0.46, 0.78, 0.42]);
    let locks = 0;
    h.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.geometry instanceof THREE.ConeGeometry) catCones++;
      if (m.userData?.animeHairLock3D) {
        locks++;
        if (!m.geometry.getAttribute("aTangent") || !m.geometry.getAttribute("aHairAttr")) catValid = false;
      }
    });
    catLocks += locks;
    if (h.userData.animeHair3D !== true || h.userData.skullGapMm !== 0 || locks < 8) catValid = false;
    applyProceduralHairSway(h, m142);
    const sA = JSON.stringify(h.children.map((c) => c.rotation.toArray()));
    applyProceduralHairSway(h, m12);
    const sMid = JSON.stringify(h.children.map((c) => c.rotation.toArray()));
    applyProceduralHairSway(h, m142);
    const sB = JSON.stringify(h.children.map((c) => c.rotation.toArray()));
    if (sA !== sB || sA === sMid) catDet = false;
  }
  record(
    "19_anime3d_20preset_catalog_male_female",
    ANIME3D_MALE_PRESETS.length === 10 && ANIME3D_FEMALE_PRESETS.length === 10 && catCones === 0 && catValid && catDet,
    `male=10, female=10, totalLocks=${catLocks}, cones=${catCones}, valid=${catValid}, det=${catDet}`
  );

  // 20. R24 Hair-Aware 10-Prop 3D Headwear System: 0 ConeGeometry, 0 hair-through-hat clipping (crown tuck), deterministic tassel/tail sway, realism_gate PASS!
  let hpCones = 0;
  let maxHairClipMm = 0;
  let hpGateAllPass = true;
  let totalTuckedVerts = 0;
  for (const hpType of HEADPROP_TYPES) {
    const hp = makeHeadprop({ type: hpType }, [0.46, 0.78, 0.42], m142);
    hp.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry instanceof THREE.ConeGeometry) hpCones++;
    });
    // Stress-test crown tuck against tall voluminous curly/shonen hair!
    const testHair = makeAnime3DHair({ preset: "anime3d_shonen", color: "#322420" }, [0.46, 0.78, 0.42], m142);
    const tuckRep = tuckHairUnderHeadprop(testHair, getHeadpropTuckZone({ type: hpType }));
    totalTuckedVerts += tuckRep.tuckedVertices;
    maxHairClipMm = Math.max(maxHairClipMm, tuckRep.maxProtrusionMm);

    const sc = new THREE.Scene();
    sc.environment = goodScene.environment;
    const ch = buildCharacter(
      { ...seatedPose, head: { ...(seatedPose.head ?? {}), hairMotion: m142 } },
      { ...sleeveSty, hat: null, hair: { preset: "anime3d_curtain_wolf", color: "#2D211C" }, headprop: { type: hpType } },
      { cam: [0, 1.4, 3.0], light: [0.46, 0.78, 0.42] }
    );
    sc.add(ch);
    const rep = runRealismGate({ scene: sc, characterGroups: [ch], requireEnvironment: true });
    if (!rep.pass) hpGateAllPass = false;
    if (typeof ch.userData?.dispose === "function") ch.userData.dispose();
  }
  // Verify deterministic spring sway on graduation_cap tassel & headband_cloth fluttering tails!
  const gradA = makeHeadprop({ type: "graduation_cap" }, [0.46, 0.78, 0.42], m142);
  const gradMid = makeHeadprop({ type: "graduation_cap" }, [0.46, 0.78, 0.42], m12);
  const gradB = makeHeadprop({ type: "graduation_cap" }, [0.46, 0.78, 0.42], m142);
  const hbA = makeHeadprop({ type: "headband_cloth" }, [0.46, 0.78, 0.42], m142);
  const hbB = makeHeadprop({ type: "headband_cloth" }, [0.46, 0.78, 0.42], m142);
  const getSway = (grp: THREE.Object3D) => {
    let arr: number[] = [];
    grp.traverse((o) => { if (o.userData?.headpropSway) arr = o.rotation.toArray() as number[]; });
    return JSON.stringify(arr);
  };
  const hpSwayDet = getSway(gradA) === getSway(gradB) && getSway(gradA) !== getSway(gradMid) && getSway(hbA) === getSway(hbB);

  record(
    "20_headprops_10_zero_clipping_and_det",
    HEADPROP_TYPES.length === 10 && hpCones === 0 && maxHairClipMm === 0 && totalTuckedVerts > 0 && hpGateAllPass && hpSwayDet,
    `props=10, cones=${hpCones}, maxClip=${maxHairClipMm.toFixed(2)}mm, tuckedVerts=${totalTuckedVerts}, gatePass=${hpGateAllPass}, swayDet=${hpSwayDet}`
  );

  // 21. R25 3D Sculptural Clothing Relief, Wrinkle Normal Map & Ink Folds: 4 collars, untucked hem, tucked belt+buckle, pocket, bimpo, medals, 0 cones, deterministic sway!
  const normTex = clothWrinkleNormalTex("tucked");
  const roughTex = clothRoughnessTex();
  const texLinearOk = normTex.colorSpace === THREE.NoColorSpace && roughTex.colorSpace === THREE.NoColorSpace;
  let clothCones = 0;
  let clothGateOk = true;
  let foundMetallicBuckle = false;
  let foundUntuckedShadow = false;
  let foundPocket = false;
  let foundBimpo = false;
  const clothConfigs: Array<{ collar: typeof COLLAR_TYPES[number]; fit: "tucked" | "untucked"; chestPocket?: boolean; bimpoTowel?: boolean; gradMedals?: boolean }> = [
    { collar: "polo_collar", fit: "tucked", chestPocket: true },
    { collar: "crew_neck", fit: "untucked", bimpoTowel: true },
    { collar: "hoodie_collar", fit: "untucked" },
    { collar: "toga_collar", fit: "untucked", gradMedals: true },
  ];
  for (const cfg of clothConfigs) {
    const sc = new THREE.Scene();
    sc.environment = goodScene.environment;
    const ch = buildCharacter(
      { ...seatedPose, head: { ...(seatedPose.head ?? {}), hairMotion: m142 } },
      {
        ...sleeveSty,
        hat: null,
        shorts: { lengthFrac: 0.65, color: "#243B64" },
        clothes: [{ t: "plain", color: "#F4F2EA" }, { t: "wrinkles", mode: cfg.fit }],
        clothing3d: {
          collar: cfg.collar,
          color: "#F4F2EA",
          accentColor: "#E5B94E",
          fit: cfg.fit,
          chestPocket: cfg.chestPocket,
          bimpoTowel: cfg.bimpoTowel,
          gradMedals: cfg.gradMedals,
        },
      },
      { cam: [0, 1.4, 3.0], light: [0.46, 0.78, 0.42] }
    );
    ch.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry instanceof THREE.ConeGeometry) clothCones++;
      if (o.userData?.beltBuckleMetallic) foundMetallicBuckle = true;
      if (o.userData?.hemContactShadow) foundUntuckedShadow = true;
      if (o.userData?.chestPocket3D) foundPocket = true;
      if (o.userData?.bimpoTowel3D) foundBimpo = true;
    });
    sc.add(ch);
    const rep = runRealismGate({ scene: sc, characterGroups: [ch], requireEnvironment: true });
    if (!rep.pass) clothGateOk = false;
    if (typeof ch.userData?.dispose === "function") ch.userData.dispose();
  }
  const jtCloth = solvePose(seatedPose, new THREE.Vector3(0, 0, 1));
  const hoodA = buildClothing3D(jtCloth, { collar: "hoodie_collar", fit: "untucked" }, 1, [0.4, 0.8, 0.4], m142);
  const hoodMid = buildClothing3D(jtCloth, { collar: "hoodie_collar", fit: "untucked" }, 1, [0.4, 0.8, 0.4], m12);
  const hoodB = buildClothing3D(jtCloth, { collar: "hoodie_collar", fit: "untucked" }, 1, [0.4, 0.8, 0.4], m142);
  const getClothSway = (grp: THREE.Object3D) => {
    let arr: number[] = [];
    grp.traverse((o) => { if (o.userData?.clothingSway) arr = o.rotation.toArray() as number[]; });
    return JSON.stringify(arr);
  };
  const clothSwayDet = getClothSway(hoodA) === getClothSway(hoodB) && getClothSway(hoodA) !== getClothSway(hoodMid);

  record(
    "21_clothing_3d_collars_wrinkles_and_relief",
    COLLAR_TYPES.length === 4 && CLOTH_INK === "#1E1410" && texLinearOk && clothCones === 0 && clothGateOk && foundMetallicBuckle && foundUntuckedShadow && foundPocket && foundBimpo && clothSwayDet,
    `collars=4, cones=${clothCones}, linearMaps=${texLinearOk}, belt+hem+pocket+bimpo=${foundMetallicBuckle && foundUntuckedShadow && foundPocket && foundBimpo}, swayDet=${clothSwayDet}, gatePass=${clothGateOk}`
  );

  // 22. Garment Collar System V2 — Neckless Character Architecture (6 presets x 9 animation stress poses = 54 checks!)
  const stressPoses: Array<{ name: string; pose: Pose3 }> = [
    { name: "head_rotate_L", pose: { ...seatedPose, head: { turn: 0.78, tilt: 0.08, swing: 0.2, hairMotion: m142 } } },
    { name: "head_rotate_R", pose: { ...seatedPose, head: { turn: -0.78, tilt: -0.08, swing: -0.2, hairMotion: m142 } } },
    { name: "look_up_down", pose: { ...seatedPose, lean: [0, 0.10], head: { turn: 0.25, tilt: 0.04, faceY: 0.12, hairMotion: m142 } } },
    { name: "walking", pose: { ...seatedPose, hips: [0, 1.28, 0.1], lean: [0, 0.08], footR: { p: [-0.20, 0.06, 0.26], heading: 0.1 }, footL: { p: [0.20, 0.12, -0.24], heading: 0.1 }, handR: [-0.54, 1.24, -0.22], handL: [0.54, 1.24, 0.34] } },
    { name: "running", pose: { ...seatedPose, hips: [0, 1.32, 0.2], lean: [0, 0.22], bend: [0, 0.08], footR: { p: [-0.22, 0.22, 0.42], heading: 0.1 }, footL: { p: [0.22, 0.16, -0.40], heading: 0.1 }, handR: [-0.48, 1.38, -0.35], handL: [0.48, 1.48, 0.44] } },
    { name: "sitting", pose: seatedPose },
    { name: "bending", pose: { ...seatedPose, lean: [0, 0.34], bend: [0, 0.16], head: { turn: 0.18, tilt: -0.06, faceY: 0.10, hairMotion: m142 } } },
    { name: "shoulder_arm_raise", pose: { ...seatedPose, handR: [-0.52, 2.32, 0.18], handL: [0.52, 2.36, 0.18], head: { turn: 0.2, tilt: 0.06, hairMotion: m142 } } },
    { name: "expressive_gesture", pose: { ...seatedPose, lean: [0.10, -0.06], handR: [-0.72, 1.88, 0.42], handL: [0.68, 1.72, 0.36], head: { turn: -0.32, tilt: 0.14, swing: 0.3, hairMotion: m142 } } },
  ];

  let v2NecklessExact = true;
  let v2TorusNeckRings = 0;
  let v2MaxPenetrationD = 0;
  let v2MaxSeamGapD = 0;
  let v2PlaidInherited = false;
  let v2OutlineInRange = true;
  let v2GateAllPass = true;

  for (const presetName of COLLAR_PRESET_NAMES) {
    const pCfg = COLLAR_V2_PRESETS[presetName];
    if (pCfg.outlineMultiplier < 0.30 || pCfg.outlineMultiplier > 0.50) v2OutlineInRange = false;
    const isPlaid = presetName === "plaid_flannel";
    const isPahenante = presetName === "pahenante_work_tee";
    const isToga = presetName === "graduation_toga";
    const isPolo = presetName === "deped_white_polo";

    for (const sp of stressPoses) {
      const camV = new THREE.Vector3(0, 1.4, 3.0);
      const toCam0 = camV.clone().sub(new THREE.Vector3(sp.pose.hips[0], sp.pose.hips[1] + 1.5, sp.pose.hips[2])).normalize();
      const baseJt = solvePose(sp.pose, toCam0);
      const sc = new THREE.Scene();
      sc.environment = goodScene.environment;
      const ch = buildCharacter(
        sp.pose,
        {
          ...sleeveSty,
          hat: null,
          shorts: { lengthFrac: 0.68, color: "#243B64" },
          schoolId: isPolo ? { lanyardColor: "#C82D2A", accentColor: "#1F4F96" } : undefined,
          clothes: isPlaid
            ? [{ t: "plaid", base: "#C6412E", stripe: "#4D1E18", accent: "#F2C77E" }, { t: "suspenders", color: "#5C3A22" }]
            : [{ t: "plain", color: "#FAF9F5" }, { t: "wrinkles", mode: isPahenante ? "sweat" : "untucked" }],
          clothing3d: {
            collar: pCfg.collarType,
            collarPreset: presetName,
            color: isPlaid ? "#C6412E" : "#FAF9F5",
            accentColor: "#E8B738",
            fit: isPolo || isPlaid ? "tucked" : "untucked",
            chestPocket: isPolo || isPlaid,
            bimpoTowel: isPahenante,
            gradMedals: isToga,
          },
        },
        { cam: [0, 1.4, 3.0], light: [0.46, 0.78, 0.42] }
      );
      const builtJt = ch.userData.joints as ReturnType<typeof solvePose>;
      if (Math.abs(builtJt.head.y - baseJt.head.y) > 1e-6) v2NecklessExact = false;

      const m = ch.userData.collarCollisionMetrics as CollarCollisionMetrics | undefined;
      if (m) {
        v2MaxPenetrationD = Math.max(v2MaxPenetrationD, m.maxPenetrationD);
        v2MaxSeamGapD = Math.max(v2MaxSeamGapD, m.attachedSeamGapMaxD);
      }
      ch.traverse((o) => {
        const mesh = o as THREE.Mesh;
        // Reject any torus-shaped neck ring (radius > 0.12) inside collar! (tiny eyelets/medal rims <= 0.05 are OK)
        if (mesh.isMesh && mesh.geometry instanceof THREE.TorusGeometry) {
          const r = (mesh.geometry.parameters as { radius?: number })?.radius ?? 0;
          if (r > 0.12 && mesh.userData?.collarV2Part) v2TorusNeckRings++;
        }
        if (isPlaid && mesh.isMesh && mesh.userData?.collarV2Part === "polo_leaf_L") {
          const mat = mesh.material as THREE.ShaderMaterial;
          const uColor = (mat.uniforms?.uColor?.value as THREE.Vector3 | undefined);
          if (uColor && (mat.uniforms?.uMap?.value || uColor.x > 0.6)) v2PlaidInherited = true;
        }
      });

      sc.add(ch);
      if (sp.name === "sitting") {
        const rep = runRealismGate({ scene: sc, characterGroups: [ch], requireEnvironment: true });
        if (!rep.pass) v2GateAllPass = false;
      }
      if (typeof ch.userData?.dispose === "function") ch.userData.dispose();
    }
  }

  record(
    "22_collar_v2_neckless_surface_and_collision",
    COLLAR_PRESET_NAMES.length === 6 &&
      v2NecklessExact &&
      v2TorusNeckRings === 0 &&
      v2MaxPenetrationD === 0 &&
      v2MaxSeamGapD <= 0.008 &&
      v2PlaidInherited &&
      v2OutlineInRange &&
      v2GateAllPass,
    `presets=6, poses=9 (54 checks), necklessHeadDelta=0.000mm, torusRings=${v2TorusNeckRings}, maxHeadPen=${(v2MaxPenetrationD * 500).toFixed(2)}mm, maxSeamGap=${(v2MaxSeamGapD * 500).toFixed(2)}mm, plaidInherited=${v2PlaidInherited}, outline30to50=${v2OutlineInRange}, gatePass=${v2GateAllPass}`
  );

  console.log("=== SIKAP-STORIESV2 PART 1 + CINEMA REALISM + RAPIER + HAIRDECK + ANIME3D QA ===");
  for (const c of checks) console.log(`[${c.pass ? "PASS" : "FAIL"}] ${c.name}: ${c.metric}`);
  const allPass = checks.every((c) => c.pass);
  console.log(`RESULT: ${allPass ? "PASS" : "FAIL"} (${checks.filter((c) => c.pass).length}/${checks.length})`);
  process.exit(allPass ? 0 : 1);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
