// Three turntable poses. The inverted reference is a still from the actual episode composition.
import React from "react";
import * as T from "three";
import {Composition,registerRoot,staticFile} from "remotion";
import {FilmStage,type SetBuilder} from "../../engine/FilmStage";
import {review} from "./film";
import {actorPose,mother,vaultBen} from "./cast";
import {createTelltaleLook} from "../../kit/telltale_look";
import {buildCharacter,disposeCharacter} from "../../kit/character/build";
import {setSky} from "../../kit/light";
import {runRealismGate} from "../../checkers/realism_gate";

const portraits:SetBuilder=(scene,gl,cam,shot)=>{
  const pair=shot.shotId==="pair",focus=new T.Vector3(0,2.695,0);
  cam.position.set(0,2.695,5.5);
  cam.lookAt(0,pair?1.95:2.54,0);
  cam.fov=pair?47:22;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  const sun=new T.Vector3(-10,4.7,-2.7);
  const look=createTelltaleLook(gl,scene,cam,focus,4);
  look.key.position.copy(focus).add(sun);look.key.intensity=4.7;
  look.rim.position.set(4,6,5);look.rim.intensity=1.55;look.rim.color.set("#78b4ff");
  gl.toneMappingExposure=1.04;
  const people=(pair?[-.58,.58]:[0]).map(x=>{
    const style=x>0?{...mother,collar:"crew_neck" as const,hair:{preset:"anime3d_female_bob" as const,color:"#38222a"}}:vaultBen;
    const camera=cam.position.clone();camera.x-=x;
    const turn=shot.shotId==="quarter"?T.MathUtils.degToRad(35):Math.atan2(-x,cam.position.z);
    const {pose}=actorPose(style,turn,x>0?{eyes:"O",mouth:"smile"}:
      {eyes:"moon",mouth:"line",lid:.69,brows:{ang:.25,height:.077}},"stand",camera);
    const body=buildCharacter(pose,style,{cam:camera.toArray(),frame:1068,
      light:[-.89,.42,-.24],site:{...look.site(),ambient:"#efced0",color:"#ffe0b6"}});
    body.position.x=x;scene.add(body);return body;
  });
  let dead=false;
  const ready=setSky(scene,gl,staticFile("sky/qwantani_sunset_puresky_2k.hdr"),sun,
      {env:.56,bg:.95,blur:0,envCap:2}).then(sky=>{
    sky.tex.dispose();
    if(dead){sky.env.dispose();return;}
    const studio=document.createElement("canvas");studio.width=540;studio.height=960;
    const ctx=studio.getContext("2d")!,grad=ctx.createLinearGradient(100,0,440,960);
    grad.addColorStop(0,"#fff0d5");grad.addColorStop(.26,"#d2c4ac");
    grad.addColorStop(.67,"#536770");grad.addColorStop(1,"#203847");
    ctx.fillStyle=grad;ctx.fillRect(0,0,540,960);
    const bg=new T.CanvasTexture(studio);bg.colorSpace=T.SRGBColorSpace;scene.background=bg;
    const gate=runRealismGate({scene,characterGroups:people,requireEnvironment:true});
    console.log("HAIR GATE",shot.shotId,gate.lines.join(" / "));
    if(!gate.pass)throw Error(gate.lines.join());
    look.update({camera:cam,heroWorldPos:focus});
  });
  return {ready,render:()=>look.render(),dispose(){
    dead=true;people.forEach(p=>{p.removeFromParent();disposeCharacter(p);});
    if(scene.background instanceof T.Texture)scene.background.dispose();
    scene.environment?.dispose();look.dispose();
  }};
};
const film={...review,filmId:"hair-study",shots:["front","quarter","pair"].map(shotId=>({...review.shots[0],shotId}))};
const Study:React.FC=()=> <FilmStage film={film} setReview={portraits}/>;
registerRoot(()=> <Composition id="HairStudy" component={Study} durationInFrames={3} fps={30} width={1080} height={1920}/>);
