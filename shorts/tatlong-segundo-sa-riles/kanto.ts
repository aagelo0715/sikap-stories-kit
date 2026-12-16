import * as T from "three";
import {type Art,type P,group,PI,V} from "./art";
import {contactShadow} from "../../kit/light";

export function street(p:P,a:Art) {
  const {rnd,box,rod,cyl,mesh,curve,flare,paint,iron,steel,wood,rust,concrete,sign,surface}=a;
  const walls=["#85b2a7","#e8b671","#db8061","#8f9aa5","#e5cbac"].map(c=>surface("plaster",c,2,1.5));
  const dark="#302637",lit=paint("#ffd575",0,.44,1.5),glass=paint("#375466",.43,.24);
  const doors=["#32878c","#ad4634","#466585","#a95e3c"];
  const shops=["ALING NENA","GUPIT","BOTIKA","PANDESAL","TALYER","SARI-SARI","LUGAW","TUBIG"];
  function store(x:number,z:number,id:number,rot:number,detail:boolean) {
    const g=group(p,x,0,z,rot);
    const m=walls[id%5],color=doors[id%4];
    box(g,m,0,1.52,-2.05,5.3,3.16,4.1,.018);
    const h=id%3===0?1.89:2.5;
    if(id%4!==2){
      box(g,walls[(id+2)%5],0,3.1+h*.5,-2.22,5.25,h,3.76);
      box(g,rust,0,3.13+h,-2.15,5.57,.13,4.6).rotation.x=.052;
      for(const l of [-1,1]){
        const win=group(g,1.23*l,3.15+h*.52,-.29);
        box(win,iron,0,0,0,1.85,1.22,.13);
        for(let j=0;j<4;j++)box(win,rnd()<.2?lit:glass,(j-1.5)*.43,0,.07,.395,1.07,.025,.004,false);
        box(win,concrete,0,-.63,.05,2,.09,.33);
        if(detail){
          for(let j=0;j<5;j++)box(win,wood,0,(j-2)*.218,.099,1.77,.028,.024,.004,false);
          box(win,rust,0,.74,.13,2.04,.04,.71).rotation.x=.22;
        }
      }
    }
    // Shutters sit on a continuous wall with solid jambs, threshold and concrete lintel.
    const shutter=group(g,0,.12,.07);
    const backing=box(shutter,color,0,1.025,0,3.82,2.05,.085);
    const jambs=[-1,1].map(s=>box(shutter,concrete,s*1.98,1.05,0,.17,2.2,.22));
    const sill=box(shutter,concrete,0,.04,.05,3.91,.09,.32);
    const lintel=box(shutter,concrete,0,2.18,.03,4.13,.26,.29);
    shutter.userData.architecturalOpening={kind:"shutter",hasBacking:backing.visible,
      openingTopY:2.05,lintelBottomY:lintel.position.y-.13,lintelSealed:lintel.visible,
      casingSides:[...jambs,sill,lintel].filter(o=>o.visible).length};
    box(g,rust,0,2.95,.41,5.46,.093,1.59,.009).rotation.x=.19;
    box(g,color,0,2.81,1.18,5.45,.16,.08);
    if(!detail){
      for(let j=0;j<10;j++)box(shutter,steel,0,.13+j*.194,.05,3.78,.011,.018,.003,false);
      for(const s of [-1,1])box(shutter,iron,s*.14,.95,.06,.221,.04,.04,.005,false);
      return;
    }
    if(x<0&&z>0&&z<9) {
      const sideWall=group(g,2.675,1.33,-1.16,PI/2);
      box(sideWall,"#166471",0,0,0,2.24,2.49,.048);
      sign(sideWall,"TUBIG",0,.54,.04,1.96,.58,"#158294","#fcf1aa");
      for(let j=0;j<4;j++)box(sideWall,"#58b0be",0,-.15-.24*j,.04,1.46-j*.13,.065,.015);
    }
    for(let j=0;j<16;j++)box(shutter,steel,0,.13+j*.123,.05,3.78,.014,.021,.004,false);
    for(let j=0;j<38;j++)box(g,j%4?steel:rust,(j-18.5)*.14,2.98,.41,.074,.08,1.58,.014,false).rotation.x=.19;
    for(const s of [-1,1]){
      rod(g,iron,[s*2.29,2.06,.15],[s*2.29,2.83,1.13],.036);
      cyl(g,rust,2.53*s,1.45,.139,.047,2.9);
      box(g,iron,s*.18,1.1,.17,.28,.055,.087);
    }
    sign(g,shops[id%shops.length],0,2.49,.24,3.78,.56,id%2?"#126770":"#b12d20","#ffe8b9");
    sign(g,id%2?"ICE":"LOAD HERE",-1.63,1.57,.181,.89,.37,"#f4c541","#422330",-.06);
    sign(g,id%2?"TINAPAY":"SARI-SARI",1.49,1.68,.181,.93,.33,"#fedca0","#ac3022",.07);
    for(let j=0;j<11;j++){
      const x=(j-5)*.32;
      box(g,["#fac039","#de3922","#41968e"][j%3],x,2.64,1.145,.25,.24,.013,.018,false).rotation.z=.13*Math.sin(j);
    }
    box(g,lit,0,2.74,.73,1.28,.047,.074);
    const bulb=new T.PointLight("#ffaf60",2.5,3);bulb.position.set(0,2.47,.82);g.add(bulb);
    contactShadow(g,0,.107,.32,3.45,1.22,.77);
    if(Math.abs(z)<9 && Math.abs(rot)>1){
      const seat=group(g,0,.105,.61);
      for(let j=-1;j<=1;j++)box(seat,wood,0,.414,j*.15,1.55,.062,.14);
      for(const s of [-1,1]){
        box(seat,wood,s*.6,.2,0,.108,.4,.41);
        box(seat,wood,s*.6,.48,-.2,.078,.82,.077);
      }
      box(seat,wood,0,.78,-.2,1.55,.2,.056);
      for(let k=0;k<3;k++){
        const crate=group(g,(k===1?1.84:-1.68),.105+(k===2?.43:0),.57,k*.14);
        for(let j=0;j<3;j++)for(const s of [-1,1]){
          box(crate,wood,0,.08+j*.135,.22*s,.59,.113,.035,.004);
          box(crate,wood,s*.274,.08+j*.135,0,.032,.117,.43,.004);
        }
        for(const s of [-1,1])box(crate,wood,s*.25,.21,0,.043,.42,.39);
      }
    }
  }
  for(const side of [-1,1]){
    for(const dir of [-1,1])for(let j=0;j<4;j++){
      store(side*4.77,dir*((side<0&&dir<0?8.52:6.83)+j*5.32),(side>0?0:1)+(dir>0?4:0)+2*j,-side*PI/2,j<2);
    }
    for(const dir of [-1,1])for(let j=0;j<4;j++)
      store(dir*(11.55+j*5.34),side*3.64,2*j+(side>0?3:2),side>0?PI:0,false);
  }
  // Broken horizon of apartment blocks and rooftop water tanks.
  for(let i=0;i<64;i++){
    const t=i*2*PI/64,r=33+rnd()*18,h=2.3+rnd()*6.2;
    const b=group(p,Math.sin(t)*r,0,Math.cos(t)*r,t);
    box(b,walls[i%5],0,h/2-.21,0,5,h+.42,6,.02,false);
    for(let j=0;j<Math.floor(h/1.65);j++){
      box(b,iron,0,1.08+1.65*j,-3.02,4.5,.77,.06,.003,false);
      for(const x of [-1.7,-.56,.56,1.7])
        box(b,(i+Math.round(x*4)+j)%5===0?lit:glass,x,1.08+1.65*j,-3.07,.94,.63,.06,.003,false);
    }
    cyl(b,iron,.65,h+.57,0,.66,1.12,.63,false);
    rod(b,iron,[-1,h,0],[-1,h+2.25,0],.028);
  }
  const wire=paint("#211e31");
  function post(x:number,z:number) {
    const g=group(p,x,0,z);
    cyl(g,concrete,0,3.72,0,.151,7.53,.092);
    for(const y of [5.62,7.14]){
      box(g,wood,0,y,0,1.82,.115,.12);
      for(const k of [-.8,-.34,.34,.8]){
        cyl(g,iron,k,y+.13,0,.059,.23);
        cyl(g,steel,k,y+.185,0,.087,.056);
      }
    }
    for(let j=0;j<5;j++)cyl(g,j%2?"#e09e17":iron,0,.37+j*.26,0,.16,.25);
    cyl(g,steel,.35,5.99,.13,.254,.76);
    cyl(g,iron,.35,6.39,.13,.278,.07);
    const s=-Math.sign(x);
    curve(g,steel,[[0,3.6,0],[s*.86,4.29,0],[s*1.43,4.33,0]],.048);
    box(g,iron,s*1.44,4.33,0,.55,.11,.24,.04);
    box(g,lit,s*1.44,4.26,0,.48,.042,.19);
    flare(g,s*1.44,4.18,0,"#ffa531",1.52,1.33);
    const lamp=new T.PointLight("#ff9a34",9,5.7);lamp.position.set(s*1.44,4.13,0);g.add(lamp);
  }
  function cable(x:number,z:number,X:number,Z:number,k:number){
    const y=(k<4?7.37:5.85)+rnd()*.1;
    const d=[-.8,-.34,.34,.8][k%4],sag=.48+rnd()*1.3;
    curve(p,wire,[[x+d,y,z],[(x+X)*.5+d,y-sag,(z+Z)*.5],[X+d,y,Z]],k%3?.013:.024);
  }
  for(const s of [-1,1]){
    for(const z of [-16,-9.94,4.7,16]){
      post(s*3.36,z);
      if(z!==16)for(let k=0;k<10;k++)cable(s*3.36,z,s*3.36,z===-16?-9.94:z===4.7?16:4.7,k);
      if(s===1)for(let k=0;k<5;k++)cable(-3.36,z,3.36,z,k+2);
    }
    for(let i=0;i<3;i++){
      const x=s*(3.36+10*i);post(x+s*10,2.83);
      for(let k=0;k<7;k++)cable(x,i?2.83:4.7,x+s*10,2.83,k);
    }
  }
  // Split fronds with a midrib and tapered leaflets.
  for(const [x,z,h] of [[-5,-2.4,6.7],[5.7,2.13,7.4],[-5.2,2.33,6.3],[4.1,-13,6],[-4.2,12,7.7]]){
    const palm=group(p,x,0,z);
    curve(palm,wood,[[0,0,0],[-.29,h*.48,0],[.28,h,.18]],.135);
    const verts:number[]=[];
    for(let j=0;j<13;j++){
      const t=j*2.41,dx=Math.cos(t),dz=Math.sin(t),L=1.42+rnd()*1.44;
      const dy=rnd()*1.5-.48;
      const at=(q:number)=>V(.28+dx*L*q,h+dy*q+Math.sin(q*PI)*.84-q*q*.58,.18+dz*L*q);
      curve(palm,"#434024",[at(0).toArray(),at(.5).toArray(),at(1).toArray()],.021);
      for(let i=1;i<19;i++)for(const side of [-1,1]){
        const q=i/20,u=at(q),v=at(q+.054),w=.44*Math.sin(q*PI);
        const tip=v.clone().add(V(side*dz*w+dx*.23,-.25-rnd()*.31,dx* -side*w+dz*.23));
        verts.push(...u.toArray(),...v.toArray(),...tip.toArray());
      }
    }
    const leaves=new T.BufferGeometry();leaves.setAttribute("position",new T.Float32BufferAttribute(verts,3));leaves.computeVertexNormals();
    const leaf=paint("#46572d");leaf.side=T.DoubleSide;mesh(palm,leaves,leaf,0,0,0,false);
  }
}
