# Changelog

## 2026-12-16 · Production setup and cinema tools

Merged the missing features from [sikap-stories-kit at 02b0bf4](https://github.com/aagelo0715/sikap-stories-kit/commit/02b0bf4da908e571f184b86ebe6437604eeed1bc). The existing package version and episode files remain unchanged.

- The default character builder retains local collar, hair and clothing features. Set `renderer` to `"cinema"` for the new styles. The Riles and sync examples use `kit/cinema/` for character construction and track-based physics.
- FilmStage supports independent review sets and persistent motion sets. The kit adds cinematic lighting, action animation, ink, timed effects, gear grips, thumbnail checks and decoded audio checks.
- `npm.cmd run test:upgrades` runs both local and cinema tests. The six-view setup test uses `npm.cmd run bake:sync` followed by `npm.cmd run render:sync`.
- Run `. .\scripts\production.ps1` to select the project Python environment and indexed sound library. Use `--model small` for offline English or Tagalog transcription on this machine.
- The Riles example carries its upstream checkpoint history. Its original recordings and mastered clips are external. The sample thumbnail renders independently.


## 4.2.0 (2026-12-15) — Garment Collar System V2 (Neckless Character Architecture)
Upgraded the reusable 3D character garment collar engine permanently in `kit/character/collar_v2.ts`, `kit/character/clothes.ts`, and `kit/character/build.ts` while strictly preserving the neckless character anatomy (`0.000 mm` head elevation change, zero anatomical neck geometry, zero head-torso gap):
- **Surface-Conforming Procedural Collar Engine (`kit/character/collar_v2.ts`):** Replaced generic `CylinderGeometry`, `TorusGeometry`, and flat planar `ExtrudeGeometry` collar primitives with watertight, edge-beveled cloth shells constructed directly on the analytical torso bean surface (`evalTorsoSurface` + `buildSpineLUT`) with automatic outward-winding verification, cached shared index/UV topology (`shellTopoCache`), shared materials/textures, attachment-seam AO vertex shading, soft surface-conforming contact shadows, and vertex-weighted thin internal outlines (`outlineMultiplier` 0.35–0.40 = 35–40% of `DIM.inkTorso`, tapering to `0` at sewn seams).
- **14 Normalized Reusable Parameters & 6 Presets (`COLLAR_V2_PRESETS`):** Exposed `collarType`, `collarWidth`, `collarDepth`, `collarFlapLength`, `collarFlapAngle`, `collarCurvature`, `fabricThickness`, `edgeBevel`, `shoulderConformity`, `fabricRelaxation`, `collarAsymmetry`, `headClearance`, `materialInheritance`, and `outlineMultiplier` across `deped_white_polo`, `everyday_crew_tee`, `plaid_flannel`, `pahenante_work_tee`, `street_hoodie`, and `graduation_toga`.
- **Invisible Head Collision Envelope & Pose-Dependent Deformation:** Added `buildHeadCollisionEnvelope()` derived strictly from existing `DIM.headR` / `DIM.headH` & `jt.head` (plus `faceY` pitch & arm-raise shoulder lift), smoothly sliding intruding collar vertices down along the torso tangent without moving the head or inflating the collar.
- **Outfit-Specific Fixes:**
  - *DepEd White Polo:* Curved folded leaves with rounded tips, flush curved placket + buttons, and School ID lanyard layered cleanly over collar/shirt.
  - *Everyday Crew Tee:* Thin U-shaped ribbed knit neckline binding hugging the upper chest (zero torus ring).
  - *Plaid Flannel:* Softly folded open collar automatically inheriting the shirt's plaid texture & aligned UVs, layered cleanly over suspenders with chest pocket shifted outboard.
  - *Pahenante Work Tee:* Relaxed, slightly asymmetrical crew neckline with subtle tension creases and a surface-conforming draped *bimpo* towel sitting on the shoulder bridge clear of both neckline and sleeve.
  - *Street Hoodie:* Removed inflated neck-pillow tube/torus; replaced with a genuine hollow collapsed double-walled back hood shell with layered gravity folds, crossed chest-conforming front transition, brushed-metal drawstring eyelets, and chest-hugging deterministic drawstrings.
  - *Graduation Toga:* Academic V-shaped collar freeing the chin area, separately draped flat satin graduation stole with gold trim bars, and layered crimson-ribbon gold medals.
- **Automated Verification & 8 Visual Benchmarks (`tests/sikap_v2_upgrades.test.ts` Test 22, `tests/collar_v2_benchmarks.tsx`):** Added 54-combination stress regression (`6 presets × 9 motions`), wireframe & head-envelope debug visualizer (`Env.collarDebug`), 7 benchmark contact sheets, and a 300-frame (10 s, `1080×1920`, 30 fps) animated stress test.

## 4.1.0 (2026-12-14) — Unified Real-Time Film Engine + Volumetric Sunlight V1.0 Merge
Merged the full `v4.0.0` Unified Real-Time Film Engine (`sikap-stories-kit-main.zip`: `engine/`, `FilmStage`, `checkers/film_qa.ts`, `checkers/realism_gate.ts`, `benchmarks/` A–E, `examples/demo_classroom_10s/`, `kit/character/hair.ts`, `kit/anime_mode.ts`, `kit/grip.ts`, `kit/room_builder.ts`, `kit/postfx.ts`, `kit/gltf_loader.ts`, `kit/shot_lock.ts`, `tests/`, `scripts/render_film.mjs`, `docs/`) with all `v3.2.0` real-time PBR & Volumetric Sunlight V1.0 capabilities (`kit/environment/*`, `checkers/env_regression.ts`, `checkers/volumetric_qa.ts`, `references/environment_rendering.md`, `memory.md`), plus retained critical production fixes:
- Retained 3-axis `(ex, ey, ez)` shadow frustum fit (`near=1, far=115`) in `kit/light.ts` so multi-set worlds (`X = 0, 200, 400, 600`) keep crisp directional & volumetric shadows.
- Retained `"a"`/`"b"` timestamp key priority in `tools/burn_captions.py` so `words_<lang>.json` sentence-index `"s"` is never misread as start time.

## 4.0.0 (2026-12-14) — Unified Real-Time Film Engine Upgrade

Major architecture upgrade inspired by production film-engine workflows while retaining Three.js + Remotion, zero Blender dependency, and 100% backward compatibility with `v3.0`.

### Added
- **Phase 1 — Unified Film Engine (`engine/schema.ts`, `engine/film_engine.ts`, `engine/FilmStage.tsx`):** Validated `FilmSpec` / `ShotSpec` schema, single pure deterministic frame evaluator, single reusable Remotion + R3F renderer, and backward-compatible `pirate_ship_adapter.ts`.
- **Phase 2 — Realistic Environment System & Asset Intelligence (`engine/assets/registry.ts`, `engine/environment/pbr_cache.ts`, `engine/environment/filipino_classroom.ts`):** Real-world asset intelligence registry with CC0/attribution tracking, procedural PBR albedo/normal/roughness/weathering texture cache with GPU disposal, `InstancedMesh` helpers, GLTF/KTX2 hooks, and a culturally authentic Filipino classroom with 17 living elements.
- **Phase 3 — Persistent Character Registry & Semantic Motion Library (`engine/characters/registry.ts`, `engine/motion/library.ts`):** Reusable cast identities (`mateo`, `teacher_elena`, `kuya_danilo`, plus legacy `captain`/`deckhand`), wardrobes, voice assignments, grounded locomotion with IK-safe stride clamping, planted-step `sit`/`stand`, calm breathing/blinking/eye-gaze, and capped head bobbing.
- **Phase 4 — Physical Interaction Engine (`engine/interaction/`):** `InteractionAnchorRegistry`, AABB/cylinder/capsule collision queries, 7-stage interaction state machine (`Approach → Reach → Contact → Grip → Manipulate → Release → Recover`), arm reach validation, and strict IK-hand prop attachment (zero floating props).
- **Phase 5 — Real-Time Cinematic Lighting (`engine/lighting/presets.ts`):** 8 scene-specific lighting presets, 1 primary shadow-casting light + non-shadow bounce/fill lights, window slat shadows, volumetric sunlight shafts, filmic/neutral tone mapping, and dynamic character `applySiteLight`.
- **Phase 6 — Cinematic Camera Director (`engine/camera/director.ts`):** 13 reusable camera presets, wall collision avoidance, caption-safe eye-band framing, Rule 13 turn compliance, and 180-degree screen-direction continuity checking.
- **Phase 7 & 8 — Shot Locking & Selective Rerendering (`engine/pipeline/lock_manifest.ts`, `engine/pipeline/frame_cache.ts`, `scripts/render_film.mjs`):** Persistent `film_lock.json` separating `qaStatus` from `humanApproval`, dependency-aware PNG sequence cache, selective `--frames=a-b` rerendering, caption/audio-only 3D bypass, and Windows-safe FFmpeg assembly.
- **Phase 9 — Optional Cinematic Effects (`engine/vfx/effects.tsx`):** 10 deterministic opt-in effects + branded motion-graphics title/outro cards (disabled by default).
- **Phase 10 — Production Sound Intelligence (`engine/audio/sound_intelligence.ts`):** Automatic action-to-SFX cue extractor outputting `audio/sound.py`-compatible `cues.json` + license attribution report.
- **Phase 11 — 21-Point Automated QA & Negative Tests (`checkers/film_qa.ts`, `tests/qa_negative.test.ts`):** Measurable physical/animation/camera/visual/cache/audio/output validator + 12/12 defect-detection negative tests.
- **Phase 12 — GPU Profiles & Benchmark Harness (`engine/gpu/profile.ts`, `scripts/benchmark_gpu.mjs`):** RTX 2050 4 GB VRAM profile, ANGLE hardware adapter check, and separated init vs per-frame benchmark.
- **Phase 13 — Regression Benchmarks A–E & 10s Showcase Demo (`benchmarks/`, `examples/demo_classroom_10s/`):** Five reusable regression benchmark projects plus a 300-frame 10-second Filipino classroom demo scene.
- **Phase 14 — Permanent Skill Docs & Release Packager (`SKILL.md`, `README.md`, `docs/*`, `scripts/package_release.mjs`):** Updated start workflow and clean versioned ZIP packager.

## 3.0.0 (2026-12-13)
- Migrated from Blender Cycles to Three.js + Remotion combining `cartoon-shorts-kit` v1.1 with 31-short research, Rule 13/14 checkers, and audio/caption tools.

## 1.1 (2026-12-13)
- Stricter contact checker (empty-spec fail, floating-foot fail, two-capsule head clearance).
