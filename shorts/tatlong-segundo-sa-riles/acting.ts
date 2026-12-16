import {Vector3} from "three";
import {local,solvePose,type Pose3,type V3,type Face} from "../../kit/character/skeleton";
import {clamp,mix,mix3,ramp,blinkAt} from "../../kit/character/motion";
import {sprintLean,diveCatchRoll} from "../../kit/character/acting";
import {pinggaSockets} from "../../kit/grip";
import {evaluateAnimeMode,type AnimeModeCue} from "../../kit/anime_mode";

const cue=(fromFrame:number,toFrame:number,impactFrame:number,intensity:number,opts:Partial<AnimeModeCue>={}):AnimeModeCue=>
  ({fromFrame,toFrame,impactFrame,enabled:true,continuousMotion:true,flash:false,shake:false,slash:false,intensity,accentColor:"#fff4bf",rimColor:"#88caff",...opts});
export const cues=[
  cue(834,885,858,.84,{eyeLock:{start:844,peak:858,end:890,zoom:1.88}}),
  cue(923,979,933,.36),
  cue(1003,1137,1067,.72),
  cue(1138,1254,1192,.48,{shake:true,rumble:{from:1138,to:1254}}),
  cue(1286,1405,1313,.74,{hitStop:true}),
  cue(1406,1545,1432,.64,{shake:true,flash:true,flashFrames:2,rumble:{from:1406,to:1532}})
];
export const active=(f:number)=>{
  const cue=cues.find(c=>f>=c.fromFrame&&f<=c.toFrame);
  if(cue&&f>1061&&f<1075)return {...cue,intensity:.72+.28*ramp(f,1061,1068)*(1-ramp(f,1068,1075))};
  return cue;
};
export function clock(f:number){
  const cue=active(f);
  return cue?.hitStop?evaluateAnimeMode(f,cue).actionFrame:f>=1406?f-2:f;
}
export function path(f:number,keys:[number,number][]){
  for(let i=1;i<keys.length;i++){
    const [end,b]=keys[i], [start,a]=keys[i-1];
    if(f<=end)return mix(a,b,clamp((f-start)/(end-start)));
  }
  return keys[keys.length-1][1];
}
export const nose=(f:number)=>path(clock(f),[[0,-112],[500,-33],[834,-22],[886,-21.8],[1003,-21.2],[1138,-16.8],[1255,-12],[1352,-6.7],[1404,0],[1450,4.7],[1488,13.5],[1544,39],[1618,69]]);
export const buggy=(f:number)=>-2.58*(1-ramp(f,587,650));
export const gateAngle=(f:number)=>-1.43*(1-ramp(f,555,585));
export const release=886,catchFrame=1313;
const forward=new Vector3(0,0,1);
const base:V3=[0,0,0];

// Only the Riles vault uses this choreography. Angles are unwrapped about +X
// so the inversion never switches yaw or reverses the forward (+Z) rotation.
export const flipFrames=[1052,1063,1068,1085] as const;
export function flipAngle(f:number){
  // Cubic Hermite keys in degrees, slopes in degrees/frame.
  const keys=[[1049,19,0],[1052,16,-2],[1056,0,0],[1063,90,16],
    [1068,180,20],[1075,300,13],[1082,360,0],[1089,390,0]];
  for(let i=1;i<keys.length;i++){
    const [a,x,v]=keys[i-1],[b,y,w]=keys[i];
    if(f<=b){
      const t=clamp((f-a)/(b-a));
      return (mix(x,y,t*t*(3-2*t))+(b-a)*t*(1-t)*((1-t)*v-t*w))*Math.PI/180;
    }
  }
  return 390*Math.PI/180;
}
export function flight(f:number){
  const t=clamp((f-1052)/32);
  const z=path(f,[[1049,-4.47],[1052,-4.425],[1059,-4.21],[1068,-3.74],
    [1079,-2.89],[1084,-2.51],[1087,-2.389],[1089,-2.35]]);
  return {lift:4*t*(1-t),z};
}
export function vaultJump(f:number):Pose3{
  const a=flipAngle(f),c=Math.cos(a),s=Math.sin(a),{lift,z}=flight(f);
  const load=ramp(f,1049,1052),push=ramp(f,1052,1056),recover=ramp(f,1084,1089);
  const tuck=ramp(f,1056,1063)*(1-ramp(f,1075,1082));
  const drop=.30*load*(1-push)+.25*ramp(f,1083,1085)*(1-ramp(f,1085,1089));
  // The ballistic track runs through the tucked body's centre. Hips orbit it.
  const hips:V3=[0,1.03-drop+3.13*lift+.54*tuck*(1-c),2*(z+4.45)-.54*tuck*s];
  const rel=(x:number,y:number,z:number):V3=>[-x,y*c-z*s,y*s+z*c];
  const body=(x:number,y:number,z:number):V3=>{
    const p=rel(x,y,z);return [p[0],hips[1]+p[1],hips[2]+p[2]];
  };
  const exit=sprintLean([0,0,4.2],0,0).pose;
  const entry=sprintLean(base,0,0).pose;
  const pose:Pose3={hips,turn:0,lean:[0,a],rolling:true,face:exit.face,
    footR:exit.footR,footL:exit.footL,handR:base,handL:base};
  for(const side of [1,-1]){
    const r=side===1,foot=r?"footR":"footL",hand=r?"handR":"handL";
    const lead=side*.19;
    const plant:V3=[-.15*side,.034,.08+lead];
    const leg=body(.17*side,mix(-.98,-.15,tuck),mix(lead,.48+side*.08,tuck));
    const landing:V3=r?[...exit.footR.p]:[.15,.034,3.69];
    const open=ramp(f,1080,1084);
    // Release the rear foot on the next stride. The lead foot stays pinned.
    const p=mix3(mix3(plant,leg,ramp(f,1052,1055)),landing,open);
    if(f>1052&&f<1055)p[1]=Math.max(p[1],.034+.12*(f-1052));
    if(f>1080&&f<1084)p[1]=Math.max(p[1],.034+.25*(1084-f));
    pose[foot]={p:mix3(p,exit[foot].p,r?0:ramp(f,1085,1089)),heading:0,
      toe:(a+.33*tuck)*ramp(f,1053,1057)*(1-open)+Math.PI*2*open};
    const backswing=body(.49*side,.36,-.79+side*.085);
    const reach=body(.42*side,1.29+side*.18,.87);
    const hold=body(.42*side,.27,.74+side*.05);
    const swing=mix3(mix3(entry[hand],backswing,.16+.84*load),reach,push);
    const extend=body(.44*side,.61-.35*side,.14-.53*side);
    pose[hand]=mix3(mix3(mix3(swing,hold,ramp(f,1056,1063)),extend,ramp(f,1075,1083)),exit[hand],recover);
    pose[r?"kneePoleR":"kneePoleL"]=rel(.32*side,.54*tuck,1);
    pose[r?"elbowPoleR":"elbowPoleL"]=rel(.43*side,-.65,-.78);
  }
  return pose;
}

export function hero(frame:number){
  const f=clock(frame);
  const face:Face={eyes:"arc",mouth:"smile",blink:blinkAt(f,[29,144,333,366,419,509,779,914,1180,1386,1483,1728,1855])};
  let at:V3=[0,0,-6.35],pose:Pose3;
  let pitch=0;
  const sway=Math.sin(f*.111);
  if(f<1003){
    const phase=Math.min(f/32,16),h=phase%1;
    const z=-9.55+.2*phase;
    at=[0,0,z];
    const foot=(side:number)=>{
      const swing=(Math.floor(phase)%2===0)===(side===1);
      const travel=swing?(-.5+2*h*h*(3-2*h)-h):.5-h;
      return {heading:.04,p:[side*-.17,.034+(swing?.24*Math.sin(h*Math.PI):0),travel*.4] as V3};
    };
    const crouch=ramp(f,950,1003);
    const hips:V3=[.035*Math.sin(phase*Math.PI),1.151+.052*Math.sin(h*Math.PI)+.011*sway-.14*crouch,0];
    const surprise=ramp(f,500,539),resolve=ramp(f,842,858);
    if(f>=500) Object.assign(face,{eyes:resolve>.2?"moon":"O",lid:.88-.52*resolve,mouth:resolve>.2?"line":"o",brows:{ang:mix(-.26,.47,resolve),height:.085}});
    if(f>=348&&f<380)face.mouth="line";
    pose={hips,turn:.045,footR:foot(1),footL:foot(-1),handR:base,handL:base,face,
      head:{tilt:.044*sway*(1-resolve),turn:.045+.21*surprise*(1-resolve)+.22*Math.sin(f*.028)*Number(f<500)},
      lean:[0,.055+.07*surprise+.27*crouch]};
    const grip=pinggaSockets(solvePose(pose,forward));
    const open=ramp(f,885,910);
    pose.handR=mix3(grip.handR,local(hips,.045,.54,.16,.5),open);
    pose.handL=mix3(grip.handL,local(hips,.045,-.52,.34,.86),open);
    pose.elbowPoleR=[-.1,-1,.2];pose.elbowPoleL=[.1,-1,.2];
  } else if(f<1286){
    if(f<1049){
      at=[0,0,-6.35];pose=sprintLean(base,0,(f-1003)/46).pose;
    }else if(f<1089){
      at=[0,0,-4.45];pose=vaultJump(f);
    }else{
      at=[0,0,-2.35];pose=sprintLean(base,0,path(f,[[1089,0],[1138,.37],[1255,.45],[1286,.534]])).pose;
    }
    pitch=pose.lean![1];
    pose.face={...pose.face,blink:face.blink,mouth:'line',eyes:'moon',lid:.67,brows:{ang:.42,height:.07}};
  } else if(f<1396){
    // Shoulder-first dive along the outside of the chassis. Land on the far apron.
    const t=path(f,[[1286,0],[1313,.32],[1352,.52],[1384,.88],[1396,1]]);
    const d=diveCatchRoll(base,0,t);
    pitch=d.rollRad;
    pose=d.pose;
    pose.turn=path(f,[[1286,.36],[1313,1.05],[1324,1.31],[1342,0]]);
    pose.face={eyes:f<1347?'moon':'chevron',mouth:'line',brows:{ang:.44,height:.085}};
    const reach=ramp(f,1286,1313)*(1-ramp(f,1313,1343));
    const x=path(f,[[1286,0],[1309,-.34],[1313,-.34],[1323,-.56],[1330,-.58],[1355,-.35],[1395,0]]);
    const z=path(f,[[1286,-1.335],[1313,-.55],[1352,1.95],[1384,3.19]]);
    const y=mix(pose.hips[1]*.5,.742,reach);
    at=[x,y-pose.hips[1]*.5,z-pose.hips[2]*.5];
    for(const side of [1,-1]){
      // Bring both feet onto their final contact points before pushing up.
      const foot=side===1?pose.footR:pose.footL;
      const plant=local([0,.034,0],.59,.37*side,0,.42*side);
      const place:V3=[plant[0]-2*x,plant[1]-2*at[1],plant[2]+2*(3.19-at[2])];
      foot.p=mix3(foot.p,place,ramp(f,1374,1384));
      foot.p[1]+=.089*ramp(f,1374,1380)*(1-ramp(f,1383,1386));
      const key=side===1?"handR":"handL";
      const target:V3=[(-.075*side+.015-x)*2,(.506-at[1])*2,(.107-z)*2+pose.hips[2]];
      const carry=ramp(f,1313,1327)*(1-ramp(f,1371,1395));
      const extract=ramp(f,1313,1323);
      target[0]-=extract*1.14;target[1]+=extract*.34;target[2]-=.29*Math.sin(extract*Math.PI);
      pose[key]=mix3(pose[key],target,reach);
      pose[key][0]+=.26*carry;
      pose[key][1]+=.11*carry;
      pose[key][0]+=side*.19*ramp(f,1317,1339);
    }
  }else{
    at=[0,0,3.19];
    const u=ramp(f,1600,1640)*(1-ramp(f,1665,1708));
    const hips:V3=[0,.78+.013*sway-.06*u,0];
    const point=(s:number,h:number,z:number)=>local(hips,.59,s,h,z);
    const foot=(s:number)=>({p:point(.37*s,.034-hips[1],s*.42),heading:.59});
    const pat=Math.pow(Math.cos(Math.PI*(f-1639)/17),4)*u;
    const smile=ramp(f,1699,1714);
    pose={hips,turn:.59,footR:foot(1),footL:foot(-1),handR:point(.54,.525,.69),
      handL:point(.17,.39,.756),elbowPoleL:local(base,.59,-.8,-.35,.52),elbowPoleR:local(base,.59,.8,-.16,.56),
      head:{turn:.59-.26*smile*(1-ramp(f,1815,1890)),tilt:-.09*smile+.023*sway},lean:[0,.15*u],
      face:{...face,eyes:smile>.6?"arc":"O",mouth:smile>.3?"smile":"line"}};
    const knee=solvePose(pose,forward).kneeL;
    pose.handL=mix3(pose.handL,knee.add(new Vector3(0,.28-.192*pat,0)).toArray(),u);
  }
  if((f>=1286&&f<1313)||(f>1313&&f<1343)||f>=1622&&f<1698){
    // Ease each free wrist along its reach sphere until it can reach the child or knee.
    const {shoulderR,shoulderL}=solvePose(pose,forward);
    for(const [key,origin] of [["handR",shoulderR],["handL",shoulderL]] as const){
      const v=new Vector3(...pose[key]).sub(origin);
      if(v.length()>1.098)pose[key]=origin.clone().add(v.setLength(1.098)).toArray();
    }
  }
  const j=solvePose(pose,forward);
  const world=(p:Vector3):V3=>p.clone().multiplyScalar(.5).add(new Vector3(...at)).toArray();
  const sockets=pinggaSockets(j);
  const grip=j.handR.clone().lerp(j.handL,.5);
  if(f>=1396)grip.copy(new Vector3(...local(pose.hips,.59,.355,.457,.722)));
  return {pose,at,pitch,j,world,hips:world(new Vector3(...pose.hips)),head:world(j.head),grip:world(grip),
    yoke:world(sockets.center),released:f>=release,caught:f>=catchFrame};
}
