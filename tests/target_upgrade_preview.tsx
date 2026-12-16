import React, {useLayoutEffect, useRef} from "react";
import * as T from "three";
import {AbsoluteFill, Composition, registerRoot, staticFile, useCurrentFrame, delayRender, continueRender, cancelRender} from "remotion";
import {buildCharacter, disposeCharacter, type Style3} from "../kit/cinema/build";
import {type Pose3, type V3} from "../kit/character/skeleton";
import {handToMouthGasp, shockedDoubleHands, thinkingChin, pointAccuse} from "../kit/character/acting";
import {createActionFx} from "../kit/action_fx";
import {createTelltaleLook, graphicMaterial} from "../kit/telltale_look";
import {setSky, contactShadow, createFloatingDustMotes} from "../kit/light";
import {texBase,texturesReady,beveledBox} from "../kit/materials";
import {createRoomMaterials,buildForegroundClutter} from "../kit/room_builder";
import {VfxOverlay2D} from "../engine/vfx/effects";
import {evaluateCameraDirection} from "../engine/camera/director";
import {InteractionAnchorRegistry} from "../engine/interaction/anchors";
import {inspectWebGlAdapter} from "../engine/gpu/profile";

const V=T.Vector3, pi=Math.PI;
const hero:Style3={hat:null,stripeA:"#ffefd2",stripeB:"#fff4dc",bandana:"",dots:"",
  skin:"#d88a50",skinShade:[.79,.62,.69],hair:{preset:"anime3d_french_crop",color:"#33202a"},
  collar:"polo_collar",trimColor:"#137b78",tucked:true,lanyard:true,
  sleeves:{lengthFrac:.66,cuffRadius:.086,cuffColor:"#1c716d"}, shorts:{color:"#245675",lengthFrac:.78,cuffColor:"#edb655",trimToCuff:true},
  clothes:[{t:"plain",color:"#ffefd2"}],surfaceFace:true};
const friend:Style3={...hero,stripeA:"#c84d45",clothes:[{t:"plain",color:"#c84d45"}],
  hair:{preset:"anime3d_female_bob",color:"#452432"},skin:"#eca464",collar:"crew_neck",lanyard:false,trimColor:"#ffc95d"};
function stance(turn=0):Pose3{
  return {turn,hips:[0,1.16,0],footR:{p:[-.25,.034,.07],heading:-.24},
    footL:{p:[.25,.034,-.08],heading:.24},handR:[-.49,.12,.31],handL:[.49,.12,.31],face:{eyes:"O",mouth:"smile"}};
}

function stage(canvas:HTMLCanvasElement){
  const gl=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});
  gl.setSize(540,960,false);
  const gpu=inspectWebGlAdapter(gl);
  console.log("Target upgrade GPU",gpu.unmaskedRenderer);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,9/16,.035,45);
  texBase(staticFile("tex/"));
  const look=createTelltaleLook(gl,scene,cam,new V(0,1,0),2);
  look.key.position.set(-4,4,3);look.key.intensity=3.5;
  look.rim.position.set(3,3,-3);look.rim.intensity=2.6;
  Object.assign(look.key.shadow.camera,{left:-3,right:3,top:3,bottom:-3});
  look.key.shadow.camera.updateProjectionMatrix();
  const materials=createRoomMaterials({usePolyHavenPbr:true});
  const wood=graphicMaterial("wood",[3,2]),plaster=graphicMaterial("plaster",[2,1]);
  plaster.color.set("#f1c987");
  const flat=(color:string)=>new T.MeshStandardMaterial({color,roughness:.8});
  const teal=flat("#206360"),trim=flat("#713926"),yellow=flat("#ec9c32"),paper=flat("#ffedbf");
  const room=new T.Group();scene.add(room);
  function box(g:T.Group,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number) {
    const o=new T.Mesh(beveledBox(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o;
  }
  box(room,wood,0,-.05,0,8,.1,8);
  box(room,plaster,0,1.9,-2.2,8,3.8,.12);
  box(room,teal,0,.43,-2.11,8,.86,.07);
  box(room,trim,0,.88,-2.08,8,.083,.075);
  box(room,trim,0,3.5,0,8,.1,7);
  for(const z of [-1.2,-.3,.6,1.5])box(room,wood,0,3.38,z,8,.22,.13);
  box(room,wood,.42,1.75,-2,2.72,1.35,.09);
  box(room,flat("#174841"),.42,1.75,-1.945,2.61,1.23,.03);
  box(room,materials.accentWood,.42,1.09,-1.9,2.84,.06,.18);
  // Hand-chalked stars, orbital paths and arithmetic in the upper margin.
  const chalk=document.createElement("canvas");chalk.width=1440;chalk.height=700;
  const ctx=chalk.getContext("2d")!;
  ctx.strokeStyle="#daebc6";ctx.lineWidth=4;ctx.lineCap="round";ctx.globalAlpha=.70;
  for(let i=0;i<13;i++){
    const x=90+i*102, y=92+Math.cos(i*2)*40;
    ctx.beginPath();
    for(let k=0;k<=5;k++){
      const a=k*4*pi/5-.33;
      ctx.lineTo(x+29*Math.cos(a),y+29*Math.sin(a));
    }
    ctx.stroke();
  }
  for(const x of [235,1030]){
    ctx.beginPath();ctx.ellipse(x,360,88,88,0,0,2*pi);ctx.stroke();
    ctx.beginPath();ctx.ellipse(x,360,168,30,-.4,0,2*pi);ctx.stroke();
  }
  const notes=new T.Mesh(new T.PlaneGeometry(2.57,1.18),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(chalk),transparent:true,depthWrite:false,opacity:.5}));
  notes.position.set(.42,1.75,-1.925);room.add(notes);
  // Sunlit slats and warm painted window casings.
  const glass=new T.MeshBasicMaterial({color:new T.Color(2.4,1.68,.89)});
  for(const x of [-1.67,2.51]){
    box(room,glass,x,1.88,-2.05,1.22,1.96,.1);
    for(const dx of [-.61,0,.61])box(room,wood,x+dx,1.88,-1.97,.056,2.04,.09);
    for(let i=0;i<8;i++)box(room,materials.accentWood,x,.90+i*.28,-1.96,1.29,.028,.08).rotation.x=-.36;
  }
  for(let j=0;j<2;j++)for(let i=-5;i<=5;i++){
    const x=i*.47+.17*j, y=2.48+.31*j+x*x*.085;
    const flag=new T.Shape();flag.moveTo(-.21,0);flag.lineTo(.21,0);flag.lineTo(0,-.29);flag.closePath();
    const o=new T.Mesh(new T.ShapeGeometry(flag),new T.MeshStandardMaterial({color:["#da4632","#ffb12f","#34a890","#fbe5aa"][(i+5+j)%4],side:T.DoubleSide}));
    o.position.set(x,y,-1.72+j*.68);o.rotation.z=x*.17;room.add(o);
  }
  for(let i=0;i<5;i++){
    const x=1.38+(i%2)*.17;
    box(room,i%2?yellow:paper,x,2.13-i*.17,-1.914,.17,.15,.008).rotation.z=.1*Math.sin(i*7);
  }
  for(const x of [-1.04,.96]){
    for(const z of [-1.12,.37]){
      box(room,wood,x,.69,z,.85,.066,.55);
      box(room,materials.accentWood,x,.585,z,.79,.15,.45);
      for(const dx of [-.34,.34])for(const dz of [-.18,.18])box(room,trim,x+dx,.27,z+dz,.06,.54,.06);
      const kit=buildForegroundClutter(materials,{seed:x<0?35:12});
      kit.position.set(x,.724,z);kit.scale.setScalar(.51);room.add(kit);
    }
  }
  const dust=createFloatingDustMotes(scene,{center:[0,1.55,-.8],spread:[3,2,1.5],count:70});
  const ready=Promise.all([texturesReady(),setSky(scene,gl,staticFile("sky/qwantani_sunset_puresky_2k.hdr"),look.key.position,
    {env:.79,bg:1,blur:.35,envCap:2})]);
  const pan=evaluateCameraDirection({spec:{preset:"whip_pan",fromPos:[0,1.21,2.04],fromTarget:[-.74,1,0],
    toTarget:[.37,1,0],fov:49,drift:0,avoidCollisions:false},localFrame:4,durationFrames:9,subjects:new Map(),anchors:new InteractionAnchorRegistry()});
  const cast:T.Group[]=[];
  const spill=new T.Group();scene.add(spill);
  box(spill,wood,0,.68,0,1.68,.08,.92);
  box(spill,materials.accentWood,0,.566,0,1.62,.17,.86);
  const clutter=buildForegroundClutter(materials,{seed:77});
  clutter.position.set(-.03,.72,.145);spill.add(clutter);
  const cup=new T.Group();spill.add(cup);
  const steel=new T.MeshStandardMaterial({color:"#c4dbdf",roughness:.22,metalness:.78,side:T.DoubleSide});
  const profile=[[0,-.17],[.133,-.17],[.148,.152],[.157,.16],[.154,.17],[.146,.17],[.138,.15],[.126,-.16],[0,-.16]];
  const pail=new T.Mesh(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),48),steel);
  pail.castShadow=true;cup.add(pail);
  for(const dy of [-.136,.092,.16]){
    const ring=new T.Mesh(new T.TorusGeometry(.148+dy*.043,.008,8,48),steel);ring.rotation.x=pi/2;ring.position.y=dy;cup.add(ring);
  }
  cup.position.set(-.19,.938,-.055);cup.rotation.z=-.94;cup.rotation.x=.5;
  // A continuous sheet leaving the lip, breaking into the instanced particles above.
  const milk=new T.MeshPhysicalMaterial({color:"#fff6de",roughness:.08,clearcoat:.85,clearcoatRoughness:.12});
  const syrup=milk.clone();syrup.color.set("#913610");
  for(let i=0;i<9;i++){
    const a=i*2.4, x=Math.cos(a), z=Math.sin(a);
    const path=new T.CatmullRomCurve3([
      new V(-.137+.036*x,.975,.003+.048*z), new V(-.045+.071*x,1.033,.006+.066*z),
      new V(.007+.102*x,1.106,.016+.095*z), new V(.04+.142*x,1.19+.032*z,.02+.152*z),
      new V(.037+.179*x,1.215+.053*z,.028+.20*z)]);
    const ribbon=new T.TubeGeometry(path,24,.018,9,false);
    const positions=ribbon.attributes.position;
    for(let k=0;k<positions.count;k++){
      const t=Math.floor(k/10)/24;
      const p=path.getPointAt(t);
      const v=new V().fromBufferAttribute(positions,k).sub(p);
      v.multiplyScalar((1.56+.28*Math.cos(t*12+i))*(1-t*t)+.035);
      v.z*=.72; v.add(p);positions.setXYZ(k,v.x,v.y,v.z);
    }
    ribbon.computeVertexNormals();
    spill.add(new T.Mesh(ribbon,i%3 ? milk : syrup));
  }
  const surface=new T.Mesh(new T.CircleGeometry(.129,40),milk);
  surface.rotation.x=-pi/2;surface.position.y=.093;cup.add(surface);
  contactShadow(spill,-.206,.722,-.055,.26,.15);
  const bursts=(["taho","arnibal"] as const).map((kind,i)=>{
    const fx=createActionFx({kind,origin:new V(-.04+.035*i,.987,.01),frame:0,ground:.72,seed:91+i*51,count:i?36:59});
    // Tip the emitter with the cup, leaving the reaction visible beyond the spray.
    fx.mesh.rotation.z=.29;
    fx.mesh.position.set(.233,.052,-.018);
    spill.add(fx.mesh);return fx;
  });
  function draw(i:number) {
    for(const actor of cast){actor.removeFromParent();disposeCharacter(actor);}
    cast.length=0;
    const cameraViews:[V3,V3,number][]=[
      [[.025,1.345,2.09],[0,1.24,0],39],
      [[-.13,.265,1.74],[0,.97,0],55],
      [pan.pos,pan.target,pan.fov],
      [[.19,1.47,1.82],[0,1.075,.025],44],
    ];
    const [eye,target,fov]=cameraViews[i];
    cam.position.set(...eye);cam.lookAt(...target);
    cam.rotateZ([-.052,.083,.075,-.115][i]);cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
    const actor=(pose:Pose3,style:Style3,x:number,y:number,z:number)=>{
      const offset=new V(x,y,z);
      const body=buildCharacter(pose,style,{frame:10*i,cam:cam.position.clone().sub(offset).multiplyScalar(2).toArray(),
        light:[-.75,.57,.43],site:look.site(),shadowLength:1.2});
      body.position.copy(offset);body.scale.setScalar(.5);scene.add(body);cast.push(body);
    };
    if(i===0){
      actor(handToMouthGasp(stance(.27)),hero,-.107,-.055,0);
      actor(thinkingChin(stance(-.29),1,"L"),friend,.30,.155,-.63);
    }else if(i===1){
      const jump=shockedDoubleHands(stance(-.08));
      jump.footR.p=[-.49,.43,.67];jump.footL.p=[.43,.25,.27];
      jump.kneePoleR=[-.7,.15,1];jump.kneePoleL=[.7,.05,1];
      actor(jump,{...hero,headprop:{preset:"baseball_cap_backward",color:"#cf4536"}},0,.13,0);
    }else if(i===2){
      actor(pointAccuse(stance(-.25),[-1.29,2.68,1.17]),hero,-.053,0,.13);
      actor(shockedDoubleHands(stance(-.38)),friend,.449,.01,-.48);
    }else actor(shockedDoubleHands(stance(-.17)),hero,.255,.083,-.62);
    spill.visible=i===3;
    if(spill.visible)bursts.forEach(b=>b.update(4,cam));
    dust.update(17*i);
    look.update({camera:cam,heroWorldPos:new V(...target),bloomStrength:.17,aperture:i===3?.0025:.0014,
      whipBlurVec:i===2?pan.whipBlurVec:undefined,whipBlurStrength:i===2?pan.whipBlurStrength:0});
    look.render();
  }
  return {ready,draw,dispose(){
    cast.forEach(disposeCharacter);bursts.forEach(b=>b.dispose());look.dispose();
    room.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});gl.dispose();
  }};
}

const Review=()=>{
  const index=useCurrentFrame(), ref=useRef<HTMLCanvasElement>(null),rig=useRef<ReturnType<typeof stage>|null>(null);
  useLayoutEffect(()=>{const s=stage(ref.current!);rig.current=s;return ()=>s.dispose();},[]);
  useLayoutEffect(()=>{
    const handle=delayRender("Loading the classroom and character studies");
    const current=rig.current!;
    let active=true;
    current.ready.then(()=>{if(active)current.draw(index);continueRender(handle);}).catch(cancelRender);
    return ()=>{active=false;};
  },[index]);
  return <AbsoluteFill>
    <canvas ref={ref} style={{width:1080,height:1920}}/>
    {index<2 && <VfxOverlay2D frame={8} cues={[{id:"reaction",enabled:true,fromFrame:0,toFrame:23,
      type:index===0?"sweat_drop":"shock_spikes",
      anchor:index===0?{x:.108,y:.325,scale:.82}:{x:.514,y:.283,scale:1.09}}]}/>}
  </AbsoluteFill>;
};
registerRoot(()=><Composition id="TargetUpgrade" component={Review} durationInFrames={4} fps={30} width={1080} height={1920}/>);
