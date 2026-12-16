import type {BakeSpec} from "../../kit/cinema/physics_bake";
// A small joint and contact fixture, separate from episode lock files.
export const exampleBake:BakeSpec={
  frames:48,prerollFrames:60,timeScale:f=>f>=16&&f<27?.25:1,
  bodies:[
    {id:"floor",type:"fixed",position:[0,-.1,0],shape:{box:[8,.1,8]}},
    {id:"hand",type:"kinematicPositionBased",character:true,position:[0,2,0],shape:{ball:.06},
      poseAt:f=>[.1*Math.sin(.12*f),2,0,0,0,0,1]},
    {id:"pail",type:"dynamic",position:[0,1.4,0],shape:{box:[.16,.2,.16]},mass:1},
    {id:"ball",type:"dynamic",position:[2,.86,0],shape:{ball:.18}},
    {id:"hanger",type:"dynamic",position:[-.6,2,0],shape:{ball:.095}},
    {id:"spring",type:"dynamic",position:[.72,2,0],shape:{ball:.08}}
  ],
  joints:[
    {type:"spherical",a:"hand",b:"pail",anchorA:[0,0,0],anchorB:[0,.6,0],detachAtFrame:12},
    {type:"revolute",a:"hand",b:"hanger",anchorA:[-.3,0,0],anchorB:[.3,0,0],axis:[0,0,1]},
    {type:"spring",a:"hand",b:"spring",anchorA:[0,0,0],anchorB:[0,0,0],restLength:.72,stiffness:30,damping:1.5}
  ],
  applyImpulse:[{id:"pail",frame:12,impulse:[1,1.6,0]}]
};
