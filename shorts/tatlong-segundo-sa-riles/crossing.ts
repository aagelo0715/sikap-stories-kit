import * as T from "three";
import {type Art, type P, group,PI} from "./art";
import {beveledBox} from "../../kit/materials";
import {contactShadow} from "../../kit/light";

export function railway(p:P,a:Art) {
  const {rnd,box,paint,iron,concrete,surface}=a;
  const ground=surface("concrete","#8b858a",15,15);
  box(p,ground,0,-.37,0,92,.26,90,.005,false);
  const panel=surface("concrete","#f2e5cb",.6,.8);
  panel.color.multiplyScalar(2.0);
  const asphalt=surface("asphalt","#b9b5b6",3,8);
  const sleepers=surface("wood","#6e4639",.22,1.5);
  const web=surface("steel","#be784f",48,.26);
  const top=a.railHead;
  const ballast=surface("concrete","#5d5151",40,2);
  box(p,ballast,0,-.24,0,90,.14,3.55,.02,false);
  for(const side of [-1,1]){
    box(p,asphalt,0,-.124,side*11.81,7.24,.24,20,.01,false);
    box(p,panel,0,-.128,side*1.234,7.24,.248,1.174);
    for(const lane of [-1,1]){
      box(p,concrete,lane*5.52,-.077,side*11.81,3.8,.36,20,.025,false);
      for(let i=0;i<14;i++)box(p,concrete,lane*3.64,.032,side*(2.52+i*1.43),.19,.17,1.41,.018,false);
      box(p,"#d8b888",lane*3.25,.003,side*11.3,.08,.008,18,.001,false);
    }
    box(p,"#f1d49a",0,.003,side*4.6,6.54,.007,.17,.002,false);
    for(let i=0;i<6;i++)box(p,"#ffba47",0,.003,side*(6.1+2.8*i),.095,.008,1.34,.002,false);
    // I-section, polished head and exposed running groove.
    const z=side*.566;
    box(p,web,0,-.138,z,88,.022,.132,.004);
    box(p,web,0,-.085,z,88,.093,.028,.004);
    box(p,top,0,-.021,z,88,.042,.065,.008);
    box(p,iron,0,-.07,z-side*.068,7.26,.016,.07,.003,false);
    for(const dx of [-1,1]){
      box(p,iron,dx*3.68,-.115,z, .072,.034,.32);
    }
  }
  for(let i=-3;i<=3;i++)box(p,panel,i*1.035,-.061,0,1.027,.114,.937,.009);
  const ties=new T.InstancedMesh(beveledBox(.22,.14,2.1,.014,1),sleepers,136);
  const plates=new T.InstancedMesh(beveledBox(.17,.018,.24,.004,1),iron,272);
  const pebbles=new T.InstancedMesh(new T.DodecahedronGeometry(1),paint("#ada29e"),19000);
  const o=new T.Object3D();
  let n=0;
  for(let i=0;i<136;i++){
    const x=(3.9+Math.floor(i/2)*.6)*(i%2?1:-1);
    ties.setMatrixAt(i,new T.Matrix4().makeTranslation(x,-.226,0));
    for(const j of [0,1])plates.setMatrixAt(2*i+j,new T.Matrix4().makeTranslation(x,-.155,j?-.566:.566));
  }
  for(let i=0;i<19000;i++){
    const x=(3.62+rnd()**1.48*19)*(i%2?1:-1),z=(rnd()-.5)*3.53;
    if(Math.abs(z)<1.1 && Math.abs((Math.abs(x)-3.6)%.6-.3)<.13)continue;
    const s=.017+rnd()*.044;
    o.position.set(x,-.166+rnd()*.026,z);o.rotation.set(rnd()*3,rnd()*3,rnd()*3);
    o.scale.set(s,s*.75,s*1.35);o.updateMatrix();
    pebbles.setMatrixAt(n,o.matrix);pebbles.setColorAt(n++,new T.Color().setHSL(.06+rnd()*.05,.05+rnd()*.19,.083+rnd()*.26));
  }
  pebbles.count=n;
  for(const m of [ties,plates,pebbles]){p.add(m);m.receiveShadow=true;m.userData.noInk=m===pebbles;}
  // Cracks, tire wear and broken paint on the approaches.
  for(let i=0;i<85;i++){
    const x=rnd()*7-3.5,z=(rnd()*10+2)*(i%2?1:-1);
    const m=box(p,i%3?"#5a5250":"#9b8b72",x,.004,z,.007+rnd()*.028,.002,.08+rnd()*.28,.001,false);
    m.rotation.y=rnd()*.6;m.castShadow=false;
  }
}

export function gate(p:P,a:Art,raised:boolean,frame:number) {
  const {rod,cyl,box,paint,iron,chrome,concrete,steel,sign,flare}=a;
  const pole=group(p,-4,0,-3.4,PI);
  box(pole,concrete,0,.135,0,.89,.27,.78);
  box(pole,steel,0,.645,0,.52,.87,.49,.05);
  box(pole,"#d49629",0,.92,.03,.58,.52,.54,.04);
  cyl(pole,steel,0,2.21,-.06,.072,3.1);
  for(let i=0;i<3;i++)cyl(pole,iron,0,1.3+i*.25,-.06,.075,.108);
  const arm=group(pole,0,1,.34);
  arm.rotation.z=raised?-1.43:0;
  box(arm,"#fff1db",-4,0,0,8,.10,.06,.008);
  for(let i=0;i<11;i++)box(arm,"#dd281d",-.42-.72*i,0,0,.36,.104,.066,.005,false);
  for(const x of [-.65,-3.98,-7.86]){
    box(arm,iron,x,.08,0,.16,.085,.08);
    box(arm,paint("#ff3316",0,.38,raised?.1:3),x,.10,.046,.12,.055,.013);
  }
  box(arm,iron,.39,0,0,.72,.23,.12);
  cyl(arm,chrome,0,0,.055,.16,.15).rotation.x=PI/2;
  cyl(arm,iron,0,0,.14,.068,.035).rotation.x=PI/2;
  rod(pole,iron,[-.63,2.16,0],[.63,2.16,0],.052);
  const signals:((f:number)=>void)[]=[];
  for(const side of [-1,1]){
    const x=side*.307,on=!raised && (Math.floor(frame/14)%2===0)===(side===1);
    cyl(pole,iron,x,2.16,.09,.253,.20).rotation.x=PI/2;
    const lens=cyl(pole,paint(on?"#ff1a08":"#610f15",.17,.26,on?4:0),x,2.16,.21,.185,.07);
    lens.rotation.x=PI/2;
    const lensPaint=(lens.material as T.MeshStandardMaterial).clone();
    lens.material=lensPaint;
    const dark=new T.Color("#610f15"),red=new T.Color("#ff1a08");
    lensPaint.emissive.copy(red);
    const visor=new T.CylinderGeometry(.225,.225,.23,32,1,true,-PI*.49,PI*.98);
    a.mesh(pole,visor,iron,x,2.16,.28).rotation.x=-PI/2;
    const glow=flare(pole,x,2.16,.27,"#ff300a",1.16);glow.visible=on;
    signals.push(f=>{
      const phase=side*Math.sin((f+.5)*Math.PI/14);
      const light=T.MathUtils.smoothstep(phase,-.61,.61)*T.MathUtils.smoothstep(f,516,520)*(1-T.MathUtils.smoothstep(f,1591,1595));
      glow.visible=light>0;glow.material.opacity=.68*light;
      lensPaint.color.copy(dark).lerp(red,light);
      lensPaint.emissiveIntensity=3.25*light;
    });
  }
  sign(pole,"MAG-INGAT SA TREN",0,1.63,.10,1.65,.29,"#ffca40","#301e24");
  sign(pole,"STOP  LOOK  LISTEN",0,2.695,.10,1.82,.298,"#ffeed1","#a61a1e");
  sign(pole,"RAIL      ROAD",0,3.41,.06,2.07,.25,"#f9ecd1","#281d23",.49);
  sign(pole,"CROSSING",0,3.41,.11,2.07,.25,"#f9ecd1","#281d23",-.49);
  contactShadow(pole,0,.105,0,.85,.72);
  return (f:number,angle:number)=>{arm.rotation.z=angle;signals.forEach(fn=>fn(f));};
}
