import * as T from "three";
import {buildCharacter,type Style3} from "../../kit/character/build";
import {local,solvePose,type Pose3,type V3,type Face} from "../../kit/character/skeleton";
import {attachPingga,pinggaSockets} from "../../kit/grip";
import {hero,buggy,clock} from "./acting";
import {ramp,blinkAt,mix3} from "../../kit/character/motion";
import {contactShadow} from "../../kit/light";
import {type Art,group,PI,V,type P} from "./art";
import type {SiteLight} from "../../kit/character/paint";
import type {HairPreset} from "../../kit/character/hair";

function outfit(color:string,pants:string,preset:HairPreset,skin:string):Style3 {
  return {stripeA:color,stripeB:color,skin,skinShade:[.83,.66,.71],hat:null,
    bandana:"",dots:"",hair:{preset,color:"#281c23"},sleeves:{lengthFrac:.53,cuffColor:"#edca8d"},
    clothes:[{t:"plain",color},{t:"collar",color,trim:"#29303b"}],
    shorts:{color:pants,cuffColor:"#aca18c",lengthFrac:.78,trimToCuff:true}};
}
const vendor=outfit("#219292","#364260","short_textured","#ce834d");
vendor.mark={t:"stubble"};
vendor.clothes!.push({t:"pocket",ang:.72,s:.68,w:.17,h:.17,color:"#4aaaa0"});
// Same silhouette and wardrobe palette as the adjacent sprint and charge.
export const vaultHair="anime3d_french_crop";
export const ben:Style3={...vendor,collar:"polo_collar",tucked:false,trimColor:"#147273",
  surfaceFace:true,shorts:vendor.shorts && {...vendor.shorts,trimToCuff:true},
  clothes:vendor.clothes!.filter(layer=>layer.t!=="collar"),
  hair:{preset:vaultHair,color:"#261924"}};
export const vaultBen=ben;
export const child=outfit("#ffac24","#32699c","short_textured","#f4ad6e");
export const mother:Style3={...outfit("#d9596a","#787238","anime3d_female_bob","#da925c"),
  collar:"crew_neck",hair:{preset:"anime3d_female_bob",color:"#38222a"}};
export const friends=[outfit("#c34937","#b88c55","spiky_layered","#b96e49"),outfit("#9b83bb","#2d5982","side_part_neat","#e49958")];

export function actorPose(style:Style3,turn:number,face:Face,kind:"stand"|"walk"|"sit"|"hold"|"baby"|"panic",camera:T.Vector3,frame?:number){
    const moving=frame!==undefined,f=clock(frame??0),action=hero(frame??0);
    const seated=kind==="sit"||kind==="baby",walk=kind==="walk",baby=kind==="baby";
    const hips:V3=[0,seated?.9:kind==="hold"?.78:1.16,0];
    const here=(s:number,h:number,f:number)=>local(hips,turn,s,h,f);
    const foot=(s:number)=>({heading:turn,p:here(s*(kind==="hold"?.37:.17),.034-hips[1],baby?1.02:seated?.69:walk?.26*s:kind==="hold"?.42*s:0)});
    const hand=(s:number)=>kind==="hold"?(s>0?here(.54,.525,.69):here(.17,.39,.756)):kind==="panic"?here(s*.21,1.18,.52):
      baby?here(s*.46,.49,.88):seated?here(s*.41,.4,.57):here(s*.42,.05,.26);
    let pose:Pose3={hips,turn,face,footL:foot(-1),footR:foot(1),handR:hand(1),handL:hand(-1)};
    if(kind==="hold"){
      pose.elbowPoleL=local([0,0,0],turn,-.8,-.35,.52);
      pose.elbowPoleR=local([0,0,0],turn,.8,-.16,.56);
    }
    if(walk){
      const {handL,handR}=pinggaSockets(solvePose(pose,camera.clone().normalize()));
      pose.handR=handR;pose.handL=handL;
      pose.elbowPoleR=local([0,0,0],turn,.1,-1,.2);
      pose.elbowPoleL=local([0,0,0],turn,-.1,-1,.2);
    }
    if(moving){
      if(style===ben)pose=action.pose;
      else if(kind==="sit"){
        const laugh=f<500;
        const talk=style===friends[0]&&f>=259&&f<312;
        face.mouth=talk?"talk":laugh?"laugh":f<1594?"o":"line";
        if(talk)face.talk={w:.175,h:.068+.078*(.5-.5*Math.cos(f*.8)),teeth:.32};
        face.mouthOpen=laugh?.66+.31*Math.sin(f*.36):.7;
        face.eyes=laugh?"chevron":"O";
        pose.head={tilt:.095*Math.sin(f*.197),turn:turn+.13*Math.sin(f*.067)};
        pose.lean=[0,.09*Math.sin(f*.24)*(laugh?1:.1)];
        const point=ramp(f,20,55)*(1-ramp(f,1546,1605));
        pose.handR=mix3(pose.handR,here(.39,.99+.16*Math.sin(f*.18),.92),point);
        pose.handL=here(-.34,.46+.1*Math.sin(f*.23),.34);
      }else if(kind==="panic"){
        const gasp=ramp(f,658,703);
        pose.handL=mix3(here(-.34,.54,.97),here(-.125,1.23,.49),gasp);
        pose.handR=mix3(here(.42,.76,.93),here(.125,1.23,.49),gasp);
        pose.head={tilt:.05*Math.sin(f*.17),turn:turn+.11*Math.cos(f*.12)};
        face.mouthOpen=.73+.23*Math.sin(f*.19);
      }else if(baby){
        pose.head={tilt:.087*Math.sin(f*.115),turn:turn+.11*Math.sin(f*.075)};
        const wave=ramp(f,1726,1753)*(1-ramp(f,1829,1852));
        pose.handR=mix3(pose.handR,here(.53+.19*Math.sin(f*.27),1.35,.37),wave);
        face.mouth=f>1706?"smile":"o";
        face.blink=blinkAt(f,[625,1225,1386,1557,1723]);
      }
    }
    return {pose,hips,here,walk,baby};
}

// Follow the same projected up vector as the ink and face. A shortest-axis
// quaternion from upright to inverted is ambiguous at exactly 180 degrees.
export function flipHair(body:T.Group,cam:T.Vector3,f:number){
  const head=body.getObjectByName("sculpted_hair_"+vaultHair)!.parent!;
  const j=body.userData.joints as ReturnType<typeof solvePose>;
  const view=cam.clone().sub(j.head).normalize();
  const up=j.headAxis.clone().addScaledVector(view,-j.headAxis.dot(view)).normalize();
  const right=up.clone().cross(view);
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,view))
    .multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),-Math.atan2(view.x,view.z)));
  head.quaternion.slerp(q,ramp(f,1055,1062)*(1-ramp(f,1075,1082)));
}

export function bimpo(pose:Pose3,turn:number,hips:V3,f:number,tilt:number,moving:boolean,flipping:boolean){
  const here=(x:number,y:number,z:number)=>local(hips,turn,x,y,z);
  const c=Math.cos(tilt),s=Math.sin(tilt);
  const cloth:V3[]=[here(.29,.5,.29),here(.21,.97,.31),here(.21,1.055,-.08),
    here(0,1.06,-.24),here(-.22,1.055,-.08),here(-.24,.9,.28),here(-.29,.36,.31)];
  if(moving){
    const flying=ramp(f,964,1010)*(1-ramp(f,1369,1394));
    for(let i=0;i<cloth.length;i++){
      const [x,y,z]=cloth[i];
      const dy=(y-hips[1])*(1-flying*.64)+flying*(.63+.14*Math.sin(f*.34+i));
      const dz=(z-hips[2])-flying*Math.pow(Math.abs(i-3)/3,2)*1.23;
      cloth[i]=[pose.hips[0]+x,pose.hips[1]+dy*c-dz*s,pose.hips[2]+dy*s+dz*c];
      if(flipping){
        // Each end lags further than its root, curled behind the rotation.
        const u=Math.abs(i-3)/3,lag=1.28*u+.10*Math.sin(f*.47+i);
        const radius=.94+.33*u;
        cloth[i]=mix3(cloth[i],[x*1.5,pose.hips[1]+radius*Math.cos(tilt-lag),
          pose.hips[2]+radius*Math.sin(tilt-lag)],ramp(f,1053,1063)*(1-ramp(f,1075,1085)));
      }
    }
  }
  return cloth;
}

export function cast(scene:P,props:P,a:Art,cam:T.PerspectiveCamera,view:string,site:SiteLight,frame?:number){
  const {box,rod,cyl,curve,ring,chrome,paint,iron,wood,flare}=a;
  const people:T.Group[]=[],grounded:T.Group[]=[];
  const moving=frame!==undefined,f=clock(frame??0),action=hero(frame??0);
  const tilt=action.pitch;
  function actor(style:Style3,at:V3,scale:number,turn:number,face:Face,kind:"stand"|"walk"|"sit"|"hold"|"baby"|"panic"){
    const g=group(scene,...at);g.scale.setScalar(scale);
    const camera=cam.position.clone().sub(V(...at)).divideScalar(scale);
    const {pose,hips,here,walk,baby}=actorPose(style,turn,face,kind,camera,frame);
    const body=buildCharacter(pose,style,{cam:camera.toArray(),frame:f,light:[-.89,.42,-.24],site,
      shadowStrength:baby?0:.54,shadowLength:1.42});
    people.push(body);if(!baby)grounded.push(body);
    g.add(body);
    const j=body.userData.joints as ReturnType<typeof solvePose>;
    const parts=group(props,...at);parts.scale.setScalar(scale);
    if(style===ben) {
      const flipping=view==="vault";
      if(flipping)flipHair(body,camera,f);
      const towel=paint(flipping?"#fff9ec":"#ffebbc"),red=paint("#bc2823");
      const cloth=bimpo(pose,turn,hips,f,tilt,moving,flipping);
      curve(parts,towel,cloth,.081,true);
      for(const s of [-1,1]){
        const end=V(...cloth[s>0?0:6]);
        for(const d of [.018,.074]){
          const next=V(...cloth[s>0?1:5]).sub(end).normalize();
          const band=cyl(parts,red,end.x,end.y,end.z,.086,.026,.086,false);
          band.position.addScaledVector(next,d);band.quaternion.setFromUnitVectors(V(0,1,0),next);
        }
        if(flipping){
          const along=V(...cloth[s>0?1:5]).sub(end).normalize();
          const tip=cyl(parts,towel,end.x,end.y,end.z,.081,.035);
          tip.position.addScaledVector(along,-.012);
          tip.quaternion.setFromUnitVectors(V(0,1,0),along);
        }else cyl(parts,towel,end.x,end.y-.018,end.z,.09,.04);
      }
    }
    if(walk){
      const pole=group(parts),right=group(parts),left=group(parts);
      const grip=attachPingga(pole,[right,left],moving&&f>=886?hero(885).j:j);
      if(grip.gapD*scale>.015)throw Error("Yoke hand gap");
      if(moving) {
        const drop=ramp(f,886,931);
        pole.position.y+=(.055-pole.position.y)*drop;pole.position.z-=drop*.86;pole.rotation.z=.08*Math.sin(drop*3.14);
        for(const [i,b] of [right,left].entries()){
          b.rotation.x=.065*Math.sin(f*.10+i*.78)*(1-drop);
          b.rotation.z=(i?1:-1)*ramp(f,918,975)*.67;
          // Pivot about the lower rim once the pail lands. Keep the base on the pavement.
          const rest=1.858*Math.cos(b.rotation.z)+.332*Math.abs(Math.sin(b.rotation.z));
          b.position.y=Math.max(rest,b.position.y+(rest-b.position.y)*ramp(f,886,918));
          b.position.x+=(i?.33:-.33)*drop;
        }
      }
      rod(pole,wood,[-1.8,0,0],[1.8,0,0],.052,true);
      for(const s of [-1,1]){
        for(const x of [.4,1.17,1.69])rod(pole,"#8a562d",[s*x,0,0],[s*(x+.048),0,0],.061);
        const b=s>0?right:left;
        const slack=moving?ramp(f,918,944):0;
        const metal=a.pail;
        for(const side of [-1,1]){
          rod(b,iron,[s*.16*slack,.044-.72*slack,-.19*slack],[side*.354,-.94,0],.019);
          ring(b,chrome,side*.351,-.97,0,.056,.014);
        }
        cyl(b,metal,0,-1.39,0,.331,.935,.36);
        for(const [y,r] of [[-.94,.369],[-1.01,.361],[-1.17,.36],[-1.69,.344],[-1.83,.343]])
          ring(b,chrome,0,y,0,r,.018,PI/2);
        const lid=group(b);
        cyl(lid,chrome,0,-.905,0,.379,.077,.294);
        curve(lid,iron,[[-.09,-.882,0],[-.06,-.80,0],[.07,-.80,0],[.1,-.882,0]],.023);
        if(moving){
          const q=ramp(f,918,1001);
          lid.position.y=2.12*q*(1-q)+.42*q;
          lid.position.x=-s*q*.72;lid.rotation.z=-s*q*1.24;
        }
        if(s===1){
          for(let k=0;k<9;k++)cyl(b,"#f7eac9",.23,-.85+.029*k,.051,.072,.086,.089,false);
          rod(b,chrome,[-.21,-.94,.08],[-.36,-.42,.08],.023);
          const bowl=a.mesh(b,new T.SphereGeometry(.102,20,12),chrome,-.374,-.38,.08);
          bowl.scale.z=.34;
        }
        for(let i=0;i<5;i++)flare(b,.12*Math.sin(i*1.9),-.80+i*.129,.13,"#ffe6c3",.24+i*.055,.4,.17-i*.02);
        contactShadow(parts, b.position.x,0,b.position.z,.63,.62,.55);
      }
    }
    return j.handL.clone().lerp(j.handR,.5).multiplyScalar(scale).add(V(...at));
  }

  if(moving){
    if(f<500 || (f>=751&&f<801) || (f>=834&&f<1138) || f>=1255&&!(f>=1544&&f<1622)){
      if(!["mockery","tease","echo","sun","sparks"].includes(view))
        actor(ben,action.at,.5,action.pose.turn,action.pose.face,f<1003?"walk":"stand");
    }
    if(f<500||view==="map"||view==="silence"||view==="quiet"){
      for(const side of [-1,1]){
        actor(friends[side>0?0:1],[side*4.14,.11,side>0?-6.83:-8.52],.5,-side*1.39,
          {eyes:"chevron",mouth:"laugh"},"sit");
      }
    }
    if(f>=556&&f<834)actor(mother,[1.78,0,-4.72],.48,-.38,{eyes:"O",mouth:"o",brows:{ang:-.27,height:.12}},"panic");
    if(f>=556&&f<1406){
      const cart=group(props,0,0,buggy(f));
      stroller(cart,a,buggy(f));
      if(!action.caught)actor(child,[.015,.225,.107+buggy(f)],.203,2.87,{eyes:"big",mouth:"o"},"baby");
    }
    if(action.caught&&view!=="silence"&&view!=="quiet"&&view!=="sparks"){
      const grip=V(...action.grip);
      const t=ramp(f,1313,1342);
      const angle=tilt*t;
      const pivot=group(scene,...grip.toArray());
      const target=grip.clone().add(V(0,-.276,0).applyAxisAngle(V(1,0,0),angle));
      const origin=target.lerp(grip.clone().add(V(0,-.173,-.024)),ramp(f,1395,1396));

      const before=scene.children.length;
      actor(child,origin.toArray(),.203,2.87-2.28*t,{eyes:"big",mouth:"o"},"baby");
      const body=scene.children[before];
      pivot.add(body);body.position.sub(grip);
      // Rotate about the hold point, keeping the child's hips in the cradle.
      body.position.applyAxisAngle(V(1,0,0),-angle);
      pivot.rotation.x=angle;
    }
    return {people,grounded};
  }
  if(view==="A"||view==="C"||view==="G"){
    if(view!=="G")actor(ben,[-.37,0,-7.22],.5,.05,{eyes:"arc",mouth:"smile"},"walk");
    for(const s of [-1,1])actor(friends[s>0?0:1],[s*4.14,.11,s>0?-6.83:-8.52],.5,-s*1.39,
      {eyes:"chevron",mouth:"laugh"},"sit");
  }
  if(view==="C")actor(mother,[1.78,0,-4.72],.48,-.38,{eyes:"O",mouth:"o",brows:{ang:-.27,height:.12}},"panic");
  if(view==="E"){
    const hold=actor(ben,[-.22,0,3.19],.5,.59,{eyes:"arc",mouth:"smile"},"hold");
    actor(child,[hold.x,hold.y-.173,hold.z-.024],.192,.59,{eyes:"big",mouth:"smile"},"baby");
  }
  if(["B","C","D","F","I"].includes(view)){
    stroller(props,a);
    actor(child,[.015,.225,.107],.203,2.87,{eyes:"big",mouth:"o"},"baby");
  }
  return {people,grounded};
}

function stroller(p:P,a:Art,travel=0){
  const {box,rod,cyl,curve,ring,iron,frameMetal:chrome,paint,mesh}=a;
  const g=group(p,0,0,.168);
  const red=paint("#bc2750"), gold=paint("#ffb22e"),navy=paint("#195c91");
  for(const s of [-1,1]){
    for(const z of [-.306,.33]){
      const front=z>0;
      const wheel=group(g,s*.244,front?.047:.104,z,front?-.19:0);
      const r=front?.048:.085;
      wheel.position.y+=front?.015*ramp(-travel,0,.045):0;
      wheel.rotateX(travel/(front?.062:.106));
      ring(wheel,iron,0,0,0,r,front?.014:.021,0,PI/2);
      cyl(wheel,chrome,0,0,0,r*.86,.024).rotation.z=PI/2;
      cyl(wheel,navy,0,0,0,r*.67,.03).rotation.z=PI/2;
      cyl(wheel,gold,0,0,0,r*.36,.049).rotation.z=PI/2;
      rod(g,iron,[s*.244,wheel.position.y,z],[s*.244,wheel.position.y+.088,z],.016);
    }
    rod(g,chrome,[s*.258,.103,-.304],[s*.258,.596,.157],.016,true);
    rod(g,chrome,[s*.258,.117,.33],[s*.258,.498,-.126],.016,true);
    rod(g,iron,[s*.201,.44,.172],[s*.23,.984,.397],.023);
    rod(g,chrome,[s*.258,.596,.157],[s*.221,.714,.242],.014);
    rod(g,chrome,[s*.221,.714,.242],[s*.221,.714,-.026],.012);
    rod(g,chrome,[s*.258,.498,-.126],[s*.195,.498,-.126],.016);
    cyl(g,iron,s*.266,.408,.004,.047,.044).rotation.z=PI/2;
    cyl(g,gold,s*.29,.408,.004,.027,.013).rotation.z=PI/2;
    box(g,red,s*.201,.464,.026,.054,.145,.34,.024);
  }
  rod(g,iron,[-.236,.983,.397],[.236,.983,.397],.032);
  box(g,navy,0,.17,.024,.425,.114,.292,.048);
  box(g,red,0,.375,.065,.424,.078,.323,.03);
  box(g,red,0,.554,.191,.415,.398,.071,.033).rotation.x=.19;
  box(g,navy,0,.203,-.242,.335,.045,.113);
  curve(g,iron,[[-.212,.49,-.071],[-.17,.51,-.183],[.17,.51,-.183],[.212,.49,-.071]],.022);
  // Rounded canvas hood with alternating piping along the ribs.
  const cloth=new T.CylinderGeometry(.224,.224,.27,32,1,true,-PI*.51,PI*1.02);
  red.side=T.DoubleSide;
  mesh(g,cloth,red,0,.714,.108).rotation.x=-PI/2;
  for(const z of [-.026,.103,.242]){
    const arc=new T.TorusGeometry(.225,.009,8,32,PI);
    mesh(g,arc,gold,0,.714,z,false);
  }
  contactShadow(g,0,.004,0,.52,.57,.92);
}
