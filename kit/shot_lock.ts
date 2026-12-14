// KIT · SHOT LOCKING (`shots_lock.json`) — Upgrade 6
// Manages per-shot approval locking (`"locked": true`) and per-shot cached MP4 clip reuse.
// Once a shot is approved & locked, future fixes re-render ONLY unlocked or changed shots and concat with ffmpeg.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { hashObject } from "../engine/version";

export interface LockedShotRecord {
  id: string;
  title?: string;
  /** Inclusive global start frame */
  from: number;
  /** Inclusive global end frame */
  to: number;
  /** Human approval lock: true = approved & cached, skip re-rendering unless explicitly unlocked */
  locked: boolean;
  /** Content hash of shot inputs (camera, poses, set, lights) */
  hash: string;
  /** Path to cached shot clip (relative to short folder or absolute) */
  clip: string;
  approvedAt?: string;
  approvedBy?: string;
}

export interface ShotsLockFile {
  version: "1.0.0";
  shortId: string;
  composition: string;
  entry: string;
  fps: number;
  scale: number;
  updatedAt: string;
  shots: LockedShotRecord[];
}

export function loadShotsLock(lockPath: string): ShotsLockFile | null {
  if (!existsSync(lockPath)) return null;
  return JSON.parse(readFileSync(lockPath, "utf-8")) as ShotsLockFile;
}

export function saveShotsLock(lockPath: string, data: ShotsLockFile): void {
  mkdirSync(dirname(lockPath), { recursive: true });
  writeFileSync(lockPath, JSON.stringify({ ...data, updatedAt: new Date().toISOString() }, null, 2) + "\n", "utf-8");
}

export function computeSimpleShotHash(payload: unknown): string {
  return hashObject(payload).slice(0, 16);
}

/** Determines which shots must render vs reuse their locked/cached MP4 clip. */
export function planLockedShotRenders(
  lockFile: ShotsLockFile,
  resolveClipPath: (clip: string) => string,
  opts: { forceAll?: boolean } = {}
): { id: string; from: number; to: number; action: "reuse_locked" | "render_shot"; reason: string; clipPath: string }[] {
  return lockFile.shots.map((s) => {
    const clipPath = resolveClipPath(s.clip);
    const clipExists = existsSync(clipPath);
    if (!opts.forceAll && s.locked && clipExists) {
      return { id: s.id, from: s.from, to: s.to, action: "reuse_locked", reason: "locked=true and cached clip exists", clipPath };
    }
    const reason = opts.forceAll ? "force_all" : !s.locked ? "unlocked" : "missing cached clip";
    return { id: s.id, from: s.from, to: s.to, action: "render_shot", reason, clipPath };
  });
}

export function setShotLocked(lockFile: ShotsLockFile, shotId: string, locked: boolean, approvedBy = "user"): void {
  const s = lockFile.shots.find((x) => x.id === shotId);
  if (!s) throw new Error(`shots_lock.json: unknown shot '${shotId}'`);
  s.locked = locked;
  if (locked) {
    s.approvedAt = new Date().toISOString();
    s.approvedBy = approvedBy;
  }
}
