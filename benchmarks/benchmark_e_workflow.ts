// PHASE 13 · BENCHMARK E — RENDERING WORKFLOW (MULTI-SHOT LOCKING, SELECTIVE RERENDERING & CACHE REUSE)
// Proves end-to-end: approve shots -> modify shot 2 -> locked shot blocks accidental overwrite ->
// unlock shot 2 -> selective render plan reuses shots 1 & 3 from cache and rerenders ONLY shot 2!
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { FilmSpec } from "../engine/schema";
import { BENCHMARK_D_ACTING } from "./benchmark_d_acting";
import { approveShot, computeShotHashes, recordShotQa, syncLockManifest, unlockShot } from "../engine/pipeline/lock_manifest";
import { frameFilename, planSelectiveRender, writeShotCacheMeta } from "../engine/pipeline/frame_cache";

/** Minimal valid PNG header (with real IHDR width/height) for deterministic cache integrity testing. */
function makeStubPng(width: number, height: number): Buffer {
  const buf = Buffer.alloc(40);
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  sig.forEach((b, i) => (buf[i] = b));
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

export interface BenchmarkEResult {
  pass: boolean;
  steps: { name: string; pass: boolean; details: string }[];
}

export function runBenchmarkEWorkflow(tempRootDir: string): BenchmarkEResult {
  const steps: { name: string; pass: boolean; details: string }[] = [];
  const cacheRoot = join(tempRootDir, "bench_e_cache");
  rmSync(cacheRoot, { recursive: true, force: true });
  mkdirSync(cacheRoot, { recursive: true });

  // Build 3-shot film from Benchmark D + a 3rd shot
  const shot3 = {
    ...BENCHMARK_D_ACTING.shots[0],
    shotId: "bench_e_03_outro_wide",
    title: "Wide classroom closing beat",
    durationFrames: 60,
    seed: 4003,
  };
  const filmV1: FilmSpec = {
    ...BENCHMARK_D_ACTING,
    filmId: "benchmark_e_workflow",
    shots: [BENCHMARK_D_ACTING.shots[0], BENCHMARK_D_ACTING.shots[1], shot3],
  };

  // Step 1: Initial cold cache -> all 3 shots must render
  let manifest = syncLockManifest(filmV1, null, cacheRoot);
  const coldPlan = planSelectiveRender({ film: filmV1, cacheRootDir: cacheRoot, manifest, renderScale: 0.5 });
  steps.push({
    name: "1_cold_cache_renders_all",
    pass: coldPlan.framesToRender === 240 && coldPlan.framesReused === 0,
    details: `toRender=${coldPlan.framesToRender}, reused=${coldPlan.framesReused}`,
  });

  // Populate simulated valid PNG cache for all 3 shots & approve shots 1, 2, 3
  const w = 540, h = 960;
  const stubPng = makeStubPng(w, h);
  for (const s of filmV1.shots) {
    const sDir = join(cacheRoot, s.shotId);
    mkdirSync(sDir, { recursive: true });
    const files: string[] = [];
    for (let i = 0; i < s.durationFrames; i++) {
      const fn = frameFilename(i);
      writeFileSync(join(sDir, fn), stubPng);
      files.push(fn);
    }
    const hashes = computeShotHashes(s, filmV1);
    writeShotCacheMeta(sDir, {
      shotId: s.shotId,
      renderVisualHash: hashes.renderVisualHash,
      durationFrames: s.durationFrames,
      width: w,
      height: h,
      fps: filmV1.fps,
      renderedAt: new Date().toISOString(),
      frameFiles: files,
    });
    recordShotQa(manifest, s.shotId, "pass", "QA passed");
    approveShot(manifest, s.shotId, "director_human", `${sDir}/frame_000000.png`);
  }

  // Step 2: Caption-only change -> 0 3D frames rerendered!
  const filmCaptionEdit: FilmSpec = { ...filmV1, captions: !filmV1.captions };
  const capPlan = planSelectiveRender({ film: filmCaptionEdit, cacheRootDir: cacheRoot, manifest, renderScale: 0.5 });
  steps.push({
    name: "2_caption_only_skips_3d_rerender",
    pass: capPlan.framesToRender === 0 && capPlan.framesReused === 240 && capPlan.captionOnlyChange,
    details: `toRender=${capPlan.framesToRender}, reused=${capPlan.framesReused}, captionOnly=${capPlan.captionOnlyChange}`,
  });

  // Step 3: Modify shot 2 while still locked -> MUST block silent overwrite!
  const filmV2: FilmSpec = {
    ...filmV1,
    shots: filmV1.shots.map((s) =>
      s.shotId === "bench_d_02_mateo_reacts" ? { ...s, lighting: "classroom_dusk" as const } : s
    ),
  };
  manifest = syncLockManifest(filmV2, manifest, cacheRoot);
  const lockedPlan = planSelectiveRender({ film: filmV2, cacheRootDir: cacheRoot, manifest, renderScale: 0.5 });
  const shot2Locked = lockedPlan.shots.find((s) => s.shotId === "bench_d_02_mateo_reacts");
  steps.push({
    name: "3_approved_locked_shot_protected",
    pass: shot2Locked?.action === "blocked_locked_shot" && manifest.shots["bench_d_02_mateo_reacts"].candidateInvalidated === true,
    details: `action=${shot2Locked?.action}, candidateInvalidated=${manifest.shots["bench_d_02_mateo_reacts"].candidateInvalidated}`,
  });

  // Step 4: Explicitly unlock shot 2 -> ONLY shot 2 (90f) rerenders; shots 1 & 3 (150f) reused!
  unlockShot(manifest, "bench_d_02_mateo_reacts", "director requested warmer dusk lighting");
  const selectivePlan = planSelectiveRender({ film: filmV2, cacheRootDir: cacheRoot, manifest, renderScale: 0.5 });
  steps.push({
    name: "4_selective_rerender_after_unlock",
    pass: selectivePlan.framesToRender === 90 && selectivePlan.framesReused === 150,
    details: `toRender=${selectivePlan.framesToRender} (shot 2 only), reused=${selectivePlan.framesReused} (shots 1 & 3)`,
  });

  // Cleanup temp test cache
  rmSync(cacheRoot, { recursive: true, force: true });

  return { pass: steps.every((s) => s.pass), steps };
}
