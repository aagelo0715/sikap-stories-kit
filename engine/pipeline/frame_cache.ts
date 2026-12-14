// PHASE 8 · DEPENDENCY-AWARE FRAME CACHE & SELECTIVE RERENDERING PLANNER
// Determines exactly which shots / frame ranges require rerendering vs safe cache reuse.
// Handles: global timeline changes, shot duration changes, shared assets/shaders, lighting,
// character/wardrobe changes, temporal parent dependencies, transitions, caption-only & audio-only changes.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { computeShotTimeline, type FilmSpec } from "../schema";
import { computeShotHashes, type FilmLockManifest } from "./lock_manifest";

export interface ShotCacheMeta {
  shotId: string;
  renderVisualHash: string;
  durationFrames: number;
  width: number;
  height: number;
  fps: number;
  renderedAt: string;
  frameFiles: string[];
}

export interface ShotRenderPlan {
  shotId: string;
  globalStart: number;
  globalEnd: number;
  durationFrames: number;
  action: "reuse_cache" | "rerender_shot" | "blocked_locked_shot";
  reason: string;
  cacheDir: string;
  expectedHash: string;
}

export interface SelectiveRenderPlan {
  filmId: string;
  totalFrames: number;
  framesToRender: number;
  framesReused: number;
  captionOnlyChange: boolean;
  audioOnlyChange: boolean;
  shots: ShotRenderPlan[];
}

export function frameFilename(localFrame: number): string {
  return `frame_${String(localFrame).padStart(6, "0")}.png`;
}

export function readShotCacheMeta(shotCacheDir: string): ShotCacheMeta | null {
  const p = join(shotCacheDir, "cache_meta.json");
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, "utf-8")) as ShotCacheMeta;
  } catch {
    return null;
  }
}

export function writeShotCacheMeta(shotCacheDir: string, meta: ShotCacheMeta): void {
  mkdirSync(shotCacheDir, { recursive: true });
  writeFileSync(join(shotCacheDir, "cache_meta.json"), JSON.stringify(meta, null, 2) + "\n", "utf-8");
}

/** Verifies frame ordering, PNG signature/dimensions (IHDR), completeness, and hash validity before assembly. */
export function verifyShotCacheIntegrity(
  shotCacheDir: string,
  expectedHash: string,
  expectedFrames: number,
  expectedWidth: number,
  expectedHeight: number
): { valid: boolean; missingFrames: number[]; invalidFrames: number[]; reason?: string } {
  const meta = readShotCacheMeta(shotCacheDir);
  if (!meta) {
    return { valid: false, missingFrames: Array.from({ length: expectedFrames }, (_, i) => i), invalidFrames: [], reason: "missing cache_meta.json" };
  }
  if (meta.renderVisualHash !== expectedHash) {
    return { valid: false, missingFrames: [], invalidFrames: [], reason: `stale cache hash (${meta.renderVisualHash.slice(0, 8)} != ${expectedHash.slice(0, 8)})` };
  }
  if (meta.durationFrames !== expectedFrames || meta.width !== expectedWidth || meta.height !== expectedHeight) {
    return { valid: false, missingFrames: [], invalidFrames: [], reason: "dimension or duration mismatch in cache_meta.json" };
  }

  const missingFrames: number[] = [];
  const invalidFrames: number[] = [];
  const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

  for (let i = 0; i < expectedFrames; i++) {
    const fp = join(shotCacheDir, frameFilename(i));
    if (!existsSync(fp)) {
      missingFrames.push(i);
      continue;
    }
    try {
      const st = statSync(fp);
      if (st.size < 33) {
        invalidFrames.push(i);
        continue;
      }
      const header = readFileSync(fp).subarray(0, 24);
      const sigOk = PNG_SIG.every((b, idx) => header[idx] === b);
      if (!sigOk) {
        invalidFrames.push(i);
        continue;
      }
      const w = header.readUInt32BE(16);
      const h = header.readUInt32BE(20);
      if (w !== expectedWidth || h !== expectedHeight) {
        invalidFrames.push(i);
      }
    } catch {
      invalidFrames.push(i);
    }
  }

  const valid = missingFrames.length === 0 && invalidFrames.length === 0;
  return {
    valid,
    missingFrames,
    invalidFrames,
    reason: valid ? undefined : `missing=${missingFrames.length}, invalid=${invalidFrames.length}`,
  };
}

/**
 * Plans selective rerendering for a film given its cache directory and optional lock manifest.
 * Propagates temporal parent invalidations and protects locked shots from accidental silent replacement.
 */
export function planSelectiveRender(opts: {
  film: FilmSpec;
  cacheRootDir: string;
  manifest?: FilmLockManifest | null;
  sharedShaderVersion?: string;
  renderScale?: number;
  forceAll?: boolean;
}): SelectiveRenderPlan {
  const { film, cacheRootDir, manifest, sharedShaderVersion = "1.0.0", renderScale = 1.0, forceAll = false } = opts;
  const timeline = computeShotTimeline(film);
  const expW = Math.round(film.width * renderScale);
  const expH = Math.round(film.height * renderScale);
  const invalidatedShotIds = new Set<string>();
  const plans: ShotRenderPlan[] = [];

  for (const span of timeline) {
    const shot = film.shots[span.index];
    const hashes = computeShotHashes(shot, film, sharedShaderVersion);
    const cacheDir = join(cacheRootDir, shot.shotId);
    const lockEntry = manifest?.shots[shot.shotId];

    // Check temporal dependency chain: if parent shot is invalidated, this shot must rerender too
    const parentId = shot.dependencies.temporalParentShotId;
    const parentInvalidated = Boolean(parentId && invalidatedShotIds.has(parentId));

    // Check transition coupling: dissolve/wipe from an invalidated preceding shot requires rerender
    const prevShotId = span.index > 0 ? film.shots[span.index - 1].shotId : null;
    const transitionCoupled = Boolean(
      shot.transitionIn && shot.transitionIn.type !== "cut" && prevShotId && invalidatedShotIds.has(prevShotId)
    );

    const cacheCheck = verifyShotCacheIntegrity(cacheDir, hashes.renderVisualHash, shot.durationFrames, expW, expH);

    // Protect approved locked shots: never silently overwrite an approved master if hash changed without explicit unlock
    if (lockEntry?.humanApproval === "approved" && lockEntry.approvedMasterHash && lockEntry.approvedMasterHash !== hashes.renderVisualHash) {
      plans.push({
        shotId: shot.shotId,
        globalStart: span.globalStart,
        globalEnd: span.globalEnd,
        durationFrames: shot.durationFrames,
        action: "blocked_locked_shot",
        reason: "Shot is human-approved and locked; unlock explicitly before rerendering modified spec",
        cacheDir,
        expectedHash: hashes.renderVisualHash,
      });
      invalidatedShotIds.add(shot.shotId);
      continue;
    }

    if (!forceAll && !parentInvalidated && !transitionCoupled && cacheCheck.valid) {
      plans.push({
        shotId: shot.shotId,
        globalStart: span.globalStart,
        globalEnd: span.globalEnd,
        durationFrames: shot.durationFrames,
        action: "reuse_cache",
        reason: "Valid cache hit (visual hash & PNG frames verified)",
        cacheDir,
        expectedHash: hashes.renderVisualHash,
      });
    } else {
      const reasons: string[] = [];
      if (forceAll) reasons.push("force_all");
      if (parentInvalidated) reasons.push(`temporal_parent:${parentId}`);
      if (transitionCoupled) reasons.push(`transition_from:${prevShotId}`);
      if (!cacheCheck.valid) reasons.push(cacheCheck.reason ?? "cache_miss");
      plans.push({
        shotId: shot.shotId,
        globalStart: span.globalStart,
        globalEnd: span.globalEnd,
        durationFrames: shot.durationFrames,
        action: "rerender_shot",
        reason: reasons.join("; "),
        cacheDir,
        expectedHash: hashes.renderVisualHash,
      });
      invalidatedShotIds.add(shot.shotId);
    }
  }

  const totalFrames = timeline.reduce((s, t) => s + t.durationFrames, 0);
  const framesToRender = plans.filter((p) => p.action === "rerender_shot").reduce((s, p) => s + p.durationFrames, 0);
  const framesReused = plans.filter((p) => p.action === "reuse_cache").reduce((s, p) => s + p.durationFrames, 0);

  // Detect caption-only / audio-only updates (all 3D visual caches valid -> 0 3D frames need rendering!)
  const allVisualReused = plans.length > 0 && plans.every((p) => p.action === "reuse_cache");
  const fullHashChanged = manifest
    ? film.shots.some((s) => manifest.shots[s.shotId]?.hashes.fullContentHash !== computeShotHashes(s, film, sharedShaderVersion).fullContentHash)
    : false;

  return {
    filmId: film.filmId,
    totalFrames,
    framesToRender,
    framesReused,
    captionOnlyChange: allVisualReused && fullHashChanged,
    audioOnlyChange: allVisualReused && fullHashChanged,
    shots: plans,
  };
}
