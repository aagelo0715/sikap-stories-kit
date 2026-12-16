import {direction,cuts,takes} from "./timeline";
import {clock,hero} from "./acting";
import {checkCamera} from "../../checkers/camera_check";
import {PerspectiveCamera,Vector3} from "three";
import type {V3} from "../../kit/character/skeleton";

export function project(f:number,p:V3){
 const d=direction(f),cam=new PerspectiveCamera(d.fov,9/16,.01,300);
 cam.position.set(...d.pos);cam.lookAt(...d.target);cam.rotateZ(d.roll*Math.PI/180);cam.updateMatrixWorld();
 const v=new Vector3(...p).project(cam);return [(1+v.x)/2,(1-v.y)/2];
}
export function inspect(){
 let gate=999,gf=-1;
 for(const [i,[a,id]] of takes.entries()){
 const end=cuts[i+1]??1927;
 const cam=checkCamera({frames:end-a-1,shot:f=>direction(a+f),cuts:[],limits:{maxTurnDeg:2}});
 if(!cam.pass)console.log(id,cam.lines.filter(x=>x.includes("FAIL")));
 const ys:number[]=[];let last:V3[]=[];
 for(let f=a;f<end;f++){
 const {j,world,grip,head,hips,pitch}=hero(f);
 if(f>=1049&&f<1089){
 for(const [k,p,r] of [["R",j.ankleR,.017],["L",j.ankleL,.017],["k",j.kneeR,.035],["k",j.kneeL,.035],["H",j.head,.27]] as const){
 const [,y,z]=world(p);
 if(Math.abs(z+3.74)<.034+r&&y-r-1.052<gate){gate=y-r-1.052;gf=f;}
 }}
 const feet=[world(j.ankleR),world(j.ankleL)];
 feet.forEach((p,i)=>{
  const prev=last[i];
  if(prev&&Math.abs(prev[1]-.017)<.005&&Math.abs(p[1]-.017)<.005&&Math.hypot(p[0]-prev[0],p[2]-prev[2])>.004)console.log("slide",id,f,i,prev,p);
  if(p[1]<.012)console.log("sink",id,f,i,p);
 });
 last=feet;
 const [x,y]=project(f,head);
 if(x>0&&x<1&&y>.65&&y<.76)ys.push(f);
 if(f>=1286&&f<=1399&&(f%5===0||f===1313||f===1397))console.log(f,...[hips,head,grip].map(p=>p.map(k=>k.toFixed(2)).join(",")),pitch.toFixed(2));
 }
 if(ys.length)console.log("band",id,ys[0],ys.at(-1));
 }
 console.log("gate",gate,gf);
}
