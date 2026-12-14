# Changelog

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
