// PHASE 7 · SHOT APPROVAL & FILM LOCK MANIFEST
// Records persistent shot approval states, content hashes, and dependencies in film_lock.json.
// Strictly separates technical QA status from human visual approval (never fabricates human approval).
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import type { FilmSpec, ShotSpec } from "../schema";
import { ENGINE_VERSION, hashObject } from "../version";

export type QaStatus = "not_run" | "pass" | "fail";
export type HumanApprovalStatus = "pending" | "approved" | "unlocked";

export interface ShotHashBundle {
  specHash: string;
  engineVersion: string;
  assetsHash: string;
  materialsHash: string;
  animationsHash: string;
  lightingHash: string;
  cameraHash: string;
  qualityHash: string;
  /** Combined 3D-visual hash (excludes captions & audio so caption/audio edits never invalidate 3D frames!) */
  renderVisualHash: string;
  /** Combined hash including audio & dialogue captions */
  fullContentHash: string;
}

export interface ShotLockEntry {
  shotId: string;
  durationFrames: number;
  hashes: ShotHashBundle;
  qaStatus: QaStatus;
  qaSummary?: string;
  qaCheckedAt?: string;
  humanApproval: HumanApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  approvedPreviewPath?: string;
  approvedMasterHash?: string;
  frameCacheDir: string;
  /** True when a shared dependency changed after approval — invalidates candidate cache without replacing approved master */
  candidateInvalidated: boolean;
  invalidationReason?: string;
}

export interface FilmLockManifest {
  manifestVersion: "1.0.0";
  filmId: string;
  engineVersion: string;
  updatedAt: string;
  globalTimelineHash: string;
  sharedShaderVersion: string;
  shots: Record<string, ShotLockEntry>;
}

/** Computes granular content hashes for a shot, separating 3D visual dependencies from captions/audio. */
export function computeShotHashes(shot: ShotSpec, film: FilmSpec, sharedShaderVersion = "1.0.0"): ShotHashBundle {
  const visualShot = {
    shotId: shot.shotId,
    durationFrames: shot.durationFrames,
    environment: shot.environment,
    characters: shot.characters,
    wardrobe: shot.wardrobe,
    interactionAnchors: shot.interactionAnchors,
    actions: shot.actions,
    expressions: shot.expressions,
    // Mouth shapes depend on word timings, so dialogue timings affect character face texture;
    // separate overlay caption styling does NOT invalidate clean master renders.
    dialogueMouths: (shot.dialogue ?? []).map((d) => ({ c: d.characterId, w: d.words })),
    camera: shot.camera,
    lighting: shot.lighting,
    lightingOverrides: shot.lightingOverrides,
    props: shot.props,
    vfx: shot.vfx,
    seed: shot.seed,
    qualityProfile: shot.qualityProfile,
    transitionIn: shot.transitionIn,
    dScale: film.dScale,
    width: film.width,
    height: film.height,
    fps: film.fps,
  };

  const assetsHash = hashObject(shot.dependencies.assets);
  const materialsHash = hashObject({ materials: shot.dependencies.materials, shader: sharedShaderVersion });
  const animationsHash = hashObject({ animations: shot.dependencies.animations, actions: shot.actions, expressions: shot.expressions });
  const lightingHash = hashObject({ lighting: shot.lighting, overrides: shot.lightingOverrides });
  const cameraHash = hashObject(shot.camera);
  const qualityHash = hashObject({ profile: shot.qualityProfile, w: film.width, h: film.height, fps: film.fps });
  const specHash = hashObject(visualShot);
  const renderVisualHash = hashObject({
    engineVersion: ENGINE_VERSION,
    specHash,
    assetsHash,
    materialsHash,
    animationsHash,
    lightingHash,
    cameraHash,
    qualityHash,
  });
  const fullContentHash = hashObject({
    renderVisualHash,
    audioMarkers: shot.audioMarkers,
    captionsEnabled: Boolean(film.captions),
  });

  return {
    specHash,
    engineVersion: ENGINE_VERSION,
    assetsHash,
    materialsHash,
    animationsHash,
    lightingHash,
    cameraHash,
    qualityHash,
    renderVisualHash,
    fullContentHash,
  };
}

export function loadLockManifest(filePath: string): FilmLockManifest | null {
  if (!existsSync(filePath)) return null;
  return JSON.parse(readFileSync(filePath, "utf-8")) as FilmLockManifest;
}

export function saveLockManifest(filePath: string, manifest: FilmLockManifest): void {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(manifest, null, 2) + "\n", "utf-8");
}

/**
 * Synchronises a FilmSpec against an existing FilmLockManifest:
 * - Approved shots remain locked unless explicitly unlocked.
 * - If a dependency or spec changes for an approved shot, marks `candidateInvalidated = true`
 *   WITHOUT silently overwriting `approvedMasterHash` or changing `humanApproval` falsely.
 */
export function syncLockManifest(
  film: FilmSpec,
  existing: FilmLockManifest | null,
  cacheRootDir: string,
  sharedShaderVersion = "1.0.0"
): FilmLockManifest {
  const now = new Date().toISOString();
  const nextShots: Record<string, ShotLockEntry> = {};
  const globalTimelineHash = hashObject(film.shots.map((s) => ({ id: s.shotId, dur: s.durationFrames, tr: s.transitionIn })));

  for (const shot of film.shots) {
    const hashes = computeShotHashes(shot, film, sharedShaderVersion);
    const prev = existing?.shots[shot.shotId];
    const cacheDir = `${cacheRootDir}/${shot.shotId}`;

    if (!prev) {
      nextShots[shot.shotId] = {
        shotId: shot.shotId,
        durationFrames: shot.durationFrames,
        hashes,
        qaStatus: "not_run",
        humanApproval: "pending",
        frameCacheDir: cacheDir,
        candidateInvalidated: false,
      };
      continue;
    }

    const visualChanged = prev.hashes.renderVisualHash !== hashes.renderVisualHash;
    const reasonParts: string[] = [];
    if (prev.hashes.engineVersion !== hashes.engineVersion) reasonParts.push("engine_version");
    if (prev.hashes.assetsHash !== hashes.assetsHash) reasonParts.push("shared_assets");
    if (prev.hashes.materialsHash !== hashes.materialsHash) reasonParts.push("materials_or_shaders");
    if (prev.hashes.lightingHash !== hashes.lightingHash) reasonParts.push("lighting");
    if (prev.hashes.cameraHash !== hashes.cameraHash) reasonParts.push("camera");
    if (prev.hashes.animationsHash !== hashes.animationsHash) reasonParts.push("character_or_animation");
    if (prev.durationFrames !== shot.durationFrames) reasonParts.push("shot_duration");
    if (visualChanged && !reasonParts.length) reasonParts.push("shot_spec");

    // Preserve approved master lock; only mark candidate cache invalidated if visual hash changed
    const isApproved = prev.humanApproval === "approved";
    nextShots[shot.shotId] = {
      ...prev,
      durationFrames: shot.durationFrames,
      hashes: isApproved && visualChanged ? prev.hashes : hashes,
      qaStatus: visualChanged ? "not_run" : prev.qaStatus,
      frameCacheDir: cacheDir,
      candidateInvalidated: visualChanged,
      invalidationReason: visualChanged ? reasonParts.join(", ") : undefined,
    };
  }

  return {
    manifestVersion: "1.0.0",
    filmId: film.filmId,
    engineVersion: ENGINE_VERSION,
    updatedAt: now,
    globalTimelineHash,
    sharedShaderVersion,
    shots: nextShots,
  };
}

/** Records technical QA status for a shot (never touches humanApproval). */
export function recordShotQa(manifest: FilmLockManifest, shotId: string, status: QaStatus, summary: string): void {
  const entry = manifest.shots[shotId];
  if (!entry) throw new Error(`LockManifest: unknown shot '${shotId}'`);
  entry.qaStatus = status;
  entry.qaSummary = summary;
  entry.qaCheckedAt = new Date().toISOString();
}

/** Explicitly locks a shot after real human review. Requires explicit approver identity and preview path. */
export function approveShot(
  manifest: FilmLockManifest,
  shotId: string,
  approvedBy: string,
  previewPath: string
): void {
  const entry = manifest.shots[shotId];
  if (!entry) throw new Error(`LockManifest: unknown shot '${shotId}'`);
  if (!approvedBy.trim()) throw new Error("approveShot requires a non-empty approver identifier");
  entry.humanApproval = "approved";
  entry.approvedBy = approvedBy;
  entry.approvedAt = new Date().toISOString();
  entry.approvedPreviewPath = previewPath;
  entry.approvedMasterHash = entry.hashes.renderVisualHash;
  entry.candidateInvalidated = false;
  entry.invalidationReason = undefined;
}

/** Explicitly unlocks a previously approved shot so modifications can be committed & rerendered. */
export function unlockShot(manifest: FilmLockManifest, shotId: string, reason: string): void {
  const entry = manifest.shots[shotId];
  if (!entry) throw new Error(`LockManifest: unknown shot '${shotId}'`);
  entry.humanApproval = "unlocked";
  entry.candidateInvalidated = true;
  entry.invalidationReason = `explicit_unlock: ${reason}`;
}
