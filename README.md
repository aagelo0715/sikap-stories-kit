# Sikap Stories v2

Follow [Start here](START_HERE.md) for this installation. The [production workflow](references/production_workflow.md) covers character review, action scenes, thumbnails, and selective shot revisions. See the [changelog](CHANGELOG.md) for the upstream merge.

An upgraded, schema-driven real-time 3D cartoon film production engine built exclusively on **Three.js + Remotion**, optimized for **Windows 11 + NVIDIA RTX 2050 (4 GB VRAM)** while keeping 100% backward compatibility with `v3.0` (`examples/pirate_ship/` and `kit/`).

## What's New in v4.0

1. **Unified Film Engine (`engine/`):** Author structured, validated `FilmSpec` / `ShotSpec` data (`engine/schema.ts`) instead of coding a custom renderer per episode. Rendered by one shared `FilmStage.tsx` component and pure deterministic `evaluateFilmFrame()`.
2. **Realistic Filipino Environment System & Asset Intelligence (`engine/environment/`, `engine/assets/registry.ts`):** Procedural PBR albedo/normal/roughness/weathering cache, instanced meshes, GLB/glTF + KTX2 hooks, real-world dimensions, collision proxies, CC0 attribution reporting, and a culturally accurate Filipino public-school classroom with 17 living elements.
3. **Persistent Character & Wardrobe Registry + Semantic Motion Library (`engine/characters/`, `engine/motion/`):** Preserves the exact 2D-card/3D-skeleton Rick-style aesthetic while adding reusable Filipino & pirate cast, wardrobes, voice IDs, IK-safe grounded locomotion, alternating planted-step sitting/standing, calm breathing/blinking/eye gaze, and capped head bobbing.
4. **Physical Interaction Engine (`engine/interaction/`):** `InteractionAnchorRegistry`, AABB/cylinder/capsule collision queries, 7-stage interaction state machine (`Approach → Reach → Contact → Grip → Manipulate → Release → Recover`), arm reach validation, and strict IK-hand prop binding (zero floating props).
5. **Real-Time Cinematic Lighting & 13-Preset Camera Director (`engine/lighting/`, `engine/camera/`):** 1 primary shadow-casting sun + non-shadow bounce/fill lights + HDRI/PMREM + jalousie window slat shadows + volumetric sunlight shafts + 13 camera presets with wall collision avoidance, Rule 13, 180° continuity, and caption-safe framing.
6. **Shot Locking, Dependency-Aware Frame Cache & Selective Rerendering (`engine/pipeline/`, `scripts/render_film.mjs`):** Persistent `film_lock.json` separating technical QA from human visual approval, PNG-sequence `--frames=a-b` selective rerendering, caption/audio-only 3D bypass, and Windows-safe FFmpeg assembly.
7. **Optional Deterministic VFX & Production Sound Intelligence (`engine/vfx/`, `engine/audio/`):** 10 opt-in effects + 3D motion-graphics title/outro cards + automatic action-to-SFX `cues.json` extraction compatible with `audio/sound.py`.
8. **21-Point Automated QA, 12 Negative Tests & Regression Benchmarks A–E (`checkers/film_qa.ts`, `tests/qa_negative.test.ts`, `benchmarks/`):** Provably detects injected defects and validates environment realism, notebook interaction, 25 kg rice sack two-handed carry, cinematic acting, and selective rerender locking.

## Quick Start (Windows PowerShell)

```powershell
npm.cmd install
npm.cmd run fetch-assets
npm.cmd run typecheck
npm.cmd run check              # v3.0 Pirate Ship backward-compatibility QA
npm.cmd run check:demo         # v4.0 10-second Filipino Classroom Demo 21-point QA
npm.cmd run check:benchmarks   # Benchmarks A-E + Legacy Adapter
npm.cmd run test:qa-negative   # 12/12 injected-defect negative tests
npm.cmd run render:demo:540p   # 10s demo fast 540x960 preview via selective PNG cache + FFmpeg
npm.cmd run render:demo        # 10s demo full 1080x1920 render (--gl=angle --concurrency=1)
```

## Documentation

- [SKILL.md](SKILL.md) — Step-by-step agent instructions & 10-step `start` workflow
- [docs/IMPLEMENTATION_MATRIX.md](docs/IMPLEMENTATION_MATRIX.md) — Phase 0 audit & classification matrix
- [docs/ENGINE_ARCHITECTURE.md](docs/ENGINE_ARCHITECTURE.md) — Schema, environment, cast, motion, interaction, lighting, camera, VFX, audio
- [docs/QA_AND_BENCHMARKS.md](docs/QA_AND_BENCHMARKS.md) — 21-point QA, negative tests, and Benchmarks A–E
- [docs/RENDER_AND_GPU_GUIDE.md](docs/RENDER_AND_GPU_GUIDE.md) — Shot locking, selective rerendering, RTX 2050 4 GB VRAM tuning & benchmark report
- [CHANGELOG.md](CHANGELOG.md) — Version history

## License & Credits

MIT (`LICENSE`). Built on `cartoon-shorts-kit` v1.1 (MIT) and Mr omi's `LICENSE-mr-omi`. Starter CC0 HDRIs and textures downloaded via Poly Haven (`scripts/fetch_assets.mjs`); see `NOTICE.md`.
