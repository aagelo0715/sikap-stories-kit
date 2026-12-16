import * as THREE from "three";
import {clamp, mix, mix3, ramp} from "./motion";
import {DIM, local, solvePose, type Pose3, type V3} from "./skeleton";

const tau = Math.PI*2;
const ankle = .034;
const face: Pose3["face"] = {eyes:"moon", lid:.42, mouth:"teeth", brows:{ang:.4,height:.08}};

// Express pitch in the skeleton's world X/Z lean convention, including inversions.
function lean(turn:number, pitch:number): [number,number] {
  return [Math.asin(Math.sin(turn)*Math.sin(pitch)),
    Math.atan2(Math.cos(turn)*Math.sin(pitch), Math.cos(pitch))];
}

/** Origin = ground under starting pelvis, units D. One cycle is two steps.
 * Stance occupies 29% of a cycle per foot. Travel cancels foot motion exactly. */
export function sprintLean(origin:V3, turn:number, cycles:number, degrees=30) {
  const a = clamp(degrees,25,35)*Math.PI/180;
  const stride = 3.8;
  const h = 1.03-.06*Math.sin(cycles*2*tau);
  const hips = local(origin,turn,0,h,stride*cycles);
  function limb(side:number) {
    const phase = cycles+(side===1 ? 0 : .5);
    const f = phase-Math.floor(phase);
    const u = clamp((f-.29)/.71);
    const lift = Math.sin(Math.PI*u);
    const swing = Math.cos(tau*f);
    const z = stride*(.145-f+u*u*(3-2*u));
    const foot = {p:local(hips,turn,side*.15,ankle-h+.65*lift,z),heading:turn};
    const hand = local(hips,turn,side*.43,DIM.shoulderS*Math.cos(a)-.18-.39*swing,
      DIM.shoulderS*Math.sin(a)+.14-.55*swing);
    return {foot,hand};
  }
  const R=limb(1), L=limb(-1);
  const pose:Pose3 = {hips, turn, lean:lean(turn,a), face, footR:R.foot, footL:L.foot,
    handR:R.hand,handL:L.hand,coat:Math.sin(cycles*tau)};
  const neck = local(hips,turn,.31,.96*Math.cos(a),.96*Math.sin(a));
  const towel = Array.from({length:9},(_,i)=>{
    const t=i/8;
    return local(neck,turn,.13*t,t*(-.09+.13*Math.sin(2*tau*cycles-6*t)),-.97*t);
  });
  pose.towelTrail = towel;
  return {pose,towel};
}

/** Standalone takeoff-to-landing arc. Place the hurdle at half the travel distance. */
export function vaultJump(origin:V3, turn:number, progress:number, distance=4.2, mode:"jump"|"frontFlip"="jump"): Pose3 {
  if(mode==="frontFlip")return frontFlip(origin,turn,progress,distance);
  const t=clamp(progress), arc=4*t*(1-t);
  const hips=local(origin,turn,0,1+1.94*arc,distance*t);
  const foot = (s:number) => ({
    p: local(hips,turn,s*.19,ankle-1+.67*arc,s*(.24+.26*arc)), heading:turn,
  });
  return {hips,turn,lean:lean(turn,.45+.21*arc),footR:foot(1),footL:foot(-1),
    kneePoleR:local([0,0,0],turn,.25,.85,1),
    kneePoleL:local([0,0,0],turn,-.25,.68,.85),
    handR:local(hips,turn,.65,.75,-.33),handL:local(hips,turn,-.57,1.16,1.13),face};
}

export const FLIP_BEATS={plant:0,launch:3,quarter:14,apex:19,open:26,complete:33,landing:35,sprint:39};
export function flipPitch(f:number){
  const keys=[[0,19,0],[3,16,-2],[7,0,0],[14,90,16],[19,180,20],[26,300,13],[33,360,0],[39,390,0]];
  for(let i=1;i<keys.length;i++){
    const [a,x,v]=keys[i-1],[b,y,w]=keys[i];
    if(f<=b){
      const t=clamp((f-a)/(b-a));
      return (mix(x,y,t*t*(3-2*t))+(b-a)*t*(1-t)*((1-t)*v-t*w))*Math.PI/180;
    }
  }
  return 390*Math.PI/180;
}
// 40 samples at progress = localFrame/39. Propel the mass centre, then
// rotate the hips, toes and IK pole vectors together around the lateral axis.
function frontFlip(origin:V3,turn:number,t:number,distance:number):Pose3{
  const f=39*clamp(t),angle=flipPitch(f),s=Math.sin(angle),c=Math.cos(angle);
  const flight=clamp((f-3)/32),load=ramp(f,0,3),push=ramp(f,3,7),recover=ramp(f,35,39);
  const tuck=ramp(f,7,14)*(1-ramp(f,26,33)),open=ramp(f,31,35);
  const drop=.30*load*(1-push)+.25*ramp(f,34,36)*(1-ramp(f,36,39));
  const travel=f<=19?.5*f/19:f<=35?.5+.44*(f-19)/16:.94+.06*(f-35)/4;
  const hips=local(origin,turn,0,1.03-drop+3.13*4*flight*(1-flight)+.54*tuck*(1-c),
    distance*travel-.54*tuck*s);
  const body=(x:number,y:number,z:number)=>local(hips,turn,x,y*c-z*s,y*s+z*c);
  const pole=(x:number,y:number,z:number)=>local([0,0,0],turn,x,y*c-z*s,y*s+z*c);
  const entry=sprintLean(origin,turn,0).pose,exit=sprintLean(local(origin,turn,0,0,distance),turn,0).pose;
  const pose:Pose3={...entry,hips,rolling:true,lean:lean(turn,angle)};
  for(const side of [1,-1]){
    const r=side>0,foot=r?"footR":"footL",hand=r?"handR":"handL";
    const leg=body(.17*side,mix(-.98,-.15,tuck),mix(.19*side,.48+.08*side,tuck));
    const plant=local(origin,turn,.15*side,ankle,.11+.19*side);
    const land=r?exit.footR.p:local(origin,turn,-.15,ankle,distance-.51);
    const p=mix3(mix3(plant,leg,ramp(f,3,6)),land,open);
    if(f>3&&f<6)p[1]=Math.max(p[1],origin[1]+ankle+.12*(f-3));
    if(f>31&&f<35)p[1]=Math.max(p[1],origin[1]+ankle+.25*(35-f));
    pose[foot]={heading:turn,p:mix3(p,exit[foot].p,r?0:ramp(f,36,39)),
      toe:(angle+.33*tuck)*ramp(f,4,8)*(1-open)+tau*open};
    const swing=mix3(mix3(entry[hand],body(.49*side,.36,-.79+side*.085),.16+.84*load),
      body(.42*side,1.29+side*.18,.87),push);
    pose[hand]=mix3(mix3(mix3(swing,body(.42*side,.27,.74+side*.05),ramp(f,7,14)),
      body(.44*side,.61-.35*side,.14-.53*side),ramp(f,26,34)),exit[hand],recover);
    pose[r?"kneePoleR":"kneePoleL"]=pole(.32*side,.54*tuck,1);
    pose[r?"elbowPoleR":"elbowPoleL"]=pole(.43*side,-.65,-.78);
  }
  pose.towelTrail=Array.from({length:10},(_,i)=>{
    const u=i/9,lag=u*1.32;
    return body(.27+.12*u,Math.cos(lag)*(.94+.28*u),-Math.sin(lag)*(.94+.28*u));
  });
  return pose;
}
/** The lift, catch, tuck, roll and recovery share one clock.
 * Attach the carried object's grip midpoint to socketD from catch onward.
 * Camera-facing yaw is separately validated by checkCharacterStaging. */
export function diveCatchRoll(origin:V3,turn:number,progress:number, distance=6.8) {
  const t=clamp(progress);
  const flight=clamp(t/.52);
  const tuck=ramp(t,.32,.56);
  const stand=ramp(t,.84,1);
  const pitch=mix(.5,1.48,ramp(t,0,.29))+ramp(t,.36,.9)*(tau-1.48);
  const c=Math.cos(pitch), s=Math.sin(pitch);
  const hips=local(origin,turn,0,0,distance*clamp(t/.9));
  // Body-local up and front rotate together about the lateral axis.
  const at=(right:number,up:number,front:number) =>
    local(hips,turn,right,up*c-front*s,up*s+front*c);
  const leg=(side:number) => ({p:at(.16*side,mix(-.96,-.19,tuck*(1-stand)),
    .13*side+.43*tuck*(1-stand)), heading:turn});
  const hand=(side:number)=>at(.34*side,1.84-1.11*tuck,.56+.15*tuck);
  const pole=local([0,0,0],turn,0,-s,c);
  const pose:Pose3={hips,turn,rolling:true,lean:lean(turn,pitch),footR:leg(1),footL:leg(-1),
    handR:hand(1),handL:hand(-1),kneePoleR:pole,kneePoleL:pole,face};
  const camera=new THREE.Vector3(0,0,1);
  const j=solvePose(pose,camera);
  // Roll over the lowest supporting joint, allowing for the ink/head shell.
  const bottom=Math.min(j.head.y-.55, j.chin.y-.33, -.31,
    j.spine(.5).p.y-.42,j.handR.y-(.1+.32*ramp(t,.2,.32)),
    j.elbowR.y-.12,j.elbowL.y-.12,j.handR.y-.1,j.handL.y-.1,
    j.kneeR.y-.08,j.kneeL.y-.08,j.ankleR.y-ankle,j.ankleL.y-ankle);
  const rise=origin[1]-bottom+4*flight*(1-flight)*.85;
  for (const p of [hips,pose.handL,pose.handR,pose.footL.p,pose.footR.p]) p[1]+=rise;
  const solved=solvePose(pose,camera);
  return {pose, caught:t>=.32, socketD:solved.handL.clone().lerp(solved.handR,.5),
    rollRad:pitch, dustFrameFraction:.52};
}
