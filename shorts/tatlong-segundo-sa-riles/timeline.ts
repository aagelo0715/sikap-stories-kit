import {hero,nose,buggy,clock,active,flight} from "./acting";
import {mix,clamp,mix3,ramp} from "../../kit/character/motion";
import type {V3} from "../../kit/character/skeleton";
import {evaluateAnimeMode} from "../../kit/anime_mode";
import {review} from "./film";
import {validateFilmSpec,type FilmSpec} from "../../engine/schema";
import {FRAMES} from "./layout";
import timings from "./words_tl.json";

type Take=[number,string,V3,V3,number,number,number?];
export const takes:Take[]=[
  [0,"hook",[.11,1.36,1.27],[0,1.297,.025],54,46],
  [35,"mockery",[2.34,1.06,-5.98],[4.14,1.03,-6.83],59,51],
  [77,"step",[.42,.21,1.14],[0,.24,.015],55,45],
  [118,"vendor",[1.12,1.02,3.71],[0,1.13,0],69,62],
  [182,"pail",[1.48,.74,1.13],[.844,.56,0],57,49],
  [224,"load",[-.85,.85,3.72],[0,1.06,0],62,74],
  [259,"tease",[2.32,1.26,-6.24],[4.14,1.26,-6.83],53,42],
  [312,"echo",[-2.45,1.18,-7.91],[-4.14,1.23,-8.52],58,47],
  [348,"smile",[.37,1.42,1.57],[0,1.28,.05],55,43],
  [406,"walk",[1.09,.62,2.98],[0,.91,0],73,65],
  [444,"sun",[-4.1,.48,-.58],[-8.5,1.62,0],71,59,-2],
  [500,"horn",[-11,.85,.52],[-31,2.42,0],32,22],
  [556,"gate",[-2.28,1.22,-6.52],[-3.73,1.91,-3.44],81,72,-3],
  [590,"slip",[1.4,.76,-1.12],[0,.52,.16],69,58],
  [637,"jam",[.577,.19,.89],[.218,.105,.491],62,47,4],
  [668,"mother",[2.09,1.24,-3.71],[1.78,1.19,-4.72],78,61],
  [708,"fear",[1.63,1.45,-3.77],[1.78,1.284,-4.72],62,48],
  [751,"map",[.22,12.5,1.1],[0,0,-1.55],74,64,1],
  [801,"countdown",[-4.1,.416,-.58],[-22,1.78,0],35,23,-2],
  [834,"resolve",[.09,1.345,-4.92],[0,1.35,-6.254],55,50],
  [886,"let-go",[.85,1.31,-4.4],[0,1.02,-6.35],65,73],
  [925,"splash",[1.44,.61,-5.25],[.82,.647,-6.43],67,55,-6],
  [971,"droplets",[-1.18,.51,-5.17],[-.82,.715,-6.46],54,66,4],
  [1003,"launch",[.52,.31,1.18],[0,.37,.11],65,56,-5],
  [1024,"sprint",[.59,1.13,1.02],[0,1,.29],75,66,-8],
  [1049,"vault",[2.08,1.54,-.72],[0,.86,-3.4],59,55,-5],
  [1089,"charge",[1.31,.51,1.832],[0,.84,.32],69,62,6],
  [1138,"rumble",[-4.1,.416,-.58],[-8.5,1.04,0],72,58,-3],
  [1173,"lamp",[.78,.76,1.77],[-11,2.04,0],48,36,-3],
  [1219,"child",[.87,.6,-.78],[0,.646,.107],53,41],
  [1255,"decision",[.69,1.06,1.19],[0,1.13,.305],69,61,-6],
  [1286,"dive",[2.31,.88,.51],[-.105,.734,-.456],70,61,5],
  [1313,"catch",[1.48,.76,-1.23],[-.19,.58,.092],55,68,-3],
  [1324,"tuck",[2.07,.84,2.23],[0,.795,.34],68,72,8],
  [1372,"escape",[2.39,.49,2.55],[0,.747,.23],74,66,-4],
  [1398,"pass",[1.85,.76,5.68],[.04,.95,3.2],61,52],
  [1466,"sparks",[3.32,.202,2.13],[.42,.49,.89],68,58,4],
  [1505,"shelter",[1.41,.76,5.44],[-.13,.876,3.35],57,48],
  [1546,"silence",[1.86,1.24,-5.98],[4.14,1.12,-6.83],66,55],
  [1594,"quiet",[-2.8,1.14,-7.91],[-4.14,1.22,-8.52],55,63],
  [1624,"knees",[1.13,.44,4.34],[.03,.306,3.19],58,45],
  [1700,"relief",[.97,1.24,4.703],[.026,.979,3.279],56,47],
  [1739,"turtle",[.383,.855,4.315],[.042,.81,3.58],56,67],
  [1790,"together",[1.23,.939,5.58],[0,.892,3.28],58,48],
  [1859,"loop",[.925,1.25,4.32],[.011,1.099,3.19],61,54],
];
export const cuts=takes.map(t=>t[0]);
export function direction(frame:number){
  const i=Math.max(0,cuts.findIndex(start=>start>frame)===-1?cuts.length-1:cuts.findIndex(start=>start>frame)-1);
  const [start,id,eye,aim,fov,endFov,roll=0]=takes[i];
  const u=clamp((frame-start)/((cuts[i+1]??FRAMES)-start-1));
  const f=clock(frame),ben=hero(frame);
  let pos:V3=[...eye],target:V3=[...aim];
  const track=(off:V3)=>{
    pos=pos.map((p,i)=>p+off[i]) as V3;target=target.map((p,i)=>p+off[i]) as V3;
  };
  if(["hook","step","vendor","pail","load","smile","walk","launch","sprint","charge","decision","tuck","escape"].includes(id))
    track([ben.hips[0],0,ben.hips[2]]);
  if(id==="tuck")target[1]-=.31*Math.sin(u*Math.PI);
  if(id==="escape")target[1]+=.12*Math.sin(u*Math.PI);
  if(id==="slip")track([0,0,buggy(f)]);
  if(id==="jam")track([0,0,buggy(f)]);
  if(id==="catch")track([0,0,(ben.grip[2]-.107)*.93]);
  if(id==="resolve")target=ben.head;
  if(id==="sprint"){
    pos[1]+=.56*ramp(frame,1024,1048);
    target[1]+=.11*u;
    pos[2]-=.15*u;
  }
  if(id==="vault"){
    const {z}=flight(f),rise=Math.sin(Math.PI*u)**2;
    target[1]+=1.04*rise;
    pos[1]+=.94*rise+.72*(1-ramp(f,1051,1067));
    target[2]=z+.16-.16*rise;
    pos[2]=target[2]+1.97;
  }
  if(id==="lamp")target[0]=nose(frame);
  if(id==="sun")target[1]-=u*1.07;
  if(id==="map")pos[0]+=.7*u;
  if(id==="let-go")target[1]-=.51*u;
  if(id==="knees")target[1]+=.11*u;
  pos[0]+=(u-.5)*Math.min(.23,Math.abs(pos[2]-target[2])*.092);
  pos[1]+=.035*Math.sin(u*Math.PI);
  const cue=active(frame),anime=cue&&evaluateAnimeMode(frame,cue);
  const zoom=anime?.eyeZoom??1;
  const lens=360/Math.PI*Math.atan(Math.tan(mix(fov,endFov,u)*Math.PI/360)/zoom);
  const shake=anime?.shakeOffsetM??[0,0,0];
  const move=shake.map(k=>k*.52) as V3;
  // Shift lens and aim together: translational rumble preserves the gaze line.
  track(move);
  return {id,pos,target,fov:lens,roll:roll+(anime?.shakeRollDeg??0)*.39,ben};
}
export const words=timings.map(w=>({t:w.w,f0:Math.round(w.a*30),f1:Math.round(w.b*30)}));
export const film:FilmSpec={...review,filmId:"tatlong-segundo-sa-riles",title:"Tatlong Segundo sa Riles",
  shots:takes.map(([start,id],i)=>{
    const end=cuts[i+1]??FRAMES;
    const first=direction(start),last=direction(end-1);
    return {...review.shots[0],shotId:id,durationFrames:end-start,
      camera:{preset:"tracking",fromPos:first.pos,toPos:last.pos,fromTarget:first.target,toTarget:last.target,
        fov:first.fov,fovEnd:last.fov,drift:0,captionSafe:false,roll:first.roll,avoidCollisions:false},
      audioMarkers:[{event:id,frame:0,source:"manual"}],
      dialogue:[{characterId:"narrator",words:words.filter(w=>w.f0<end&&w.f1>start).map(w=>({
        t:w.t,f0:Math.max(0,w.f0-start),f1:Math.min(end,w.f1)-start}))}]};
  })};
const result=validateFilmSpec(film);
if(!result.valid)throw Error(JSON.stringify(result.issues));
