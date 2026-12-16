import * as T from "three";
import {type P,type Art,group,PI} from "./art";
import {contactShadow,createVolumetricSunbeams} from "../../kit/light";
import {createActionFx} from "../../kit/action_fx";

export function train(p:P,a:Art,nose:number,frame:number) {
  const {paint,rod,curve,box,iron,rust,steel,chrome,cyl,ring,sign,flare,surface}=a;
  const g=group(p,nose,0,0,PI/2);
  const blue=surface("steel","#427cb7",2,1);
  const stripe=surface("steel","#ff9f28",1,.45);
  const amber=paint("#ffab23",.25,.42),glass=paint("#30374c",.48,.17);
  const light=paint("#ffdf94",.1,.23,12);
  const cab=paint("#c16b35",.52,.24,.44);
  box(g,iron,0,.73,-6.5,2.65,.48,12.24,.1);
  box(g,blue,0,1.96,-6.77,2.73,2.05,12.19,.16);
  box(g,blue,0,2.80,-2.4,2.83,1.84,3.49,.17);
  box(g,steel,0,3.75,-2.38,2.85,.22,3.69,.11);
  box(g,blue,0,1.54,-.57,2.76,1.53,.94,.19);
  box(g,amber,0,1.39,-.53,2.79,.27,.945,.05);
  box(g,iron,0,.86,-.22,2.85,.2,.39,.035);
  box(g,rust,0,.49,-.13,2.65,.64,.18,.048).rotation.x=-.21;
  const showers:ReturnType<typeof createActionFx>[]=[];
  for(const s of [-1,1]){
    // Raked windshield, gasket, reflected sun strip and wiper.
    const pane=group(g,s*.656,2.95,-.606);
    pane.rotation.x=-.11;
    box(pane,iron,0,0,0,1.14,.88,.13,.085);
    box(pane,s>0?cab:glass,0,0,.051,1.03,.76,.05,.063);
    box(pane,amber,0,.245,.08,1.01,.04,.01,.002,false);
    rod(pane,iron,[-.37,-.42,.105],[.18,.13,.105],.022);
    rod(pane,iron,[-.27,.09,.106],[.39,.15,.106],.019);
    box(g,iron,s*1.39,2.99,-1.49,.095,.89,1.20);
    box(g,cab,s*1.44,2.99,-1.49,.035,.74,1.02);
    box(g,amber,s*1.384,1.4,-6.67,.065,.275,12.4);
    for(let i=0;i<21;i++)box(g,iron,s*1.376,2.35,-4.58-i*.28,.08,.94,.112,.008,false);
    for(let i=0;i<7;i++) {
      const chevron=box(g,amber,s*(.28+i*.156),.47,-.006,.074,.5,.022,.005,false);
      chevron.rotation.set(-.21,0,-s*.54);
    }
    curve(g,amber,[[s*1.23,.92,.02],[s*1.26,2,.015],[s*1.07,2.19,.015],[s*.61,2.2,.02]],.03,true);
    cyl(g,iron,s*.93,1.71,-.046,.155,.12).rotation.x=PI/2;
    cyl(g,light,s*.93,1.71,.027,.105,.052).rotation.x=PI/2;
    flare(g,s*.93,1.71,.062,"#ff962d",.82);
    for(let i=0;i<5;i++)cyl(g,chrome,s*(.48+i*.157),1.398,-.045,.027,.033,.027,false).rotation.x=PI/2;
    for(const z of [-1.2,-2.37,-9.6,-10.77]){
      cyl(g,iron,s*.566,.393,z,.391,.153).rotation.z=PI/2;
      box(g,steel,s*.926,.537,z,.46,.32,.61,.064);
    }
    sign(g,"  721  ",s*.91,2.398,-.51,.61,.214,"#1a2336","#ffdc91");
    const sparks=createActionFx({kind:"sparks",frame:frame-6,origin:new T.Vector3(nose-.76,.082,s*.64),direction:-1,count:78,soften:true,loopFrames:21,seed:s>0?47:85});
    sparks.update(frame);p.add(sparks.mesh);showers.push(sparks);
  }
  for(let j=0;j<5;j++)box(g,iron,0,1.61+j*.094,-.067,.85,.053,.078,.008);
  box(g,iron,0,.71,.067,.43,.36,.41,.077);
  cyl(g,rust,0,.7,.29,.14,.19).rotation.x=PI/2;
  for(const s of [-1,1])curve(g,iron,[[s*.41,.89,.12],[s*.47,.46,.18],[s*.67,.39,.22],[s*.69,.82,.085]],.044);
  cyl(g,iron,0,2.54,-.4,.255,.53).rotation.x=PI/2;
  cyl(g,light,0,2.54,-.112,.185,.058).rotation.x=PI/2;
  ring(g,chrome,0,2.54,-.06,.202,.027);
  flare(g,0,2.54,.03,"#ffac43",2.2,2.2,1.25);
  flare(g,0,2.54,.04,"#ffae56",4,.13,1.7);
  const lamp=new T.SpotLight("#ffbd66",136,19,.28,.57);
  lamp.position.set(0,2.54,.1);lamp.target.position.set(0,0,8);g.add(lamp,lamp.target);
  const shaft=createVolumetricSunbeams(g,[{pos:[0,1.67,3.6],rot:[1.82,0,0],width:2.6,length:8.6}],
    {color:"#ffd586",opacity:.38,slats:5});
  shaft.update(frame);
  const cone=a.mesh(g,new T.CylinderGeometry(.138,1.54,8,48,1,true),
    new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`varying float alpha;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        alpha=uv.y*abs(dot(normalize(mv.xyz),normalize(normalMatrix*normal)));
        gl_Position=projectionMatrix*mv;
      }`,fragmentShader:`varying float alpha;
      void main(){gl_FragColor=vec4(1.,.58,.21,alpha*.28);}`}),0,1.55,3.82,false);
  cone.rotation.x=-1.318;cone.castShadow=false;
  for(let i=0;i<3;i++){
    const car=group(g,0,0,-19.2-12.4*i);
    box(car,steel,0,2.15,0,2.74,3,12.2,.22);
    box(car,iron,0,.67,0,2.36,.61,11.37);
    for(const s of [-1,1]){
      box(car,blue,s*1.37,1.43,0,.055,.46,12);
      // A smoked window band keeps high-speed coach windows from strobing.
      box(car,glass,s*1.38,2.5,0,.04,1,11.36,.02);
      for(let j=0;j<10;j++)box(car,iron,s*1.406,2.5,j*1.25-5.625,.02,1,.064,.007,false);
    }
  }
  contactShadow(g,0,0,-2,2.2,4,.9);
  return (x:number,f:number)=>{
    g.position.x=x;shaft.update(f);
    showers.forEach((fx,i)=>{
      fx.mesh.position.x=x-nose;
      fx.update(f);
    });
  };
}

export function tricycle(p:P,a:Art){
  const {box,rod,cyl,ring,paint,iron,chrome,sign,curve}=a;
  const g=group(p,2.51,0,-8.47,-.25),red=paint("#cf3824",.28,.41);
  for(const [x,z] of [[-.36,.79],[-.36,-.68],[.74,-.2]]){
    ring(g,iron,x,.281,z,.228,.055,0,PI/2);
    ring(g,chrome,x,.281,z,.191,.017,0,PI/2);
    for(let i=0;i<9;i++)rod(g,chrome,[x,.281,z],[x,.281+.199*Math.sin(i*.698),z+.199*Math.cos(i*.698)],.008);
  }
  box(g,red,.32,.48,-.13,.83,.39,1.31,.069);
  box(g,iron,.32,.74,-.49,.75,.18,.51,.062);
  box(g,red,.32,1.02,-.78,.86,.94,.095);
  box(g,red,.32,.86,.47,.814,.45,.1);
  sign(g,"078",.32,.858,.53,.54,.265,"#ffc548","#331c26");
  for(const x of [-.072,.717]){
    curve(g,chrome,[[x,.65,.57],[x,1.42,.41],[x,1.58,.15],[x,1.57,-.71]],.029);
    rod(g,chrome,[x,.57,-.78],[x,1.59,-.78],.027);
  }
  box(g,iron,.03,1.61,-.15,1.6,.1,1.63,.045);
  box(g,red,-.38,.69,.19,.37,.43,.58,.076);
  box(g,iron,-.38,.87,-.39,.405,.13,.85,.061);
  for(const x of [-.45,-.27])rod(g,chrome,[x,.28,.79],[x,1.07,.44],.029);
  rod(g,iron,[-.76,1.13,.39],[-.04,1.13,.39],.035);
  cyl(g,chrome,-.36,.96,.62,.126,.18).rotation.x=PI/2;
  contactShadow(g,0,0,0,1.19,1.33,.84);
}
