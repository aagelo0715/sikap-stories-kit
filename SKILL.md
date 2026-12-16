---
name: rick-style-short
description: 'Create or revise Sikap Stories vertical animated shorts with Three.js and Remotion. Use for Rick-style shorts, Tagalog narration and shot planning, cast or wardrobe reviews, graphic-novel sets, anime action, synchronized previews, selective shot revisions and QA. Also use when the user says "use the rick short skill" or "start" in this production context.'
---

# Rick-style cartoon short (v4.0 — Unified Real-Time Film Engine)

Built on **Three.js + Remotion** (no Blender, no offline lighting baking, no Cycles/Eevee, no path tracing, no RTGI), optimized for **Windows 11 + NVIDIA RTX 2050 (4 GB VRAM)** (`--gl=angle --concurrency=1`) while preserving 100% of `v3.0`'s cartoon 2D-card/3D-skeleton visual identity, 31-short measured research (`references/research.md`), 813-framing camera study (`references/rick_camera_study.md`), local audio/caption tools, and `examples/pirate_ship/`.

**Be honest with the user.** Automated checkers measure and report explicit `PASS`, `FAIL`, or `NOT_RUN` — they never fabricate a pass or claim human visual approval unless the user actually provided it.

---

## Start or resume

Read [project rules](RULES.md) and the [production workflow](references/production_workflow.md) at the workspace root. For an existing short, read its `RULES.md`, `PRODUCTION_SHEET.md`, approved references and applicable locks. Resume from the latest confirmed checkpoint. Preserve episode-specific language, timing, set and cast decisions.

- **New video** follows the ten steps in the project’s `SKILL.md`. Accept supplied material and skip completed steps.
- **Character or kit revision** follows the [four-view review](references/production_workflow.md#character-review). Test the shared kit, check the full-size source stills and present a 540 × 960 four-up. Preserve approved references separately from generated output.
- **Single-shot revision** follows [targeted revisions](references/production_workflow.md#targeted-revisions). Verify the exact frame range and protected hashes before rendering. Preserve other clips. Keep raw scan results and visual review findings separate.
- **Approval or workflow update** records only the named decision in the episode sheet. Keep motion, shot locking, delivery and publication within the scope the user gave. For a workflow-only request, validate with existing media.

## Reusable `start` Workflow (10-Step Interactive Production Flow)

For a new short, use the following defaults where the brief and episode rules leave a choice.

1. **Pitch story ideas** (or accept an existing topic) — apply the concept gate in `references/research.md` §7.1 (true documented event/invention/law/trick, unmade online, concrete hook).
2. **Accept an existing topic** if the user supplies one instead of picking from pitches.
3. **Accept or draft the script** (`references/script.md`: 55–66 s, ~205–235 words at ~3.7 w/s, speech at 0.00 s, hook in first 3 s, payoff on last word, no CTA).
4. **Prepare the voiceover.** Preserve the source. For Tagalog use `.\.venv\Scripts\python.exe audio/voice_prep.py take.mp3 --out shorts/<name>/voice_tl.wav --lang tl --text shorts/<name>/script.txt`. Match the language code to the script and confirm the resulting `words_<lang>.json` against the working audio.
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
   - Present character and Stop 3 set stills before moving previews. Respect the requested approval stops. Run the look, motion, flicker and decoded audio checks in the production workflow on the scoped 540 × 960 review. Report any skipped checks.
8. **Review and approve the exact shot version using the applicable manifest.**
   - Present previews to the user. Only call `approveShot(manifest, shotId, approvedBy, previewPath)` after real human approval.
   - Approved shots stay locked; edits to unlocked shots or shared dependencies invalidate candidate caches without silently overwriting approved masters.
9. **After user authorization, render the master using validated caches (`scripts/render_film.mjs`):**
   - Renders clean caption-free 1080×1920 PNG sequences (`--sequence --image-format=png --frames=a-b --gl=angle --concurrency=1`), reuses unaffected verified cached shots, verifies PNG headers/dimensions/order, and assembles via system or bundled FFmpeg (avoiding Windows FFmpeg pipe issues).
   - Caption-only or audio-only changes skip 3D rendering completely.
10. **Complete audio, captions, and publishing deliverables:**
    - Extract semantic SFX cues via `extractProductionSoundCues(film)` (`engine/audio/sound_intelligence.ts`) -> mix with `audio/sound.py` + local CC0 `audio/sfxlib.py` (`-14 LUFS`, `≤ -1 dBTP`, music 18–30 LU under voice ducked -8 dB).
    - Burn or render word-by-word captions (`tools/burn_captions.py` or `FilmStage captions={true}`).
    - Deliver final MP4, explicit `PASS / FAIL / NOT_RUN` QA report, asset/music attribution, and publishing metadata (title, description, hashtags, pinned comment). **Never auto-publish.**
    - For a release, follow [thumbnail and post captions](references/production_workflow.md#thumbnail-and-post-captions). Deliver a custom 3D portrait cover, its text-free plate, and separate Facebook and YouTube copy in the story language. Keep approval and posting separate.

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

## Optional graphic-novel realism and kinetic action

Retain the default look for existing shorts. For Telltale-inspired original scenes follow R21–R29. Put a one-page Set Level Spec inside the episode's production sheet. Identify measured references and artistic dimensions separately. Follow the episode's voice and approval stops.

1. Prepare CC0 maps with `.venv\Scripts\python.exe scripts/graphic_textures.py`. Call `texBase` before `graphicMaterial`, wait for `texturesReady()` and run `checkGraphicMaps` on every surface. Ink opaque architecture and props once via `inkGraphicObject`. Dispose outlines, material and effects on teardown.
2. Use `setSky` for PMREM and `createTelltaleLook` from `kit/telltale_look.ts` instead of stacking a second sun or composer. Apply `applyAnimeRimShift` to the rim from its saved base each frame, pass `look.site()` to character Env, call `look.update({camera,heroWorldPos})` then `look.render()`.
3. Use solved D-space `sprintLean`, `vaultJump`, `diveCatchRoll` from `kit/character/acting.ts`. Set Style3.shorts and sleeves. For the yoke, solve shoulders, copy hand targets from `pinggaSockets`, solve again and `attachPingga` in the same D group. Validate per-frame reach, ground, grip and camera-relative staging.
4. Evaluate `evaluateAnimeMode` on the absolute presentation frame. For hit-stop, use its actionFrame throughout the sequence, including after the cue. Drive actors, props and `createActionFx` with the same retimed clock. Use `applyActionCamera` with absolute shot inputs. Project eyes for the overlay centre. Disable slash, shake or flash when inappropriate. Report any intentional shake/flash frames individually. Verify previews before locking any shots.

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
- Preserve the character's expressive face, plain-ball hands and IK skeleton. Use sculpted clothing and shadow-receiving 3D hair for anime casts. Keep the original paint style available for legacy casts.
- Two-capsule torso + head clearance against seats/furniture/characters (Mistake #2 guard); planted feet (0 mm floating, ≤ 4 mm/f slide); held props strictly bound to solved IK hand grips (0 floating props).
- Rule 13 (≥16 f framing transitions, ≤2°/f turn rate) and Rule 14 (new visual every ≤2.5 s in 0–25 s + 1-fps contact sheet).
- Never claim human approval unless explicitly given; never overwrite locked approved masters without explicit unlock; never reuse stale/corrupt cached frames; never silently fall back to software rendering without reporting it.

## Cinema, anime and offline physics

Use the workspace root. Keep generated frames and checker output under `out/`. The six example outfits are in [the verification cast](shorts/sync-check/cast.ts).

1. Load 2K Poly Haven color, normal, roughness and AO maps with `graphicMaterial`. Use beveled geometry, brown hull outlines, sealed window casings, room AO and leg shadows. Ground imported models with `groundObjectToZero`. Set PMREM through `setSky`. Configure 2048² PCF soft shadows and drive the focus with the active hero or prop. Keep HDR sanitization before blur, selective bloom at 1.22 and vignette at 13%.
2. Select `Style3.hair.preset` from `ANIME_HAIR`, and optionally `headprop.preset` from `HEADPROPS`. Select `collar`, `tucked`, `lanyard`, `shorts` and `sleeves`. Feed the absolute frame through `Env.frame` for repeatable sway. For external hair use `hairGlb: {url: staticFile("hair/style.glb")}`. The film stage preloads it. In a custom set await `loadHairGlb` before building. Supply `skullCenter` and `skullRadius` for assets with long tails or unusual pivots. Use exported `HairGen_*` bones. Do not install local inference, PyTorch or CUDA packages.
3. For the 40-frame example use `vaultJump(origin, turn, localFrame / 39, 4.2, "frontFlip")` in head diameters. Schedule the apex at frame 19 and `flipLandingFx` at frame 35 relative to takeoff. Pass the shot start to the emitter. Keep the speed-line oval at 38% × 35% and set `flashFrames: 2` for short impacts. Test each scene's actual clearance and camera path.
4. Ask before installing Rapier if missing. Use `savePhysicsBake(shortName, spec)` in Node. Box dimensions are half extents in metres. Callback times are presentation frames. Set `character: true` on kinematic IK colliders. Fixed steps accumulate fractional time for slow motion. Frame zero holds the settled transform. See [the offline example](shorts/sync-check/bake.ts) for constraints, release and impulse events. Never step physics inside Remotion.
5. Import only `kit/physics_playback.ts` for playback. Read `getBakedPose(bake, id, frame)` as XYZ and quaternion XYZW. Include `physicsShotKey(bake, ids, from, to)` in the shot's animation dependencies and its review hash. Preserve locked shots until explicit unlock. Keep captions centered at 70% with 34 px spacing at full size. Check final encoded audio against R29.

### Optional six-view engine showcase on Windows 11

Use this for setup or showcase verification. Skip it on targeted revisions unless requested. The six independent studies use one sample per second for the palette check. Run temporal QA on a moving preview separately.

```powershell
npm.cmd run typecheck
npm.cmd run test:upgrades
npm.cmd run check
npm.cmd run bake:sync
npm.cmd run render:sync
.\.venv\Scripts\python.exe shorts/sync-check/sheet.py
.\.venv\Scripts\python.exe checkers/look_check.py out/sync/frames --fps 1 --out out/sync/look
```

Inspect `out/sync_check_6up.jpg` and the uncropped 540 × 960 PNGs. The render uses `--gl=angle --concurrency=1 --scale=0.5`. Report PASS, FAIL and NOT RUN separately when reporting showcase results.
