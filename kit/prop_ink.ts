// KIT · PROP INK — Thin warm dark-brown (#2B1B12) inverted-hull ink outline for held 3D props & hero foreground objects.
// Uses smoothed averaged vertex normals (from kit/ink.ts) so sharp box/axe/chest corners never split open.
import * as THREE from "three";
import { inkNormals } from "./ink";

export const PROP_INK_HEX = "#2B1B12";

export interface PropInkOpts {
  /** Warm dark-brown ink hex (default #2B1B12) */
  color?: string;
  /** World-space push width in metres (default 0.006 for held props, 0.010 for hero furniture) */
  width?: number;
  /** Clamped minimum screen width in px at 1920h (default 1.3) */
  minPx?: number;
  /** Clamped maximum screen width in px at 1920h (default 3.0 — crisp & thin, never muddy) */
  maxPx?: number;
  /** Optional predicate to skip specific submeshes */
  filter?: (m: THREE.Mesh) => boolean;
}

const VERT = /* glsl */ `
attribute vec3 nInk;
uniform float uW, uMin, uMax;
uniform vec2 uRes;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec4 mvPosition = vec4(position, 1.0);
  vec3 n = nInk;
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
    n = mat3(instanceMatrix) * n;
  #endif
  mvPosition = modelViewMatrix * mvPosition;
  n = normalMatrix * n;
  gl_Position = projectionMatrix * mvPosition;
  vec2 d = n.xy;
  float l = length(d);
  d = l > 1e-5 ? d / l : vec2(0.0);
  float k = uRes.y / 1920.0;
  float px = clamp(uW * projectionMatrix[1][1] * uRes.y * 0.5 / max(gl_Position.w, 1e-3), uMin * k, uMax * k);
  gl_Position.xy += d * px * 2.0 / uRes * gl_Position.w;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
#include <common>
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(uColor, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const _res = new THREE.Vector2(1080, 1920);

/**
 * Adds a thin warm dark-brown (#2B1B12) inverted-hull outline to every opaque mesh inside a held prop or hero object.
 * Returns the created outline meshes + material for explicit GPU disposal.
 */
export function addPropInkOutline(
  root: THREE.Object3D,
  opts: PropInkOpts = {}
): { outlines: THREE.Mesh[]; material: THREE.ShaderMaterial; dispose: () => void } {
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.BackSide,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uColor: { value: new THREE.Color(opts.color ?? PROP_INK_HEX) },
      uW: { value: opts.width ?? 0.0065 },
      uMin: { value: opts.minPx ?? 1.3 },
      uMax: { value: opts.maxPx ?? 3.0 },
      uRes: { value: _res },
    },
  });

  const targets: THREE.Mesh[] = [];
  const walk = (ob: THREE.Object3D) => {
    if (ob.userData.noInk || ob.userData.isInk) return;
    const me = ob as THREE.Mesh;
    if (me.isMesh && !(ob as unknown as { isSprite?: boolean }).isSprite) targets.push(me);
    for (const c of ob.children) walk(c);
  };
  walk(root);

  const outlines: THREE.Mesh[] = [];
  for (const me of targets) {
    const mt = (Array.isArray(me.material) ? me.material[0] : me.material) as THREE.Material & { isShaderMaterial?: boolean };
    if (!mt || mt.transparent || mt.isShaderMaterial || !me.visible) continue;
    if (opts.filter && !opts.filter(me)) continue;
    inkNormals(me.geometry);
    const out = me instanceof THREE.InstancedMesh
      ? new THREE.InstancedMesh(me.geometry, mat, me.count)
      : new THREE.Mesh(me.geometry, mat);
    if (out instanceof THREE.InstancedMesh && me instanceof THREE.InstancedMesh) {
      out.instanceMatrix = me.instanceMatrix;
    }
    out.userData.isInk = true;
    out.castShadow = false;
    out.receiveShadow = false;
    out.frustumCulled = me.frustumCulled;
    out.renderOrder = me.renderOrder;
    out.onBeforeRender = (r) => {
      if (out instanceof THREE.InstancedMesh && me instanceof THREE.InstancedMesh) out.count = me.count;
      r.getDrawingBufferSize(_res);
    };
    me.add(out);
    outlines.push(out);
  }

  return {
    outlines,
    material: mat,
    dispose: () => {
      for (const o of outlines) {
        o.removeFromParent();
        if (o instanceof THREE.InstancedMesh) o.dispose();
      }
      mat.dispose();
    },
  };
}
