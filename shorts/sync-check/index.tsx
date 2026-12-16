import React,{useLayoutEffect,useRef} from "react";
import {registerRoot,Composition,staticFile,useCurrentFrame,delayRender,continueRender,cancelRender} from "remotion";
import * as T from "three";
import {createTelltaleLook,graphicMaterial,inkGraphicObject} from "../../kit/telltale_look";
import {setSky,createFloatingDustMotes,addRoomCornerAO,createVolumetricSunbeams,contactShadow} from "../../kit/light";
import {beveledBox,texBase,texturesReady} from "../../kit/materials";
import {buildCharacter,disposeCharacter} from "../../kit/character/build";
import {buildSealedWindowUnit} from "../../kit/builder";
import {runRealismGate} from "../../checkers/realism_gate";
import {checkGraphicMaps} from "../../checkers/action_gate";
import {syncActor} from "./cast";
import {inspectWebGlAdapter} from "../../engine/gpu/profile";

function studio(canvas:HTMLCanvasElement){
  const gl=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true,antialias:false});
  console.log("Sync adapter",inspectWebGlAdapter(gl).unmaskedRenderer);
  gl.setSize(540,960,false);gl.toneMappingExposure=1.04;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,9/16,.05,80);
  camera.position.set(.05,1.12,4.35);camera.lookAt(0,.895,0);camera.updateMatrixWorld();
  const look=createTelltaleLook(gl,scene,camera,new T.Vector3(0,1,0),4);
  look.key.position.set(-5,7,4);look.key.intensity=2.72;
  Object.assign(look.key.shadow.camera,{left:-3,right:3,top:3,bottom:-3});look.key.shadow.camera.updateProjectionMatrix();
  look.rim.position.set(3,3,-1);look.rim.intensity=2.2;
  texBase(staticFile("tex/"));
  const wood=graphicMaterial("wood",[2,2]),wall=graphicMaterial("plaster",[2,2]),stone=graphicMaterial("concrete",[2,2]);
  const set=new T.Group();scene.add(set);
  function block(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){
    const b=new T.Mesh(beveledBox(w,h,d),m);b.position.set(x,y,z);b.receiveShadow=b.castShadow=true;set.add(b);return b;
  }
  block(6,.08,6,0,-.04,0,stone);
  block(6,4,.15,0,2,-2,wall);
  for(const side of [-1,1]){
    const window=buildSealedWindowUnit({width:1.24,sillY:.83,topY:2.78,ceilingY:4,casingMat:wood,lintelMat:wall,withGlass:true});
    window.rotation.y=-Math.PI/2;window.position.set(side*1.12,0,-1.76);set.add(window);
    const pane=new T.MeshStandardMaterial({color:"#4b8db6",emissive:"#78cbff",emissiveIntensity:.42});
    block(1.22,1.91,.04,1.12*side,1.81,-1.81,pane);
  }
  block(6,.18,.14,0,.09,-1.8,wood);
  block(2.7,.091,.39,0,.436,-1.02,wood);
  for(const x of [-1.13,1.13])for(const z of [-.89,-1.15]){
    block(.09,.40,.09,x,.20,z,wood);
    contactShadow(scene,x,0,z,.145,.14).userData.furnitureContactShadow=true;
  }
  const ink=inkGraphicObject(set);
  addRoomCornerAO(scene,{width:6,depth:3.9,height:4});
  const dust=createFloatingDustMotes(scene,{center:[0,1,0],spread:[2,2,2],count:44});
  const beams=createVolumetricSunbeams(scene,[{pos:[-.92,1.65,-.55],rot:[0,0,.53],width:.3,length:3}],{opacity:.08});
  const ready=Promise.all([texturesReady(),setSky(scene,gl,staticFile("sky/qwantani_sunset_puresky_2k.hdr"),look.key.position,
    {env:.74,bg:1,blur:.5,envCap:2})]);
  let body:T.Group;
  function render(i:number){
    if(body){body.removeFromParent();disposeCharacter(body);}
    const {pose,style}=syncActor(i);
    wall.color.set(["#61a7ae","#7098ab","#436090","#33788e","#487982","#529492"][i]);
    body=buildCharacter(pose,style,{cam:camera.position.clone().multiplyScalar(2).toArray(),frame:17*i,
      light:[-.68,.61,.4],site:look.site(),shadowLength:1.45});
    body.scale.setScalar(.5);scene.add(body);dust.update(17*i);beams.update(17*i);
    for(const m of [wall,wood,stone])if(!checkGraphicMaps(m).pass)throw Error("Incomplete 2K maps");
    const gate=runRealismGate({scene,characterGroups:[body],requireEnvironment:true});
    if(!gate.pass)throw Error(gate.lines.join(" / "));
    look.update({camera,bloomStrength:.14,aperture:.0011,heroWorldPos:new T.Vector3(0,1.12,0)});look.render();
  }
  return {ready,render,dispose(){if(body)disposeCharacter(body);ink.dispose();look.dispose();gl.dispose();}};
}
const Shot=()=>{
  const ref=useRef<HTMLCanvasElement>(null),i=useCurrentFrame(),rig=useRef<ReturnType<typeof studio>>(null);
  useLayoutEffect(()=>{const r=studio(ref.current!);rig.current=r;return ()=>r.dispose();},[]);
  useLayoutEffect(()=>{
    const ticket=delayRender("Loading the 2K stage"),r=rig.current!;
    let live=true;
    r.ready.then(()=>{if(live)r.render(i);continueRender(ticket);}).catch(cancelRender);
    return ()=>{live=false;};
  },[i]);
  return <canvas ref={ref} style={{width:1080,height:1920}}/>;
};
registerRoot(()=> <Composition id="SyncCheck" component={Shot} durationInFrames={6} fps={30} width={1080} height={1920}/>);
