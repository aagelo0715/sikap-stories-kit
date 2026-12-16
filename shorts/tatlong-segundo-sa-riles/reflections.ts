import * as T from "three";
import type {Art} from "./art";

/** Bake two local, linear HDR street probes once per scene, with no actors or moving lights.
 * The filtered cubemaps respond to the view vector, surface normals and roughness each frame. */
export function reflectStreet(gl:T.WebGLRenderer,scene:T.Scene,art:Art,hide:T.Object3D[]){
  const generator=new T.PMREMGenerator(gl);
  const hidden=hide.map(o=>o.visible);
  const targets:T.WebGLRenderTarget[]=[];
  function capture(x:number,y:number,z:number){
    const cube=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType});
    const lens=new T.CubeCamera(.075,150,cube);
    lens.position.set(x,y,z);
    try{
      lens.update(gl,scene);
      const env=generator.fromCubemap(cube.texture);
      targets.push(env);
      return env.texture;
    }finally{cube.dispose();}
  }
  try{
    hide.forEach(o=>o.visible=false);
    const shops=capture(.69,.87,-7.6);
    const line=capture(.2,1.18,-.14);
    const bind=(m:T.MeshStandardMaterial,env:T.Texture,intensity:number)=>{
      m.envMap=env;m.envMapIntensity=intensity;m.needsUpdate=true;
    };
    bind(art.pail,shops,1.78);
    bind(art.chrome,shops,1.55);
    bind(art.railHead,line,1.36);
    bind(art.frameMetal,line,1.63);
    bind(art.iron,line,.78);
    for(const m of art.maps){
      if(!m.metalness)continue;
      // Keep the original 2K wear, normal and occlusion. Paint has a broader lobe than trim.
      const weathered=m===art.rust;
      m.roughness=weathered?.79:.59;
      m.normalScale.setScalar(weathered?.63:.36);
      bind(m,line,weathered?.87:1.23);
    }
  }finally{
    hide.forEach((o,i)=>o.visible=hidden[i]);generator.dispose();
  }
  return ()=>targets.forEach(t=>t.dispose());
}
