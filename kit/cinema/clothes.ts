import * as T from "three";
import {beveledBox} from "../materials";
import {cottonMaterial} from "../character/paint";
import {springSway} from "../character/anime_hair";
import type {Joints,V3} from "../character/skeleton";

export const COLLARS=["polo_collar","crew_neck","hoodie_collar","toga_collar"] as const;
export interface Wardrobe {
  collar?:typeof COLLARS[number]; tucked?:boolean; lanyard?:boolean|string;
  trimColor?:string; beltColor?:string;
}
const V=T.Vector3;
/** Each panel starts as half of a shared waistband. Its inner semicircle
 * collapses to the common crotch seam before opening down the solved thigh. */
export function shortsPanel(j:Joints,side:"R"|"L",end:T.Vector3){
  const sign=side==="R"?-1:1,n=32,rows=10;
  const hip=side==="R"?j.hipR:j.hipL;
  const up=j.spine(.08).tan,right=j.right.clone().negate(),front=right.clone().cross(up).normalize();
  const axis=end.clone().sub(hip).normalize(),q=new T.Quaternion().setFromUnitVectors(up.clone().negate(),axis);
  const positions:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let k=0;k<=rows;k++)for(let i=0;i<=n;i++){
    const a=i*2*Math.PI/n,x=sign*Math.sin(a),z=Math.cos(a),u=Math.max(0,(k-3)/7);
    const anchor=j.spine(0).p.addScaledVector(up,.214-.075*Math.min(3,k))
      .addScaledVector(right,.329*(i>n/2?0:x)).addScaledVector(front,z*(.32-.019*Math.min(k,3)));
    const cuff=right.clone().multiplyScalar(.136*x).addScaledVector(front,z*.136).applyQuaternion(q).add(end);
    const p=anchor.lerp(cuff,u);
    p.addScaledVector(front,.017*z*Math.sin(u*Math.PI));
    positions.push(...p.toArray());uv.push(i/n,k/rows);
    if(k<rows&&i<n&&(k>=3||i<n/2)){
      const b=k*(n+1)+i,d=b+n+1;
      indices.push(...(sign>0?[b,d,b+1,d,d+1,b+1]:[b,b+1,d,d,b+1,d+1]));
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const norm=geo.getAttribute("normal");
  for(let k=0;k<=rows;k++){
    const b=k*(n+1),v=new V().fromBufferAttribute(norm,b).add(new V().fromBufferAttribute(norm,b+n)).normalize();
    for(const i of [b,b+n,b+n/2]){
      if(k<=3)norm.setXYZ(i,...front.clone().multiplyScalar(i===b+n/2?-1:1).toArray());
      else if(i!==b+n/2)norm.setXYZ(i,...v.toArray());
    }
  }
  return geo;
}
export function garmentDetails(j:Joints,s:Wardrobe&{stripeA:string;width?:number},frame=0){
  const g=new T.Group(),up=j.spine(.54).tan,right=j.right.clone().negate();
  const z=right.clone().cross(up).normalize();
  g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(up.clone().cross(z),up,z));
  g.position.copy(j.spine(0).p);g.scale.set(s.width??1,1,s.width??1);g.name=s.collar??"garment";
  const cloth=cottonMaterial(s.stripeA),trim=cottonMaterial(s.trimColor??s.stripeA);
  const gold=new T.MeshStandardMaterial({color:"#f8c553",metalness:.78,roughness:.29,envMapIntensity:.92});
  const dark=new T.MeshStandardMaterial({color:s.beltColor??"#3e2823",roughness:.8});
  function mesh(geo:T.BufferGeometry,mat:T.Material,x=0,y=0,z=0){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m;
  }
  function cord(points:V3[],r:number,m:T.Material){
    return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new V(...p))),16,r,7,false),m);
  }
  function ring(y:number,r:number,w:number,m:T.Material){
    return mesh(new T.TorusGeometry(r,w,8,48),m,0,y).rotateX(Math.PI/2);
  }
  function flap(verts:V3[],mat:T.Material){
    const shape=new T.BufferGeometry(),ix:number[]=[];
    for(let i=1;i<verts.length-1;i++)ix.push(0,i,i+1);
    shape.setAttribute("position",new T.Float32BufferAttribute(verts.flat(),3));shape.setIndex(ix);
    shape.computeVertexNormals();mat.side=T.DoubleSide;return mesh(shape,mat);
  }
  if(s.collar==="crew_neck"){
    const rib=cottonMaterial(s.stripeA);rib.color.multiplyScalar(.69);
    // One closed rib follows the chest, dipping smoothly at the centre front.
    const loop=Array.from({length:64},(_,i)=>{
      const a=i*Math.PI/32,c=Math.cos(a),drop=Math.max(0,c)**3;
      const r=.314+.006*drop;
      return new V(r*Math.sin(a),1.059-.137*drop,r*c);
    });
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(loop,true),96,.017,10,true),rib).name="crew_rib";
  }
  if(s.collar==="polo_collar"){
    const collar=cottonMaterial(s.stripeA);
    collar.color.convertLinearToSRGB().multiplyScalar(1.09).convertSRGBToLinear();
    const edge=new T.MeshBasicMaterial({color:"#1E1410",toneMapped:false});
    const shade=new T.MeshBasicMaterial({color:"#1E1410",transparent:true,opacity:.24,
      depthWrite:false,side:T.DoubleSide});
    // Keep the stand within the shirt's .31 D shoulder radius on both sides.
    mesh(new T.CylinderGeometry(.293,.304,.102,44),cloth,0,1.079);
    mesh(beveledBox(.066,.308,.023,.006),cloth,0,.793,.337).rotation.x=-.108;
    for(const side of [-1,1]){
      const points:V3[]=[[.049*side,1.024,.352],[.165*side,1.104,.281],
        [.222*side,1.016,.256],[.126*side,.893,.342]];
      // A short contact shadow under the fold remains visible in fill light.
      const shadow=flap(points.map(([x,y,z])=>[x+.006,y-.024,z-.016]),shade);
      shadow.name="polo_contact_shadow";shadow.castShadow=false;
      const leaf=flap(points,collar);leaf.name="polo_flap";
      // Straight edges and rounded joins keep the points sharp in profile.
      for(let i=0;i<points.length;i++){
        const a=new V(...points[i]),b=new V(...points[(i+1)%points.length]);
        mesh(new T.TubeGeometry(new T.LineCurve3(a,b),1,.0065,8),edge).name="polo_ink";
        mesh(new T.SphereGeometry(.0065,8,6),edge,...points[i]).name="polo_ink";
      }
    }
    for(let i=0;i<3;i++)mesh(new T.SphereGeometry(.017,14,8),gold,0,.85-i*.083,.359+i*.006).name="polo_button";
  }
  if(s.collar==="hoodie_collar"){
    const hood=mesh(new T.SphereGeometry(1,26,16),trim,0,.916,-.206);hood.scale.set(.35,.302,.255);
    for(const a of [-1,1]){
      cord([[a*.19,1.12,-.27],[a*.296,1.02,.074],[a*.181,.901,.292],[0,.862,.343]],.054,trim);
      const x=a*.119+.046*springSway(frame,a);
      cord([[a*.12,.925,.35],[a*.125,.812,.372],[x,.554+.043*a,.398]],.012,cottonMaterial("#fff1d3"));
      mesh(new T.CylinderGeometry(.016,.016,.045,9),gold,x,.552+.043*a,.397);
    }
  }
  if(s.collar==="toga_collar"){
    for(const a of [-1,1]){
      flap([[0,.727,.376],[a*.31,1.046,.108],[a*.205,1.105,.274],[0,.865,.368]],trim);
      cord([[a*.208,1.032,.266],[a*.138,.856,.346],[0,.647,.393]],.023,trim);
    }
    for(const a of [-1,1])mesh(new T.CylinderGeometry(.055,.055,.024,24),gold,a*.048,.626+.02*a,.395).rotateX(Math.PI/2);
  }
  if(s.lanyard){
    const ribbon=cottonMaterial(typeof s.lanyard==="string"?s.lanyard:"#184685");
    const x=.058*springSway(frame),h=.57+.018*springSway(frame,2);
    for(const a of [-1,1])cord([[a*.213,1.02,.279],[a*.128,.82,.382],[x,h,.421]],.014,ribbon);
    mesh(beveledBox(.175,.205,.018,.008),cottonMaterial("#faf5e4"),x,h-.091,.423);
    mesh(beveledBox(.175,.041,.01),ribbon,x,h-.012,.438);
    mesh(beveledBox(.058,.069,.01),trim,x-.037,h-.087,.438);
    for(let i=0;i<2;i++)mesh(beveledBox(.123,.009,.006),ribbon,x,h-.145-i*.023,.438);
  }
  if(s.tucked){
    mesh(new T.CylinderGeometry(.357,.354,.077,48),dark,0,.233);
    ring(.286,.356,.012,cloth);
    mesh(beveledBox(.121,.085,.03,.012),gold,0,.235,.36);
    mesh(beveledBox(.071,.04,.008),dark,0,.235,.379);
  }
  const fold=new T.MeshBasicMaterial({color:"#1e1410",transparent:true,opacity:.45,depthWrite:false,side:T.DoubleSide});
  for(const a of [-1,1])for(const [y,r,dy] of [[.847,.332,-.084],[.422,.382,.051]]){
    const vertices:V3[]=[];
    for(let i=0;i<=12;i++){
      const t=i/12,ang=a*(1.19-.69*t);
      for(const side of [-1,1])vertices.push([r*Math.sin(ang),y+t*dy+side*.008*Math.sin(t*Math.PI),r*Math.cos(ang)]);
    }
    const geo=new T.BufferGeometry(),idx:number[]=[];
    for(let i=0;i<24;i+=2)idx.push(i,i+1,i+2,i+2,i+1,i+3);
    geo.setAttribute("position",new T.Float32BufferAttribute(vertices.flat(),3));geo.setIndex(idx);
    mesh(geo,fold).name="ink_fold";
  }
  return g;
}
