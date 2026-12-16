import * as THREE from "three";
import {clamp} from "./character/motion";
import {FLIP_BEATS,vaultJump} from "./character/acting";
import type {V3} from "./character/skeleton";

/** The actor helpers use head diameters. Particle positions are metres. */
export function flipLandingFx(start:number,origin:V3,turn:number,distance=4.2,metresPerD=.5){
  const pose=vaultJump(origin,turn,FLIP_BEATS.landing/39,distance,"frontFlip");
  return [pose.footR,pose.footL].map(({p},i)=>createActionFx({kind:"dust",frame:start+FLIP_BEATS.landing,
    origin:new THREE.Vector3(...p).multiplyScalar(metresPerD),speed:1.75,soften:true,seed:start+47*i,count:34}));
}

export type ActionEffect = "taho" | "arnibal" | "gravel" | "dust" | "sparks" | "wind";
export interface Burst {
  kind: ActionEffect;
  frame: number;
  origin: THREE.Vector3; // metres, Y up
  seed?: number;
  count?: number;
  speed?: number; // simulation seconds per screen second
  direction?: 1 | -1; // wind and train travel along local X
  ground?: number;
  soften?: boolean;
  loopFrames?:number;
}

const palette = {
  taho: "#fff6de", arnibal: "#ad480b", gravel: "#735748",
  dust: "#c39773", sparks: "#ff7519", wind: "#ffe5c6",
};

function softCloud() {
  const pixels = new Uint8Array(32*32*4);
  for (let i=0; i<1024; i++) {
    const d = Math.hypot(i%32-15.5, Math.floor(i/32)-15.5)/16;
    pixels.set([255,255,255,Math.round(255 * clamp(1-d*d)**3)], i*4);
  }
  const texture = new THREE.DataTexture(pixels,32,32);
  texture.needsUpdate = true;
  return texture;
}

/** One draw per burst. Orient the parent group along the rails for wind/sparks. */
export function createActionFx(cue: Burst) {
  const {kind, origin, count=48, speed=1, seed=17, direction=1, ground=0} = cue;
  const dust = kind==="dust", spark = kind==="sparks", wind = kind==="wind";
  const liquid = kind==="taho" || kind==="arnibal";
  const glow = spark || wind;
  // Revolve around Y, then align the rounded nose to local +X (the flight axis).
  const drop = () => new THREE.LatheGeometry(
    [[0,-1],[.17,-.63],[.52,-.14],[.90,.24],[1,.48],[.86,.74],[.49,.93],[0,1]]
      .map(([r,y]) => new THREE.Vector2(r,y)), 10
  ).rotateZ(-Math.PI / 2);
  const geo = liquid ? drop() : dust ? new THREE.PlaneGeometry() : kind==="gravel" ?
    new THREE.DodecahedronGeometry(1) : new THREE.SphereGeometry(1,10,7);
  const cloud = dust ? softCloud() : null;
  const material = glow || dust ? new THREE.MeshBasicMaterial({
    color:palette[kind], transparent:true, opacity:dust ? .27 : wind ? .36 : 1,
    depthWrite:false, blending:dust ? THREE.NormalBlending : THREE.AdditiveBlending,
    map:cloud, side:THREE.DoubleSide,
  }) : liquid ? new THREE.MeshPhysicalMaterial({
    color: palette[kind], roughness: .08, clearcoat: .85, clearcoatRoughness: .12,
  }) : new THREE.MeshStandardMaterial({color:palette[kind], roughness:.94});
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.name = kind;
  mesh.frustumCulled = false;
  mesh.userData.noInk = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.visible = false;
  const temp = new THREE.Object3D();
  const axis = new THREE.Vector3(1,0,0);
  const velocity = new THREE.Vector3();
  const particles = Array.from({length:count}, (_,i) => {
    const rand = (n:number) => {
      const x = Math.sin(seed*97 + i*173 + n*43.7)*43758.5453;
      return x-Math.floor(x);
    };
    const angle = rand(1)*Math.PI*2;
    const radial = .4+rand(2)*1.9;
    const vx = glow ? direction*(wind ? 14 : 6)*(1+rand(3)) : Math.cos(angle)*radial;
    const vy = wind ? 0 : dust ? .35+rand(4)*.55 : (liquid ? 2 : .7)+rand(4)*2.4;
    const vz = Math.sin(angle)*radial*(glow ? .15 : 1);
    const offset = wind ? new THREE.Vector3(-direction*rand(5)*4,rand(6)*2.4,rand(7)-.5) : new THREE.Vector3();
    // Stratify the launch order so even small bursts have a few thick strands.
    const core = liquid && (i * 7) % 10 < 3;
    const life = liquid ? (core ? .78 : .26) + .36 * rand(8) : (wind ? .35 : spark ? .4 : dust ? 1.3 : 1.1)*(.72+.28*rand(8));
    const radius = liquid ? (core ? .019 + .018*rand(9) : .003 + .009*rand(9)) : (.5+rand(9))*(dust ? .52 : glow ? .007 : .025);
    if (spark) mesh.setColorAt(i, i%3 ? new THREE.Color(5,2,1) : new THREE.Color(6,14,90));
    return {vx,vy,vz,offset,life,radius,core,tint:spark&&cue.soften?(i%3?new THREE.Color(3.5,1.65,.85):new THREE.Color(4.5,9,63)):null,lag:rand(10)*(glow ? .24 : .06)};
  });

  function update(frame:number, camera?:THREE.Camera, fps=30) {
    const elapsed = (frame-cue.frame)*speed/fps;
    const gravity = wind || dust ? 0 : 9.81;
    let live = 0;
    if (dust && camera) {
      mesh.getWorldQuaternion(temp.quaternion).invert().multiply(camera.getWorldQuaternion(new THREE.Quaternion()));
    }
    for (const p of particles) {
      let t = elapsed-p.lag;
      if(cue.loopFrames){
        const period=cue.loopFrames*speed/fps;
        t=((t%period)+period)%period;
      }
      if (t<0 || t>=p.life) continue;
      velocity.set(p.vx,p.vy-gravity*t,p.vz);
      temp.position.copy(origin).add(p.offset).addScaledVector(velocity,t);
      temp.position.y += .5*gravity*t*t;
      if (temp.position.y < ground) continue;
      const fadeIn=cue.soften?THREE.MathUtils.smoothstep(t,0,dust?.12:liquid?.046:.065):1;
      const floorFade=cue.soften&&!wind&&!dust&&velocity.y<0?THREE.MathUtils.smoothstep(temp.position.y-ground,0,spark?.048:.09):1;
      const r = p.radius*clamp((p.life-t)/.16)*fadeIn*floorFade;
      // The live list compacts as particles expire. Keep each spark's core color with its trajectory.
      if(spark&&cue.soften)mesh.setColorAt(live,p.tint!);
      if (dust) temp.scale.setScalar(r*(.4+2*t));
      else {
        const stretch = wind ? 115 : spark ? 13 : liquid ? 1.6 + velocity.length() * .72 : 1.35;
        temp.scale.set(r*stretch, p.core ? .58*r : r, r);
        if (liquid || glow) temp.quaternion.setFromUnitVectors(axis,velocity.normalize());
        else temp.rotation.set(t*13,p.vy,t*9);
      }
      temp.updateMatrix();
      mesh.setMatrixAt(live++,temp.matrix);
    }
    if(cue.soften&&mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.count = live;
    mesh.visible = live>0;
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {mesh, update, dispose() {
    mesh.removeFromParent();
    mesh.dispose();
    geo.dispose();
    cloud?.dispose();
    material.dispose();
  }};
}
