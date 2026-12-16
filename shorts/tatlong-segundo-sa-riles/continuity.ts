import * as T from 'three';
import {writeFileSync} from 'node:fs';
import {direction} from './timeline';
import {actorPose,friends,ben,mother,child} from './cast';
import {buildCharacter,disposeCharacter,type Style3} from '../../kit/character/build';
import type {Pose3} from '../../kit/character/skeleton';
import {active,clock} from './acting';
import {evaluateAnimeMode,buildEdgeFramedSpeedWedges} from '../../kit/anime_mode';
import {createActionFx} from '../../kit/action_fx';
import {runRealismGate} from '../../checkers/realism_gate';

const report:{test:string,status:string,details:string}[]=[];
function check(test:string,good:boolean,details:string){
  report.push({test,status:good?'PASS':'FAIL',details});
}
let count=0,minDot=1,flips=0,minNorm=5,maxNormDelta=0,step=0,legacyStep=0;
let shadowModels=0,planted=0,shadowFailures=0;
const shadowScene=new T.Scene();
function meshTest(pose:Pose3,style:Style3){
  const model=buildCharacter(pose,style,{cam:[0,2,5],light:[-.89,.42,-.24],shadowStrength:style===child?0:.54,shadowLength:1.42});
  // Moving actors spawn after set initialization. Check their planted feet on the solved meshes.
  if(style!==child){
    shadowModels++;
    planted+=model.userData.plantedFootCount;
    const result=runRealismGate({scene:shadowScene,characterGroups:[model]});
    if(result.checks.find(c=>c.id==='3_foot_contact_shadows')?.status!=='PASS')shadowFailures++;
  }
  model.traverse(o=>{
    if(!(o instanceof T.Mesh)||!o.userData.characterSleeve)return;
    count++;
    const normal=o.geometry.getAttribute('normal');
    let stride=1;
    const uv=o.geometry.getAttribute('uv');
    while(stride<normal.count&&uv.getY(stride)===uv.getY(0))stride++;
    const a=new T.Vector3(),b=new T.Vector3();
    for(let i=stride;i<normal.count;i++){
      const dot=a.fromBufferAttribute(normal,i).dot(b.fromBufferAttribute(normal,i-stride));
      minDot=Math.min(dot,minDot);
      if(dot<=0||!Number.isFinite(dot))flips++;
    }
  });
  disposeCharacter(model);
}
for(let f=0;f<1927;f++){
  const d=direction(f),cue=active(f),eye=new T.Vector3(...d.pos);
  if(f<500||d.id==='map'||d.id==='silence'||d.id==='quiet'){
    for(const i of [0,1])meshTest(actorPose(friends[i],i?1.39:-1.39,{eyes:'O',mouth:'o'},'sit',eye,f).pose,friends[i]);
  }
  if(f>=556&&f<834)meshTest(actorPose(mother,-.38,{eyes:'O',mouth:'o'},'panic',eye,f).pose,mother);
  if(f>=556&&f<1313)meshTest(actorPose(child,2.87,{eyes:'big',mouth:'o'},'baby',eye,f).pose,child);
  if(f>=1313&&!['sparks','quiet','silence'].includes(d.id))meshTest(actorPose(child,2.87-2.28*T.MathUtils.smoothstep(clock(f),1313,1342),{eyes:'big',mouth:'o'},'baby',eye,f).pose,child);
  meshTest(d.ben.pose,ben);
  if(!cue)continue;
  const wedges=(k:number)=>buildEdgeFramedSpeedWedges(k,1,"white",.5,.44,1080,1920,true);
  const prev=wedges(f-1);
  for(const [i,w] of wedges(f).entries()){
    minNorm=Math.min(minNorm,w.innerNormDist);
    maxNormDelta=Math.max(maxNormDelta,Math.abs(w.innerNormDist-prev[i].innerNormDist));
  }
  if(cue.shake){
    const accel=(continuousMotion:boolean)=>{
      const point=(i:number)=>new T.Vector3(...evaluateAnimeMode(i,{...cue,continuousMotion}).shakeOffsetM);
      return point(f-1).add(point(f+1)).addScaledVector(point(f),-2).lengthSq();
    };
    step+=accel(true);legacyStep+=accel(false);
  }
}
check('Sleeve geometry',flips===0&&count>0,count+' sleeves, '+flips+' reversed adjacent normals, minimum dot '+minDot.toFixed(3));
check('Foot contact shadows',shadowFailures===0&&planted>0,shadowModels+' adult poses, '+planted+' planted feet, '+shadowFailures+' poses missing shadows');
check('Anime edge lines',minNorm>=1&&maxNormDelta<.03,'Minimum normalized distance '+minNorm.toFixed(3)+', largest radial change '+maxNormDelta.toFixed(3)+' per frame');
check('Camera rumble',step<legacyStep,'RMS shake acceleration reduced '+((1-Math.sqrt(step/legacyStep))*100).toFixed(1)+'% during train cues');
check('Catch hold',[1313,1314,1315,1316].map(clock).join()==='1313,1313,1313,1314','Two extra frames, then one action step');
const sparks=createActionFx({origin:new T.Vector3(0,.082,0),kind:"sparks",frame:-6,seed:47,count:78,loopFrames:21,soften:true});
function sample(t:number){
  sparks.update(t);
  return JSON.stringify([Array.from(sparks.mesh.instanceMatrix.array.slice(0,sparks.mesh.count*16)),Array.from(sparks.mesh.instanceColor!.array.slice(0,sparks.mesh.count*3))]);
}
const a=sample(1418);sample(1419);sample(1443);
check("Spark determinism",a===sample(1418)&&a===sample(1439),"Positions and colors after a seek and a complete emission cycle");
sparks.dispose();
console.table(report);
writeFileSync((process.argv.includes("--master")?"out/riles/rev3":"out/riles/rev2")+"/continuity.json",JSON.stringify(report,null,2));
if(report.some(t=>t.status!=='PASS'))process.exitCode=1;
