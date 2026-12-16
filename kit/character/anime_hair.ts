import * as T from "three";
import {matteHairMaterial} from "./paint";
import {capGeo} from "./hats";
export const ANIME_HAIR=[
  "anime3d_buzz_cut","anime3d_crew_cut","anime3d_french_crop","anime3d_caesar_cut","anime3d_ivy_league",
  "anime3d_high_and_tight","anime3d_undercut_slick","anime3d_curtain_wolf","anime3d_curly_taper","anime3d_balding_lolo",
  "anime3d_female_bob","anime3d_female_ponytail","anime3d_female_twin_braids","anime3d_female_long_straight",
  "anime3d_female_wavy_shoulder","anime3d_female_messy_bun","anime3d_female_pixie","anime3d_female_half_up",
  "anime3d_female_low_bun_lola","anime3d_female_curly_voluminous",
] as const;
export type AnimeHair=typeof ANIME_HAIR[number];
// Crown depth, fringe polar angle, sweep, side length, curl, silhouette width.
type Cut=AnimeHair|"short_textured"|"spiky_layered"|"side_part_neat"|"braided_pigtails";
const shapes:Record<Cut,number[]>={
  short_textured:[.044,.98,.31,0,.008,.079],
  spiky_layered:[.091,1.04,.53,0,.05,.106],
  side_part_neat:[.066,.94,-.79,0,0,.094],
  braided_pigtails:[.053,1.01,.36,.16,.008,.082],
  anime3d_buzz_cut:[.012,.86,0,0,0,.039],
  anime3d_crew_cut:[.065,.84,.10,0,0,.075],
  anime3d_french_crop:[.076,1.013,.44,.07,.01,.098],
  anime3d_caesar_cut:[.041,1.1,0,.05,0,.082],
  anime3d_ivy_league:[.09,.97,.59,.045,0,.111],
  anime3d_high_and_tight:[.104,.77,-.18,0,0,.084],
  anime3d_undercut_slick:[.132,.82,.87,0,0,.097],
  anime3d_curtain_wolf:[.112,1.21,.48,.44,.042,.123],
  anime3d_curly_taper:[.125,1.02,.08,.08,.065,.102],
  anime3d_balding_lolo:[.032,.71,-.04,.14,0,.068],
  anime3d_female_bob:[.074,1.11,.18,.55,.012,.127],
  anime3d_female_ponytail:[.094,1.08,.44,.25,0,.104],
  anime3d_female_twin_braids:[.081,1.15,.43,.23,.013,.098],
  anime3d_female_long_straight:[.08,1.15,-.22,1.25,0,.132],
  anime3d_female_wavy_shoulder:[.116,1.12,.4,.91,.063,.126],
  anime3d_female_messy_bun:[.13,1.12,.52,.34,.025,.092],
  anime3d_female_pixie:[.081,1.08,-.71,.175,.018,.105],
  anime3d_female_half_up:[.10,1.12,-.36,.91,.026,.118],
  anime3d_female_low_bun_lola:[.065,.91,.67,.2,0,.087],
  anime3d_female_curly_voluminous:[.144,1.13,.41,.74,.093,.135]
};
const V=T.Vector3,pi=Math.PI;
export const springSway=(f:number,seed=0)=>.64*Math.sin(.184*f+seed-.54)+.36*Math.sin(.097*f+seed*1.3-.26);
// The five points span 2w across and .60w in depth. The broad face lies
// tangent to the scalp. Frenet frames on a nearly straight fringe can roll
// abruptly, so transport the side axis on the free ends instead.
function blade(points:T.Vector3[],width:number,scalp:boolean,compact:boolean){
  const curve=new T.CatmullRomCurve3(points),n=18;
  const xyz:number[]=[],norm:number[]=[],uv:number[]=[],idx:number[]=[];
  const section=[[-1,0],[-.4,.25],[.17,.30],[1,0],[0,-.30]];
  const prev=new V();
  for(let i=0;i<=n;i++){
    const t=i/n,p=curve.getPoint(t),tan=curve.getTangent(t);
    const side=new V().crossVectors(p,tan);
    if(!scalp&&i)side.copy(prev).addScaledVector(tan,-prev.dot(tan));
    if(side.lengthSq()<1e-7)side.crossVectors(Math.abs(tan.x)<.9?new V(1,0,0):new V(0,0,1),tan);
    side.normalize();
    if(i&&side.dot(prev)<0)side.negate();
    prev.copy(side);
    const normal=tan.clone().cross(side).normalize();
    const w=width*(.74+.26*Math.sin(pi*t))*(1-.997*Math.pow(t,2.15));
    // Embed the root and inner face in the crown, keeping the outer face
    // within the same volume even where two swept sections overlap.
    if(scalp&&compact){
      const r=Math.hypot(p.x,p.y/.93,p.z);
      p.multiplyScalar(Math.min(1,(.536-.32*w)/r));
    }
    for(let k=0;k<5;k++){
      const [x,y]=section[k];
      const v=p.clone().addScaledVector(side,w*x).addScaledVector(normal,w*y);
      const nn=normal.clone().addScaledVector(side,x*.23).normalize();
      if(k===4)nn.negate();
      xyz.push(...v.toArray());norm.push(...nn.toArray());uv.push((x+1)*.5,t);
      const a=i*5+k,b=i*5+(k+1)%5;
      if(i<n)idx.push(a,a+5,b,b,a+5,b+5);
    }
  }
  idx.push(0,1,2,0,2,3,0,3,4);
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute("normal",new T.Float32BufferAttribute(norm,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.userData.sectionPoints=5;
  return geo;
}

export function animeHair(preset:Cut,color:string,frame=0,_tint?:string,volume?:number,tieColor="#D94A4A"){
  const g=new T.Group(),mat=matteHairMaterial(color);
  const ink=new T.MeshBasicMaterial({color:"#1A110E",side:T.BackSide});
  const [depth,bang,sweep,length,curl,width]=shapes[preset];
  const bald=preset.endsWith("balding_lolo"),buzz=preset.endsWith("buzz_cut");
  const parted=preset.includes("curtain")||preset.includes("twin")||preset==="braided_pigtails";
  const compact=length<.2, bob=preset.endsWith("female_bob");
  const lift=T.MathUtils.clamp(volume??(.012+.095*depth),.012,compact?.020:.042);
  g.name="sculpted_hair_"+preset;
  Object.assign(g.userData,{hairPreset:preset,sculptedHair:true,skullGapMm:0,hairRoughness:mat.roughness});
  const add=(geo:T.BufferGeometry,m:T.Material,name:string)=>{
    const o=new T.Mesh(geo,m);o.name=name;o.castShadow=o.receiveShadow=m===mat;
    o.userData.sculptedHairLock=name==="creased_lock";g.add(o);
  };
  const lock=(ps:T.Vector3[],w=width,scalp=true)=>add(blade(ps,w,scalp,compact),mat,"creased_lock");
  const smooth=T.MathUtils.smoothstep;
  const polar=(a:number,b:number,r:number)=>new V(Math.sin(a)*Math.sin(b)*r,Math.cos(b)*r*.93,Math.cos(a)*Math.sin(b)*r);
  // Continuous brow to temple to nape. Narrow points interrupt the contour
  // without opening slits to the skin between neighbouring blades.
  const line=(a:number)=>{
    const x=Math.abs(a),phase=a*22+Math.sin(9*a)+sweep;
    const tip=Math.pow(.5+.5*Math.cos(phase),3);
    const front=bang-.035+(buzz?.012:.069)*tip+.032*Math.sin(6*a+sweep)
      -(parted?.135:0)*Math.exp(-x*x/.042);
    const temple=1.38+.245*Math.exp(-(((x-1.246)/.114)**2));
    return T.MathUtils.lerp(T.MathUtils.lerp(front,temple,smooth(x,.685,1.165)),2.12,smooth(x,1.39,2.21));
  };
  const curtain=length>.32;
  const cap=(extra:number)=>{
    const geo=capGeo(.5,.465,line,{seg:224,rows:30,vol:lift,extra:.009+extra});
    const pos=geo.attributes.position,coords=geo.attributes.uv;
    for(let j=0;j<pos.count;j++){
      const u=coords.getX(j),a=(u-.5)*2*pi,t=1-coords.getY(j),x=Math.abs(a);
      const b=line(a)*t;
      const fall=curtain?smooth(x,.87,1.24)*smooth(b,1.18,line(a)):0;
      if(bald){
        const theta=T.MathUtils.lerp(1.18+.47*(1-smooth(x,1.1,2.3)),Math.max(1.65,line(a)),t);
        const p=polar(a,theta,x<1.08?.45:.51+extra);
        pos.setXYZ(j,p.x,p.y,p.z);
      }else if(fall>0){
        const r=.53+extra+(bob?.042:.074)*Math.sin(fall*pi)+curl*Math.sin(5*a+fall*6)*fall;
        const y=.18-(length+.18+.014*Math.cos(15*a))*fall;
        const p=new V().fromBufferAttribute(pos,j);
        const blend=smooth(x,.87,1.24)*smooth(b,1.18,1.52);
        p.lerp(new V(r*Math.sin(a),y,r*Math.cos(a)),blend);
        pos.setXYZ(j,p.x,p.y,p.z);
      }
      // Flow away from the part and soften the outline with shallow relief.
      const comb=parted?sweep*Math.tanh(6*a):sweep;
      const arc=(1-t)*comb*(.45+.55*Math.sin(t*pi));
      const wave=Math.sin(14*(a-arc)+1.3*Math.sin(5*a));
      if(compact&&!bald){
        const scale=1-(.005-.005*wave)*Math.sin(t*pi);
        pos.setXYZ(j,pos.getX(j)*scale,pos.getY(j)*scale,pos.getZ(j)*scale);
      }
      coords.setX(j,8*u-arc*1.27+.027*Math.sin(7*a+t*2));
    }
    geo.computeVertexNormals();
    return geo;
  };
  add(cap(0),mat,"skull_cap");
  // Only this continuous envelope carries ink. Individual locks never do.
  add(cap(.007),ink,"cap_ink");
  const count=buzz?38:28;
  for(let i=0;i<count;i++){
    const az=(i/count-.5)*pi*2,side=az<0?-1:1,abs=Math.abs(az);
    if(bald&&abs<1.18)continue;
    const root=bald?1.16:.12,offset=parted?side*sweep:sweep;
    const end=Math.max(root+.23,line(az)+(buzz?.017:.052)+.041*Math.sin(i*8.3)+.014*springSway(frame,i));
    const ps=Array.from({length:10},(_,k)=>{
      const t=k/9,tilt=az-offset*(1-t)+.028*Math.sin(t*pi+i)+.014*springSway(frame,i)*t;
      const r=.482+.035*t+Math.sin(t*pi)*(lift*.86+curl*.21*Math.sin(t*12+i));
      return polar(tilt,root+(end-root)*t,r);
    });
    lock(ps,width*(.71+.095*Math.cos(i*4.4)));
    if(curtain&&abs>1.02){
      lock(Array.from({length:12},(_,k)=>{
        const t=k/11,angle=az-.06*Math.sin(pi*t);
        const r=.461+.066*smooth(t,0,.28)+(bob?.042:.074)*Math.sin(t*pi)+curl*Math.sin(5*az+t*6)*t;
        return new V(r*Math.sin(angle)+.019*springSway(frame,i)*t*t,.17-(length+(bob?.18:.215)+.015*Math.sin(i*4))*t,r*Math.cos(angle));
      }),width*.77,false);
    }
  }
  const braid=preset.includes("braids")||preset==="braided_pigtails";
  if(braid||preset.includes("ponytail")||preset.endsWith("half_up")){
    for(const side of braid?[-1,1]:[1]){
      if(preset==="braided_pigtails"){
        const tie=new T.Mesh(new T.TorusGeometry(.076,.013,8,24),
          new T.MeshStandardMaterial({color:tieColor,roughness:.92,metalness:0,envMapIntensity:.2}));
        tie.position.set(side*.39,-.025,-.25);tie.rotation.x=pi/2;g.add(tie);
      }
      for(let k=0;k<5;k++){
        const pts=Array.from({length:16},(_,i)=>{
          const t=i/15,a=k*2*pi/5+(braid?19:1.4)*t;
          const join=smooth(t,0,.13);
          return new V(side*(braid?.39+.17*t:.12+.48*t)+.082*Math.cos(a)*join+.09*springSway(frame-6*t)*t,
            (braid?-.02:.11)-1.04*t+.135*Math.sin(t*4),-(braid?.25:.44)-.20*t+.066*Math.sin(a)*join);
        });
        lock(pts,.103,false);
      }
    }
  }
  if(preset.includes("bun")){
    const low=preset.includes("low");
    for(let i=0;i<9;i++){
      const a=i*2*pi/9;
      lock(Array.from({length:9},(_,j)=>{
        const t=j/8,r=.196*Math.sin(pi*t),b=a+2.3*t;
        return new V(.12+r*Math.sin(b),low?-.065+r*Math.cos(b):.35+.31*t,
          low?-.37-.36*t:-.28+r*Math.cos(b));
      }),.105,false);
    }
  }
  return g;
}
