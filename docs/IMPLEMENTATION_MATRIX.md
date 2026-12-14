# Phase 0 Audit & Implementation Matrix (`rick-style-short` v3.0 → v4.0)

## 1. Environment & Baseline Audit

- **Installed Skill Path:** `C:\Users\Gigabyte\.gemini\config\skills\rick-style-short`
- **Backup Checkpoint:**
  - Untouched archive & extracted copy: `C:\Users\Gigabyte\.gemini\config\skills\_backups\rick-style-short-v3-original`
  - Git baseline commit & tag: `v3.0.0-baseline` (`9619a17`)
- **Pinned Runtime Dependencies (Retained):**
  - `three@0.169.0`
  - `remotion@4.0.539`, `@remotion/cli@4.0.539`, `@remotion/bundler@4.0.539`, `@remotion/renderer@4.0.539`, `@remotion/three@4.0.539`
  - `@react-three/fiber@8.17.10`, `react@18.3.1`, `react-dom@18.3.1`
  - `esbuild@0.28.1`, `typescript@7.0.2`
  - Bundled FFmpeg/FFprobe available in `node_modules/@remotion/compositor-win32-x64-msvc/` (used automatically as Windows-safe fallback when system `ffmpeg` is not on `PATH`).
- **Rapier.js Technical Evaluation (Phase 4 Decision):**
  - **Decision:** Do **NOT** add `@dimforge/rapier3d-compat` WASM physics.
  - **Reasoning:** Remotion renders frames in arbitrary random-access order (`frame = F`). Stateful physics stepping cannot jump deterministically to arbitrary frame `F` without simulating `0..F` on every headless browser worker, adding WASM init latency, VRAM/RAM pressure on 4GB GPUs, and nondeterministic solver drift. Our deterministic analytical 2-bone IK (`ik2`), exact SDF/AABB/capsule/lathe collision queries, 7-stage interaction state machine, and deterministic trajectory precomputation provide sub-millisecond evaluation, zero WASM overhead, and 100% frame determinism.
- **Verified Baseline Status (`v3.0.0`):**
  - `npm run typecheck`: PASS (0 errors)
  - `npm run check`: PASS (camera + 11 contact/clearance checks)
  - `npm run still`: PASS (`out/test.png`, 724 KB, rendered via ANGLE)

---

## 2. Feature Implementation Matrix

| Phase | Feature / Capability | Baseline (v3.0.0) Status | v4.0 Action Plan |
|---|---|---|---|
| **1** | Validated Shot Schema & FilmSpec | Missing | Implement `engine/schema.ts` with full runtime validation & defaults |
| **1** | Single Reusable Film Engine (`FilmStage`) | Missing | Implement `engine/film_engine.ts` + `engine/FilmStage.tsx` |
| **1** | Backward-Compatible Production Adapters | Missing | Implement `engine/adapters/pirate_ship_adapter.ts`; keep `examples/pirate_ship/` intact |
| **2** | PBR Materials, Normal/Roughness & Weathering | Partially implemented (`kit/materials.ts`, `kit/painted_wood.ts`) | Extend with procedural PBR weathering & shared texture cache (`engine/environment/pbr_cache.ts`) |
| **2** | Instanced Meshes, GLB/glTF & KTX2 Hooks | Partially implemented (`kit/builder.ts`) | Add `InstancedMesh` helpers, GLTF/KTX2 loader hooks, explicit disposal |
| **2** | Culturally Accurate Filipino Environments | Missing (nautical only) | Build `engine/environment/filipino_classroom.ts` with 15+ living/storytelling elements |
| **2** | Asset Intelligence Registry | Missing | Build `engine/assets/registry.ts` (real-world dimensions, proxies, anchors, tags, CC0 licensing) |
| **3** | Persistent Character & Wardrobe Registry | Episode-specific (`cast.ts`) | Refactor into reusable `engine/characters/registry.ts` preserving 2D-card style & rigs |
| **3** | Semantic Motion Library (walk, run, turn, sit, stand, reach, grab, lift, carry, push, pull, point, household) | Partially implemented (`stepWalk`, `talk`, `blinkAt`, `faceChange`) | Build `engine/motion/library.ts` with blending, weight transfer, calm idle/breathing/gaze |
| **4** | InteractionAnchorRegistry & Floor/Seat/Grip Anchors | Missing | Build `engine/interaction/anchors.ts` |
| **4** | 7-Stage Interaction State Machine & Held Prop Binding | Missing | Build `engine/interaction/state_machine.ts` + `prop_runtime.ts` (zero floating props) |
| **4** | Analytical 2-Bone IK, Reach Validation, Joint Limits & Collision-Aware Movement | Partially implemented (`ik2`, `contacts.ts`) | Extend with reach clamping/validation, joint limits, CoM balance, AABB/capsule avoidance |
| **5** | Real-Time Cinematic Lighting Presets & Window Shadows / Sunlight Shafts | Partially implemented (`kit/light.ts`, episode `lights.ts`) | Build `engine/lighting/presets.ts` (1 shadow light, non-shadow fill/bounce, window slats, contact AO, sunlight shafts, color grading) |
| **6** | Reusable Cinematic Camera Director (13 presets + continuity + collision avoidance) | Missing (episode `shipCam`) | Build `engine/camera/director.ts` with all 13 presets, Rule 13, 180° check, caption-safe framing |
| **7** | Shot Approval & Locking (`film_lock.json`) | Missing | Build `engine/pipeline/lock_manifest.ts` separating `qaStatus` vs `humanApproval` |
| **8** | Selective Rerendering & Dependency-Aware Frame Cache + FFmpeg Assembly | Missing | Build `engine/pipeline/frame_cache.ts` + `scripts/render_film.mjs` |
| **9** | Optional Deterministic Cinematic Effects + 3D Title/Outro | Missing | Build `engine/vfx/effects.ts` (10 opt-in effects + branded title/outro) |
| **10** | Semantic Action-to-SFX Production Sound Intelligence | Partially implemented (`audio/sound.py`, `sfxlib.py`) | Build `engine/audio/sound_intelligence.ts` generating `cues.json` + attribution manifest |
| **11** | 21-Point Automated QA + Negative Test Suite | Partially implemented (`camera_check.ts`, `contacts.ts`, `look_check.py`, `flaw_scan.py`) | Build `checkers/film_qa.ts` + `tests/qa_negative.test.ts` |
| **12** | RTX 2050 4GB VRAM Profiles, ANGLE Hardware Check & Benchmark Harness | Partially implemented (`render:lowvram`) | Build `engine/gpu/profile.ts` + `scripts/benchmark_gpu.mjs` |
| **13** | 5 Regression Benchmark Films (A–E) + 10s Demo Scene | Missing | Build `benchmarks/` (A–E) + `examples/demo_classroom_10s/` |
| **14** | Permanent Skill Docs, Start Workflow & Versioned Release ZIP | Existing v3.0 docs | Update `SKILL.md`, `README.md`, `CHANGELOG.md`, `docs/*`, `scripts/package_release.mjs` |
