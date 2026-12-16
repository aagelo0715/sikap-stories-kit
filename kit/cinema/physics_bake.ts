// Node build step only. The browser imports physics_playback.ts instead.
import R from "@dimforge/rapier3d-compat";
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import type {PhysicsBake,BakedPose} from "./physics_playback";
import type {V3} from "../character/skeleton";
type Body={
  id:string; type:"fixed"|"dynamic"|"kinematicPositionBased"; position:V3;
  rotation?:[number,number,number,number]; character?:boolean;
  poseAt?:(frame:number)=>BakedPose; friction?:number; restitution?:number; mass?:number;
  shape:{box:V3}|{ball:number}|{capsule:[number,number]};
};
type Joint={a:string;b:string;anchorA:V3;anchorB:V3;detachAtFrame?:number}&(
  {type:"revolute";axis:V3}|{type:"spherical"}|{type:"spring";restLength:number;stiffness:number;damping:number});
export interface BakeSpec {
  frames:number; bodies:Body[]; gravity?:V3; joints?:Joint[];
  applyImpulse?:{id:string;frame:number;impulse:V3}[];
  prerollFrames?:number; timeScale?:number|((frame:number)=>number);
}
const v=([x,y,z]:V3)=>({x,y,z});
let ready:Promise<void>;
export async function bakePhysics(spec:BakeSpec):Promise<PhysicsBake>{
  const pre=spec.prerollFrames??60;
  if(!Number.isInteger(pre)||pre<0||!Number.isInteger(spec.frames)||spec.frames<1)throw Error("Invalid bake duration");
  await (ready??=R.init());
  const world=new R.World(v(spec.gravity??[0,-9.81,0]));
  try{
    world.timestep=1/120;
    const bake:PhysicsBake={version:1,fps:30,frames:spec.frames,timestep:1/120,prerollFrames:pre,tracks:Object.create(null)};
    const bodies=new Map<string,R.RigidBody>();
    const lookup=(id:string)=>{const body=bodies.get(id);if(!body)throw Error("Unknown rigid body "+id);return body;};
    for(const b of spec.bodies){
      if(!b.id||bodies.has(b.id))throw Error("Invalid or duplicate body "+b.id);
      if((b.character||b.poseAt)&&b.type!=="kinematicPositionBased")throw Error("IK bodies must be kinematic");
      const p=b.poseAt?.(0);
      const [x,y,z,w]=p?p.slice(3):b.rotation??[0,0,0,1];
      const d=R.RigidBodyDesc[b.type]().setTranslation(...(p?p.slice(0,3) as V3:b.position)).setRotation({x,y,z,w});
      const body=world.createRigidBody(d);
      bodies.set(b.id,body);bake.tracks[b.id]=[];
      const s=b.shape;
      const c="box" in s?R.ColliderDesc.cuboid(...s.box):"ball" in s?R.ColliderDesc.ball(s.ball):R.ColliderDesc.capsule(...s.capsule);
      if(b.mass!==undefined)c.setMass(b.mass);
      world.createCollider(c.setFriction(b.friction??.65).setRestitution(b.restitution??.05),body);
    }
    const joints=(spec.joints??[]).map(j=>{
      const a=v(j.anchorA),b=v(j.anchorB);
      const data=j.type==="revolute"?R.JointData.revolute(a,b,v(j.axis)):j.type==="spherical"?
        R.JointData.spherical(a,b):R.JointData.spring(j.restLength,j.stiffness,j.damping,a,b);
      return {joint:world.createImpulseJoint(data,lookup(j.a),lookup(j.b),true),detach:j.detachAtFrame};
    });
    const drivers=spec.bodies.filter(b=>b.poseAt);
    for(let i=0;i<4*pre;i++)world.step();
    let credit=0;
    for(let frame=0;frame<spec.frames;frame++){
      for(const {joint,detach} of joints)if(detach===frame)world.removeImpulseJoint(joint,true);
      for(const e of spec.applyImpulse??[])if(e.frame===frame)lookup(e.id).applyImpulse(v(e.impulse),true);
      const rate=typeof spec.timeScale==="function"?spec.timeScale(frame):spec.timeScale??1;
      if(!Number.isFinite(rate)||rate<0)throw Error("Invalid timeScale");
      credit+=4*rate;
      const steps=frame===0?0:Math.floor(credit+1e-9);
      credit=frame===0?0:credit-steps;
      for(let i=1;i<=Math.max(1,steps);i++){
        for(const d of drivers){
          const [x,y,z,qx,qy,qz,w]=d.poseAt(steps?frame-1+i/steps:frame);
          const b=lookup(d.id),q={x:qx,y:qy,z:qz,w};
          if(steps){b.setNextKinematicTranslation({x,y,z});b.setNextKinematicRotation(q);}
          else {b.setTranslation({x,y,z},true);b.setRotation(q,true);}
        }
        if(steps)world.step();
      }
      for(const [id,b] of bodies){
        const p=b.translation(),q=b.rotation();
        const row:BakedPose=[p.x,p.y,p.z,q.x,q.y,q.z,q.w];
        if(!row.every(Number.isFinite))throw Error("Nonfinite pose "+id);
        bake.tracks[id].push(row);
      }
    }
    return bake;
  }finally{world.free();}
}
export async function savePhysicsBake(name:string,spec:BakeSpec){
  if(!/^[a-z0-9_-]+$/i.test(name))throw Error("Invalid short name");
  const data=await bakePhysics(spec),folder=join("shorts",name);
  mkdirSync(folder,{recursive:true});
  writeFileSync(join(folder,"physics_bake.json"),JSON.stringify(data)+"\n");
  return data;
}
