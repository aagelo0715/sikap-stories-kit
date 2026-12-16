// PHASE 14 · CLEAN VERSIONED RELEASE ZIP PACKAGER
// Packages sikap-storiesv2 v4.0.0 into a clean release archive excluding node_modules, out, .git, and downloaded binaries.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf-8"));
const version = pkg.version || "4.0.0";
const releaseDir = join(ROOT, "out", "release");
const stagingParent = join(tmpdir(), `rick_style_short_pkg_${Date.now()}`);
const staging = join(stagingParent, "sikap-storiesv2");
const zipPath = join(releaseDir, `sikap-storiesv2-v${version}.zip`);

const EXCLUDE_TOP = new Set(["node_modules", "build", "out", ".git", "public", ".cache", ".venv", ".codex", ".agents"]);

rmSync(stagingParent, { recursive: true, force: true });
mkdirSync(releaseDir, { recursive: true });
rmSync(zipPath, { force: true });
mkdirSync(staging, { recursive: true });

cpSync(ROOT, staging, {
  recursive: true,
  filter: (src) => {
    const rel = src.slice(ROOT.length).replace(/^[\\/]+/, "");
    if (!rel) return true;
    const top = rel.split(/[\\/]/)[0];
    if (EXCLUDE_TOP.has(top)) return false;
    if (/(^|[\\/])(__pycache__|cache|frames|\.env(?:\..*)?)$/.test(rel)) return false;
    if (/\.(mp4|m4a|mp3|wav|webm|zip|log|pyc)$/i.test(rel)) return false;
    return true;
  },
});

if (process.platform === "win32") {
  const r = spawnSync("powershell", [
    "-NoProfile",
    "-Command",
    `Compress-Archive -Path '${staging}' -DestinationPath '${zipPath}' -Force`,
  ], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("Compress-Archive failed");
} else {
  const r = spawnSync("zip", ["-r", zipPath, "sikap-storiesv2"], { cwd: releaseDir, stdio: "inherit" });
  if (r.status !== 0) throw new Error("zip failed");
}

rmSync(stagingParent, { recursive: true, force: true });
if (!existsSync(zipPath)) throw new Error("Release ZIP not created");
console.log(`Created release package: ${zipPath} (${(statSync(zipPath).size / 1024).toFixed(1)} KB)`);
