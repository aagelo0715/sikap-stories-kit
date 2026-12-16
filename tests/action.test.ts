import * as THREE from "three";
import {checkActionPose,checkGraphicMaps} from "../checkers/action_gate";
import {graphicLights,graphicMaterial,inkGraphicObject} from "../kit/telltale_look";
import {createActionFx} from "../kit/action_fx";
import {sprintLean,vaultJump,diveCatchRoll} from "../kit/character/acting";
import {buildCharacter,disposeCharacter,type Style3} from "../kit/character/build";
import {solvePose} from "../kit/character/skeleton";
import {attachPingga,pinggaSockets} from "../kit/grip";
import {evaluateAnimeMode,applyActionCamera} from "../kit/anime_mode";

export function actionTests(record:(name:string,pass:boolean,metric:string)=>void,style:Style3) {
  const lights=graphicLights();
  const mat=graphicMaterial("steel");
  const shader={fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  mat.onBeforeCompile(shader as THREE.WebGLProgramParametersWithUniforms,{} as THREE.WebGLRenderer);
  const obj=new THREE.Mesh(new THREE.CylinderGeometry(),mat);
  const ink=inkGraphicObject(obj);
  const maps=[mat.map,mat.normalMap,mat.roughnessMap,mat.aoMap];
  const missingRejected=!checkGraphicMaps(mat).pass;
  for (const map of maps) map!.image={width:2048,height:2048};
  record("14_graphic_preset",missingRejected && checkGraphicMaps(mat).pass &&
    shader.fragmentShader.includes("float stain") && lights.key.shadow.mapSize.x===2048 &&
    lights.key.castShadow && !lights.rim.castShadow && ink.outlines.length===1,
    "shader injection, synthetic map gate, shadow and hull");
  ink.dispose();
  mat.dispose();
  obj.geometry.dispose();

  const cue={enabled:true,fromFrame:0,toFrame:50,impactFrame:30,flashFrames:2,hitStop:true,
    eyeLock:{start:3,peak:8,end:18},rumble:{from:24,to:46}};
  const state=(f:number)=>evaluateAnimeMode(f,cue);
  const cam=new THREE.PerspectiveCamera();
  const eyes=new THREE.Vector3(0,1,0);
  applyActionCamera(cam,state(8),{position:new THREE.Vector3(0,2,5),target:new THREE.Vector3(),eyes});
  const eye=eyes.clone().project(cam);
  const time=[29,30,31,32,33,51].map(f=>state(f).actionFrame);
  record("15_eye_lock_and_stop",Math.hypot(eye.x,eye.y)<1e-6 && cam.zoom>2 &&
    time.join()==="29,30,30,30,31,49" && state(31).isImpactFlash && !state(32).isImpactFlash &&
    !evaluateAnimeMode(30,{...cue,flash:false}).isImpactFlash &&
    state(36).shakeOffsetM.join()!==state(37).shakeOffsetM.join(),time.join());

  for (const kind of ["taho","arnibal","gravel","dust","sparks","wind"] as const) {
    const fx=createActionFx({kind,frame:10,origin:new THREE.Vector3(0,1,0),speed:.25});
    fx.update(22,cam);
    const count=fx.mesh.count;
    const sample=()=>fx.mesh.instanceMatrix.array.slice(0,16*fx.mesh.count);
    const data=sample();
    fx.update(300,cam);
    const gone=!fx.mesh.visible;
    fx.update(22,cam);
    record("16_"+kind,gone && count>0 && data.every(Number.isFinite) && sample().join()===data.join(),
      count+" reproducible instances");
    fx.dispose();
  }

  const cameraD=new THREE.Vector3(0,2,24);
  const errors=new Set<string>();
  let slip=0;
  let clearance=Infinity;
  const initial=solvePose(sprintLean([0,0,0],0,0).pose,cameraD).ankleR;
  for (let i=0;i<=100;i++) {
    const t=i/100;
    const run=sprintLean([0,0,0],0,t);
    const dive=diveCatchRoll([0,0,0],0,t);
    for (const [name,pose] of [["run",run.pose],["vault",vaultJump([0,0,0],0,t)],["roll",dive.pose]] as const) {
      const result=checkActionPose(pose,cameraD);
      result.errors.forEach(e=>errors.add(name+"_"+e));
      if (name==="vault") {
        for (const side of ["R","L"] as const) {
          const heel=result.j[`ankle${side}`],toe=result.j[`toe${side}`];
          // Synthetic .06 m deep bar at the midpoint, top 1.05 m. Include the shoe stroke.
          if (heel.z*.5<=1.10 && toe.z*.5>=1.00)
            clearance=Math.min(clearance,(heel.y-.034)*.5-1.05);
        }
      }
      if (name==="run" && t<=.29) slip=Math.max(slip,initial.distanceTo(result.j.ankleR));
      if (name==="roll" && dive.caught && Math.abs(result.j.handR.distanceTo(dive.socketD)-.34)>1e-5)
        errors.add("socket");
    }
  }
  const vault=vaultJump([0,0,0],0,.5);
  record("17b_vault_sweep",Number.isFinite(clearance) && clearance>.015,"foot clearance m="+clearance);
  const low=Math.min(vault.footL.p[1],vault.footR.p[1])*.5;
  record("17_action_IK",errors.size===0 && slip<1e-6 && low>1.06 &&
    !checkActionPose(vault,new THREE.Vector3(10,2,0)).pass,
    "303 poses, slip D="+slip+", apex ankle m="+low+" "+[...errors].join());
  const pose=sprintLean([0,0,0],.36,0).pose;
  pose.lean=[0,0];
  const {handR,handL}=pinggaSockets(solvePose(pose,cameraD));
  const carry={...pose,handR,handL};
  const j=solvePose(carry,cameraD);
  const pole=new THREE.Group(), a=new THREE.Group(), b=new THREE.Group();
  const grip=attachPingga(pole,[a,b],j);
  record("18_pingga",grip.gapD<1e-6 && Math.abs(a.position.distanceTo(b.position)-3.36)<1e-6 &&
    pole.localToWorld(new THREE.Vector3(-1.68,0,0)).distanceTo(a.position)<1e-6,"gap D="+grip.gapD);
  const hero=buildCharacter(sprintLean([0,0,0],0,0).pose,{...style,shorts:{color:"#405062"},towelColor:"#ffeddf"},{
    light:[-1,.5,.4],cam:[0,2,24],site:lights.site()});
  const count=(key:string)=>hero.children.filter(o=>o.userData[key]).length;
  record("19_action_costume",count("shortsSide")===2 && count("characterSleeve")===2 &&
    !!hero.getObjectByName("bimpo") && count("footContactShadow")>0,
    "shorts="+count("shortsSide")+", sleeves="+count("characterSleeve")+", towel and foot shadow");
  disposeCharacter(hero);
}
