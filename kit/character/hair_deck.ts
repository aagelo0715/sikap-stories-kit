import * as T from "three";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import {clone} from "three/examples/jsm/utils/SkeletonUtils.js";
import type {V3} from "./skeleton";

export interface HairGlb {url:string; skullCenter?:V3; skullRadius?:number; wind?:(frame:number)=>V3}
const files=new Map<string,T.Group>();
export async function loadHairGlb(spec:HairGlb,bytes?:ArrayBuffer){
  if(!files.has(spec.url)){
    const loader=new GLTFLoader();
    const gltf=bytes?await loader.parseAsync(bytes,""):await loader.loadAsync(spec.url);
    files.set(spec.url,gltf.scene);
  }
  return files.get(spec.url)!;
}
// Use authored scalp landmarks when available to exclude long tails from the fit.
export function fitHairGlb(source:T.Object3D,spec:HairGlb,frame:number){
  const root=clone(source),group=new T.Group();
  const bounds=new T.Box3().setFromObject(root),size=bounds.getSize(new T.Vector3());
  const radius=spec.skullRadius??Math.max(size.x,size.z)*.5;
  if(!Number.isFinite(radius)||radius<=0)throw Error("Empty HairDeck asset");
  const center=spec.skullCenter?new T.Vector3(...spec.skullCenter):bounds.getCenter(new T.Vector3()).setY(bounds.max.y-radius*.95);
  group.scale.setScalar(.51/radius);root.position.sub(center);group.add(root);
  root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});
  driveHairBones(root,frame,spec.wind);
  return group;
}
export function hairGlbAt(spec:HairGlb,frame:number){
  const source=files.get(spec.url);
  if(!source)throw Error("Await loadHairGlb before rendering "+spec.url);
  return fitHairGlb(source,spec,frame);
}
// Damped Verlet in parent space. Reconstruct from rest on seek, never mutate the template.
export function driveHairBones(root:T.Object3D,frame:number,wind=(f:number):V3=>[.0018*Math.sin(.18*f),-.001,.001*Math.cos(.13*f)]){
  root.traverse(o=>{
    if(!(o instanceof T.Bone)||!o.name.startsWith("HairGen_"))return;
    const child=o.children.find(c=>c instanceof T.Bone);
    if(!child||child.position.lengthSq()<1e-10)return;
    const q=o.userData.deckRest??=o.quaternion.toArray();
    o.quaternion.fromArray(q);
    const rest=child.position.clone().normalize(),now=rest.clone(),prev=rest.clone();
    for(let f=1;f<=frame;f++){
      const last=now.clone();
      now.addScaledVector(last.clone().sub(prev),.83).lerp(rest,.052).add(new T.Vector3(...wind(f))).normalize();
      prev.copy(last);
    }
    o.quaternion.multiply(new T.Quaternion().setFromUnitVectors(rest,now));
  });
}
