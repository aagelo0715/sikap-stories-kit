// PHASE 12 · GPU PERFORMANCE BENCHMARK HARNESS
// Measures initialization separately from per-frame rendering time using identical 1080x1920 PNG-sequence
// configuration (--gl=angle --concurrency=1), comparing v3.0 PirateShip baseline vs v4.0 DemoClassroom10s.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REMOTION = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "remotion.cmd" : "remotion");

function detectHardwareGpu() {
  if (process.platform !== "win32") return "non-windows";
  const r = spawnSync("powershell", [
    "-NoProfile",
    "-Command",
    "Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name",
  ], { encoding: "utf-8" });
  return (r.stdout || "").trim().replace(/\r?\n/g, "; ") || "unknown";
}

function timeRemotionSequence(entry, comp, framesRange, outDir, scale = 1.0) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const t0 = performance.now();
  const r = spawnSync(REMOTION, [
    "render",
    entry,
    comp,
    outDir,
    "--sequence",
    "--image-format=png",
    `--frames=${framesRange}`,
    `--scale=${scale}`,
    "--gl=angle",
    "--concurrency=1",
    "--timeout=180000",
  ], { cwd: ROOT, stdio: "pipe", encoding: "utf-8", shell: process.platform === "win32" });
  const elapsedSec = (performance.now() - t0) / 1000;
  if (r.status !== 0) {
    throw new Error(`Benchmark failed for ${comp}: ${r.stderr || r.stdout}`);
  }
  return elapsedSec;
}

/**
 * Separates init/startup overhead from marginal per-frame render time via two-point linear measurement:
 *   T(1 frame) = init + 1 * spf
 *   T(N frames) = init + N * spf
 *   => spf = (T(N) - T(1)) / (N - 1), init = T(1) - spf
 */
function measureComposition(label, entry, comp, sampleFrames = 31, scale = 1.0) {
  const dirW = join(ROOT, "out", "_bench_tmp", `${comp}_warm`);
  const dir1 = join(ROOT, "out", "_bench_tmp", `${comp}_1`);
  const dirN = join(ROOT, "out", "_bench_tmp", `${comp}_N`);
  console.log(`[benchmark] Warm-up bundle + measuring ${label} (${comp}, scale=${scale}, 1f vs ${sampleFrames}f warm)...`);
  // Warm up Remotion's webpack bundle cache so both measurements compare identical warm-bundle startup
  timeRemotionSequence(entry, comp, "0-0", dirW, scale);
  const t1 = timeRemotionSequence(entry, comp, "0-0", dir1, scale);
  const tN = timeRemotionSequence(entry, comp, `0-${sampleFrames - 1}`, dirN, scale);
  rmSync(dirW, { recursive: true, force: true });
  rmSync(dir1, { recursive: true, force: true });
  rmSync(dirN, { recursive: true, force: true });

  const marginalSpf = Math.max(0.001, (tN - t1) / (sampleFrames - 1));
  const initSec = Math.max(0, t1 - marginalSpf);
  const avgInclInit = tN / sampleFrames;
  return {
    label,
    composition: comp,
    resolution: `${Math.round(1080 * scale)}x${Math.round(1920 * scale)}`,
    sampleFrames,
    oneFrameTotalSec: Number(t1.toFixed(3)),
    sampleTotalSec: Number(tN.toFixed(3)),
    estimatedInitSec: Number(initSec.toFixed(3)),
    secPerFrameMarginal: Number(marginalSpf.toFixed(4)),
    secPerFrameWithInit: Number(avgInclInit.toFixed(4)),
  };
}

function main() {
  const gpu = detectHardwareGpu();
  const isNvidia = /nvidia|rtx|gtx|geforce/i.test(gpu);
  console.log(`[benchmark] Detected host GPU(s): ${gpu}`);
  if (!isNvidia) {
    console.log("[benchmark] NOTE: Host is running non-NVIDIA GPU (target RTX 2050 4GB VRAM not present on this machine; measuring actual host hardware truthfully).");
  }

  const results = [
    measureComposition("v3.0 Baseline (PirateShip 1080x1920)", "examples/pirate_ship/index.ts", "PirateShip", 31, 1.0),
    measureComposition("v4.0 Upgraded Engine (DemoClassroom10s 1080x1920)", "examples/demo_classroom_10s/index.ts", "DemoClassroom10s", 31, 1.0),
  ];

  const report = {
    timestamp: new Date().toISOString(),
    hostGpu: gpu,
    isTargetRtx2050: /2050/i.test(gpu),
    renderConfig: { format: "PNG sequence", resolution: "1080x1920", gl: "angle", concurrency: 1 },
    targets: { preferredSecPerFrame: [0.133, 0.150], acceptableInitialMaxSecPerFrame: 0.166 },
    results,
  };

  const outPath = join(ROOT, "out", "gpu_benchmark_report.json");
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2) + "\n", "utf-8");

  console.log("\n=== GPU BENCHMARK RESULTS (1080x1920 PNG, --gl=angle --concurrency=1) ===");
  for (const r of results) {
    console.log(`- ${r.label}: init=${r.estimatedInitSec}s | marginal=${r.secPerFrameMarginal} s/frame | total(${r.sampleFrames}f)=${r.sampleTotalSec}s`);
  }
  console.log(`Saved report: ${outPath}`);
}

main();
