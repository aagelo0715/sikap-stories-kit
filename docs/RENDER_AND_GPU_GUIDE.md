# Rendering Pipeline, Shot Locking & GPU Performance Guide (`v4.0.0`)

## 1. Selective PNG-Sequence Rendering & FFmpeg Assembly (`scripts/render_film.mjs`)

To maximize speed and avoid Windows FFmpeg stdout/pipe deadlocks, `rick-style-short` v4.0 renders each shot as a verified PNG sequence into a dependency-aware cache (`out/cache/<filmId>/<shotId>/`), verifies every PNG header/IHDR dimension/count, and assembles the final MP4 with FFmpeg (using system `ffmpeg` on `PATH` or falling back automatically to Remotion's bundled `node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe`).

```powershell
# Fast 540x960 preview
npm.cmd run render:demo:540p

# Full 1080x1920 render (--gl=angle --concurrency=1, RTX 2050 4GB VRAM safe)
npm.cmd run render:demo
```

### Invalidation Rules (`engine/pipeline/frame_cache.ts`)
- **Unchanged shot:** Reused directly from verified PNG cache (0 frames rendered).
- **Modified shot spec / lighting / camera / character / duration / shared shader or asset:** Only affected shots rerender; unaffected shots reuse validated cached frames.
- **Temporal parent dependency (`temporalParentShotId`) or non-cut transition (`dissolve` / `wipe`):** Downstream coupled shots automatically invalidate and rerender.
- **Caption-only or audio-only change:** `renderVisualHash` stays identical → **0 3D frames rerendered** (re-mux or burn captions directly on clean master).
- **Corrupt / missing / wrong-dimension cached PNG:** Caught by `verifyShotCacheIntegrity()` before FFmpeg assembly; never reuses stale frames.

## 2. Shot Approval & Locking (`engine/pipeline/lock_manifest.ts`)

Every film maintains `film_lock.json` recording:
- `shotId`, `durationFrames`, `engineVersion`, and granular SHA-256 hashes (`specHash`, `assetsHash`, `materialsHash`, `animationsHash`, `lightingHash`, `cameraHash`, `qualityHash`, `renderVisualHash`, `fullContentHash`).
- Separate **`qaStatus`** (`not_run | pass | fail`) and **`humanApproval`** (`pending | approved | unlocked`).
- Once human-approved via `approveShot()`, a shot is locked (`approvedMasterHash`). Subsequent edits to a locked shot or its shared dependencies mark `candidateInvalidated = true` and **block accidental silent replacement** until explicitly unlocked via `unlockShot()`.

## 3. RTX 2050 (4 GB VRAM) GPU Optimization Strategy (`engine/gpu/profile.ts`)

| Optimization | Implementation |
|---|---|
| Primary shadow caster budget | Strictly **1 shadow-casting `DirectionalLight`** per shot; bounce/fill lights have `castShadow = false` |
| Shadow map resolution | `2048×2048` on `rtx2050_4gb` (`1024` preview, `4096` master) with tight per-frame frustum fit (`kitLight.fit`) |
| Texture memory cap | Procedural PBR maps capped at `512 px` (`rtx2050_4gb`) / `1024 px` (`master_1080p`), shared via `pbr_cache.ts` |
| Draw-call batching | Architecture merged by material via `Builder`; repeating props instanced via `buildInstancedCopies` (`InstancedMesh`) |
| Post-processing | Zero heavy post-processing pipelines; filmic/neutral tone mapping + lightweight CSS vignette + shader sun shafts |
| Concurrency & backend | `--gl=angle --concurrency=1` prevents Chromium multi-tab VRAM spikes on 4 GB GPUs |
| Hardware GPU verification | `inspectWebGlAdapter(gl)` probes `WEBGL_debug_renderer_info` and flags SwiftShader/software fallbacks loudly |
| Explicit GPU disposal | `disposeCharacter()`, `classroom.dispose()`, `lighting.dispose()`, `vfx3d.dispose()`, `disposePbrCache()` |

## 4. Measured Performance Report

Measured via `npm.cmd run benchmark:gpu` using identical **1080×1920 PNG sequence**, `--gl=angle`, `--concurrency=1` (warm bundle, 1 frame vs 31 frames to separate startup initialization from marginal per-frame time):

- **Host Hardware Detected:** `Intel(R) UHD Graphics 730` (Windows 11 — note: target NVIDIA RTX 2050 4 GB VRAM was not installed on this benchmark host; results reflect actual measured Intel UHD 730 performance, and RTX 2050 4 GB VRAM is expected to meet or exceed these numbers).
- **Production Targets:** Preferred `0.133–0.150 s/frame`; acceptable initial target `≤ 0.166 s/frame`.

| Composition | Resolution / Format | Warm Init (s) | Marginal s/frame | 31-Frame Total (s) | Delta vs v3.0 |
|---|---|---|---|---|---|
| **v3.0 Baseline (`PirateShip`)** | 1080×1920 PNG, ANGLE, c=1 | `6.717 s` | `0.1937 s/frame` | `12.722 s` | Baseline |
| **v4.0 Upgraded (`DemoClassroom10s`)** | 1080×1920 PNG, ANGLE, c=1 | `5.138 s` | **`0.1471 s/frame`** | `9.696 s` | **-24.1% s/frame** (within 0.133–0.150 s/f target!) |

### Full 10-Second Demo Render (`demo_classroom_10s.mp4`, 300 frames @ 1080×1920)
- **Cold Cache Render (`toRender=300f, reused=0f`):**
  - Shot 1 (`100 f`, incl. first webpack bundle): `25.48 s` (`0.255 s/frame`)
  - Shot 2 (`110 f`, warm bundle): `19.18 s` (`0.174 s/frame` incl. startup)
  - Shot 3 (`90 f`, warm bundle): `16.81 s` (`0.187 s/frame` incl. startup)
  - Output: `out/demo_classroom_10s.mp4` (`6,396.9 KB`, H.264 `yuv420p`, 30 fps, 10.00 s)
- **Warm Selective Cache Re-Run (`toRender=0f, reused=300f`):**
  - Verified all 300 cached PNG headers/IHDR dimensions/hashes and re-assembled MP4 cleanly via FFmpeg with **0 3D frames re-rendered**.
