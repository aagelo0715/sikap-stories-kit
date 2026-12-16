import React, {useLayoutEffect, useRef} from "react";
import * as T from "three";
import {ShaderPass} from "three/examples/jsm/postprocessing/ShaderPass.js";
import {ramp,clamp,mix} from "../kit/character/motion";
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

// Independent 540p acting review. Use --sequence --scale=0.5 --gl=angle --concurrency=1.
const V=T.Vector3, pi=Math.PI;
const frames=[0,15,24,38,68,81,95,126,135,151,171,188,201,214,228,239];
const starts=[0,60,111,171,240];
const shot=(f:number)=>starts.findIndex(x=>x>f)-1;
const bell=(t:number,center:number,width:number)=>Math.exp(-(((t-center)/width)**2));

// Integrate sunlight only in the air between the lens and the nearest solid.
// Trace each sample back to the classroom windows, including the wooden slats.
function windowLight(look:ReturnType<typeof createTelltaleLook>,cam:T.PerspectiveCamera){
  for(const rt of [look.composer.renderTarget1,look.composer.renderTarget2]){
    rt.depthTexture=new T.DepthTexture(rt.width,rt.height);
  }
  const pass=new ShaderPass({
    uniforms:{tDiffuse:{value:null},zMap:{value:null},world:{value:new T.Matrix4()},invProj:{value:new T.Matrix4()}},
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;
      uniform sampler2D tDiffuse,zMap;
      uniform mat4 world,invProj;
      void main(){
        vec4 pixel=texture2D(tDiffuse,vUv);
        vec4 eye=invProj*vec4(vUv*2.-1.,texture2D(zMap,vUv).x*2.-1.,1.);
        vec3 ray=mat3(world)*(eye.xyz/eye.w);
        float dist=min(length(ray),5.);
        vec3 stepV=normalize(ray)*dist/28.;
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        vec3 p=world[3].xyz+stepV*jitter;
        float light=0.;
        for(int i=0;i<28;i++){
          vec2 w=p.xy+vec2(.48,0.)+vec2(-.525,.65)*(p.z+1.96);
          float sun=smoothstep(-2.59,-2.38,w.x)*(1.-smoothstep(-.20,-.02,w.x))
             *smoothstep(.83,1.,w.y)*(1.-smoothstep(2.76,2.94,w.y));
          float slat=smoothstep(.01,.069,abs(mod(w.y-.9+.14,.28)-.14));
          float stile=smoothstep(.02,.075,abs(mod(w.x+.71+.325,.65)-.325));
          light+=sun*slat*stile;
          p+=stepV;
        }
        float scatter=light*dist/28.*mix(.062,.48,smoothstep(1.85,3.82,dist));
        vec3 col=pixel.rgb*exp(-.13*scatter)+vec3(.265,.132,.032)*scatter;
        gl_FragColor=vec4(col,pixel.a);
      }`
  });
  look.composer.insertPass(pass,1);
  return {bind(){
    pass.uniforms.zMap.value=look.composer.readBuffer.depthTexture;
    pass.uniforms.world.value.copy(cam.matrixWorld);
    pass.uniforms.invProj.value.copy(cam.projectionMatrixInverse);
  },dispose:()=>pass.dispose()};
}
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

function stage(canvas:HTMLCanvasElement,styled=false){
  const gl=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});
  gl.setSize(540,960,false);
  const gpu=inspectWebGlAdapter(gl);
  console.log("Target upgrade GPU",gpu.unmaskedRenderer);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,9/16,.035,45);
  texBase(staticFile("tex/"));
  const look=createTelltaleLook(gl,scene,cam,new V(0,1,0),2);
  look.key.position.set(-4,3.3,2);look.key.intensity=3.2;
  look.key.color.set("#ffbd74");
  look.rim.position.set(-2.1,3.6,-4);look.rim.intensity=3.45;
  look.rim.color.set("#ffcb71");
  const shafts=windowLight(look,cam);
  Object.assign(look.key.shadow.camera,{left:-3,right:3,top:3,bottom:-3});
  look.key.shadow.camera.updateProjectionMatrix();
  const materials=createRoomMaterials({usePolyHavenPbr:true});
  const wood=graphicMaterial("wood",[3,2]),plaster=graphicMaterial("plaster",[2,1]);
  plaster.color.set("#f1c987");
  const flat=(color:string)=>new T.MeshStandardMaterial({color,roughness:.8});
  const teal=flat("#827548"),trim=flat("#713926"),yellow=flat("#ec9c32"),paper=flat("#ffedbf");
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
  const back=new T.Group();room.add(back);back.position.x=.48;
  box(back,wood,.42,1.75,-2,2.72,1.35,.09);
  box(back,flat("#244736"),.42,1.75,-1.945,2.61,1.23,.03);
  box(back,materials.accentWood,.42,1.09,-1.9,2.84,.06,.18);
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
  notes.position.set(.42,1.75,-1.925);back.add(notes);
  // Sunlit slats and warm painted window casings.
  const glass=new T.MeshBasicMaterial({color:new T.Color(3.45,2.36,1.26)});
  for(const x of [-2.97,-1.67,2.51]){
    box(back,glass,x,1.88,-2.05,1.22,1.96,.1);
    for(const dx of [-.61,0,.61])box(back,wood,x+dx,1.88,-1.97,.056,2.04,.09);
    for(let i=0;i<8;i++)box(back,materials.accentWood,x,.90+i*.28,-1.96,1.29,.028,.08).rotation.x=-.36;
  }
  for(let j=0;j<2;j++)for(let i=-5;i<=5;i++){
    const x=i*.47+.17*j, y=2.48+.31*j+x*x*.085;
    const flag=new T.Shape();flag.moveTo(-.21,0);flag.lineTo(.21,0);flag.lineTo(0,-.29);flag.closePath();
    const o=new T.Mesh(new T.ShapeGeometry(flag),new T.MeshStandardMaterial({color:["#da4632","#ffb12f","#34a890","#fbe5aa"][(i+5+j)%4],side:T.DoubleSide}));
    o.position.set(x,y,-1.72+j*.68);o.rotation.z=x*.17;room.add(o);
  }
  // Cork display beside the chalk drawings. Each pin and paper has its own depth.
  const pin=flat("#a93122"), ink=flat("#517f72"), orange=flat("#c85d26");
  box(back,materials.accentWood,-.37,1.768,-1.89,1.05,1.165,.04);
  box(back,flat("#c68344"),-.37,1.77,-1.86,.984,1.095,.021);
  for(let i=0;i<9;i++){
    const note=new T.Group();back.add(note);
    note.position.set(-.68+i%3*.31,2.12-Math.floor(i/3)*.336,-1.844);
    note.rotation.z=.134*Math.sin(i*47);
    box(note,i%4===1?yellow:paper,0,0,0,.239,.278,.006);
    box(note,i%2?ink:orange,0,.074,.006,.188,.031,.003);
    if(i===0||i===5||i===7){
      box(note,ink,0,-.048,.006,.104,.084,.003);
      box(note,orange,0,-.065,.008,.027,.052,.002);
      for(const side of [-1,1])box(note,pin,.037*side,.009,.008,.101,.012,.002).rotation.z=-side*.55;
    }else for(let j=0;j<4;j++)box(note,ink,-.009,.024-j*.031,.005,.16+.021*Math.sin(i*j),.007,.002);
    box(note,pin,0,.123,.01,.022,.019,.012);
  }
  for(let i=0;i<4;i++){
    const x=-.62+i*.61;
    box(back,trim,x,2.72,-2.095,.45,.32,.07);
    box(back,paper,x,2.72,-2.05,.397,.269,.027);
    box(back,i%2?ink:orange,x,2.72,-2.027,.26,.06,.02);
  }
  for(let i=0;i<8;i++){
    const x=-.93+i*.32;
    box(back,i%3===0?yellow:paper,x,1.134,-1.862,.115,.024,.022).rotation.y=.35*Math.sin(5*i);
  }
  // Wainscot boards, classroom chairs and stacked textbooks.
  for(let j=-10;j<=10;j++)box(room,trim,j*.245,.4,-2.058,.014,.8,.015);
  for(const x of [-1.04,.96]){
    for(const z of [-1.12,.37]){
      box(room,wood,x,.69,z,.85,.066,.55);
      box(room,materials.accentWood,x,.585,z,.79,.15,.45);
      for(const dx of [-.34,.34])for(const dz of [-.18,.18])box(room,trim,x+dx,.27,z+dz,.06,.54,.06);
      if(z<0){
        for(const dx of [-.30,.30])box(room,trim,x+dx,.54,z-.4,.042,1.08,.046);
        box(room,materials.accentWood,x,.965,z-.4,.69,.192,.056);
        box(room,wood,x,.403,z-.25,.7,.075,.43);
        for(let j=0;j<4;j++){
          const book=new T.Group();room.add(book);book.position.set(x+(x>0?-.245:.245),.729+j*.057,z-.07);
          book.rotation.y=Math.sin(j*8+x)*.18;
          box(book,[pin,ink,orange,teal][j],0,.026,0,.294,.055,.225);
          box(book,paper,0,.026,.006,.28,.037,.226);
        }
      }
      const kit=buildForegroundClutter(materials,{seed:x<0?35:12});
      kit.position.set(x,.724,z);kit.scale.setScalar(.49);room.add(kit);
    }
  }
  const dust=createFloatingDustMotes(scene,{center:[0,1.55,-.8],spread:[3,2,1.5],count:130});
  const ready=Promise.all([texturesReady(),setSky(scene,gl,staticFile("sky/qwantani_sunset_puresky_2k.hdr"),look.key.position,
    {env:.52,bg:1,blur:.35,envCap:2})]);
  const cast:T.Group[]=[];
  const spill=new T.Group();scene.add(spill);
  box(spill,wood,0,.68,0,1.68,.08,.92);
  box(spill,materials.accentWood,0,.566,0,1.62,.17,.86);
  const clutter=buildForegroundClutter(materials,{seed:77});
  clutter.position.set(.063,.72,.145);spill.add(clutter);
  const cup=new T.Group();spill.add(cup);
  const steel=new T.MeshStandardMaterial({color:"#c4dbdf",roughness:.22,metalness:.78,side:T.DoubleSide});
  const profile=[[0,-.17],[.133,-.17],[.148,.152],[.157,.16],[.154,.17],[.146,.17],[.138,.15],[.126,-.16],[0,-.16]];
  const pail=new T.Mesh(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),48),steel);
  pail.castShadow=true;cup.add(pail);
  for(const dy of [-.136,.092,.16]){
    const ring=new T.Mesh(new T.TorusGeometry(.148+dy*.043,.008,8,48),steel);ring.rotation.x=pi/2;ring.position.y=dy;cup.add(ring);
  }

const milk=new T.MeshPhysicalMaterial({color:"#fff6de",roughness:.08,clearcoat:.85,clearcoatRoughness:.12,side:T.DoubleSide});
  const syrup=milk.clone();syrup.color.set("#973005");
  const surface=new T.Mesh(new T.CircleGeometry(.137,40),milk);
  surface.rotation.x=-pi/2;cup.add(surface);
  const shade=new T.Group();spill.add(shade);
  contactShadow(shade,0,.722,-.055,.24,.15);
  const bursts=(["taho","arnibal"] as const).map((kind,i)=>{
    const fx=createActionFx({kind,origin:new V(0,0,0),frame:0,seed:91+i*51,count:i?37:67,
      soften:true,ground:-.416});
    fx.mesh.position.set(-.039+.017*i,1.033,-.034);
    fx.mesh.scale.set(.67,.743,.48);
    fx.mesh.rotation.z=.073;
    spill.add(fx.mesh);return fx;
  });
  const strands=Array.from({length:11},(_,i)=>{
    const mesh=new T.Mesh(new T.BufferGeometry(),i%3?milk:syrup);spill.add(mesh);return mesh;
  });
  const wet=Array.from({length:30},(_,i)=>{
    const mesh=new T.Mesh(new T.SphereGeometry(1,24,12),i%4?milk:syrup);
    mesh.receiveShadow=true;spill.add(mesh);return mesh;
  });
  // Resting height follows the lower of the rolled rim and base ring.
  const spillKeys=Array.from({length:69},(_,t)=>{
    const impact=39, dt=Math.max(t-impact,0);
    const tilt=1.497*(.53*ramp(t,-2,20)+.47*ramp(t,18,impact))-.171*Math.exp(-dt*.137)*Math.abs(Math.sin(dt*.407));
    const c=Math.cos(tilt),s=Math.sin(tilt);
    const x=-.14-.134*c+.17*s-.10*ramp(t,0,23)+.025*ramp(t,34,58);
    const y=.721+Math.max(.17*c+.134*s,.159*s-.158*c);
    const sim=(t-12)*.324+Math.pow(Math.max(0,t-32),2)*.011;
    return {x,y,tilt,sim,c,s};
  });
  function pour(t:number){
    const {x,y,tilt,sim,c,s}=spillKeys[t];
    cup.rotation.z=-tilt;cup.position.set(x,y,-.055);shade.position.x=x;
    surface.position.y=.117+.029*ramp(t,0,12)-.289*ramp(t,14,36);
    surface.visible=t<36;
    bursts.forEach(b=>b.update(sim,cam));
    strands.forEach((mesh,i)=>{
      const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a),q=sim-(i%3)*.45;
      mesh.visible=q>-.8&&q<18;
      if(!mesh.visible)return;
      const lift=ramp(q,-.8,5.5)*(1-ramp(q,6.3,15)),flow=ramp(q,-.8,14);
      const start=new V(x+.15*s+.073*dx*c,y+.15*c-.073*dx*s,-.055+.076*dz);
      const end=new V(start.x+.046*lift+flow*(.23+.145*dx),.735,-.055+(.078+.121*flow)*dz);
      end.y=mix(start.y,.733,ramp(q,6,14))+(.288+.072*dz+.046*dx)*lift;
      const middle=start.clone().lerp(end,.56);middle.y+=.063*lift+.04*flow;
      middle.x-=.054*lift;
      const curve=new T.CatmullRomCurve3([start,middle,end]);
      const ribbon=new T.TubeGeometry(curve,18,.022,8,false),pos=ribbon.attributes.position;
      for(let k=0;k<pos.count;k++){
        const u=Math.floor(k/9)/18,p=curve.getPointAt(u);
        const v=new V().fromBufferAttribute(pos,k).sub(p);
        v.multiplyScalar((1.41+.21*Math.cos(u*9+i))*(1-.94*u*u)*ramp(q,-.8,1.8)*(1-ramp(q,11,18)));
        v.z*=.75;v.add(p);pos.setXYZ(k,v.x,v.y,v.z);
      }
      ribbon.computeVertexNormals();mesh.geometry.dispose();mesh.geometry=ribbon;
    });
    wet.forEach((mesh,i)=>{
      const a=i*2.41,main=i<10,r=main?.12:.224+.11*Math.sin(i*7)**2;
      const drop=main?ramp(sim,9+i*.41,20+i*.4):ramp(sim,15+i%12,19+i%12);
      mesh.visible=drop>.001;
      mesh.position.set(.208+r*drop*Math.cos(a),.72+.00018*i,-.032+.78*r*drop*Math.sin(a));
      const size=main?.136:.012+.027*(Math.cos(i*4)**2);
      mesh.scale.set(size*drop,(main?.013:.008)*drop,.81*size*drop);
    });
  }
  function draw(frame:number) {
    for(const actor of cast){actor.removeFromParent();disposeCharacter(actor);}
    cast.length=0;
    const i=shot(frame),t=frame-starts[i],duration=starts[i+1]-starts[i];
    const beat=(a:number,b:number)=>ramp(t,a,b);
    const bump=(a:number,b:number)=>bell(t,a,b);
    const pan=i===2;
    const move=evaluateCameraDirection({spec:{
      preset:pan?"whip_pan":"punch_in",fromPos:pan?[0,1.28,1.88]:[.025,1.345,2.09],
      fromTarget:pan?[-.349,1.165,0]:[.01,1.14,0],toTarget:pan?[.422,1.21,-.19]:[.007,1.248,0],
      fov:pan?49:54,fovEnd:pan?45:39,moveStart:pan?20:18,moveFrames:pan?9:5,
      drift:0,avoidCollisions:false,captionSafe:false},localFrame:t,durationFrames:duration,
      subjects:new Map(),anchors:new InteractionAnchorRegistry()});
    const arc=clamp((t-11)/18),jumpH=.194*4*arc*(1-arc);
    const hit=bump(32,3),spring=bump(38,4);
    const cameraViews:[V3,V3,number,number][]=[
      [move.pos,move.target,move.fov-.88*beat(23,58),-.038-.018*beat(15,28)],
      [[-.13,.265,1.81],[0,.884+.098*beat(7,20)*(1-beat(20,33))-(styled?.002:.031)*hit,0],55+.85*hit,.036+.045*bump(22,9)],
      [move.pos,move.target,move.fov-1.25*beat(28,59),.043-.073*beat(20,29)],
      [[-.018,1.47,1.82-.069*beat(7,54)],[0,1.088+.044*bump(35,13)-.096*beat(43,68),.025],46.5,-.052-.061*beat(4,23)+.05*beat(39,65)],
    ];
    const [eye,target,fov,roll]=cameraViews[i];
    cam.position.set(...eye);cam.lookAt(...target);
    cam.rotateZ(roll+((i===0||pan)?T.MathUtils.degToRad(move.roll):0));
    cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
    const actor=(pose:Pose3,style:Style3,x:number,y:number,z:number)=>{
      const offset=new V(x,y,z);
      if(styled){
        const preset=style===friend?"anime3d_sikap_side_bob":
          i===2?"anime3d_sikap_fan":i===3?"anime3d_sikap_tuft_fringe":"anime3d_sikap_crest";
        style={...style,hair:{preset,color:style===friend?"#301e26":"#37201c"},
          headprop:i===0&&style===hero?{preset:"headband_cloth",color:"#35232a",trim:"#ffc679",tailSide:"left"}:style.headprop};
      }
      const body=buildCharacter(pose,style,{frame,cam:cam.position.clone().sub(offset).multiplyScalar(2).toArray(),
        light:[-.75,.57,.43],site:look.site(),shadowLength:1.2});
      body.position.copy(offset);body.scale.setScalar(.5);scene.add(body);cast.push(body);
    };
    const idle=(turn:number,dy=0)=>{
      const p=stance(turn);p.hips[1]+=dy+.012*Math.sin(t*.169);
      p.handR[1]+=.04*Math.sin(t*.13);p.handL[1]+=.034*Math.sin(.14*t+1);
      return p;
    };
    if(i===0){
      const gasp=handToMouthGasp(idle(.12+.15*beat(8,22),-.105*bump(14,4)+.074*bump(22,4)),.001+.999*beat(14,26));
      gasp.head={...gasp.head,tilt:-.09+.124*beat(11,23)-.057*beat(29,49),turn:.15-.25*beat(6,16)+.12*beat(33,52)};
      if(t<16)gasp.face={eyes:"moon",lid:.62,mouth:t<10?"smile":"line"};
      else gasp.face={eyes:"O",mouth:"o",mouthScale:.78+.55*bump(23,6),brows:{height:.08+.053*bump(22,7),ang:-.18}};
      gasp.face.blink=bump(15,1.58)+bump(45,1.36);
      gasp.idSway=[.091*Math.sin((t-16)*.32)*bump(21,12),.077*bump(20,6)];
      const think=thinkingChin(idle(-.29,.041*bump(34,6)),.06+.94*beat(21,37),"L");
      think.head={...think.head,turn:.08-.17*beat(14,29),tilt:.04+.15*beat(30,46)};
      think.face.blink=bump(9,1.4)+bump(28,1.9);
      actor(gasp,hero,-.102,-.055,0);actor(think,friend,.287,.147,-.63);
    }else if(i===1){
      const tuck=beat(11,19)*(1-beat(22,29));
      const jump=shockedDoubleHands(idle(-.08,-.24*bump(7,3)-.215*hit+.048*spring),.07+.93*beat(6,17)-.465*beat(32,46));
      jump.footR.p=[-.25-.24*tuck,.034+.396*tuck,.07+.6*tuck];jump.footL.p=[.25+.18*tuck,.034+.216*tuck,-.08+.35*tuck];
      jump.kneePoleR=[-.7,.15,1];jump.kneePoleL=[.7,.05,1];
      jump.head={tilt:.096*bump(16,6)-.065*hit,hatY:.052*bump(25,5),hatTilt:.078*bump(28,5)};
      jump.idSway=[.128*Math.sin((t-11)*.25)*bump(25,13),.28*bump(26,7)];
      jump.face={eyes:"O",mouth:t>33?"wavy":"o",blink:bump(7,2)+bump(32,2),brows:{ang:-.2,height:.074+.05*tuck}};
      actor(jump,{...hero,headprop:{preset:"baseball_cap_backward",color:"#cf4536"}},0,jumpH,0);
    }else if(pan){
      const point=pointAccuse(idle(.3+.17*beat(3,17),-.084*bump(7,4)+.052*bump(16,4)),[1.94,1.4,.84],.075+.925*beat(5,16)-.73*beat(35,52),"L");
      point.head={turn:.22*beat(2,10),tilt:-.115*bump(15,6)};
      point.face.blink=bump(6,1.7);if(t>11&&t<20)point.face.mouth="talk";
      const shock=shockedDoubleHands(idle(-.31,-.097*bump(29,3)+.105*bump(36,5)),.06+.94*beat(27,40)-.15*beat(46,59));
      shock.head={turn:-.19+.28*beat(38,57),tilt:.09-.167*beat(27,37)+.157*beat(42,55)};
      shock.face.blink=bump(29,1.8)+bump(53,1.45);
      if(t>=31)shock.face.mouth="o";
      actor(point,hero,-.49,0,.03);actor(shock,friend,.421,.01,-.18);
    }else{
      const recoil=shockedDoubleHands(idle(-.17,-.075*bump(7,5)+.106*bump(20,7)),.19+.81*beat(9,25)-.25*beat(47,67));
      recoil.head={turn:-.14+.21*beat(26,59),tilt:.12-.19*beat(10,24)+.187*beat(39,62)};
      recoil.face.blink=bump(12,1.8)+bump(51,2);if(t>51)recoil.face.mouth="wavy";
      actor(recoil,hero,.255,.083,-.62);
    }
    spill.visible=i===3;
    if(spill.visible)pour(t);
    dust.update(frame);
    look.update({camera:cam,heroWorldPos:new V(...target),bloomStrength:.146,aperture:i===3?.0025:.002,
      vignette:.325,warmLift:.039,whipBlurVec:move.whipBlurVec,whipBlurStrength:(i===0||pan)?move.whipBlurStrength:0});
    shafts.bind();look.render();
  }
  return {ready,draw,dispose(){
    cast.forEach(disposeCharacter);bursts.forEach(b=>b.dispose());shafts.dispose();look.dispose();
    room.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});gl.dispose();
  }};
}
const Review=({sample=false,styled=false}:{sample?:boolean;styled?:boolean})=>{
  const raw=useCurrentFrame(),index=sample?frames[raw]:raw, ref=useRef<HTMLCanvasElement>(null),rig=useRef<ReturnType<typeof stage>|null>(null);
  useLayoutEffect(()=>{const s=stage(ref.current!,styled);rig.current=s;return ()=>s.dispose();},[]);
  useLayoutEffect(()=>{
    const handle=delayRender("Loading the classroom and character studies");
    const current=rig.current!;
    let active=true;
    current.ready.then(()=>{if(active)current.draw(index);continueRender(handle);}).catch(cancelRender);
    return ()=>{active=false;};
  },[index]);
  return <AbsoluteFill>
    <canvas ref={ref} style={{width:1080,height:1920}}/>
    {index<111 && <VfxOverlay2D frame={index} cues={[
      {id:"alarm",enabled:true,fromFrame:21,toFrame:46,type:"sweat_drop",anchor:{x:.113,y:.322,scale:.81}},
      {id:"leap",enabled:true,fromFrame:71,toFrame:90,type:"shock_spikes",anchor:{x:.51,y:.265,scale:1.06}}
    ]}/>}
  </AbsoluteFill>;
};
const HairMotion=()=> <Review styled/>;
const Sample=()=> <Review sample/>;
registerRoot(()=><>
  <Composition id="TargetMotion" component={Review} durationInFrames={240} fps={30} width={1080} height={1920}/>
  <Composition id="HairMotion" component={HairMotion} durationInFrames={240} fps={30} width={1080} height={1920}/>
  <Composition id="SampleMotion" component={Sample} durationInFrames={frames.length} fps={30} width={1080} height={1920}/>
</>);
