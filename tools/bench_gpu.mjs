#!/usr/bin/env node
// TOOLS/BENCH_GPU.MJS — Controlled 1080p ANGLE GPU Steady-State Benchmark for sikap-storiesv2 (v3.1.0)
// Separates warm-up/initialization time (Chrome + HDRI PMREM + procedural PBR maps + frame 0 compile)
// from steady-state per-frame render time (frames 2..N) and checks against the 0.133–0.166 s/frame target.
//
// Usage:
//   node tools/bench_gpu.mjs --bundle out/bundle_v18_cinematic --comp BlangkongNotebookNoCaptions --frames 990-1009 --out out/bench_gpu_run
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
};

const bundle = arg("--bundle", "out/bundle");
const comp = arg("--comp", "PirateShipNoCaptions");
const frames = arg("--frames", "0-19");
const outDir = arg("--out", "out/bench_gpu");
const scale = arg("--scale", "1");
const concurrency = arg("--concurrency", "1");

fs.rmSync(outDir, { recursive: true, force: true });

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const cmdArgs = [
  "remotion", "render", bundle, comp, outDir,
  `--frames=${frames}`,
  "--sequence", "--image-format=png",
  `--scale=${scale}`,
  "--gl=angle",
  `--concurrency=${concurrency}`,
];

console.log(`Running GPU benchmark: ${npx} ${cmdArgs.join(" ")}`);
const t0 = Date.now();
execFileSync(npx, cmdArgs, { stdio: "inherit", shell: process.platform === "win32" });
const totalSec = (Date.now() - t0) / 1000;

const pngs = fs.readdirSync(outDir)
  .filter((f) => f.endsWith(".png"))
  .sort()
  .map((f) => path.join(outDir, f));

if (pngs.length < 3) {
  console.error(`Expected >= 3 PNG frames, found ${pngs.length}`);
  process.exit(1);
}

const mtimes = pngs.map((p) => fs.statSync(p).mtimeMs / 1000);
const dts = [];
for (let i = 0; i < mtimes.length - 1; i++) dts.push(mtimes[i + 1] - mtimes[i]);

const firstFrameGap = dts[0];
const steadyDts = dts.slice(1);
const steadyAvg = steadyDts.reduce((a, b) => a + b, 0) / steadyDts.length;
const steadyMin = Math.min(...steadyDts);
const steadyMax = Math.max(...steadyDts);
const warmupSec = Math.max(0, totalSec - (mtimes[mtimes.length - 1] - mtimes[1]));

const verdict =
  steadyAvg <= 0.150 ? "PREFERRED (<= 0.150 s/frame)" :
  steadyAvg <= 0.166 ? "ACCEPTABLE (0.150–0.166 s/frame)" :
  "OVER BUDGET (> 0.166 s/frame — optimize shaders/shadows before full render)";

const report = {
  bundle,
  comp,
  frames,
  scale: Number(scale),
  concurrency: Number(concurrency),
  frameCount: pngs.length,
  totalSec: +totalSec.toFixed(2),
  warmupAndInitSec: +warmupSec.toFixed(2),
  firstFrameDtSec: +firstFrameGap.toFixed(3),
  steadyAvgSecPerFrame: +steadyAvg.toFixed(4),
  steadyFps: +(1 / Math.max(steadyAvg, 1e-6)).toFixed(2),
  steadyMinSec: +steadyMin.toFixed(3),
  steadyMaxSec: +steadyMax.toFixed(3),
  est1908FramesMin: +((1908 * steadyAvg + warmupSec + 30) / 60).toFixed(2),
  verdict,
};

console.log("\n=== GPU BENCHMARK SUMMARY ===");
console.log(JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(outDir, "benchmark.json"), JSON.stringify(report, null, 2));
