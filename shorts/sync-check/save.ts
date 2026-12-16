import {savePhysicsBake} from "../../kit/cinema/physics_bake";
import {exampleBake} from "./bake";
savePhysicsBake("sync-check",exampleBake).then(bake=>{
  console.log("Saved",Object.keys(bake.tracks).length,"tracks,",bake.frames,"frames");
}).catch(error=>{console.error(error);process.exitCode=1;});
