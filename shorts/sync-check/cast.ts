import type {Style3} from "../../kit/character/build";
import type {AnimeHair} from "../../kit/character/anime_hair";
import type {HeadpropSpec} from "../../kit/character/headprops";
import type {Wardrobe} from "../../kit/character/clothes";
import {local,type Pose3,type V3} from "../../kit/character/skeleton";
const cast:[AnimeHair,Wardrobe["collar"],string,string,string,HeadpropSpec?][]=[
  ["anime3d_curtain_wolf","polo_collar","#fff3df","#194473","#302438"],
  ["anime3d_female_twin_braids","hoodie_collar","#b43632","#ffc66e","#50212a",{preset:"beanie_knit",color:"#efb337"}],
  ["anime3d_ivy_league","toga_collar","#132955","#ffc13d","#37202b",{preset:"graduation_cap",color:"#1e325c"}],
  ["anime3d_female_wavy_shoulder","crew_neck","#198884","#fbe7b3","#702e25"],
  ["anime3d_crew_cut","polo_collar","#d46530","#f7d79c","#392b2c",{preset:"salakot"}],
  ["anime3d_female_ponytail","crew_neck","#73449a","#ffe4ab","#302133",{preset:"baseball_cap_forward",color:"#9f292f"}],
];
export function syncActor(i:number){
  const [preset,collar,stripeA,trimColor,color,headprop]=cast[i];
  const style:Style3={stripeA,stripeB:stripeA,bandana:"",dots:"",hat:null,skin:["#de915e","#eea170","#bf714d","#e39b6a","#c47950","#e09468"][i],
    skinShade:[.84,.71,.7],clothes:[{t:"plain",color:stripeA}],sleeves:{lengthFrac:i===1?.87:.55,cuffColor:trimColor},
    shorts:{color:["#243d64","#26465c","#333752","#bc6434","#35446b","#304865"][i],lengthFrac:.86},
    collar,trimColor,tucked:i%2===0,lanyard:i===0,hair:{preset,color},headprop};
  const turn=[.23,-.32,.19,-.21,.33,-.42][i],hips:V3=[0,1.207,0];
  const foot=(s:number)=>({p:local([0,.034,0],turn,.28*s,0,.10*s),heading:turn-.19*s});
  const pose:Pose3={turn,hips,footR:foot(1),footL:foot(-1),handR:local(hips,turn,.54,.02,.32),
    handL:local(hips,turn,i===1||i===3?-1.10:-.52,i===1||i===3?1.28:.17,i===1||i===3?.41:.52),
    head:{tilt:[-.05,.08,.01,-.08,.045,.07][i]},
    face:{eyes:i===1||i===4?"arc":"O",mouth:i===3?"laugh":"smile",brows:{height:.07,ang:.1}}};
  return {pose,style};
}
