// PHASE 8 & 12 · SELECTIVE PNG-SEQUENCE RENDERER, FRAME CACHE & WINDOWS-SAFE FFMPEG ASSEMBLER
// Uses Remotion --sequence --image-format=png --frames=a-b --gl=angle --concurrency=1
// Preserves unaffected cached shot frames, verifies PNG completeness/dimensions before FFmpeg assembly,
// and resolves system ffmpeg OR Remotion's bundled ffmpeg.exe to avoid Windows pipe issues.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function findFfmpeg() {
  const sys = spawnSync("ffmpeg", ["-version"], { stdio: "pipe", shell: true });
  if (sys.status === 0) return "ffmpeg";
  const bundled = join(ROOT, "node_modules", "@remotion", "compositor-win32-x64-msvc", "ffmpeg.exe");
  if (existsSync(bundled)) return bundled;
  throw new Error("ffmpeg not found on PATH or inside @remotion/compositor-win32-x64-msvc");
}

function parseArgs(argv) {
  const out = {
    entry: "examples/demo_classroom_10s/index.ts",
    composition: "DemoClassroom10s",
    filmModule: "examples/demo_classroom_10s/film.ts",
    filmExport: "DEMO_CLASSROOM_10S",
    outVideo: "out/demo_classroom_10s.mp4",
    cacheDir: "out/cache/demo_classroom_10s",
    scale: 1.0,
    concurrency: 1,
    gl: "angle",
    crf: 18,
    force: false,
    onlyShot: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--entry") out.entry = argv[++i];
    else if (a === "--composition") out.composition = argv[++i];
    else if (a === "--film") out.filmModule = argv[++i];
    else if (a === "--export") out.filmExport = argv[++i];
    else if (a === "--out") out.outVideo = argv[++i];
    else if (a === "--cache") out.cacheDir = argv[++i];
    else if (a === "--scale") out.scale = Number(argv[++i]);
    else if (a === "--concurrency") out.concurrency = Number(argv[++i]);
    else if (a === "--gl") out.gl = argv[++i];
    else if (a === "--crf") out.crf = Number(argv[++i]);
    else if (a === "--force") out.force = true;
    else if (a === "--only-shot") out.onlyShot = argv[++i];
  }
  return out;
}

function bundleAndLoadModule(tsRelPath, outCjsName) {
  const tmpOut = join(ROOT, "out", ".tmp", outCjsName);
  mkdirSync(dirname(tmpOut), { recursive: true });
  const esb = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "esbuild.cmd" : "esbuild");
  const r = spawnSync(esb, [
    join(ROOT, tsRelPath),
    "--bundle",
    "--platform=node",
    "--format=cjs",
    `--outfile=${tmpOut}`,
    "--log-level=error",
  ], { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) throw new Error(`esbuild failed for ${tsRelPath}`);
  return import(`file://${tmpOut.replace(/\\/g, "/")}?t=${Date.now()}`);
}

async function main() {
  const cfg = parseArgs(process.argv.slice(2));
  const ffmpeg = findFfmpeg();
  console.log(`[render_film] Composition: ${cfg.composition} | scale=${cfg.scale} | gl=${cfg.gl} | concurrency=${cfg.concurrency}`);
  console.log(`[render_film] FFmpeg: ${ffmpeg}`);

  const filmMod = await bundleAndLoadModule(cfg.filmModule, "film_spec.cjs");
  const cacheMod = await bundleAndLoadModule("engine/pipeline/frame_cache.ts", "frame_cache.cjs");
  const lockMod = await bundleAndLoadModule("engine/pipeline/lock_manifest.ts", "lock_manifest.cjs");

  const film = filmMod.default?.[cfg.filmExport] ?? filmMod[cfg.filmExport];
  if (!film) throw new Error(`Export '${cfg.filmExport}' not found in ${cfg.filmModule}`);

  const cacheRoot = resolve(ROOT, cfg.cacheDir);
  const lockPath = join(cacheRoot, "film_lock.json");
  mkdirSync(cacheRoot, { recursive: true });

  const existingLock = lockMod.loadLockManifest(lockPath);
  const manifest = lockMod.syncLockManifest(film, existingLock, cacheRoot);
  const plan = cacheMod.planSelectiveRender({
    film,
    cacheRootDir: cacheRoot,
    manifest,
    renderScale: cfg.scale,
    forceAll: cfg.force,
  });

  console.log(`[render_film] Plan: total=${plan.totalFrames}f, toRender=${plan.framesToRender}f, reused=${plan.framesReused}f`);
  for (const s of plan.shots) {
    console.log(`  - ${s.shotId} [${s.globalStart}..${s.globalEnd - 1}]: ${s.action} (${s.reason})`);
  }

  const blocked = plan.shots.filter((s) => s.action === "blocked_locked_shot");
  if (blocked.length) {
    throw new Error(`Refusing to overwrite locked approved shot(s): ${blocked.map((b) => b.shotId).join(", ")}. Unlock explicitly first.`);
  }

  const remotionBin = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "remotion.cmd" : "remotion");
  const expW = Math.round(film.width * cfg.scale);
  const expH = Math.round(film.height * cfg.scale);
  const renderStats = [];

  for (const s of plan.shots) {
    if (cfg.onlyShot && s.shotId !== cfg.onlyShot) continue;
    if (s.action === "reuse_cache") continue;

    const seqTmp = join(cacheRoot, `_tmp_${s.shotId}`);
    rmSync(seqTmp, { recursive: true, force: true });
    mkdirSync(seqTmp, { recursive: true });
    mkdirSync(s.cacheDir, { recursive: true });

    const tStart = performance.now();
    const args = [
      "render",
      cfg.entry,
      cfg.composition,
      seqTmp,
      "--sequence",
      "--image-format=png",
      `--frames=${s.globalStart}-${s.globalEnd - 1}`,
      `--scale=${cfg.scale}`,
      `--gl=${cfg.gl}`,
      `--concurrency=${cfg.concurrency}`,
      "--timeout=180000",
    ];
    console.log(`[render_film] Rendering shot ${s.shotId} (${s.durationFrames} frames)...`);
    const res = spawnSync(remotionBin, args, { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" });
    const elapsedSec = (performance.now() - tStart) / 1000;
    if (res.status !== 0) throw new Error(`Remotion sequence render failed on shot ${s.shotId}`);

    // Normalize Remotion's element-XXXX.png sequence into deterministic 0-indexed frame_000000.png
    const renderedFiles = readdirSync(seqTmp).filter((f) => f.endsWith(".png")).sort();
    if (renderedFiles.length !== s.durationFrames) {
      throw new Error(`Expected ${s.durationFrames} PNGs for ${s.shotId}, found ${renderedFiles.length}`);
    }

    const frameFiles = [];
    for (let i = 0; i < renderedFiles.length; i++) {
      const dstName = cacheMod.frameFilename(i);
      copyFileSync(join(seqTmp, renderedFiles[i]), join(s.cacheDir, dstName));
      frameFiles.push(dstName);
    }
    rmSync(seqTmp, { recursive: true, force: true });

    cacheMod.writeShotCacheMeta(s.cacheDir, {
      shotId: s.shotId,
      renderVisualHash: s.expectedHash,
      durationFrames: s.durationFrames,
      width: expW,
      height: expH,
      fps: film.fps,
      renderedAt: new Date().toISOString(),
      frameFiles,
    });

    const secPerFrame = elapsedSec / s.durationFrames;
    renderStats.push({ shotId: s.shotId, frames: s.durationFrames, elapsedSec: Number(elapsedSec.toFixed(2)), secPerFrame: Number(secPerFrame.toFixed(3)) });
    console.log(`[render_film] Shot ${s.shotId} complete: ${elapsedSec.toFixed(2)}s (${secPerFrame.toFixed(3)} s/frame incl. init)`);
  }

  lockMod.saveLockManifest(lockPath, manifest);

  // Verify every single shot cache before FFmpeg assembly (never reuse stale or corrupt frames!)
  const assembledListDir = join(cacheRoot, "_assembly_frames");
  rmSync(assembledListDir, { recursive: true, force: true });
  mkdirSync(assembledListDir, { recursive: true });

  let outIdx = 0;
  for (const s of plan.shots) {
    const check = cacheMod.verifyShotCacheIntegrity(s.cacheDir, s.expectedHash, s.durationFrames, expW, expH);
    if (!check.valid) {
      throw new Error(`Cache integrity verification FAILED before assembly for ${s.shotId}: ${check.reason}`);
    }
    for (let i = 0; i < s.durationFrames; i++) {
      const src = join(s.cacheDir, cacheMod.frameFilename(i));
      const dst = join(assembledListDir, `f_${String(outIdx).padStart(6, "0")}.png`);
      copyFileSync(src, dst);
      outIdx++;
    }
  }

  const outMp4 = resolve(ROOT, cfg.outVideo);
  mkdirSync(dirname(outMp4), { recursive: true });
  console.log(`[render_film] Assembling ${outIdx} verified PNG frames into ${outMp4} via FFmpeg...`);

  const ffRes = spawnSync(ffmpeg, [
    "-y",
    "-framerate", String(film.fps),
    "-i", join(assembledListDir, "f_%06d.png"),
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-crf", String(cfg.crf),
    "-movflags", "+faststart",
    outMp4,
  ], { cwd: ROOT, stdio: "inherit" });
  rmSync(assembledListDir, { recursive: true, force: true });

  if (ffRes.status !== 0 || !existsSync(outMp4)) {
    throw new Error("FFmpeg video assembly failed");
  }

  const sizeKb = (statSync(outMp4).size / 1024).toFixed(1);
  console.log(`[render_film] SUCCESS: ${outMp4} (${sizeKb} KB, ${outIdx} frames @ ${film.fps} fps)`);

  // Write machine-readable render report alongside output
  const reportPath = outMp4.replace(/\.mp4$/i, ".render_report.json");
  writeFileSync(reportPath, JSON.stringify({
    filmId: film.filmId,
    composition: cfg.composition,
    resolution: `${expW}x${expH}`,
    fps: film.fps,
    totalFrames: outIdx,
    framesRendered: plan.framesToRender,
    framesReusedFromCache: plan.framesReused,
    gl: cfg.gl,
    concurrency: cfg.concurrency,
    shotStats: renderStats,
    outputPath: outMp4,
    outputBytes: statSync(outMp4).size,
    timestamp: new Date().toISOString(),
  }, null, 2) + "\n", "utf-8");
}

main().catch((err) => {
  console.error("[render_film] ERROR:", err.message);
  process.exit(1);
});
