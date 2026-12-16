import React from "react";
import * as T from "three";
import {AbsoluteFill,Img,staticFile} from "remotion";
import {FilmStage,type SetBuilder} from "../../engine/FilmStage";
import {type Pose3,type V3,DIM} from "../../kit/character/skeleton";
import {buildCharacter,disposeCharacter} from "../../kit/character/build";
import {ThumbnailFocusPass,thumbnailOval} from "../../kit/anime_mode";
import {createTelltaleLook,inkGraphicObject} from "../../kit/telltale_look";
import {setSky} from "../../kit/light";
import {texBase,texturesReady} from "../../kit/materials";
import {createActionFx} from "../../kit/action_fx";
import {checkGraphicMaps} from "../../checkers/action_gate";
import {runRealismGate} from "../../checkers/realism_gate";
import {art,group,V,PI} from "./art";
import {ben,child,actorPose} from "./cast";
import {review} from "./film";
import {train} from "./vehicles";
import {railway} from "./crossing";
import {street} from "./kanto";

const film:typeof review={...review,filmId:"tatlong-segundo-poster",qualityProfile:"master_1080p",
  shots:[{...review.shots[0],shotId:"rescue-poster",qualityProfile:"master_1080p"}]};

// The poster is staged independently of the film clock. Camera height is measured above rail level.
const rescue:SetBuilder=(scene,gl,cam)=>{
  texBase(staticFile("tex/"));
  const a=art(721),stage=group(scene),world=group(stage),engine=group(stage),costume=group(stage);
  const focus=V(4.06,.83,1.59),sun=V(-9,6,3);
  cam.position.set(5.30,.18,1.35);
  cam.fov=82;cam.aspect=9/16;cam.near=.025;cam.far=175;
  cam.lookAt(cam.position.clone().add(V(-1,Math.tan(.54),0)));
  cam.rotateZ(8*PI/180);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  const look=createTelltaleLook(gl,scene,cam,focus,4);
  look.key.position.copy(focus).add(sun);look.key.intensity=5.1;
  look.rim.position.copy(focus).add(V(-3,2,-5));look.rim.intensity=3.6;look.rim.color.set("#ffcb67");
  gl.toneMappingExposure=1.08;
  scene.fog=new T.FogExp2("#ab647b",.025);
  railway(world,a);street(world,a);
  const nose=-.56;
  train(engine,a,nose,9); // Includes 721 plates, lamps, volumetric sunbeams and wheel sparks.
  const plaque=group(stage,nose+.035,2.135,-.81,PI/2);
  a.sign(plaque,"721",0,0,0,.69,.286,"#1c1b2c","#fff3be");
  const sign=group(world,3.29,0,2.23,PI/2+.42);
  a.rod(sign,a.iron,[0,0,0],[0,4.1,0],.047);
  a.sign(sign,"MAG-INGAT SA TREN",0,3.32,.11,1.24,.19,"#ffbf31","#261320");
  a.sign(sign,"RAIL    ROAD",0,3.88,.06,1.58,.20,"#ffedcc","#241c29",.52);
  a.sign(sign,"CROSSING",0,3.88,.12,1.58,.20,"#ffedcc","#241c29",-.52);
  for(const y of [4.12])a.curve(world,a.iron,[[3,y,6],[2,y-.4,1],[-1,y+1.3,-6]],.012);
  const disc=new T.Mesh(new T.SphereGeometry(5,48,24),new T.MeshBasicMaterial({color:new T.Color(6,2.6,.9),fog:false}));
  disc.position.copy(sun).normalize().multiplyScalar(110);disc.userData.noInk=true;stage.add(disc);
  const glow=a.flare(stage,...disc.position.toArray(),"#ff9531",46,46,.92);glow.material.fog=false;

  // Local +Z points down the tracks towards camera. Rotate the rig around the head, then solve
  // the two hands against opposite sides of the child's waist in the shared rescue space.
  const hero=group(stage);
  hero.quaternion.setFromAxisAngle(V(0,1,0),PI/2).multiply(new T.Quaternion().setFromEuler(new T.Euler(.67,0,.84,"ZXY")));
  const scale=.54;
  hero.scale.setScalar(scale);
  hero.position.copy(focus).sub(V(0,DIM.chin+.455,0).multiplyScalar(scale).applyQuaternion(hero.quaternion));
  const kid=group(stage,4.075,.426,1.55,PI/2-.08);
  kid.rotateZ(.62);kid.scale.setScalar(.196);
  kid.position.sub(kid.localToWorld(V(0,.9+DIM.chin+.455,0)).sub(kid.position));
  const childCam=kid.worldToLocal(cam.position.clone());
  const baby=actorPose(child,0,{eyes:"big",look:[-.38,-.27],mouth:"o"},"baby",childCam).pose;

  baby.footL.p=[-.24,.34,.55];baby.footR.p=[.29,.49,.51];
  baby.handL=[-.39,1.42,.37];baby.handR=[.48,1.62,.30];
  const anchor=(side:number)=>hero.worldToLocal(kid.localToWorld(V(.235*side,side>0?1.29:1.59,.23))).toArray();
  const localCam=hero.worldToLocal(cam.position.clone());
  const pose:Pose3={hips:[0,0,0],turn:0,rolling:true,
    face:{eyes:"moon",mouth:"line",lid:.68,brows:{ang:-.49,height:.015}},
    head:{turn:Math.atan2(localCam.x,localCam.z),faceY:.018},
    footL:{heading:0,p:[-.77,-.36,-.74]},footR:{heading:0,p:[.83,-.86,.31]},
    kneePoleL:[-.65,-1,.55],kneePoleR:[.97,-.48,.4],
    handL:anchor(-1),handR:anchor(1),elbowPoleL:[-.91,-.13,.34],elbowPoleR:[1.12,.41,.71]};
  const site={...look.site(),color:"#ffe3b2",ambient:"#cce1f6"};
  const people=[hero,kid].map((parent,i)=>{
    const body=buildCharacter(i?baby:pose,i?child:ben,{cam:parent.worldToLocal(cam.position.clone()).toArray(),
      light:[-.78,.52,.27],site,shadowStrength:0,frame:0});
    parent.add(body);
    return body;
  });
  const j=people[0].userData.joints;
  const cloth=group(costume);
  cloth.position.copy(hero.position);cloth.quaternion.copy(hero.quaternion);cloth.scale.copy(hero.scale);
  const towel=a.paint("#fffaee"),stripe=a.paint("#ce2921");
  const trail:V3[]=[[-.31,.69,.32],[-.265,1.005,.22],[-.07,1.09,-.22],[.25,1.01,-.08],
    [.42,1.09,-.12],[.82,1.37,-.24],[1.53,.95,-.45],[2.16,.99,-.58]];
  a.curve(cloth,towel,trail,.082,true);
  for(const n of [0,7]){
    const from=V(...trail[n]),dir=V(...trail[n?6:1]).sub(from).normalize();
    for(const u of [.025,.078]){
      const band=a.cyl(cloth,stripe,...from.clone().addScaledVector(dir,u).toArray(),.084,.022,.084,false);
      band.quaternion.setFromUnitVectors(V(0,1,0),dir);
    }
  }

  const fx:ReturnType<typeof createActionFx>[]=[];
  for(const side of [-1,1]){
    for(const kind of ["sparks","gravel","dust"] as const){
      const burst=createActionFx({kind,frame:0,count:kind==="sparks"?55:14,seed:124+side,
        origin:V(nose+.35,.065,side*.63),speed:1,soften:true});
      burst.update(6,cam);stage.add(burst.mesh);fx.push(burst);
    }
  }
  const drops=new T.SphereGeometry(1,18,12);
  const milk=new T.MeshStandardMaterial({color:"#fff3db",roughness:.26,emissive:"#df9651",emissiveIntensity:.22});
  const syrup=new T.MeshStandardMaterial({color:"#be4911",roughness:.17,emissive:"#ad3405",emissiveIntensity:.16});
  for(let i=0;i<59;i++){
    const t=a.rnd(),side=i%2?1:-1;
    const drop=new T.Mesh(drops,i%3?milk:syrup);
    const r=.011+.023*a.rnd()**2;
    drop.scale.set(r,r*(1.2+t),r);
    drop.position.set(3.38+a.rnd()*1.22,.24+t*1.51,1.35+side*(.44+a.rnd()*.48));
    if(drop.position.y>1.4&&drop.position.z>1.35)drop.position.z+=.31;
    drop.rotation.z=t-.5;drop.rotation.x=side*.62;stage.add(drop);
  }
  const ink=[inkGraphicObject(world),inkGraphicObject(engine,true),inkGraphicObject(costume,true)];
  const xy=(v:T.Vector3)=>{
    const q=v.clone().project(cam);
    return [Math.round((q.x+1)*540),Math.round((1-q.y)*960)];
  };
  const targets=[focus,kid.localToWorld(people[1].userData.joints.head.clone()),V(nose,2.54,0)].map(xy);
  const {cx,cy,rx,ry}=thumbnailOval;
  if(targets.some(([x,y],i)=>Math.hypot((x-cx)/rx,(y-cy)/ry)+[.40,.23,.11][i]>=1))
    throw new Error("Rescue subjects outside the speed-line safe zone");
  if(j.handL.distanceTo(V(...pose.handL))>.001||j.handR.distanceTo(V(...pose.handR))>.001)
    throw new Error("Toddler hold exceeds arm reach");
  console.log("POSTER",JSON.stringify({targets,inside:targets.map(([x,y])=>Math.hypot((x-cx)/rx,(y-cy)/ry)),
    reach:[j.handL.distanceTo(V(...pose.handL)),j.handR.distanceTo(V(...pose.handR))],feet:[j.ankleL,j.ankleR].map(v=>hero.localToWorld(v.clone()).y)}));
  let dead=false;
  const ready=Promise.all([texturesReady(),setSky(scene,gl,staticFile("sky/qwantani_sunset_puresky_2k.hdr"),sun,
    {env:.62,bg:1.05,envCap:2,blur:0})]).then(([,sky])=>{
    if(dead){sky.env.dispose();sky.tex.dispose();return;}
    const {data,width,height}=sky.tex.image as unknown as {data:Float32Array;width:number;height:number};
    for(let y=0;y<height;y++){
      const elev=(.5-y/height)*PI;
      const color=V(3.6,.62,.084).lerp(V(.17,.057,.36),T.MathUtils.smoothstep(elev,.20,1.04));
      for(let x=0;x<width;x++){
        const k=4*(y*width+x),lit=T.MathUtils.clamp(Math.pow(data[k+1],.71),.23,1.25);
        const edge=.54*Math.sin(x*.023)+Math.sin(y*.29+x*.014)+.33*Math.sin(x*.06+y*.57);
        const shade=lit*(1-.43*T.MathUtils.smoothstep(edge,.79,1));
        data[k]=color.x*shade+.19*Math.exp(-48*(edge-.83)**2);
        data[k+1]=color.y*shade;data[k+2]=color.z*shade;
      }
    }
    sky.tex.needsUpdate=true;
    const errors=a.maps.flatMap(m=>checkGraphicMaps(m).errors);
    const gate=runRealismGate({scene,requireEnvironment:true});
    console.log("POSTER GATE",gl.domElement.width,gl.domElement.height,gate.lines.join(" / "));
    if(errors.length||!gate.pass)throw Error(errors.concat(gate.lines).join());
    look.update({camera:cam,heroWorldPos:focus,vignette:.18,bloomStrength:.30});
  });
  return {ready,render:()=>look.render(),dispose(){
    dead=true;ink.forEach(i=>i.dispose());fx.forEach(e=>e.dispose());
    people.forEach(p=>{p.removeFromParent();disposeCharacter(p);});
    stage.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();
      if(o instanceof T.Mesh||o instanceof T.Sprite){o.geometry.dispose();for(const m of [o.material].flat())m.dispose();}});
    stage.removeFromParent();scene.environment?.dispose();if(scene.background instanceof T.Texture)scene.background.dispose();look.dispose();
  }};
};

type Props={clean:boolean;plate:string;line1:string;line2:string};
export const TatlongSegundoThumbnail:React.FC<Props>=({clean,plate,line1,line2})=>
  <AbsoluteFill style={{background:"#352341"}}>
    {plate?<Img src={staticFile(plate)} style={{width:"100%",height:"100%"}}/>:
      <><FilmStage film={film} setReview={rescue}/><ThumbnailFocusPass/></>}
    {!clean&&<div style={{position:"absolute",top:446,left:0,width:1080,textAlign:"center",fontFamily:"Impact, sans-serif",
        transform:"rotate(-3deg)",filter:"drop-shadow(4px 8px 0 #140D0A) drop-shadow(0 0 21px #ff9b35ac)",
        WebkitTextStroke:"11px #140D0A",paintOrder:"stroke fill",lineHeight:1.04,whiteSpace:"nowrap"}}>
      <div style={{fontSize:Math.min(199,1580/line1.length),background:"linear-gradient(#ffe934 16%,#ffd60a 64%,#ff9c0a 95%)",backgroundClip:"text",color:"transparent"}}>{line1}</div>
      <div style={{marginTop:-8,fontSize:Math.min(127,1440/line2.length),color:"#fff"}}>{line2}</div>
    </div>}
  </AbsoluteFill>;
