import {Line3,Vector3} from "three";
import {writeFileSync} from "node:fs";
import {clock,hero,nose} from "./acting";
import {direction} from "./timeline";
import {checkActionPose} from "../../checkers/action_gate";
import {ramp} from "../../kit/character/motion";
import {actorPose,child} from "./cast";
import {solvePose} from "../../kit/character/skeleton";
import {project} from "./probe";
import {FRAMES} from "./layout";
const failures:Record<string,number[]>={},exposure:number[]=[],childBand:number[]=[];
let gate=50,clear=50,lowest=50,worstHold=0,maxFrame=-1,poses=0,n=0;
const axis=new Vector3(1,0,0);
for(let f=0;f<FRAMES;f++){
 const d=direction(f),h=hero(f),t=clock(f),V=Vector3;
 const {at,pose,j,world}=h;
 if("hook step vendor pail load smile walk map resolve let-go splash droplets launch sprint vault charge decision dive catch tuck escape pass shelter knees relief turtle together loop".split(" ").includes(d.id)){
  poses++;
  const test=checkActionPose(pose,new V(...d.pos).sub(new V(...at)).multiplyScalar(2),-2*at[1]);
  for(const k of test.errors)(failures[k]??=[]).push(f);
  if(f>=1049&&f<1089){
   for(const p of [j.ankleL,j.ankleR,j.toeL,j.toeR,j.kneeL,j.kneeR,j.head,j.handL,j.handR]){
    const [,y,z]=world(p),radius=p===j.head?.274:p===j.kneeL||p===j.kneeR?.04:p===j.handL||p===j.handR?.055:.017;
    if(Math.abs(z+3.74)<=radius+.033)gate=Math.min(gate,y-radius-1.052);
   }
  }
 }
 if(!h.caught||["sparks","quiet","silence"].includes(d.id))continue;
 n++;
 const grip=new V(...h.grip),u=ramp(t,1313,1342),angle=h.pitch*u;
 const origin=grip.clone().add(new V(0,-.276,0).applyAxisAngle(axis,angle)).lerp(grip.clone().add(new V(0,-.173,-.024)),ramp(t,1395,1396));
 const camera=new V(...d.pos).sub(origin).divideScalar(.203);
 const baby=actorPose(child,2.87-2.28*u,{eyes:"big",mouth:"o"},"baby",camera,f).pose;
 const bj=solvePose(baby,camera.normalize());
 const xyz=(v:Vector3)=>v.clone().multiplyScalar(.203).applyAxisAngle(axis,angle).add(origin);
 const head=xyz(bj.head),hip=xyz(new V(...baby.hips));
 const [x,y]=project(f,head.toArray());
 if(x>0&&x<1&&y>.67&&y<.75)childBand.push(f);
 const chest=xyz(bj.spine(.63).p);
 // Hand ball + shirt shell. At least one hand must be within contact tolerance.
 const torso=new Line3(hip,chest);
 const hand=Math.min(...[j.handL,j.handR].map(p=>{
  const hand=new V(...world(p));
  return hand.distanceTo(torso.closestPointToPoint(hand,true,new V()));
 }))-.055-.074;
 if(hand>.025&&f%8===0)console.log(f,hand);
 if(hand>worstHold){worstHold=hand;maxFrame=f;}
 lowest=Math.min(lowest,head.y-.111);
 if(nose(f)>-1.1&&nose(f)<55){
  const margin=Math.min(hip.z-.11,head.z-.111,h.head[2]-.274,h.hips[2]-.21,world(j.ankleL)[2]-.03,world(j.ankleR)[2]-.03)-1.425;
  clear=Math.min(clear,margin);
  if(margin<0)exposure.push(f);
 }
}
const o={poses,gate,lowest,clear,n,exposure,worstHold,maxFrame,childBand,failures};
writeFileSync((process.argv.includes("--master")?"out/riles/rev3":"out/riles/rev2")+'/staging.json',JSON.stringify(o));
console.log({...o,failures:Object.fromEntries(Object.entries(failures).map(([k,v])=>[k,[v.length,v[0],v.at(-1),[...new Set(v.map(f=>direction(f).id))].join()]]))});
