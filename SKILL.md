---
name: rick-style-short
description: Make vertical Rick-style animated story shorts (1080x1920, 30 fps) using the v4.0 Unified Real-Time Film Engine (Three.js + Remotion): structured ShotSpec schemas, realistic Filipino & nautical environments, persistent character/wardrobe registry, semantic motion library, 7-stage physical interactions, real-time cinematic lighting, 13 camera presets, shot approval locking, dependency-aware selective PNG rerendering, semantic SFX intelligence, and 21-point automated QA. Use when the user asks for a Rick-style cartoon short, a new story in that cartoon style, says "use the rick short skill", or types "start".
---

# Rick-style cartoon short (v4.0 — Unified Real-Time Film Engine)

Built on **Three.js + Remotion** (no Blender, no offline lighting baking, no Cycles/Eevee, no path tracing, no RTGI), optimized for **Windows 11 + NVIDIA RTX 2050 (4 GB VRAM)** (`--gl=angle --concurrency=1`) while preserving 100% of `v3.0`'s cartoon 2D-card/3D-skeleton visual identity, 31-short measured research (`references/research.md`), 813-framing camera study (`references/rick_camera_study.md`), local audio/caption tools, and `examples/pirate_ship/`.

**Be honest with the user.** Automated checkers measure and report explicit `PASS`, `FAIL`, or `NOT_RUN` — they never fabricate a pass or claim human visual approval unless the user actually provided it.

---

## Reusable `start` Workflow (10-Step Interactive Production Flow)

When the user types **`start`** or asks to produce a new short, follow this exact 10-step pipeline:

1. **Pitch story ideas** (or accept an existing topic) — apply the concept gate in `references/research.md` §7.1 (true documented event/invention/law/trick, unmade online, concrete hook).
2. **Accept an existing topic** if the user supplies one instead of picking from pitches.
3. **Accept or draft the script** (`references/script.md`: 55–66 s, ~205–235 words at ~3.7 w/s, speech at 0.00 s, hook in first 3 s, payoff on last word, no CTA).
4. **Accept a recorded voiceover** and prep with `python audio/voice_prep.py take.mp3 --out shorts/<name>/voice_en.wav --lang en --text shorts/<name>/script.txt` (produces `-18 LUFS` WAV + `words_en.json`).
5. **Generate the production plan** (`shorts/<name>/PRODUCTION_SHEET.md` per `references/production_sheet.md` — one row per sentence, sound-off gag per sentence, Rule 13 & Rule 14).
6. **Generate validated shot specifications (`FilmSpec` / `ShotSpec[]`)** using `engine/schema.ts`, `engine/characters/registry.ts`, `engine/assets/registry.ts`, `engine/motion/library.ts`, `engine/lighting/presets.ts`, and `engine/camera/director.ts`. Do NOT write a bespoke renderer per episode — author data and render with `engine/FilmStage.tsx`!
7. **Run pre-render QA, Step 3 Set Still Realism Gate & moving shot previews:**
   - Run `runFilmQa(film)` (`checkers/film_qa.ts` — 21 measurable checks: foot grounding, foot sliding, hand contact, grip alignment, prop attachment, seat alignment, 2-capsule collisions, identity/wardrobe continuity, camera clipping, subject visibility, Rule 13 + 180° continuity, lighting/material/texture validity, determinism, audio/caption sync).
   - **Step 3 (Set Still) Cinema Realism Gate (`checkers/realism_gate.ts` + Fresh-Context Reviewer Checklist):**
     - `FAIL` if any visible tree, mountain, plant, or foreground prop is a flat-shaded `ConeGeometry` or untextured solid-color `BoxGeometry` primitive (load real CC0 Poly Haven GLTF/GLB via `kit/gltf_loader.ts` + `scripts/polyhaven.py` — ask user first — or build sculpted botanical/lathed/beveled PBR geometry).
     - `FAIL` if `scene.environment` PMREM HDRI IBL is missing or metallic/wood PBR materials have `envMapIntensity <= 0`.
     - `FAIL` if planted character feet lack grounded contact shadows (`kit/character/build.ts` `userData.footContactShadow`) or room corners lack AO depth (`addRoomCornerAO`).
     - `FAIL` if dust particles have hard polygon edges instead of soft radial-gradient sprites (`createFloatingDustMotes`), or if Anime Mode speed lines enter the hero face dead-zone oval (`kit/anime_mode.ts`).
     - `FAIL` if any window/door opening has an unsealed void above its header (`buildSealedWindowUnit` + `checkers/realism_gate.ts` `5_architectural_integrity`: sealed lintel to ceiling, 4-sided recessed casing + sill, visible glass or shutter backing).
     - `FAIL` if bare stick arms emerge from a sleeveless shirt (use `kit/character/build.ts` 3D upper-arm sleeves inheriting shirt plaid/polo/tee + cuffs) or if hair uses a floating shell / raw `ConeGeometry` spikes instead of `kit/character/hair.ts` snug sculpted presets (`short_textured`, `spiky_layered`, `side_part_neat`, `braided_pigtails`).
     - `FAIL` if any character yaw exceeds `±55°` relative to camera, any hit/grabbed/sliced prop sits behind the hero's back instead of along their forward reach arc, any prop pops in/out mid-shot (all toggles must land on cuts), or seated feet fail to plant cleanly at `y = 0` (`checkers/contacts.ts` `checkCharacterStaging`).
     - Verify `kit/postfx.ts` (auto-focused Shallow DoF `BokehPass` + selective `UnrealBloomPass` threshold > diffuse skin + `SanitizeHdrPass` + ACESFilmic vignette) renders cleanly at `540×960` (`--scale=0.5 --gl=angle --concurrency=1`) without blowing out faces (`near-white ≤ 35%`).
   - Render 540×960 previews (`--scale=0.5 --gl=angle --concurrency=1`) and inspect contact sheets/stills visually via `read_file` before any 1080×1920 render.
8. **Review and approve shots (`film_lock.json`):**
   - Present previews to the user. Only call `approveShot(manifest, shotId, approvedBy, previewPath)` after real human approval.
   - Approved shots stay locked; edits to unlocked shots or shared dependencies invalidate candidate caches without silently overwriting approved masters.
9. **Render the master using validated caches (`scripts/render_film.mjs`):**
   - Renders clean caption-free 1080×1920 PNG sequences (`--sequence --image-format=png --frames=a-b --gl=angle --concurrency=1`), reuses unaffected verified cached shots, verifies PNG headers/dimensions/order, and assembles via system or bundled FFmpeg (avoiding Windows FFmpeg pipe issues).
   - Caption-only or audio-only changes skip 3D rendering completely.
10. **Complete audio, captions, and publishing deliverables:**
    - Extract semantic SFX cues via `extractProductionSoundCues(film)` (`engine/audio/sound_intelligence.ts`) -> mix with `audio/sound.py` + local CC0 `audio/sfxlib.py` (`-14 LUFS`, `≤ -1 dBTP`, music 18–30 LU under voice ducked -8 dB).
    - Burn or render word-by-word captions (`tools/burn_captions.py` or `FilmStage captions={true}`).
    - Deliver final MP4, explicit `PASS / FAIL / NOT_RUN` QA report, asset/music attribution, and publishing metadata (title, description, hashtags, pinned comment). **Never auto-publish.**

---

## Architecture & Module Map

| Path | Responsibility |
|---|---|
| `engine/schema.ts`, `engine/version.ts` | Validated `FilmSpec` / `ShotSpec` schema, deterministic PRNG, canonical SHA-256 hashing |
| `engine/film_engine.ts`, `engine/FilmStage.tsx` | Pure deterministic frame evaluator + single reusable Three.js/Remotion renderer |
| `engine/adapters/pirate_ship_adapter.ts` | Backward-compatible adapter wrapping `examples/pirate_ship/` |
| `engine/assets/registry.ts` | Asset Intelligence Registry (real-world metres, proxies, anchors, tags, CC0/attribution) |
| `engine/environment/pbr_cache.ts` | Shared procedural PBR albedo/normal/roughness/weathering cache, instancing, GLTF/KTX2 hooks, GPU disposal |
| `engine/environment/filipino_classroom.ts` | Culturally authentic Filipino classroom (narra desks, chalkboard, capiz/jalousie windows, 17 living elements) |
| `engine/characters/registry.ts` | Persistent cast (`mateo`, `teacher_elena`, `kuya_danilo`, `captain`, `deckhand`), wardrobes, voice IDs, calm anim configs |
| `engine/motion/library.ts` | Semantic motion library (walk, run, turn, sit, stand, reach, grab, lift, carry, push, pull, point, open/close book, sweep, wave, nod, calm idle) |
| `engine/interaction/` | `InteractionAnchorRegistry`, 7-stage state machine (`Approach→Reach→Contact→Grip→Manipulate→Release→Recover`), IK reach validation, bound held props |
| `engine/lighting/presets.ts` | 8 Three.js presets (1 primary shadow caster, non-shadow bounce/fill, HDRI/PMREM, window slats, volumetric sunlight shafts, `applySiteLight`) |
| `engine/camera/director.ts` | 13 reusable camera presets, wall collision avoidance, caption-safe framing, Rule 13 & 180° continuity |
| `engine/vfx/effects.tsx` | 10 deterministic opt-in VFX + branded title/outro cards (disabled by default) |
| `engine/audio/sound_intelligence.ts` | Automatic physical action-to-SFX cue generator + license attribution report |
| `engine/pipeline/lock_manifest.ts` | Persistent `film_lock.json` (separates `qaStatus` from `humanApproval`) |
| `engine/pipeline/frame_cache.ts` | Dependency-aware PNG frame cache & selective rerender planner |
| `engine/gpu/profile.ts` | RTX 2050 4 GB VRAM profiles & ANGLE hardware renderer verification |
| `checkers/film_qa.ts`, `tests/qa_negative.test.ts` | 21-point automated QA validator + 12-defect negative test suite |
| `scripts/render_film.mjs`, `benchmark_gpu.mjs`, `package_release.mjs` | Selective PNG renderer + FFmpeg assembler, GPU benchmark harness, versioned ZIP release packager |
| `benchmarks/` | Regression Benchmark Films A–E + `run_benchmarks.ts` |
| `examples/demo_classroom_10s/` | Complete 10-second (300-frame, 1080×1920) Filipino classroom showcase demo |
| `examples/pirate_ship/`, `kit/`, `checkers/`, `audio/`, `tools/`, `references/` | Preserved v3.0 engine primitives, research, checkers, and audio/caption tools |
| `docs/` | `IMPLEMENTATION_MATRIX.md`, `ENGINE_ARCHITECTURE.md`, `QA_AND_BENCHMARKS.md`, `RENDER_AND_GPU_GUIDE.md` |

---

## Core Commands (Windows PowerShell: use `npm.cmd` / `npx.cmd`)

- `npm.cmd run typecheck` — TypeScript check across all engine, benchmark, demo, and test files (0 errors).
- `npm.cmd run check` — Legacy v3.0 `pirate_ship` camera + contact checker.
- `npm.cmd run check:demo` — 21-point QA + semantic SFX cue extraction on `examples/demo_classroom_10s/`.
- `npm.cmd run check:benchmarks` — Runs Regression Benchmarks A–E + demo + legacy adapter.
- `npm.cmd run test:qa-negative` — Runs 12 negative defect-injection tests verifying QA catches every flaw.
- `npm.cmd run render:demo:540p` — Selective PNG-sequence preview render (540×960) + FFmpeg assembly.
- `npm.cmd run render:demo` — Selective PNG-sequence 1080×1920 render (`--gl=angle --concurrency=1`) + FFmpeg assembly.
- `npm.cmd run benchmark:gpu` — Measures separated init vs per-frame rendering time (v3.0 vs v4.0).
- `npm.cmd run package:release` — Builds clean versioned ZIP (`out/release/rick-style-short-v4.0.0.zip`).

## Rules That Are Never Broken
- Retain Three.js + Remotion only; no Blender, Cycles, Eevee, path tracing, or RTGI.
- Preserve flat 2D-card/3D-skeleton cartoon character style, plain-ball hands, clothes-on-cylinder sliding, and dynamic `applySiteLight` face shading (Mistake #1 guard).
- Two-capsule torso + head clearance against seats/furniture/characters (Mistake #2 guard); planted feet (0 mm floating, ≤ 4 mm/f slide); held props strictly bound to solved IK hand grips (0 floating props).
- Rule 13 (≥16 f framing transitions, ≤2°/f turn rate) and Rule 14 (new visual every ≤2.5 s in 0–25 s + 1-fps contact sheet).
- Never claim human approval unless explicitly given; never overwrite locked approved masters without explicit unlock; never reuse stale/corrupt cached frames; never silently fall back to software rendering without reporting it.
