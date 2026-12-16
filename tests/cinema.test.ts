import * as T from "three";
import {ANIME_HAIR,makeSculptedHair} from "../kit/cinema/hair";
import {driveHairBones,fitHairGlb,loadHairGlb,hairGlbAt} from "../kit/character/hair_deck";
import {HEADPROPS,makeHeadprop,tuckCrown} from "../kit/cinema/headprops";
import {COLLARS} from "../kit/cinema/clothes";
import {buildCharacter,disposeCharacter} from "../kit/cinema/build";
import {syncActor} from "../shorts/sync-check/cast";
import {bakePhysics} from "../kit/cinema/physics_bake";
import {getBakedPose,physicsShotKey} from "../kit/cinema/physics_playback";
import {exampleBake} from "../shorts/sync-check/bake";
import {vaultJump,flipPitch} from "../kit/character/acting";
import {flipLandingFx} from "../kit/action_fx";
import {checkActionPose} from "../checkers/action_gate";
import {runRealismGate} from "../checkers/realism_gate";
import {checkCharacterStaging} from "../checkers/contacts";
import {ANIME_DEAD_ZONE} from "../kit/anime_mode";
import {hashObject} from "../engine/version";
import {SanitizeHdrPass} from "../kit/postfx";
import {beveledBox} from "../kit/materials";

const meshes=(root:T.Object3D)=>{
  const list:T.Mesh[]=[];root.traverse(m=>{if(m instanceof T.Mesh)list.push(m);});return list;
};
export async function cinemaTests(record:(id:string,pass:boolean,metric:string)=>void){
  const V=T.Vector3;
  const locks=new Set<string>();
  for(const preset of ANIME_HAIR){
    const make=(f:number)=>makeSculptedHair({preset,color:"#231728"},[1,1,1],f);
    const hair=make(27),all=meshes(hair),strands=all.filter(m=>m.name==="creased_lock");
    const hash=(root:T.Object3D)=>hashObject(meshes(root).filter(m=>m.name==="creased_lock")
      .map(m=>Array.from(m.geometry.attributes.position.array.slice(0,81))));
    const digest=hash(hair);
    locks.add(digest);
    const roots=strands.every(m=>{
      const p=m.geometry.attributes.position;
      let min=Infinity;
      for(let i=0;i<p.count;i++)min=Math.min(min,Math.hypot(p.getX(i),p.getY(i)/.93,p.getZ(i)));
      return m.castShadow&&m.geometry.userData.sectionPoints===5&&min<=.503;
    });
    record(preset,roots&&strands.length>8&&all.every(m=>m.geometry.type!=="ConeGeometry")&&
      hash(make(27))===digest&&hash(make(6))!==digest,strands.length+" creased locks, root contacts="+roots);
  }
  record("20 distinct hairstyles",locks.size===20,"unique meshes="+locks.size);
  const caps=ANIME_HAIR.map(preset=>makeSculptedHair({preset,color:"#513326"},[1,1,1],23));
  for(const preset of HEADPROPS){
    const prop=makeHeadprop({preset},23);
    let escaped=0,points=0;
    for(const template of caps){
      const hair=template.clone();
      tuckCrown(hair,{preset});
      for(const m of meshes(hair)){
        const pos=m.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          const y=pos.getY(i);
          if(y>=.127&&(preset!=="headband_cloth"||y<=.259)){
            points++;
            if(Math.hypot(pos.getX(i),y/.93,pos.getZ(i))>.504)escaped++;
          }
        }
        m.geometry.dispose();
      }
    }
    const ms=meshes(prop);
    record(preset,points>50&&!escaped&&ms.some(m=>m.material instanceof T.MeshStandardMaterial)&&
      ms.some(m=>m.material instanceof T.MeshBasicMaterial&&m.material.color.getHexString()==="1a110e"),"20 styles, escaped="+escaped+"/"+points);
  }
  const root=new T.Group(),b=new T.Bone(),tip=new T.Bone();
  b.name="HairGen_root";tip.position.y=-1;b.add(tip);root.add(b);
  root.add(new T.Mesh(new T.SphereGeometry(2)));
  driveHairBones(root,32);const q=b.quaternion.clone();driveHairBones(root,1);driveHairBones(root,32);
  const fit=fitHairGlb(root,{url:"mock.glb"},4);
  record("HairDeck seek and fit",q.equals(b.quaternion)&&Math.abs(q.x)>.00001&&Math.abs(fit.scale.x-.255)<1e-5,"synthetic bone chain");
  // Construct a self-contained binary glTF in memory so CI needs no model download.
  const manifest=JSON.stringify({asset:{version:"2.0"},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    buffers:[{byteLength:36}],bufferViews:[{buffer:0,byteLength:36}],
    accessors:[{bufferView:0,componentType:5126,count:3,type:"VEC3",min:[-1,0,0],max:[1,1,0]}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}]});
  const json=Buffer.from(manifest.padEnd(Math.ceil(manifest.length/4)*4));
  const glb=Buffer.alloc(28+json.length+36);
  [0x46546c67,2,glb.length,json.length,0x4e4f534a].forEach((v,i)=>glb.writeUInt32LE(v,4*i));
  json.copy(glb,20);glb.writeUInt32LE(36,20+json.length);glb.writeUInt32LE(0x004e4942,24+json.length);
  [-1,0,0,1,0,0,0,1,0].forEach((v,i)=>glb.writeFloatLE(v,28+json.length+4*i));
  const spec={url:"fixture.glb"};
  await loadHairGlb(spec,glb.buffer as ArrayBuffer);
  const mesh=hairGlbAt(spec,7),bounds=new T.Box3().setFromObject(mesh);
  record("GLB binary import",Math.abs(bounds.getSize(new V()).x-1.02)<1e-6&&meshes(mesh)[0].castShadow,"synthetic binary glTF");
  for(const collar of COLLARS){
    const {pose,style}=syncActor(0);
    const c=buildCharacter(pose,{...style,collar},{cam:[0,2,7],light:[-1,.5,1]});
    const ms=meshes(c),sleeves=ms.filter(m=>m.userData.characterSleeve),legs=ms.filter(m=>m.userData.shortsSide);
    let reverse=0;
    for(const m of sleeves){
      const g=m.geometry,idx=g.index.array,p=g.attributes.position,n=g.attributes.normal;
      for(let i=0;i<idx.length;i+=3){
        const a=new V().fromBufferAttribute(p,idx[i]),b=new V().fromBufferAttribute(p,idx[i+1]),d=new V().fromBufferAttribute(p,idx[i+2]);
        if(b.sub(a).cross(d.sub(a)).dot(new V().fromBufferAttribute(n,idx[i]))<=0)reverse++;
      }
    }
    let seam=0;
    for(const i of [0,16,33,49,66,82,99,115]){
      const [a,b]=legs.map(l=>new V().fromBufferAttribute(l.geometry.attributes.position,i));
      seam=Math.max(seam,a.distanceTo(b));
    }
    const cotton=[...sleeves,...legs,...ms.filter(m=>m.name==="continuous_shirt")].every(m=>
      m.material instanceof T.MeshStandardMaterial&&m.material.roughness>=.88&&m.material.roughness<=.95&&m.material.normalScale.equals(new T.Vector2(.18,.18)));
    record(collar,cotton&&sleeves.length===2&&legs.length===2&&legs[0].material===legs[1].material&&seam<1e-6&&
      !reverse&&!!c.getObjectByName(collar)&&ms.filter(m=>m.name==="ink_fold").length===4,
      "reversed triangles="+reverse+", waist gap="+seam);
    if(collar==="polo_collar"){
      const leaves=ms.filter(m=>m.name==="polo_flap");
      const buttons=ms.filter(m=>m.name==="polo_button");
      const bounds=(m:T.Mesh)=>{
        m.updateMatrix();
        m.geometry.computeBoundingBox();
        return m.geometry.boundingBox!.clone().applyMatrix4(m.matrix);
      };
      const buttonTop=Math.max(...buttons.map(m=>bounds(m).max.y));
      const tips=leaves.map(m=>bounds(m).min.y);
      const edges=ms.filter(m=>m.name==="polo_ink");
      const clear=leaves.every(m=>{
        const p=m.geometry.attributes.position;
        const sign=Math.sign(p.getX(0));
        for(let i=0;i<p.count;i++)if(sign*p.getX(i)<=.033)return false;
        return true;
      });
      record("Polo tips and placket",leaves.length===2&&buttons.length===3&&clear&&
        Math.min(...tips)>buttonTop&&edges.length>0&&edges.every(m=>m.material instanceof T.MeshBasicMaterial&&m.material.color.getHex()===0x1e1410)
        &&ms.filter(m=>m.name==="polo_contact_shadow").length===2,
        "button clearance D="+(Math.min(...tips)-buttonTop).toFixed(3));
      record("Sleeve cuff orientation",sleeves.length===2&&sleeves.every(m=>{
        const uv=m.geometry.attributes.uv;
        return uv.getY(0)===1&&uv.getY(uv.count-1)===0;
      }),"Canvas top at shoulder, cuff at distal end");
    }
    if(collar==="crew_neck"){
      const ribs=ms.filter(m=>m.name==="crew_rib");
      const geo=ribs[0]?.geometry;
      record("Closed crew rib",ribs.length===1&&geo instanceof T.TubeGeometry&&geo.parameters.closed&&
        geo.parameters.path.getPoint(0).distanceTo(geo.parameters.path.getPoint(1))<1e-6,
        "continuous rib count="+ribs.length);
    }
    disposeCharacter(c);
  }
  let gap=Infinity,errors=new Set<string>();
  for(let i=0;i<=156;i++){
    const pose=vaultJump([0,0,0],0,i/156,4.2,"frontFlip");
    const {j,errors:list}=checkActionPose(pose,new V(2,2,15));
    list.forEach(e=>errors.add(e));
    for(const p of [j.ankleR,j.toeR,j.ankleL,j.toeL,j.head,j.kneeL,j.kneeR,j.handL,j.handR,j.elbowL,j.elbowR]){
      const r=p===j.head?.34:.06;
      if(Math.abs(p.z*.5-1.05)<r+.05)gap=Math.min(gap,p.y*.5-r-1.13);
    }
  }
  const burst=flipLandingFx(0,[0,0,0],0);
  burst.forEach(b=>b.update(34));const before=burst.every(b=>!b.mesh.visible);
  burst.forEach(b=>b.update(37));
  record("vault front flip",!errors.size&&Number.isFinite(gap)&&gap>.1&&flipPitch(19)===Math.PI&&flipPitch(33)===2*Math.PI&&
    before&&burst.every(b=>b.mesh.visible),"min gap m="+gap+" "+[...errors].join());
  burst.forEach(b=>b.dispose());
  const bad=new T.Scene(),m=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());m.name="hero_prop";bad.add(m);
  const fail=runRealismGate({scene:bad,requireEnvironment:false});
  const alpine=new T.Scene();alpine.name="alpine_meadow";
  const panel=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());panel.name="signboard";alpine.add(panel);
  const rounded=new T.Mesh(beveledBox(1,1,1),new T.MeshStandardMaterial());rounded.name="heroProp";alpine.add(rounded);
  const valid=runRealismGate({scene:alpine,requireEnvironment:false}).pass;
  panel.name="pineTree";
  record("distinguish pine and alpine",valid&&!runRealismGate({scene:alpine,requireEnvironment:false}).pass,
    "bevel and signboard allowed, raw pine box rejected");
  const seated=(y:number)=>checkCharacterStaging({frames:4,cuts:[0],seatedFeet:[{name:"sole",foot:()=>[0,y,0]}]}).pass;
  const sanitize=new SanitizeHdrPass();
  record("realism and staging negatives",fail.checks[0].status==="FAIL"&&seated(0)&&!seated(.04)&&
    ANIME_DEAD_ZONE.ryFrac===.35&&ANIME_DEAD_ZONE.rxFrac===.38&&sanitize.enabled,"raw hero box + floating seated foot rejected");
  sanitize.dispose();
  const a=await bakePhysics(exampleBake),bake=await bakePhysics(exampleBake);
  const at=(f:number)=>getBakedPose(a,"pail",f);
  const k=physicsShotKey(a,["pail"],0,10);
  const moved=at(30)[0]-at(12)[0]>.1&&at(13)[1]>at(12)[1];
  record("Rapier repeat and seek",JSON.stringify(a)===JSON.stringify(bake)&&moved&&
    [24,3,47,0].every(i=>at(i).length===7&&at(i)===a.tracks.pail[i])&&Math.abs(a.tracks.ball[0][1]-.18)<.01,
    "two 48-frame bakes, spring, revolute, release and impulse, preroll ball="+a.tracks.ball[0][1]);
  const fast=await bakePhysics({...exampleBake,timeScale:1});
  const slow=at(23)[0]<fast.tracks.pail[23][0];
  record("Rapier slow motion and locks",slow&&physicsShotKey(fast,["pail"],0,10)===k&&
    physicsShotKey(fast,["pail"],15,30)!==physicsShotKey(a,["pail"],15,30)&&
    Math.abs(a.tracks.hand[24][0]-.1*Math.sin(24*.12))<1e-5,"IK follows presentation time");
}
