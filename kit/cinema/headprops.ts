import * as T from "three";
import {springSway} from "../character/anime_hair";
export const HEADPROPS=["baseball_cap_forward","baseball_cap_backward","salakot","buri_sunhat","graduation_cap",
  "beanie_knit","bicycle_helmet","hard_hat","headband_cloth","bucket_hat"] as const;
export interface HeadpropSpec {preset:typeof HEADPROPS[number];color?:string;trim?:string;tailSide?:"left"|"right"}
const V=T.Vector3;
// Compress only the part inside the hat's lower rim. Clone geometry so a
// shared hair template cannot be changed by a neighbouring actor's hat.
export function tuckCrown(hair:T.Object3D,spec:HeadpropSpec){
  hair.updateMatrixWorld(true);
  const inverse=hair.parent?hair.parent.matrixWorld.clone().invert():new T.Matrix4();
  hair.traverse(m=>{
    if(!(m instanceof T.Mesh))return;
    const geo=m.geometry=m.geometry.clone(),p=geo.getAttribute("position");
    const world=inverse.clone().multiply(m.matrixWorld),local=world.clone().invert();
    const v=new V();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(world);
      if(v.y<.057)continue;
      const blend=T.MathUtils.smoothstep(v.y,.057,.126)*
        (spec.preset==="headband_cloth"?1-T.MathUtils.smoothstep(v.y,.26,.33):1);
      const r=Math.hypot(v.x,v.y/.93,v.z);
      if(spec.preset==="headband_cloth"){
        const allowed=Math.sqrt(Math.max(0,.503**2-(v.y/.93)**2));
        const scale=T.MathUtils.lerp(1,Math.min(1,allowed/Math.max(1e-6,Math.hypot(v.x,v.z))),blend);
        v.x*=scale;v.z*=scale;
      }else v.multiplyScalar(T.MathUtils.lerp(1,Math.min(1,.503/r),blend));
      v.applyMatrix4(local);
      p.setXYZ(i,v.x,v.y,v.z);
    }
    geo.computeVertexNormals();geo.computeBoundingSphere();geo.computeBoundingBox();
  });
}
export function makeHeadprop(spec:HeadpropSpec,frame=0){
  const p=spec.preset,group=new T.Group(),pi=Math.PI;
  group.name=p;
  const straw=p==="salakot"||p==="buri_sunhat",helmet=p==="bicycle_helmet"||p==="hard_hat";
  const cloth=new T.MeshStandardMaterial({color:spec.color??(straw?"#ddac61":p==="hard_hat"?"#edac22":"#264663"),roughness:helmet?.39:.91,envMapIntensity:.78});
  const trim=new T.MeshStandardMaterial({color:spec.trim??(straw?"#82442b":"#f3be57"),roughness:.74,envMapIntensity:.75});
  const dark=new T.MeshStandardMaterial({color:"#1A110E",roughness:.91});
  const ink=new T.MeshBasicMaterial({color:"#1A110E",side:T.BackSide});
  function part(geo:T.BufferGeometry,mat:T.Material,x=0,y=0,z=0,stroke=true){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;
    if(stroke){const edge=new T.Mesh(geo,ink);edge.scale.set(1.024,1.038,1.024);m.add(edge);}
    group.add(m);return m;
  }
  function band(y:number,r:number,w:number,mat:T.Material){
    return part(new T.TorusGeometry(r,w,8,52),mat,0,y).rotateX(pi/2);
  }
  function cord(pts:T.Vector3[],r:number,m:T.Material){
    return part(new T.TubeGeometry(new T.CatmullRomCurve3(pts),18,r,7,false),m,0,0,0,false);
  }
  if(p==="headband_cloth"){
    part(new T.CylinderGeometry(.521,.556,.155,48),cloth,0,.188);
    band(.134,.548,.012,trim);
    const side=spec.tailSide==="left"?-1:1;
    for(const s of [-1,1])cord([new V(.44*side,.16,-.26),new V(.58*side,.11,-.31),
      new V(.77*side,.08+.08*s,-.39),new V(.97*side,.12+.14*s+.08*springSway(frame,s),-.5)],.038,cloth);
    return group;
  }
  // Dome overlaps the brim and bounds the compressed crown for every silhouette.
  const dome=part(new T.SphereGeometry(.559,48,20,0,2*pi,0,pi/2+.045),cloth,0,.125);
  dome.scale.y=.83;
  band(.127,.545,.022,dark);
  if(p.startsWith("baseball")){
    const bill=part(new T.SphereGeometry(1,36,12),cloth,0,.127,.395);
    bill.scale.set(.496,.032,.424);bill.rotation.x=.127;
    part(new T.SphereGeometry(.041,14,9),trim,0,.59);
    for(const s of [-1,1])cord([new V(0,.594,0),new V(s*.179,.477,.33),new V(s*.29,.141,.478)],.008,trim);
    if(p.endsWith("backward"))group.rotation.y=pi;
  }else if(straw||p==="bucket_hat"){
    const r=p==="salakot"?.87:straw?.82:.68;
    const top=p==="salakot"?.09:.47;
    const y=p==="salakot"?.69:.54;
    const profile=[[.002,y],[top,y],[.544,p==="salakot"?.374:.245],[.569,.21],[r,.098],[r,.065],[.536,.146],[.002,.146]];
    part(new T.LatheGeometry(profile.reverse().map(([x,y])=>new T.Vector2(x,y)),64),cloth);
    band(.085,r,.016,trim);band(.24,.552,.026,trim);
    if(straw)for(let i=1;i<=6;i++)band(.101+.11*i/7,r-(r-.57)*i/7,.0055,trim);
    if(p==="salakot")part(new T.SphereGeometry(.061,14,10),trim,0,.704);
  }else if(p==="graduation_cap"){
    part(new T.CylinderGeometry(.471,.558,.40,40),cloth,0,.33);
    part(new T.CylinderGeometry(.827,.827,.068,4),cloth,0,.572).rotateY(.23);
    const x=.81+.061*springSway(frame);
    cord([new V(0,.616,0),new V(.788,.608,-.18),new V(x,.24,-.18)],.016,trim);
    part(new T.CylinderGeometry(.03,.066,.183,12),trim,x,.16,-.18);
    band(.143,.558,.012,trim);
  }else if(p==="beanie_knit"){
    part(new T.CylinderGeometry(.56,.582,.17,48),cloth,0,.198);
    for(let i=0;i<60;i++)part(new T.CapsuleGeometry(.012,.122,3,5),cloth,.571*Math.cos(i*pi/30),.197,.571*Math.sin(i*pi/30),false);
    part(new T.SphereGeometry(.11,18,12),trim,0,.625);
  }else if(helmet){
    for(let i=-2;i<=2;i++){
      const x=i*.142,r=Math.sqrt(.565**2-x*x);
      cord(Array.from({length:15},(_,k)=>new V(x,.14+.836*r*Math.sin(k*pi/14),r*Math.cos(k*pi/14))),
        p==="hard_hat"?.026:.038,p==="hard_hat"?cloth:dark);
    }
    if(p==="hard_hat")part(new T.CylinderGeometry(.61,.626,.047,52),cloth,0,.13,.052);
    else band(.144,.57,.026,trim);
  }
  return group;
}
