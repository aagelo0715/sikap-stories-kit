import * as T from "three";
import {staticFile} from "remotion";
import type {SetBuilder} from "../../engine/FilmStage";
import {texBase,texturesReady} from "../../kit/materials";
import {createFloatingDustMotes,setSky} from "../../kit/light";
import {createTelltaleLook,inkGraphicObject} from "../../kit/telltale_look";
import {checkGraphicMaps} from "../../checkers/action_gate";
import {runRealismGate} from "../../checkers/realism_gate";
import {art,group,V} from "./art";
import {railway,gate} from "./crossing";
import {tricycle,train} from "./vehicles";
import {direction} from "./timeline";
import {gateAngle,nose,active,clock,flight,flipAngle} from "./acting";
import {ramp} from "../../kit/character/motion";
import {createActionFx} from "../../kit/action_fx";
import {applyAnimeRimShift,evaluateAnimeMode} from "../../kit/anime_mode";
import {cast} from "./cast";
import {disposeCharacter} from "../../kit/cinema/build";
import {reflectStreet} from "./reflections";
import {street} from "./kanto";
import {getBakedPose,type PhysicsBake} from "../../kit/cinema/physics_playback";
import rawBake from "./physics_bake.json";
if(rawBake.fps!==30||rawBake.frames!==40||Object.values(rawBake.tracks).some(
  track=>track.length!==40||track.some(p=>p.length!==7||!p.every(Number.isFinite))))throw Error("Invalid vault bake");
const landingBake=rawBake as unknown as PhysicsBake;

// Batch only repeated static geometry. The scene remains editable by location.
function batch(root:T.Group){
  root.updateMatrixWorld(true);
  const bins=new Map<string,T.Mesh[]>();
  root.traverse(obj=>{
    if(!(obj instanceof T.Mesh)||obj instanceof T.InstancedMesh||obj.material.transparent||obj.children.length)return;
    const key=[obj.geometry.uuid,obj.material.uuid,obj.userData.noInk].join();
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key)!.push(obj);
  });
  for(const pieces of bins.values()){
    if(pieces.length<4)continue;
    const ref=pieces[0];
    const merged=new T.InstancedMesh(ref.geometry,ref.material,pieces.length);
    merged.castShadow=ref.castShadow;merged.receiveShadow=ref.receiveShadow;merged.userData.noInk=ref.userData.noInk;
    pieces.forEach((item,i)=>{merged.setMatrixAt(i,item.matrixWorld);item.removeFromParent();});
    root.add(merged);
  }
}

export const buildSet:SetBuilder=(scene,gl,camera,shot)=>{
  const view=shot.shotId[0],moving=shot.durationFrames>1;
  texBase(staticFile("tex/"));
  const a=art(shot.seed),town=group(scene),props=group(scene);
  const look=createTelltaleLook(gl,scene,camera,V(0,0,-2),moving?4:0);
  const sun=V(-10,4.7,-2.7);
  look.key.position.copy(look.key.target.position).add(sun);
  look.key.intensity=4.7;
  look.rim.position.set(4,6,3);
  look.rim.intensity=1.55;
  look.rim.color.set("#78b4ff");
  gl.toneMappingExposure=1.04;
  scene.fog=new T.FogExp2("#a46368",.028);
  railway(town,a);street(town,a);
  const barrier=group(scene);
  const lift=gate(barrier,a,view==="A"||view==="G",moving?0:frameNumber(view));
  tricycle(props,a);
  const rail=group(scene);
  const moveTrain=moving||view!=="A"&&view!=="G"?train(rail,a,moving?0:view==="H"?-15:view==="D"?-4.95:view==="C"?-32:view==="E"?3.15:-40,moving?0:frameNumber(view)):null;
  const disc=new T.Mesh(new T.SphereGeometry(4.4,64,32),new T.MeshBasicMaterial({color:new T.Color(5,2.3,.64),fog:false}));
  disc.position.copy(sun).normalize().multiplyScalar(106);
  disc.userData.noInk=true;town.add(disc);
  const halo=a.flare(town,disc.position.x,disc.position.y,disc.position.z,"#ff9d34",42,42,.93);
  halo.material.fog=false;
  const actors=group(scene);
  const {people,grounded}=moving?{people:[],grounded:[]}:cast(actors,props,a,camera,view,{...look.site(),ambient:"#efced0",color:"#ffe0b6"});
  batch(town);
  const outlines=[inkGraphicObject(town),inkGraphicObject(props,true),inkGraphicObject(barrier),inkGraphicObject(rail,true)];
  const motes=createFloatingDustMotes(scene,{center:[0,1.5,-1],spread:[8,4,14],count:76,sizePx:9,opacity:.32});
  motes.update(moving?0:frameNumber(view));
  const movingProps=group(scene);
  const effects:ReturnType<typeof createActionFx>[]=[];
  function burst(kind:Parameters<typeof createActionFx>[0]["kind"],frame:number,origin:T.Vector3,speed:number,count=62){
    const fx=createActionFx({kind,frame,origin,speed,count,soften:true,seed:412+frame});
    effects.push(fx);scene.add(fx.mesh);
  }
  const landing=new Set<typeof effects[number]>();
  const grit=new T.InstancedMesh(new T.DodecahedronGeometry(.009),
    new T.MeshStandardMaterial({color:"#87654e",roughness:.95}),24);
  grit.visible=false;grit.frustumCulled=false;scene.add(grit);
  const piece=new T.Object3D();
  if(moving){
    for(const side of [-1,1]){
      burst("taho",921,V(side*.94,.52,-6.43),.29);
      burst("arnibal",926,V(side*.93,.55,-6.43),.32,42);
      burst("taho",933,V(side*1.02,.54,-6.48),.29,36);
    }
    burst("dust",1004,V(0,.02,-6.28),.91);
    {
      const start=effects.length;
      for(const side of ["R","L"]){
        const [x,,z]=getBakedPose(landingBake,side,35);
        burst("dust",1084,V(x,.012,z),1.97,34);
      }
      effects.slice(start).forEach(e=>landing.add(e));
    }
    {
      burst("dust",1088,V(0,.01,-2.39),.75);
      burst("gravel",1088,V(0,.04,-2.39),.7,28);
    }
    burst("gravel",1352,V(-.4,.035,1.92),.63,47);
    burst("dust",1352,V(-.4,.02,1.92),.55);
    burst("dust",1374,V(-.35,.035,2.68),1.19,17);
    for(let f=1405;f<1534;f+=9){
      burst("wind",f,V(-.6,.06,1.84),.97,13);
      burst("sparks",f,V(.13,.04,1.29),.89,17);
    }
    for(const f of [1637,1654,1671])burst("dust",f,V(.12,.195,3.17),1.18,2);
  }
  let previous=()=>{};
  function animate(frame:number){
    previous();
    const d=direction(frame),f=clock(frame);
    camera.position.set(...d.pos);camera.lookAt(...d.target);
    camera.rotateZ(T.MathUtils.degToRad(d.roll));camera.fov=d.fov;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    lift(f,gateAngle(f));moveTrain?.(nose(frame),f);
    rail.visible=nose(frame)>-68&&nose(frame)<65;
    motes.update(f);
    const cue=active(frame);
    look.rim.color.set("#78b4ff");look.rim.intensity=1.55;
    if(cue)applyAnimeRimShift(look.rim,"#78b4ff",1.55,evaluateAnimeMode(frame,cue));
    const site={...look.site(),ambient:"#efced0",color:"#ffe0b6"};
    const bodies=cast(actors,movingProps,a,camera,d.id,site,frame);
    grit.visible=d.id==="vault";
    if(grit.visible){
      for(let i=0;i<24;i++){
        const id=(i<12?"R":"L")+(i%12);
        const row=getBakedPose(landingBake,id,f-1049);
        piece.position.fromArray(row);piece.quaternion.fromArray(row,3);
        piece.scale.set(1,.78,.86);piece.updateMatrix();grit.setMatrixAt(i,piece.matrix);
      }
      grit.instanceMatrix.needsUpdate=true;
    }
    const ink=inkGraphicObject(movingProps,true);
    for(const fx of effects){
      fx.update(f,camera);
      if(landing.has(fx)&&d.id!=="vault")fx.mesh.visible=false;
    }
    const ribbons:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[]=[];
    if(f>1059&&f<1079){
      // Two tapered ribbons in the sagittal plane, depth-tested against Ben.
      const {lift,z}=flight(f),angle=flipAngle(f);
      const opacity=ramp(f,1059,1065)*(1-ramp(f,1071,1079));
      for(const [radius,width,delay,sweep,color] of [[.91,.035,.24,3.78,0xfffaf1],[.96,.016,.56,2.65,0xffbf56]]){
        const v:number[]=[],ix:number[]=[];
        for(let i=0;i<=60;i++){
          const u=i/60,t=angle-delay-u*sweep;
          for(const side of [-1,1]){
            const r=radius+side*width*Math.sin(Math.PI*u)*(1-u);
            v.push(-.07,.785+1.565*lift+r*Math.cos(t),z+r*Math.sin(t));
          }
          const b=2*i;
          if(i)ix.push(b-2,b-1,b,b-1,b+1,b);
        }
        const geo=new T.BufferGeometry();
        geo.setAttribute("position",new T.Float32BufferAttribute(v,3));geo.setIndex(ix);
        const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:.81*opacity,
          side:T.DoubleSide,depthWrite:false,toneMapped:false});
        const ribbon=new T.Mesh(geo,mat);scene.add(ribbon);ribbons.push(ribbon);
      }
    }
    look.update({camera,heroWorldPos:d.id==="vault"?V(...d.ben.head):V(...d.target)});
    previous=()=>{
      for(const r of ribbons){r.removeFromParent();r.geometry.dispose();r.material.dispose();}
      ink.dispose();bodies.people.forEach(disposeCharacter);
      movingProps.traverse(o=>{
        if(o instanceof T.Mesh){
          if(o.geometry instanceof T.TubeGeometry||o.geometry instanceof T.TorusGeometry||
            o.geometry instanceof T.PlaneGeometry||o.geometry instanceof T.SphereGeometry)o.geometry.dispose();
          if(o.material.transparent)o.material.dispose();
        }
        if(o instanceof T.Sprite)o.material.dispose();
      });
      actors.clear();movingProps.clear();
    };
  }
  const focus=V(...shot.camera.fromTarget!);
  const materials=new Set<T.Material>(),geos=new Set<T.BufferGeometry>();
  let disposed=false;
  let releaseProbes=()=>{};
  const ready=Promise.all([texturesReady(),setSky(scene,gl,staticFile("sky/qwantani_sunset_puresky_2k.hdr"),sun,
    {env:.56,bg:.95,blur:0,envCap:2})]).then(([,sky])=>{
    if(disposed){sky.tex.dispose();sky.env.dispose();return;}
    // Grade the real HDR sky separately from the capped lighting probe.
    const img=sky.tex.image as unknown as {data:Float32Array;width:number;height:number};
    const low=V(2.8,.58,.078),high=V(.105,.041,.18);
    const noise=new Float32Array(65536);
    for(let i=0;i<noise.length;i++)noise[i]=a.rnd();
    function sample(x:number,y:number){
      const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
      const n=(x:number,y:number)=>noise[(x&255)+256*(y&255)];
      return (n(i,j)*(1-u)+n(i+1,j)*u)*(1-v)+(n(i,j+1)*(1-u)+n(i+1,j+1)*u)*v;
    }
    for(let row=0;row<img.height;row++){
      const y=(.5-row/img.height)*Math.PI;
      const base=low.clone().lerp(high,T.MathUtils.smoothstep(y,.065,.55));
      for(let col=0;col<img.width;col++){
        const k=4*(row*img.width+col);
        const lum=(img.data[k]*.3+img.data[k+1]*.59+img.data[k+2]*.11);
        const value=T.MathUtils.clamp(Math.pow(lum,.76),.27,1.25);
        const u=col/74,v=row/11+Math.sin(col*.014)*.52;
        const cloud=.55*sample(u,v)+.28*sample(2*u,2*v)+.17*sample(5*u,5*v);
        const t=T.MathUtils.smoothstep(cloud,.57,.64);
        const edge=.52*T.MathUtils.smoothstep(cloud,.54,.58)*(1-t);
        const pen=1-t*.48;
        img.data[k]=base.x*value*pen+edge+t*.114;
        img.data[k+1]=base.y*value*pen+edge*.39+t*.032;
        img.data[k+2]=base.z*value*pen+edge*.17+t*.068;
      }
    }
    sky.tex.needsUpdate=true;
    if(moving)releaseProbes=reflectStreet(gl,scene,a,[actors,movingProps,rail,barrier]);
    const bad=a.maps.flatMap(m=>checkGraphicMaps(m).errors);
    if(bad.length)throw Error("Missing 2K maps: "+bad.join());
    const report=runRealismGate({scene,characterGroups:grounded,requireEnvironment:true});
    console.log("SET CHECK",view,a.maps.length,"PBR sets",gl.domElement.width,gl.domElement.height,report.lines.join(" / "));
    if(!report.pass)throw Error(report.lines.join());
    look.update({camera,heroWorldPos:focus});
  });
  return {ready,render:(f)=>{if(moving)animate(f);look.render();},dispose(){
    previous();releaseProbes();effects.forEach(fx=>fx.dispose());
    grit.removeFromParent();grit.dispose();grit.geometry.dispose();grit.material.dispose();
    disposed=true;
    for(const ink of outlines)ink.dispose();
    for(const root of [town,props,rail,barrier,actors,movingProps]){
      root.traverse(o=>{
        if(o instanceof T.InstancedMesh)o.dispose();
        if(o instanceof T.Mesh||o instanceof T.Sprite){
          geos.add(o.geometry);
          for(const m of [o.material].flat())materials.add(m);
        }
      });
      root.removeFromParent();
    }
    geos.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
    scene.environment?.dispose();
    if(scene.background instanceof T.Texture)scene.background.dispose();
    people.forEach(disposeCharacter);actors.removeFromParent();motes.dispose();look.dispose();
  }};
};
function frameNumber(view:string){return [180,645,800,1200,1450,690,290,1040,662]["ABCDEFGHI".indexOf(view)];}
