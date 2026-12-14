// TOOLS · SHOT-LOCK PARTIAL RE-RENDER & FFMPEG CONCAT WORKFLOW (Upgrade 6)
// Reads `shots_lock.json`, skips shots marked `"locked": true` whose cached clip exists,
// re-renders ONLY unlocked/changed shots with `--gl=angle --concurrency=1`, and concats cleanly with ffmpeg.
// Usage:
//   node tools/shot_lock_render.mjs shorts/sikap-v2-showcase/shots_lock.json --out out/showcase.mp4 [--scale=0.5]
//   node tools/shot_lock_render.mjs shorts/sikap-v2-showcase/shots_lock.json --lock shot_01
//   node tools/shot_lock_render.mjs shorts/sikap-v2-showcase/shots_lock.json --unlock shot_04
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REMOTION = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "remotion.cmd" : "remotion");

function findFfmpeg() {
  const sys = spawnSync("ffmpeg", ["-version"], { stdio: "pipe", shell: true });
  if (sys.status === 0) return "ffmpeg";
  const bundled = join(ROOT, "node_modules", "@remotion", "compositor-win32-x64-msvc", "ffmpeg.exe");
  if (existsSync(bundled)) return bundled;
  throw new Error("ffmpeg not found on PATH or inside @remotion/compositor-win32-x64-msvc");
}

function main() {
  const argv = process.argv.slice(2);
  const lockArg = argv.find((a) => !a.startsWith("--"));
  if (!lockArg) {
    console.log("Usage: node tools/shot_lock_render.mjs <shots_lock.json> [--out out.mp4] [--scale 0.5] [--lock <id>] [--unlock <id>]");
    process.exit(1);
  }

  const lockPath = resolve(ROOT, lockArg);
  const lockDir = dirname(lockPath);
  const data = JSON.parse(readFileSync(lockPath, "utf-8"));

  const getFlag = (name) => {
    const idx = argv.indexOf(name);
    return idx >= 0 ? argv[idx + 1] : null;
  };

  const lockId = getFlag("--lock");
  const unlockId = getFlag("--unlock");
  if (lockId || unlockId) {
    const targetId = lockId || unlockId;
    const shot = data.shots.find((s) => s.id === targetId);
    if (!shot) throw new Error(`Shot '${targetId}' not found in ${lockPath}`);
    shot.locked = Boolean(lockId);
    if (lockId) shot.approvedAt = new Date().toISOString();
    data.updatedAt = new Date().toISOString();
    writeFileSync(lockPath, JSON.stringify(data, null, 2) + "\n", "utf-8");
    console.log(`[shot_lock] Shot '${targetId}' set to locked=${shot.locked}`);
    return;
  }

  const scale = Number(getFlag("--scale") ?? data.scale ?? 0.5);
  const outMp4 = resolve(ROOT, getFlag("--out") ?? `out/${data.shortId}.mp4`);
  const forceAll = argv.includes("--force");
  const ffmpeg = findFfmpeg();

  let renderedCount = 0;
  let reusedCount = 0;
  const clipPaths = [];

  for (const s of data.shots) {
    const clipPath = isAbsolute(s.clip) ? s.clip : resolve(lockDir, s.clip);
    clipPaths.push(clipPath);

    if (!forceAll && s.locked && existsSync(clipPath)) {
      reusedCount++;
      console.log(`[shot_lock] REUSE LOCKED ${s.id} [${s.from}..${s.to}] -> ${clipPath}`);
      continue;
    }

    mkdirSync(dirname(clipPath), { recursive: true });
    console.log(`[shot_lock] RENDERING ${s.id} [${s.from}..${s.to}] (scale=${scale}, --gl=angle --concurrency=1)...`);
    const r = spawnSync(REMOTION, [
      "render",
      data.entry,
      data.composition,
      clipPath,
      `--frames=${s.from}-${s.to}`,
      `--scale=${scale}`,
      "--gl=angle",
      "--concurrency=1",
      "--crf=16",
      "--timeout=180000",
    ], { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" });
    if (r.status !== 0) throw new Error(`Render failed on shot ${s.id}`);
    renderedCount++;
  }

  // Write ffmpeg concat list and assemble cleanly without re-encoding locked clips!
  mkdirSync(dirname(outMp4), { recursive: true });
  const listPath = join(lockDir, "concat_list.txt");
  const lines = clipPaths.map((p) => `file '${p.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`);
  writeFileSync(listPath, lines.join("\n") + "\n", "utf-8");

  console.log(`[shot_lock] Concatenating ${clipPaths.length} clips (${renderedCount} rendered, ${reusedCount} reused locked) -> ${outMp4}`);
  const ff = spawnSync(ffmpeg, [
    "-y",
    "-f", "concat",
    "-safe", "0",
    "-i", listPath,
    "-c", "copy",
    "-movflags", "+faststart",
    outMp4,
  ], { cwd: ROOT, stdio: "inherit" });
  if (ff.status !== 0) throw new Error("ffmpeg concat failed");
  console.log(`[shot_lock] DONE: ${outMp4}`);
}

main();
