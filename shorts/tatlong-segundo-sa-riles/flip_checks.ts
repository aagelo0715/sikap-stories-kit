import * as T from 'three';
import {readFileSync,writeFileSync} from 'node:fs';
import {checkContacts} from '../../checkers/contacts';
import {checkCamera} from '../../checkers/camera_check';
import {checkActionPose} from '../../checkers/action_gate';
import {buildCharacter,disposeCharacter} from '../../kit/character/build';
import {loadShotsLock,planLockedShotRenders} from '../../kit/shot_lock';
import {vaultBen,vaultHair,bimpo,flipHair} from './cast';
import {hero,flipAngle,flipFrames} from './acting';
import {direction} from './timeline';
import {project} from './probe';
import type {V3} from '../../kit/character/skeleton';

const out=process.argv.includes("--master")?'out/riles/rev3/':'out/riles/vault-preview/';
const plan=planLockedShotRenders(loadShotsLock('out/riles/flip/shots_lock.json')!,p=>p);
const open=plan.filter(s=>s.action==='render_shot');
if(open.length!==1||open[0].id!=='vault')throw Error("Vault-only guard failed");
const {from,to}=open[0],n=to-from+1;
const rows=[]; let maxYaw=0,inside=true,hairCount=0;
const failures:string[]=[];
const foot=(side:"L"|"R",f:number):V3=>{
  const h=hero(f+from),p=h.world(h.j['ankle'+side]);
  return [p[0],p[1]-.017,p[2]];
};
// Test each physical triangle's YZ bounds against a conservative envelope
// spanning the entire striped beam, including the 12.75 cm raised LED housing.
// The two camera-facing decal layers (face and floor shadows) have no volume.
for(let k=0;k<=4*(to-from);k++){
  const f=from+k/4,d=direction(f),h=d.ben;
  const cam=new T.Vector3(...d.pos).sub(new T.Vector3(...h.at)).multiplyScalar(2);
  const action=checkActionPose(h.pose,cam);
  if(!action.pass)failures.push(f+':'+action.errors.join());
  maxYaw=Math.max(maxYaw,Math.abs(action.yaw));
  const body=buildCharacter(h.pose,vaultBen,{cam:cam.toArray(),frame:f,light:[-.89,.42,-.24]});
  flipHair(body,cam,f);
  const hair=body.getObjectByName('sculpted_hair_'+vaultHair);
  if(!hair)throw Error('Missing hair geometry');
  hairCount++;
  body.updateMatrixWorld(true);
  let air=10,above=10,hairAir=10,part='',bottom=10;
  const test=(minY:number,maxY:number,minZ:number,maxZ:number,label:string)=>{
    const dz=Math.max(0,minZ-(-3.68),-3.8-maxZ);
    const dy=Math.max(0,minY-1.13,.945-maxY);
    const gap=Math.hypot(dy,dz);
    if(gap<air){air=gap;part=label;}
    if(dz===0&&minY>1.13)above=Math.min(above,minY-1.13);
    if(label==='hair')hairAir=Math.min(hairAir,gap);
    bottom=Math.min(bottom,minY);
  };
  const hairMeshes=new Set<T.Object3D>();hair.traverse(m=>hairMeshes.add(m));
  const v=new T.Vector3();
  body.traverse(m=>{
    if(!(m instanceof T.Mesh)||m.geometry instanceof T.PlaneGeometry)return;
    const geo=m.geometry as T.BufferGeometry,p=geo.getAttribute('position'),ix=geo.getIndex();
    const ys=[],zs=[];
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
      ys.push(v.y*.5);zs.push(v.z*.5+h.at[2]);
    }
    for(let i=0;i<(ix?.count??p.count);i+=3){
      const a=ix?ix.getX(i):i,b=ix?ix.getX(i+1):i+1,c=ix?ix.getX(i+2):i+2;
      test(Math.min(ys[a],ys[b],ys[c]),Math.max(ys[a],ys[b],ys[c]),
        Math.min(zs[a],zs[b],zs[c]),Math.max(zs[a],zs[b],zs[c]),hairMeshes.has(m)?'hair':geo.type);
    }
  });
  const towel=new T.CatmullRomCurve3(bimpo(h.pose,0,[0,1.16,0],f,h.pitch,true,true).map(p=>new T.Vector3(...p)));
  for(const v of towel.getPoints(80)){
    const [,y,z]=h.world(v);
    test(y-.06,y+.06,z-.06,z+.06,'bimpo');
  }
  disposeCharacter(body);
  const [x,y]=project(f,h.head);
  if(x<.1||x>.9||y<.1||y>.9)inside=false;
  rows.push({f,air,above,hairAir,bottom,part,pitch:h.pitch*180/Math.PI,x,y});
}
const qa=checkContacts({frames:n,
  clear:['air','hairAir'].map(key=>({name:'forward pitch 0-360, '+key,minAir:.03,
    air:i=>Math.min(...rows.slice(4*i,4*i+4).map(r=>r[key]))})),
  feet:(['L','R'] as const).flatMap(side=>[[1049,1052],[1084,side==='R'?1088:1085]].map(([a,b])=>({
    name:side+' sole',from:a-from,to:b-from,foot:(i:number)=>foot(side,i),tol:.0001,maxSlide:.0001})))});
const camera=checkCamera({frames:n-1,shot:i=>direction(from+i),cuts:[],limits:{maxTurnDeg:2}});
const spin=rows.filter(r=>r.f>=1056&&r.f<=1082);
const angles=flipFrames.map(f=>flipAngle(f)*180/Math.PI);
const rotation=angles[1]===90&&angles[2]===180&&spin[0].pitch===0&&spin.at(-1).pitch===360&&spin.every((r,i)=>!i||r.pitch>spin[i-1].pitch);
const min=(key:string)=>rows.reduce((a,b)=>a[key]<b[key]?a:b);
const film=JSON.parse(readFileSync(out+'film_qa.json','utf8'));
const pass=qa.pass&&camera.pass&&rotation&&inside&&!failures.length&&min('above').above>.12&&
  film.checks.every(c=>c.status!=='FAIL')&&film.checks.some(c=>c.id==='camera_path_and_rule13'&&c.status==='PASS');
const report={pass,angles,rotation,inside,maxYaw,hairCount,failures,contacts:qa.lines,camera:camera.lines,
  closest:min('air'),hair:min('hairAir'),crossing:min('above'),lowest:min('bottom')};
console.log(report);
writeFileSync(out+'geometry.json',JSON.stringify({...report,rows},null,2));
if(!pass)process.exitCode=1;
