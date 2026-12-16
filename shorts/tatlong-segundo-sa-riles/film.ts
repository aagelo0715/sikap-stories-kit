import {SCHEMA_VERSION} from "../../engine/version";
import {validateFilmSpec,type FilmSpec} from "../../engine/schema";
import type {V3} from "../../kit/character/skeleton";
import {WIDTH,HEIGHT,FPS,D_SCALE} from "./layout";

const views:[string,V3,V3,number,number][]=[
  ["A-kanto",[1.28,.92,-3.8],[-.35,1.22,-7.35],65,0],
  ["B-harang",[-2.28,1.22,-6.52],[-3.73,1.91,-3.44],78,-3],
  ["C-riles",[.22,12.5,1.1],[0,0,-1.55],70,1],
  ["D-tren",[1.84,.52,1.95],[-4.95,1.81,0],60,-4],
  ["E-apron",[1.41,.76,5.44],[-.13,.876,3.35],54,0],
  ["F-stroller",[1.17,.29,-1.03],[0,.445,.175],58,1],
  ["G-tindahan",[-1.68,1.13,-5.73],[4.15,1.57,-6.99],67,-1],
  ["H-gauge",[-4.1,.416,-.58],[-8.5,1.04,0],68,-2],
  ["I-wheel",[.545,.16,.869],[.205,.098,.486],53,6],
];
export const review:FilmSpec={
  filmId:"riles-stop3",schemaVersion:SCHEMA_VERSION,title:"Tatlong Segundo sa Riles • Stop 3",
  width:WIDTH,height:HEIGHT,fps:FPS,dScale:D_SCALE,qualityProfile:"preview_540p",
  shots:views.map(([shotId,pos,target,fov,roll])=>({
    shotId,durationFrames:1,environment:"philippine_riles",lighting:"courtyard_golden",
    camera:{preset:"establishing",fromPos:pos,toPos:pos,fromTarget:target,toTarget:target,
      fov,roll,drift:0,avoidCollisions:false,captionSafe:false},
    seed:412,qualityProfile:"preview_540p",characters:[],wardrobe:{},actions:[],expressions:[],
    props:[],vfx:[],audioMarkers:[],dependencies:{assets:["riles"],materials:["graphic"],characters:[],animations:[]}
  }))
};
const result=validateFilmSpec(review);
if (!result.valid) throw new Error(JSON.stringify(result.issues));
