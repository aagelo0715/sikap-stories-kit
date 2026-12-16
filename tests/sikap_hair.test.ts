import * as T from "three";
import {createHash} from "node:crypto";
import {makeSculptedHair as standard,SIKAP_HAIR} from "../kit/character/hair";
import {makeSculptedHair as cinema} from "../kit/cinema/hair";
import {tuckCrown} from "../kit/cinema/headprops";

function fingerprint(root:T.Object3D){
  const sha=createHash("sha256");
  root.traverse(o=>{
    if(o instanceof T.Mesh)sha.update(o.geometry.attributes.position.array as Float32Array);
  });
  return sha.digest("hex");
}

export function sikapHairTests(record:(name:string,ok:boolean,metric:string)=>void){
  const unique=new Set<string>();
  for(const preset of SIKAP_HAIR){
    const spec={preset,color:"#37201c"};
    const make=(frame:number,amp=1)=>cinema({...spec,swayAmp:amp},[-1,1,1],frame);
    const hair=make(12),digest=fingerprint(hair),later=fingerprint(make(42));
    unique.add(digest);
    let valid=true,locks=0,cap=false;
    hair.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const geo=o.geometry;
      for(const attribute of Object.values(geo.attributes) as T.BufferAttribute[])
        valid&&=attribute.array.every(Number.isFinite);
      valid&&=geo.type!=="ConeGeometry";
      if(o.name==="skull_cap")cap=true;
      if(o.name!=="sikap_lock")return;
      locks++;
      const p=geo.attributes.position,v=new T.Vector3();
      let nearest=Infinity;
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i);
        nearest=Math.min(nearest,Math.hypot(v.x,v.y/.93,v.z));
      }
      valid&&=nearest<=.505&&o.castShadow&&o.material.roughness>=.85;
    });
    const still=preset.endsWith("_buzz")||preset.endsWith("_swept_back");
    const match=fingerprint(standard(spec,[1,1,1],{frame:12}))===digest;
    const deterministic=fingerprint(make(12))===digest&&fingerprint(make(12,0))===fingerprint(make(42,0));
    const moving=still?later===digest:later!==digest;
    const covered=hair.clone();
    tuckCrown(covered,{preset:"baseball_cap_backward"});
    let tucked=true;
    covered.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const p=o.geometry.attributes.position,v=new T.Vector3();
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        if(v.y>=.127)tucked&&=Math.hypot(v.x,v.y/.93,v.z)<.504;
      }
    });
    record(preset,cap&&valid&&match&&moving&&deterministic&&tucked&&fingerprint(hair)===digest,
      "locks="+locks+" geometry="+valid+" builders="+match+" sway="+moving+" seek="+deterministic+" hat="+tucked);
  }
  record("Sikap silhouette collection",unique.size===12&&SIKAP_HAIR.length===12,"distinct meshes="+unique.size);
}
