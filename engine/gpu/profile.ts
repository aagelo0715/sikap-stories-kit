// PHASE 12 · GPU PERFORMANCE PROFILES & ANGLE HARDWARE VERIFICATION (RTX 2050 4GB VRAM)
import type * as THREE from "three";
import type { QualityProfileId } from "../schema";

export interface GpuProfileConfig {
  id: QualityProfileId;
  label: string;
  renderScale: number;
  shadowMapSize: number;
  maxTextureSize: number;
  maxVfxParticles: number;
  concurrency: number;
  glBackend: "angle";
  antialias: boolean;
  targetSecPerFrame: { preferred: [number, number]; acceptableMax: number };
}

export const GPU_PROFILES: Record<QualityProfileId, GpuProfileConfig> = {
  preview_540p: {
    id: "preview_540p",
    label: "540x960 Fast Preview",
    renderScale: 0.5,
    shadowMapSize: 1024,
    maxTextureSize: 512,
    maxVfxParticles: 24,
    concurrency: 1,
    glBackend: "angle",
    antialias: true,
    targetSecPerFrame: { preferred: [0.06, 0.10], acceptableMax: 0.14 },
  },
  rtx2050_4gb: {
    id: "rtx2050_4gb",
    label: "1080x1920 RTX 2050 4GB VRAM Production Profile",
    renderScale: 1.0,
    shadowMapSize: 2048,
    maxTextureSize: 512,
    maxVfxParticles: 40,
    concurrency: 1,
    glBackend: "angle",
    antialias: true,
    targetSecPerFrame: { preferred: [0.133, 0.150], acceptableMax: 0.166 },
  },
  master_1080p: {
    id: "master_1080p",
    label: "1080x1920 High Quality Master",
    renderScale: 1.0,
    shadowMapSize: 4096,
    maxTextureSize: 1024,
    maxVfxParticles: 48,
    concurrency: 1,
    glBackend: "angle",
    antialias: true,
    targetSecPerFrame: { preferred: [0.133, 0.155], acceptableMax: 0.180 },
  },
};

export interface WebGlAdapterInfo {
  vendor: string;
  renderer: string;
  unmaskedVendor: string;
  unmaskedRenderer: string;
  isAngle: boolean;
  isNvidia: boolean;
  isHardwareAccelerated: boolean;
  isSoftwareFallback: boolean;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

const SOFTWARE_PATTERNS = [/swiftshader/i, /llvmpipe/i, /software/i, /microsoft basic render/i, /mesa offscreen/i];

/** Probes the active WebGL context to verify real ANGLE hardware acceleration (detects silent SwiftShader fallback). */
export function inspectWebGlAdapter(gl: THREE.WebGLRenderer): WebGlAdapterInfo {
  const ctx = gl.getContext();
  const vendor = String(ctx.getParameter(ctx.VENDOR) ?? "");
  const renderer = String(ctx.getParameter(ctx.RENDERER) ?? "");
  const dbg = ctx.getExtension("WEBGL_debug_renderer_info");
  const unmaskedVendor = dbg ? String(ctx.getParameter(dbg.UNMASKED_VENDOR_WEBGL) ?? vendor) : vendor;
  const unmaskedRenderer = dbg ? String(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? renderer) : renderer;
  const combined = `${vendor} ${renderer} ${unmaskedVendor} ${unmaskedRenderer}`;
  const isSoftwareFallback = SOFTWARE_PATTERNS.some((re) => re.test(combined));
  const isAngle = /angle/i.test(combined);
  const isNvidia = /nvidia|geforce|rtx|gtx/i.test(combined);
  return {
    vendor,
    renderer,
    unmaskedVendor,
    unmaskedRenderer,
    isAngle,
    isNvidia,
    isHardwareAccelerated: !isSoftwareFallback,
    isSoftwareFallback,
    drawCalls: gl.info.render.calls,
    triangles: gl.info.render.triangles,
    geometries: gl.info.memory.geometries,
    textures: gl.info.memory.textures,
  };
}
