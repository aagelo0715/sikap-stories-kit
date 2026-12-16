import * as T from "three";
import {capGeo,edgeGeo} from "./hats";
import {matteHairMaterial} from "./paint";
import type {HairMotion} from "./skeleton";

// Keep the existing male/female catalogs stable. The same keys work in either builder.
export const SIKAP_LOOKS=[
  ["anime3d_sikap_crest","Three-point crest",85.5,"#382021"],
  ["anime3d_sikap_fan","Fan spikes",73.6,"#35201c"],
  ["anime3d_sikap_tuft_fringe","Tuft and split fringe",53.5,"#2d1e20"],
  ["anime3d_sikap_peak_crop","Zigzag crop",73.6,"#462826"],
  ["anime3d_sikap_buzz","Scalloped buzz",69.5,"#3b2625"],
  ["anime3d_sikap_swept_back","Swept back",89.5,"#372125"],
  ["anime3d_sikap_side_bob","Side-swept bob",37.5,"#311f27"],
  ["anime3d_sikap_long_fringe","Long diagonal fringe",78.1,"#2c1d22"],
  ["anime3d_sikap_blunt","Blunt bangs",69.5,"#301d20"],
  ["anime3d_sikap_twin_tails","Twin tails",52.3,"#452923"],
  ["anime3d_sikap_flower_part","Side part with flower",51.85,"#653729"],
  ["anime3d_sikap_straight","Straight layers",46.1,"#593228"],
] as const;
export type SikapHair=typeof SIKAP_LOOKS[number][0];
export const SIKAP_HAIR:readonly SikapHair[]=SIKAP_LOOKS.map(row=>row[0]);
export const isSikapHair=(s:string):s is SikapHair=>SIKAP_HAIR.some(key=>key===s);
type Spec={preset:SikapHair;color:string;tint?:string;tieColor?:string;swayAmp?:number};
const V=T.Vector3,pi=Math.PI,{smoothstep:step,lerp:mix}=T.MathUtils;
const polar=(a:number,b:number,r:number)=>new V(Math.sin(a)*Math.sin(b)*r,.93*Math.cos(b)*r,Math.cos(a)*Math.sin(b)*r);

// A closed, curved leaf. Use a radial frame on the scalp and a forward guide
// for the projecting tufts. The narrow highlight follows the comb direction.
function leaf(points:T.Vector3[],w:number,depth:number,radial:boolean,sheen:number){
  const c=new T.CatmullRomCurve3(points),pos:number[]=[],uv:number[]=[],idx:number[]=[],colors:number[]=[];
  const profile=[[-1,0],[-.81,.62],[-.42,.91],[-.27,.97],[-.18,.99],[-.105,1],[0,1],[.43,.89],[.8,.6],[1,0],[.55,-.83],[0,-1],[-.55,-.83]];
  const count=profile.length,n=20,prev=new V();
  for(let i=0;i<=n;i++){
    const t=i/n,p=c.getPoint(t),tan=c.getTangent(t);
    const side=new V().crossVectors(radial?p:new V(0,0,1),tan);
    if(side.lengthSq()<1e-7)side.crossVectors(new V(0,1,0),tan);
    side.normalize();
    if(i&&side.dot(prev)<0)side.negate();
    prev.copy(side);
    const normal=tan.clone().cross(side).normalize();
    const taper=(.68+.34*Math.sin(t*pi))*(1-.994*t**2.42);
    for(let j=0;j<count;j++){
      const [x,y]=profile[j],v=p.clone().addScaledVector(side,w*taper*x).addScaledVector(normal,depth*taper*y);
      pos.push(...v.toArray());uv.push(.5+.5*x,t);
      const line=(j===4||j===5)?sheen*step(t,.16,.36)*(1-step(t,.65,.82)):0;
      const base=.73+.31*step(t,0,.32);
      colors.push(base+line,base+.88*line,base+.68*line);
      const a=i*count+j,b=i*count+(j+1)%count;
      if(i<n)idx.push(a,a+count,b,b,a+count,b+count);
    }
  }
  for(let j=1;j<count-1;j++){
    const end=n*count;
    idx.push(0,j,j+1,end,end+j+1,end+j);
  }
  const geo=new T.BufferGeometry();
  for(const [key,data,size] of [["position",pos,3],["color",colors,3],["uv",uv,2]] as const)
    geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
  geo.setIndex(idx);geo.computeVertexNormals();return geo;
}

export function makeSikapHair(spec:Spec,motion:HairMotion & {swing?:number}={}){
  const g=new T.Group(),type=spec.preset.slice("anime3d_sikap_".length);
  g.name="sculpted_hair_"+spec.preset;
  Object.assign(g.userData,{sculptedHair:true,animeHair3D:true,hairPreset:spec.preset,sikapHair:true,skullGapMm:0,hairRoughness:.92});
  const mat=matteHairMaterial(spec.color),comb=matteHairMaterial(spec.color);
  comb.vertexColors=true;
  if(spec.tint)comb.color.lerp(new T.Color(spec.tint),.12);
  const ink=new T.MeshBasicMaterial({color:"#211218",side:T.BackSide});
  const edge=new T.MeshStandardMaterial({color:"#28151a",roughness:.95});
  const add=(name:string,geo:T.BufferGeometry,m:T.Material)=>{
    const mesh=new T.Mesh(geo,m);mesh.name=name;mesh.castShadow=mesh.receiveShadow=m!==ink;
    g.add(mesh);return mesh;
  };
  const frame=motion.frame??0,amp=T.MathUtils.clamp(spec.swayAmp??1,0,2);
  const lag=(phase:number)=>amp*(.56*Math.sin(frame*.182+phase)+.22*Math.sin(frame*.107+.7*phase)+
    T.MathUtils.clamp((motion.swing??0)+.12*((motion.wind?.[0]??0)-(motion.vel?.[0]??0)),-1,1));
  const long=type==="flower_part"||type==="straight",bob=type==="side_bob"||type==="long_fringe";
  const round=type==="blunt"||type==="twin_tails",short=type==="buzz"||type==="swept_back";
  const lift=short?.006:long||bob?.029:.018;
  const line=(a:number)=>{
    const x=Math.abs(a);
    let front=.91;
    if(type==="crest")front=1.065+.025*Math.sin(a*5);
    if(type==="peak_crop")front=.78+.253*Math.abs(1-(x%.98)*2/.98);
    if(type==="buzz")front=.792+.034*Math.abs(Math.sin(a*12));
    if(type==="swept_back")front=.614+.18*x;
    if(round)front=1.021+.011*Math.cos(a*15);
    if(bob)front=.75+.63*step(.32-a,0,1.08)+.47*step(a,.32,1.25);
    if(long)front=.66+.50*Math.min(1,Math.abs(a+(type==="straight"?-.29:.12)));
    if(type==="tuft_fringe")front=.96+.04*Math.cos(a*11);
    const temple=short?1.28:1.49+.155*Math.exp(-(((x-1.28)/.125)**2));
    return mix(mix(front,temple,step(x,.8,1.34)),2.24,step(x,1.39,2.21));
  };
  const opts={seg:144,rows:25,vol:lift,extra:.011};
  add("skull_cap",capGeo(.5,.465,line,opts),mat);
  add("cap_ink",capGeo(.5,.465,line,{...opts,extra:.019}),ink);
  add("hairline",edgeGeo(.5,.465,line,{extra:.011,radius:.009,vol:lift,n:120}),edge);
  const strand=(ps:T.Vector3[],w:number,d:number,radial:boolean,outline:boolean,shine=2.35)=>{
    const mesh=add("sikap_lock",leaf(ps,w,d,radial,shine),comb);
    mesh.userData.sculptedHairLock=true;
    if(outline){
      const border=mesh.geometry.clone(),p=border.attributes.position,n=border.attributes.normal;
      for(let i=0;i<p.count;i++){
        const v=new V().fromBufferAttribute(p,i).addScaledVector(new V().fromBufferAttribute(n,i),.009);
        p.setXYZ(i,v.x,v.y,v.z);
      }
      add("lock_ink",border,ink);
    }
  };
  const tuft=(angle:number,len:number,width:number,z:number,lean=0)=>{
    const dir=new V(Math.sin(angle),Math.cos(angle),0),right=new V(dir.y,-dir.x,0);
    const points=Array.from({length:7},(_,i)=>{
      const t=i/6;
      const v=dir.clone().multiplyScalar(.356+(.106+len)*t)
        .addScaledVector(right,lean*t*t+.018*Math.sin(pi*t)+.019*lag(angle*3)*t*t);
      v.z=z+.055*Math.sin(t*pi)-.054*t*t;
      return v;
    });
    strand(points,width,.074,false,true,3.2);
  };
  const sweep=(a:number,b:number,end:number,w:number,bulge=.025,inked=false)=>{
    const ps=Array.from({length:11},(_,i)=>{
      const t=i/10,az=mix(a,b,t*t*(2-t))+.022*t*t*lag(b*6);
      return polar(az,.24+(end-.24)*t,.455+.073*step(t,0,.37)+bulge*Math.sin(t*pi));
    });
    strand(ps,w,.037,true,inked);
  };
  if(type==="crest"||type==="tuft_fringe"){
    const split=type==="tuft_fringe";
    tuft(-.5,split?.15:.213,.116,-.045,-.045);
    tuft(.52,split?.13:.166,.134,-.07,.076);
    tuft(split?.015:.125,split?.28:.254,.136,.048,.074);
    if(split){
      for(const [a,b] of [[-.97,1.31],[-.39,1.255],[.24,1.17],[.85,1.28]])sweep(.06,a,b,.132,.047,true);
    }else{
      sweep(.22,-.25,1.13,.083);
      for(const s of [-1,1])sweep(s*.83,s*1.09,1.697,.079);
    }
  }
  if(type==="fan"){
    for(let i=-4;i<=4;i++){
      const r=Math.abs(i);
      tuft((i+.18)*.312,.425-.052*r+.036*Math.sin(i*9),.146,.04-.023*r,.022*i);
    }
    for(let i=-2;i<=2;i++)sweep(.09,i*.42,.924+.102*Math.cos(i*5+1),.118,.046,true);
  }
  if(type==="peak_crop")for(let i=-1;i<=1;i++)tuft(i*.446,.163-.024*Math.abs(i),.085,-.065,.056);
  if(round)for(let i=-5;i<=5;i++)sweep(.12,i*.192,line(i*.192)+.014,.071,.036);
  if(bob){
    const heavy=type==="long_fringe";
    // Route the dominant lock around the outer brow. Only the longer fringe covers one eye.
    for(let j=0;j<3;j++){
      const end=[1.215,.905,.59][j]-(heavy?.38:0);
      const ps=Array.from({length:13},(_,k)=>{
        const t=k/12,az=mix(.85,-end,1-(1-t)**2.24)+lag(j)*.023*t*t;
        return polar(az,.28+([1.6,1.415,1.19][j]+(heavy?.15:0))*t,.46+.076*step(t,0,.36)+.042*Math.sin(pi*t));
      });
      strand(ps,.14,.036,true,true,3.4);
    }
    sweep(.62,1.27,1.63,.119,.018);
  }
  if(long){
    const part=type==="straight"?.29:-.145;
    for(const s of [-1,1]){
      sweep(part,1.25*s,1.46,.152,.028);
      sweep(part,.94*s,1.16-.27*part*s,.135,.04,true);
    }
  }
  if(long||bob){
    // Overlap the nape with broad panels. The back hem moves less than the tips.
    const end=long?(type==="straight"?1.04:.899):.378;
    for(let i=0;i<=16;i++){
      const a=1.29+i*(pi-1.29)/8;
      const ps=Array.from({length:13},(_,k)=>{
        const t=k/12,flow=step(t,.43,1),r=.39+.152*step(t,0,bob?.3:.16)-(bob?.167:.06)*flow;
        return new V(Math.sin(a)*r+.049*lag(a-2*t)*t*t,.222-(.222+end+.032*Math.cos(7*a))*t,
          Math.cos(a)*r-.11*flow+.025*lag(a+1)*t*t);
      });
      strand(ps,.12,.046,true,false,2.15);
    }
  }
  const accessory=(color:string)=>new T.MeshStandardMaterial({color,roughness:.89,envMapIntensity:.23});
  if(type==="twin_tails"){
    const tie=accessory(spec.tieColor??"#b73236");
    for(const side of [-1,1]){
      const ring=add("hair_tie",new T.TorusGeometry(.086,.022,8,24),tie);
      ring.position.set(.489*side,.14,-.062);ring.rotation.y=pi/2;
      for(let j=-2;j<=2;j++){
        const ps=Array.from({length:12},(_,k)=>{
          const t=k/11;
          return new V(side*(.409+.34*Math.sin(t*2.34)+.051*j*t)+.087*lag(side-2*t)*t*t,
            .142+.079*Math.sin(1.51*pi*t)-.49*t*t+.023*j*t,-.06+.053*j*Math.sin(t*2.5)-.128*t);
        });
        strand(ps,.097,.069,false,j===-2||j===2);
      }
    }
  }
  if(type==="flower_part"){
    const petals=accessory(spec.tieColor??"#e24c70");
    for(let i=0;i<6;i++){
      const a=i*2*pi/5;
      const bead=add(i===5?"flower_center":"petal",new T.SphereGeometry(1,14,10),i===5?accessory("#ffca43"):petals);
      bead.position.set(.394+(i===5?0:.055*Math.cos(a)),.244+(i===5?0:.055*Math.sin(a)),i===5?.376:.353);
      bead.scale.set(i===5?.037:.06,.039,.024);bead.rotation.z=a;
    }
  }
  return g;
}
