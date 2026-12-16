import * as THREE from "three";
import { makePbrMaterial, pbrSet } from "./materials";
import { addPropInkOutline } from "./prop_ink";
import { createCinemaPostFx } from "./postfx";
import type { SiteLight } from "./character/paint";

export const graphicSurfaces = {
  asphalt: "asphalt_02", concrete: "concrete_wall_004", wood: "wood_floor_worn",
  steel: "rusty_metal_04", plaster: "plastered_wall_04",
} as const;

// UV-locked, derivative-filtered pen strokes. Use the actual shaded diffuse
// radiance (including PCF and AO), leaving metal glints and emissions intact.
const hatch = `
  vec2 paper = vMapUv;
  float grit = texture2D(roughnessMap, vRoughnessMapUv).g;
  float wobble = sin(paper.y * 73.0) * 0.065 + grit * 0.33;
  vec2 pen = vec2(dot(paper, vec2(89., 61.)), dot(paper, vec2(-56., 94.))) + wobble;
  vec2 aa = max(fwidth(pen), vec2(0.001));
  vec2 line = (1.0 - smoothstep(vec2(0.045), vec2(0.095) + aa, abs(fract(pen)-0.5)))
             * (1.0 - smoothstep(vec2(0.26), vec2(0.65), aa));
  float shade = 1.0 - smoothstep(0.025, 0.38, dot(outgoingLight, vec3(.213,.715,.072)));
  float stain = shade * (0.18 * line.x + 0.14 * shade * line.y + 0.055 * grit);
  outgoingLight = mix(outgoingLight, min(outgoingLight, vec3(.016,.008,.005)), stain);
  outgoingLight = max(outgoingLight, vec3(.009,.007,.006));
  #include <opaque_fragment>
`;

export function graphicMaterial(surface: keyof typeof graphicSurfaces, repeat: [number, number] = [1,1]) {
  const maps = pbrSet(graphicSurfaces[surface], "2k", {withAo: true});
  // Keep UV repeats local to this surface, even when sharing source images.
  const mat = makePbrMaterial({
    ...maps, col: maps.col.clone(), nor: maps.nor.clone(),
    rough: maps.rough.clone(), ao: maps.ao!.clone(),
  }, {repeat, metalness: surface === "steel" ? 0.56 : 0, aoMapIntensity: 0.68});
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", hatch);
  };
  mat.customProgramCacheKey = () => "graphic-hatch-v1";
  mat.addEventListener("dispose", () => {
    for (const map of [mat.map, mat.normalMap, mat.roughnessMap, mat.aoMap]) map?.dispose();
  });
  return mat;
}

export function inkGraphicObject(root: THREE.Object3D, hero = false) {
  return addPropInkOutline(root, hero
    ? {color:"#2B1B12", width:0.006, minPx:1.4, maxPx:2.8}
    : {color:"#1E1410", width:0.009, minPx:1, maxPx:2.1});
}

export function graphicLights(center = new THREE.Vector3()) {
  const key = new THREE.DirectionalLight("#ff984c", 3.3);
  const rim = new THREE.DirectionalLight("#9acbff", 2.4);
  const fill = new THREE.HemisphereLight("#c4b9ef", "#d5805e", 0.85);
  key.position.copy(center).add(new THREE.Vector3(-10, 5, 4));
  rim.position.copy(center).add(new THREE.Vector3(5, 3, -8));
  key.target.position.copy(center);
  rim.target.position.copy(center);
  key.castShadow = true;
  key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera, {left:-10,right:10,top:10,bottom:-10,near:0.1,far:32});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.012;
  key.shadow.bias = -0.00015;
  const group = new THREE.Group();
  group.add(key, key.target, rim, rim.target, fill);
  const site = (): SiteLight => ({
    linearOutput:true, color:"#ffd19d", ambient:"#aaa1c8",
    rim: {dir: rim.position.clone().sub(rim.target.position).normalize().toArray(),
      color: "#" + rim.color.getHexString(), strength: rim.intensity * 0.24},
  });
  return {group, key, rim, site};
}

/** Owns lights and composer. Supply PMREM via setSky and call update with the hero each frame. */
export function createTelltaleLook(gl: THREE.WebGLRenderer, scene: THREE.Scene,
  camera: THREE.PerspectiveCamera, center?: THREE.Vector3, samples=0) {
  const lights = graphicLights(center);
  const previous = {enabled: gl.shadowMap.enabled, type: gl.shadowMap.type, tone: gl.toneMapping};
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  scene.add(lights.group);
  const fx = createCinemaPostFx(gl, scene, camera, {
    samples, aperture:0.00048, maxblur:0.0075, bloomThreshold:1.22, bloomStrength:0.28, vignette:0.13,
  });
  return {...lights, ...fx, dispose() {
    fx.dispose();
    lights.group.removeFromParent();
    lights.key.shadow.dispose();
    gl.shadowMap.enabled = previous.enabled;
    gl.shadowMap.type = previous.type;
    gl.toneMapping = previous.tone;
  }};
}
