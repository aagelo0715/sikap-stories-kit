import React from "react";
import { Composition,Freeze,Still,useCurrentFrame } from "remotion";
import { FPS, WIDTH, HEIGHT } from "./layout";
import {FilmStage} from "../../engine/FilmStage";
import {review} from "./film";
import {buildSet} from "./world";

import {AnimeModeOverlay} from "../../kit/anime_mode";
import {film,direction} from "./timeline";
import {project} from "./probe";
import {active} from "./acting";
import {FRAMES} from "./layout";
import {TatlongSegundoThumbnail} from "./thumbnail";
const masterFilm:typeof film={...film,qualityProfile:"master_1080p",
  shots:film.shots.map(s=>({...s,qualityProfile:"master_1080p"}))};
const Scene:React.FC<{master?:boolean}>=({master})=>{
  const f=useCurrentFrame(),cue=active(f);
  const follow=cue&&(f>=1024&&f<1138||f>=1255&&f<1466||f>=1505);
  const [x,y]=follow?project(f,direction(f).ben.head):[.5,f<886?.5:.445];
  return <><FilmStage film={master?masterFilm:film} motionSet={buildSet}/>
    {cue&&<AnimeModeOverlay frame={f} cue={cue} centerXFrac={Math.min(.86,Math.max(.14,x))} centerYFrac={Math.min(.8,Math.max(.2,y))}/>}</>;
};
const Preview:React.FC=()=> <Scene/>;
const Master:React.FC=()=> <Scene master/>;
const sample=[0,154,333,710,945,1068,1313,1340,1432,1811];
const Pilot:React.FC=()=> <Freeze frame={sample[useCurrentFrame()%sample.length]}><Master/></Freeze>;
const Stills: React.FC = () => <FilmStage film={review} setReview={buildSet}/>;

export const Root: React.FC = () => (
    <><Still id="TatlongSegundoThumbnail" component={TatlongSegundoThumbnail} width={1080} height={1920}
      defaultProps={{clean:false,plate:"",line1:"3 SEGUNDO",line2:"NA LANG!"}}/>
    <Composition id="TatlongSegundoSaRiles" component={Preview} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT}/>
    <Composition id="RilesMaster" component={Master} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT}/>
    <Composition id="RilesPilot" component={Pilot} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT}/>
    <Composition id="RilesStop3" component={Stills} durationInFrames={review.shots.length} fps={FPS} width={WIDTH} height={HEIGHT} /></>
);
