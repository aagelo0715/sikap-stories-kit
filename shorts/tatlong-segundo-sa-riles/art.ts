import * as T from "three";
import {beveledBox} from "../../kit/materials";
import {graphicMaterial} from "../../kit/telltale_look";
import {createRng} from "../../engine/version";
import type {V3} from "../../kit/character/skeleton";
export type P=T.Object3D;
export const V=(...v:V3)=>new T.Vector3(...v);
export const PI=Math.PI;
export const group=(parent:P,x=0,y=0,z=0,yaw=0)=>{
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;parent.add(g);return g;
};
export function art(seed:number) {
  const rnd=createRng(seed);
  const paints=new Map<string,T.MeshStandardMaterial>();
  function paint(color:string,metalness=0,roughness=.78,emission=0) {
    const k=[color,metalness,roughness,emission].join();
    if(!paints.has(k)) paints.set(k,new T.MeshStandardMaterial({color,metalness,roughness,
      emissive:color,emissiveIntensity:emission}));
    return paints.get(k)!;
  }
  const iron=paint("#332934",.52,.57),chrome=paint("#e3dfd7",.87,.154);
  const pail=paint("#dce2e9",.88,.233),frameMetal=paint("#d7dedf",.85,.19),railHead=paint("#dfdbd9",.83,.21);
  // Brushing follows the cylinder's UVs. Mipmapping keeps the grain stable at distance.
  const grain=new Uint8Array(256*256*4);
  const random=createRng(7241);
  for(let y=0;y<256;y++){
    const grainY=183+random()*45;
    for(let x=0;x<256;x++)grain.set([255,grainY+random()*12,255,255],4*(x+y*256));
  }
  const brush=new T.DataTexture(grain,256,256);
  brush.generateMipmaps=true;brush.wrapS=brush.wrapT=T.RepeatWrapping;
  brush.minFilter=T.LinearMipmapLinearFilter;brush.magFilter=T.LinearFilter;brush.needsUpdate=true;
  pail.roughnessMap=brush;
  pail.addEventListener("dispose",()=>brush.dispose());
  const maps:T.MeshStandardMaterial[]=[];
  function surface(name:Parameters<typeof graphicMaterial>[0],color:string,u=1,v=1) {
    const m=graphicMaterial(name,[u,v]);m.color.set(color);maps.push(m);return m;
  }
  const concrete=surface("concrete","#cfbbaa",1.7,1.3),wood=surface("wood","#b37b54",1,.4),
    rust=surface("steel","#b07b57",2,.5),steel=surface("steel","#a49994",1,1);
  type Mat=string|T.Material;
  function mesh(p:P,g:T.BufferGeometry,m:Mat,x:number,y:number,z:number,ink=true) {
    const o=new T.Mesh(g,typeof m==="string"?paint(m):m);
    o.position.set(x,y,z);p.add(o);
    o.castShadow=o.receiveShadow=true;
    o.userData.noInk=!ink;
    return o;
  }
  const shapes=new Map<string,T.BufferGeometry>();
  function box(p:P,m:Mat,x:number,y:number,z:number,w:number,h:number,d:number,r=.012,ink=true) {
    const k=[w,h,d,r].join();
    if(!shapes.has(k))shapes.set(k,beveledBox(w,h,d,r,1));
    return mesh(p,shapes.get(k)!,m,x,y,z,ink);
  }
  function cyl(p:P,m:Mat,x:number,y:number,z:number,r:number,h:number,rt=r,ink=true) {
    const k="c"+[r,h,rt].join();
    if(!shapes.has(k))shapes.set(k,new T.CylinderGeometry(rt,r,h,r>.08?64:16));
    return mesh(p,shapes.get(k)!,m,x,y,z,ink);
  }
  function rod(p:P,m:Mat,a:V3,b:V3,r=.02,ink=false) {
    const A=V(...a),B=V(...b),c=A.clone().lerp(B,.5);
    const o=cyl(p,m,c.x,c.y,c.z,r,A.distanceTo(B),r,ink);
    o.quaternion.setFromUnitVectors(V(0,1,0),B.sub(A).normalize());return o;
  }
  function curve(p:P,m:Mat,pts:V3[],r=.015,ink=false) {
    const path=new T.CatmullRomCurve3(pts.map(a=>V(...a)));
    return mesh(p,new T.TubeGeometry(path,20,r,6,false),m,0,0,0,ink);
  }
  function ring(p:P,m:Mat,x:number,y:number,z:number,r:number,t:number,rx=0,ry=0) {
    const o=mesh(p,new T.TorusGeometry(r,t,8,32),m,x,y,z,false);
    o.rotation.set(rx,ry,0);return o;
  }
  function sign(p:P,s:string,x:number,y:number,z:number,w:number,h:number,bg:string,fg:string,angle=0) {
    const g=group(p,x,y,z);g.rotation.z=angle;
    box(g,iron,0,0,0,w,h,.034);
    const c=document.createElement("canvas");c.width=1024;c.height=Math.round(1024*h/w);
    const ctx=c.getContext("2d")!,H=c.height;
    ctx.fillStyle=bg;ctx.fillRect(0,0,1024,H);
    ctx.strokeStyle=fg;ctx.lineWidth=H*.035;ctx.strokeRect(.06*H,.06*H,1024-.12*H,.88*H);
    ctx.fillStyle=fg;ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="900 "+Math.round(H*.77)+"px Arial Black, Arial";
    ctx.fillText(s,512,H*.535,952);
    for(let i=0;i<2400;i++){
      ctx.fillStyle=rnd()>.4?"#4a1a1030":"#ffd9a62a";
      ctx.fillRect(rnd()*1024,H*rnd(),rnd()*12,rnd()*4);
    }
    for(const x of [17,1007]) for(const y of [14,H-14]){
      ctx.fillStyle="#44312d";ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.fill();
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const label=mesh(g,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({
      map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.22}),0,0,.018,false);
    label.castShadow=false;return g;
  }
  const canvas=document.createElement("canvas"); canvas.width=canvas.height=128;
  const cx=canvas.getContext("2d")!,grad=cx.createRadialGradient(64,64,0,64,64,64);
  for(const [t,a] of [[0,1],[.12,.65],[.45,.17],[1,0]])grad.addColorStop(t,"rgba(255,255,255,"+a+")");
  cx.fillStyle=grad;cx.fillRect(0,0,128,128);
  const soft=new T.CanvasTexture(canvas);
  function flare(p:P,x:number,y:number,z:number,color:string,w:number,h=w,opacity=.75){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:soft,color,opacity,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false}));
    sprite.position.set(x,y,z);sprite.scale.set(w,h,1);p.add(sprite);return sprite;
  }
  return {rnd,paint,pail,railHead,frameMetal,maps,surface,iron,chrome,concrete,wood,rust,steel,mesh,box,cyl,rod,curve,ring,sign,flare};
}
export type Art=ReturnType<typeof art>;
