import * as THREE from "three";
import {solvePose, type Pose3} from "../kit/character/skeleton";

/** Measure the solved pose, not the animator's uncorrected target.
 * Positions and floor are D. Evaluate yaw relative to the actual camera. */
export function checkActionPose(pose:Pose3, cameraD:THREE.Vector3, floorD=0, metresPerD=.5) {
  const view = cameraD.clone().sub(new THREE.Vector3(...pose.hips));
  const j = solvePose(pose,view.clone().normalize());
  const yaw = THREE.MathUtils.radToDeg(Math.atan2(view.dot(j.right),view.dot(j.front)));
  const errors:string[]=[];
  const points=[j.head,j.chin,j.elbowR,j.elbowL,j.kneeR,j.kneeL,j.ankleR,j.ankleL,j.handR,j.handL];
  if (!Number.isFinite(yaw) || points.some(p=>!p.toArray().every(Number.isFinite))) errors.push("NONFINITE");
  if (Math.abs(yaw)>55.00001) errors.push("YAW");
  for (const side of ["R","L"] as const) {
    const ankle = j[`ankle${side}`], toe = j[`toe${side}`];
    if (Math.min(ankle.y,toe.y)<floorD+.03) errors.push("FLOOR_"+side);
    const target=pose[`foot${side}`].p;
    if (target[1]<=floorD+.035 && ankle.distanceTo(new THREE.Vector3(...target))*metresPerD>.004)
      errors.push("PLANT_"+side);
    if (j[`hand${side}`].distanceTo(new THREE.Vector3(...pose[`hand${side}`]))*metresPerD>.015)
      errors.push("REACH_"+side);
  }
  return {pass:errors.length===0,errors,j,yaw};
}

/** Check the actual loaded textures after texturesReady(), including optional AO. */
export function checkGraphicMaps(mat:THREE.MeshStandardMaterial) {
  const errors:string[]=[];
  for (const key of ["map","normalMap","roughnessMap","aoMap"] as const) {
    const img=mat[key]?.image as {width:number;height:number}|undefined;
    if (!img || Math.max(img.width,img.height)!==2048 || Math.min(img.width,img.height)<=0) errors.push(key);
  }
  return {pass:!errors.length,errors};
}
