// Browser-safe. No WASM or mutable simulation state in the frame evaluator.
import {hashObject} from "../../engine/version";
export type BakedPose = readonly [number,number,number,number,number,number,number];
export interface PhysicsBake {
  version:1; fps:30; frames:number; timestep:number; prerollFrames:number;
  tracks:Record<string,BakedPose[]>;
}
export function getBakedPose(bake:PhysicsBake,id:string,frame:number):BakedPose {
  const p=Object.hasOwn(bake.tracks,id)&&bake.tracks[id][frame];
  if(!p || !Number.isInteger(frame))throw new RangeError("Missing baked pose "+id+" @ "+frame);
  return p;
}
/** Include this in the shot's animation dependencies before computing the lock hash. */
export function physicsShotKey(bake:PhysicsBake,ids:string[],from:number,to:number){
  if(to<from||!ids.length)throw Error("Empty bake range");
  return "physics-"+hashObject([...ids].sort().map(id=>{
    getBakedPose(bake,id,from); getBakedPose(bake,id,to);
    return [id,bake.tracks[id].slice(from,to+1)];
  }));
}
