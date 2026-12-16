import React,{useLayoutEffect,useRef} from "react";
import * as T from "three";
import {AbsoluteFill,Composition,registerRoot,useCurrentFrame} from "remotion";
import {buildCharacter,disposeCharacter} from "../kit/cinema/build";
import * as Standard from "../kit/character/build";
import {SIKAP_LOOKS} from "../kit/cinema/hair";
import {type Pose3,type V3} from "../kit/character/skeleton";

function studio(canvas:HTMLCanvasElement){
  const gl=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  gl.setSize(540,960,false);gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(41,9/16,.03,20);
  cam.position.set(0,2.91,4.46);cam.lookAt(0,2.835,0);
  scene.background=new T.Color("#f4d9ac");
  const light=new T.DirectionalLight("#ffe6c4",2.44);
  light.position.set(-3,6,4);light.target.position.set(0,2.76,0);light.castShadow=true;
  Object.assign(light.shadow.camera,{left:-1.55,right:1.55,top:1.55,bottom:-1.55});
  light.shadow.camera.updateProjectionMatrix();light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.011;
  const rim=new T.DirectionalLight("#ffbb63",3.7);rim.position.set(3,3,-4);
  scene.add(light,light.target,rim,new T.HemisphereLight("#fff6df","#e4a789",1.42));
  const draw=(n:number)=>{
    const i=n%SIKAP_LOOKS.length,view=Math.floor(n/SIKAP_LOOKS.length);
    const [preset,,sec,color]=SIKAP_LOOKS[i],frame=Math.round(sec*30);
    const base={hat:null,skin:"#cf884e",skinShade:[.82,.66,.72] as V3,bandana:"",dots:"",
      stripeA:"#fff3d8",stripeB:"#fff3d8",hair:{preset,color},seed:12};
    const pose:Pose3={turn:0,head:{hairMotion:{frame}},hips:[0,1.16,0],
      footR:{p:[-.25,.034,.07],heading:-.24},footL:{p:[.25,.034,-.08],heading:.24},
      handR:[-.49,.12,.31],handL:[.49,.12,.31],face:{eyes:"O",mouth:"smile",brows:{height:.04,ang:.052}}};
    const env={frame,cam:cam.position.toArray() as V3,light:[-.62,.57,.48] as V3};
    const actor=view===3?Standard.buildCharacter(pose,base,env):buildCharacter(pose,{
      ...base,headprop:i===0&&view===0?{preset:"headband_cloth",color:"#35232a",trim:"#ffc679"}:undefined,
      surfaceFace:true,collar:"polo_collar",trimColor:"#196360",lanyard:true,clothes:[{t:"plain",color:"#fff3d8"}]},env);
    actor.rotation.y=[0,.91,Math.PI,0][view];scene.add(actor);
    gl.render(scene,cam);scene.remove(actor);
    if(view===3)Standard.disposeCharacter(actor);else disposeCharacter(actor);
  };
  return {draw,dispose(){light.shadow.dispose();gl.dispose();}};
}

const Portrait=()=>{
  const frame=useCurrentFrame(),ref=useRef<HTMLCanvasElement>(null),rig=useRef<ReturnType<typeof studio>|null>(null);
  useLayoutEffect(()=>{const s=studio(ref.current!);rig.current=s;return ()=>s.dispose();},[]);
  useLayoutEffect(()=>rig.current!.draw(frame),[frame]);
  return <AbsoluteFill><canvas ref={ref} style={{width:1080,height:1920}}/></AbsoluteFill>;
};
registerRoot(()=><Composition id="SikapHair" component={Portrait} durationInFrames={4*SIKAP_LOOKS.length} fps={30} width={1080} height={1920}/>);