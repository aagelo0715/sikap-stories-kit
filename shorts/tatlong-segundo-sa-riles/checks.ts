import {Vector3} from "three";
import {readFileSync,writeFileSync,existsSync,copyFileSync,mkdirSync,statSync} from "node:fs";
import {solvePose,type V3} from "../../kit/character/skeleton";
import {pinggaSockets} from "../../kit/grip";
import {actorPose,ben,mother,friends,child} from "./cast";
import {hero,nose,clock,cues} from "./acting";
import {film,cuts,direction} from "./timeline";
import {inspect,project} from "./probe";
import {defaultCharacterRegistry as reg} from "../../engine/characters/registry";
import {evaluateFilmFrame} from "../../engine/film_engine";
import {runFilmQa} from "../../checkers/film_qa";
import {frameFilename,writeShotCacheMeta} from "../../engine/pipeline/frame_cache";
import {computeShotHashes} from "../../engine/pipeline/lock_manifest";
import {loadShotsLock,saveShotsLock} from "../../kit/shot_lock";
import {hashObject} from "../../engine/version";
import {evaluateAnimeMode} from "../../kit/anime_mode";
import type {FilmSpec,CharacterPlacement} from "../../engine/schema";
import {defaultAssetRegistry} from "../../engine/assets/registry";
defaultAssetRegistry.register({id:"riles",name:"Barangay level crossing",category:"environment",dimensions:[92,12,90],massKg:0,
 collisionProxies:[{kind:"aabb",offset:[-4,1.25,-3.4],size:[.18,2.5,.18]}],anchors:[],
 materialPreset:"graphic",semanticTags:["riles","crossing"],sourceInfo:{origin:"Procedural Three.js",author:"Sikap Stories",license:"Original-Procedural",attributionRequired:false}});
const vaultOnly=process.argv.includes("--vault");
const master=process.argv.includes("--master");
const out=master?"out/riles/rev3":vaultOnly?"out/riles/vault-preview":"out/riles/rev2",dir="shorts/tatlong-segundo-sa-riles";
mkdirSync(out,{recursive:true});
const styles=[ben,mother,...friends,child];
const ids=["ben","mother","friend1","friend2","toddler"];
styles.forEach((baseStyle,i)=>reg.register({id:ids[i],displayName:ids[i],role:"cast",renderer:"cinema",baseStyle,
 restingFace:{eyes:"arc",mouth:"smile"},defaultWardrobeId:"street",wardrobes:{street:{id:"street",label:"street",styleOverrides:{}}},
 voiceAssignment:{voiceId:"Pocholo",language:"fil",pitchHint:"mid",speakingRateWps:2.93},
 animationConfig:{hipHeightD:1.16,breathAmpD:.011,breathPeriodFrames:99,talkHeadBobD:.02,blinkIntervalFrames:99,defaultStrideD:.4}}));
const episode:FilmSpec={...film,qualityProfile:master?"master_1080p":film.qualityProfile,captions:true,shots:film.shots.map((s,i)=>{
 const id=s.shotId,h=hero(cuts[i]);
 const characters:CharacterPlacement[]=[];
 function add(k:number,startPos:V3,startTurn:number){
  characters.push({characterId:ids[k],startPos,startTurn,wardrobeId:"street"});
 }
 if("hook step vendor pail load smile walk map resolve let-go splash droplets launch sprint vault charge decision dive catch tuck escape pass shelter knees relief turtle together loop".split(" ").includes(id))add(0,h.at,h.pose.turn);
 if(["mother","fear","map"].includes(id))add(1,[1.78,0,-4.72],-.38);
 if(["mockery","tease","silence","map"].includes(id))add(2,[4.14,.11,-6.83],-1.39);
 if(["echo","quiet","map"].includes(id))add(3,[-4.14,.11,-8.52],1.39);
 return {...s,qualityProfile:master?"master_1080p":s.qualityProfile,characters,camera:{...s.camera,captionSafe:true},dependencies:{...s.dependencies,characters:characters.map(c=>c.characterId)}};
})};
const evalFrame:typeof evaluateFilmFrame=(_,f)=>{
 const ev=evaluateFilmFrame(film,f),d=direction(f);
 const shot=episode.shots[ev.shotIndex];
 ev.shot=shot;
 const {pos,target,roll,fov}=d;
 ev.camera={pos,target,roll,fov,collisionAdjusted:false,subjectScreenY:.44};
 const collider=(id:string,center:V3,size:V3)=>ev.anchors.registerCollider({id,label:id,kind:"aabb",center,size,blocksCamera:true,blocksCharacter:true});
 for(const sign of [-1,1]){
  collider("shops"+sign,[sign*6.82,1.52,-11.33],[4.1,3.16,14.23]);
  collider("north"+sign,[sign*6.82,1.52,11.33],[4.1,3.16,14.23]);
 }
 if(f>=585)collider("arm",[0,1,-3.74],[8,.104,.066]);
 collider("engine",[nose(f)-5.7,1.6,0],[11.4,3.2,2.85]);
 for(const c of shot.characters){
  const k=ids.indexOf(c.characterId),seat=k>=2;
  const at=k?c.startPos:d.ben.at,scale=k===1?.48:.5;
  const eye=new Vector3(...pos).sub(new Vector3(...at)).divideScalar(scale);
  const pose=k?actorPose(styles[k],c.startTurn,{eyes:"O",mouth:"o"},seat?"sit":"panic",eye,f).pose:d.ben.pose;
  const j=solvePose(pose,eye.normalize());
  const world=(p:Vector3):V3=>p.clone().multiplyScalar(scale).add(new Vector3(...at)).toArray();
  const footR=world(j.ankleR),footL=world(j.ankleL);
  const seatId=seat?"seat"+k:null;
  if(seatId)ev.anchors.registerAnchor({id:seatId,kind:"seat",pos:[Math.sign(at[0])*4.16,.55,at[2]],normal:[0,1,0]});
  const catchNow=!k&&clock(f)===1313;
  ev.characters.set(c.characterId,{characterId:c.characterId,wardrobeId:"street",pose,joints:j,
   worldHips:world(new Vector3(...pose.hips)),worldHead:world(j.head),worldHandR:world(j.handR),worldHandL:world(j.handL),
   worldFootR:footR,worldFootL:footL,motion:{pose,isSeated:seat,seatAnchorId:seatId,activeAction:d.id,
   interaction:catchNow?{stage:"contact",stageProgress:1,propAttached:true,propWorldPos:[.015,.506,.107],
     handTargetR:[-.06,.506,.107],handTargetL:[.09,.506,.107],handBlend:1,balanceLean:[0,0],hipDropM:0,openAmount:0}:undefined,
   footDownR:footR[1]<.022+at[1],footDownL:footL[1]<.022+at[1],reachDiagnostics:[],
   isWalking:k===0&&(f<512||f>=1003&&f<1398)}});
  if(c===shot.characters[0])ev.camera.subjectScreenY=project(f,world(j.head))[1];
  if(k===0&&!d.ben.released){
   const sockets=pinggaSockets(j);
   ev.props.set("yoke",{id:"yoke",assetId:"pingga",pos:world(sockets.center),rot:[0,pose.turn,0],scale,
    attachedToCharacterId:c.characterId,attachedHand:"both",gripWorldR:world(new Vector3(...sockets.handR)),
    gripWorldL:world(new Vector3(...sockets.handL)),openAmount:0});
  }
 }
 return ev;
};
const complete=process.argv.includes("--cache");
const lockPath=dir+"/shots_lock.json",lock=loadShotsLock(lockPath)!;
if(vaultOnly){
 if(complete)throw Error("No cache rebuild in vault review");
 if(!lock.shots.some(s=>s.id==="vault"&&!s.locked&&s.from===1049&&s.to===1088))throw Error("Check vault unlock and range");
}else{
const sources=["world.ts","cast.ts","timeline.ts","acting.ts","crossing.ts","kanto.ts","vehicles.ts","art.ts","Root.tsx","reflections.ts","../../kit/cinema/build.ts","../../kit/action_fx.ts","../../kit/anime_mode.ts","../../kit/telltale_look.ts","../../kit/postfx.ts"].map(n=>readFileSync(dir+"/"+n,"utf8"));
if(master)for(const name of ["physics_bake.json","../../kit/cinema/hair.ts","../../kit/character/anime_hair.ts","../../kit/cinema/clothes.ts","../../kit/character/paint.ts","../../engine/FilmStage.tsx"])
  sources.push(readFileSync(dir+"/"+name,"utf8"));
const version=hashObject(sources);
if(lock.shots.some(s=>s.locked))throw Error("Preserve approvals before generating a new review");
lock.shots=episode.shots.map((s,i)=>{
 const id=s.shotId,from=cuts[i],to=from+s.durationFrames-1;
 const hash=hashObject({version,s});
 if(complete){
  const dest=out+"/cache/"+id;mkdirSync(dest,{recursive:true});
  const frameFiles=Array.from({length:s.durationFrames},(_,j)=>{
   const file=frameFilename(j),src=out+"/motion/element-"+String(from+j).padStart(4,"0")+".png";
   if(!existsSync(dest+"/"+file)||statSync(src).mtimeMs>statSync(dest+"/"+file).mtimeMs)copyFileSync(src,dest+"/"+file);
   return file;
  });
  writeShotCacheMeta(dest,{shotId:id,renderVisualHash:computeShotHashes(s,episode).renderVisualHash,
   durationFrames:s.durationFrames,width:master?1080:540,height:master?1920:960,fps:30,renderedAt:statSync(dest+"/"+frameFiles[0]).mtime.toISOString(),frameFiles});
 }
 return {id,from,to,hash,locked:false,clip:(master?"shots/":"../../out/riles/rev2/shots/")+id+".mp4"};
});
if(master){
  lock.scale=1;lock.composition="RilesMaster";
  saveShotsLock(out+"/shots_lock.json",lock);
}else saveShotsLock(lockPath,lock);
}
const dump=(name:string,value:unknown)=>writeFileSync(out+"/"+name+".json",JSON.stringify(value,null,2));
const shake:number[]=[],flashes:number[]=[];
for(const c of cues)for(let f=c.fromFrame;f<=c.toFrame;f++){
 const st=evaluateAnimeMode(f,c);
 if(st.flashOpacity>0)flashes.push(f);
 if(st.shakeRollDeg||st.shakeOffsetM.some(Boolean))shake.push(f);
}
dump("flaw_meta",{shots:cuts.map(a=>({a})),planned:[[1313,1315],[1432,1433]],xfade:[],shake,flashes});
function planted(id:string,side:"R"|"L",f:number){
 if(id!=="ben")return undefined;
 // One 32-frame walk step per side. Sprint stance occupies the first 29% of a cycle.
 if(f<512)return f%32===0||((Math.floor(f/32)%2===0)===(side==="L"));
 if(f<1003||f>=1388)return true;
 if(f>=1049&&f<1089)return f<=1052||f>=1084&&(side==="R"||f<=1085);
 if(f>=1286)return false;
 const cycle=f<1049?(f-1003)/46:f<1138?.37*(f-1089)/49:f<1255?.37+.08*(f-1138)/117:.45+.084*(f-1255)/31;
 return (cycle+(side==="L"?.5:0))%1<=.29;
}
const r=runFilmQa(episode,{evaluateFrame:evalFrame,plantSchedule:planted,renderScale:master?1:.5,floorM:id=>id.startsWith("friend")?.11:0,
 cacheRootDir:complete?out+"/cache":undefined,outputVideoPath:complete?out+(master?"/Tatlong-Segundo-v3.mp4":"/Tatlong-Segundo-v2.mp4"):undefined});
dump("film_qa",r);
for(const c of r.checks)console.log(c.status,c.id,c.metric,c.details??"");
console.log("Flash",flashes,"Shake frames",shake.length);
inspect();
