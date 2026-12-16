import {savePhysicsBake,type BakeSpec} from "../../kit/cinema/physics_bake";
import {physicsShotKey} from "../../kit/cinema/physics_playback";
import {hero} from "./acting";
import {writeFileSync} from "node:fs";
import {createRng} from "../../engine/version";
import type {V3} from "../../kit/character/skeleton";

// Local frame 35 is the landing. The actor is always driven by the solved IK.
const spec:BakeSpec={frames:40,prerollFrames:60,bodies:[
  {id:"road",type:"fixed",position:[0,-.1,-2.5],shape:{box:[3,.1,2]}}
],applyImpulse:[]};
const rand=createRng(1068);
const ids:string[]=[];
for(const side of ["R","L"] as const){
  const foot=(t:number):V3=>{
    const h=hero(1049+t);
    return h.world(h.j[side==="R"?"ankleR":"ankleL"]);
  };
  const [x,,z]=foot(35);
  spec.bodies.push({id:side,type:"kinematicPositionBased",character:true,position:foot(0),
    shape:{ball:.016},poseAt:t=>[...foot(t),0,0,0,1]});
  for(let k=0;k<12;k++){
    const id=side+k,a=(k+rand()*.35)*Math.PI/6,r=.066+.041*rand(),v=.53+rand()*1.38;
    ids.push(id);
    spec.bodies.push({id,type:"dynamic",position:[x+Math.cos(a)*r,.03,z+Math.sin(a)*r],
      shape:{ball:.009},mass:.003,friction:.85,restitution:.18});
    spec.applyImpulse.push({id,frame:35,impulse:[.003*v*Math.cos(a),.003*(.64+1.12*rand()),.003*(v*Math.sin(a)-.19)]});
  }
}
savePhysicsBake("tatlong-segundo-sa-riles",spec).then(bake=>{
  for(const id of ids)if(bake.tracks[id][36][1]<=bake.tracks[id][34][1])throw Error(id+" did not launch");
  const key=physicsShotKey(bake,ids,0,39);
  writeFileSync("out/riles/vault-preview/bake.json",JSON.stringify({key,ids,contact:1084,frames:bake.frames}));
  console.log(key,ids.length,"pieces");
}).catch(e=>{console.error(e);process.exitCode=1;});
