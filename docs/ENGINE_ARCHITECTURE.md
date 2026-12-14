# Unified Real-Time Film Engine — Architecture & Reference (`v4.0.0`)

`rick-style-short` v4.0 upgrades the Three.js + Remotion pipeline into a reusable, schema-driven film production engine while preserving 100% backward compatibility with `v3.0` (`kit/` and `examples/pirate_ship/`).

## 1. Core Design Principle: Director-as-Data

Instead of writing a bespoke Three.js scene and animation loop per episode, the AI acts as a director authoring a validated **`FilmSpec`** (`engine/schema.ts`) composed of structured **`ShotSpec`** objects. One reusable pure evaluator (`engine/film_engine.ts`) and one reusable Remotion/Three.js renderer (`engine/FilmStage.tsx`) execute every shot identically across browser rendering, Node.js QA checkers, and semantic audio cue extraction.

## 2. Shot Schema (`engine/schema.ts`)

Every `ShotSpec` declares and validates:
- `shotId`, `durationFrames`, `environment`, `lighting`, `qualityProfile`, `seed`
- `characters` (placements, starting coordinates in metres, headings, seat anchors, gaze targets) & explicit `wardrobe` map
- `interactionAnchors` (shot-level custom anchor overrides)
- `actions` (`SemanticActionSpec[]`: `idle_calm`, `walk`, `run`, `turn`, `sit`, `stand`, `reach`, `grab`, `lift`, `carry`, `push`, `pull`, `point`, `open_book`, `close_book`, `place_prop`, `wave`, `nod`, `sweep`, `salute`, `lean_on`)
- `expressions` (`ExpressionCueSpec[]`: 10 presets with blink-masked `faceChange`) & `dialogue` (`Word[]` syllable lip-sync)
- `camera` (`CameraDirectionSpec`: 13 presets, Rule 13 sweeps, collision avoidance, caption-safe vertical framing, rack focus)
- `props` (`ShotPropSpec[]`), `vfx` (`VfxCueSpec[]`, disabled by default), `audioMarkers` (`AudioMarkerSpec[]`)
- `dependencies` (`assets`, `materials`, `animations`, `characters`, optional `temporalParentShotId`)

## 3. Realistic Environment System & Asset Intelligence Registry

- **Asset Intelligence Registry (`engine/assets/registry.ts`):** Stores real-world dimensions (metres), mass (kg), collision proxies (AABB / cylinder / capsule), local interaction anchors (`seat`, `surface`, `grip_primary`, `grip_secondary`, `grip_left`, `grip_right`, `look_target`), material presets, semantic tags, and licensing provenance (CC0 / Original-Procedural / MIT attribution reports).
- **Procedural PBR & Shared Texture Cache (`engine/environment/pbr_cache.ts`):** Generates deterministic tangent-space normal maps, roughness maps, and surface weathering (narra wood grain & scratches, terrazzo concrete tiles, two-tone Filipino classroom plaster, slate chalkboard with chalk dust, woven `sako` burlap rice sack, lined notebook pages), capped at 512–1024 px for 4 GB VRAM safety. Includes `buildInstancedCopies`, optional `GLTFLoader` + `KTX2Loader` hooks, and explicit `disposePbrCache()`.
- **Filipino Classroom (`engine/environment/filipino_classroom.ts`):** Culturally authentic 7.6 m × 3.35 m × 8.4 m public-school classroom with two-tone cream/sage concrete walls, Capiz/jalousie left-wall windows casting real afternoon slat shadows, green chalkboard, DepEd posters, narra student desks & chairs, teacher desk, and **17 animated living elements** (ceiling fan, wall clock, swaying banderitas, fluttering window curtains, potted tropical plant).

## 4. Persistent Character Registry & Semantic Motion Library

- **Character Registry (`engine/characters/registry.ts`):** Preserves the exact Rick-style 2D-card/3D-skeleton visual identity (`Style3`, plain-ball hands, clothes-on-cylinder sliding, dynamic `applySiteLight`). Ships persistent Filipino cast (`mateo`, `teacher_elena`, `kuya_danilo`) with multiple reusable wardrobes, voice assignments, and calm animation configs (`talkHeadBobD <= 0.006 D` to prevent frantic head bouncing), plus backward-compatible `captain` and `deckhand`.
- **Semantic Motion Library (`engine/motion/library.ts`):** Pure frame-deterministic evaluation of grounded walking/running/carrying (automatic stride clamping to stay within 2-bone leg IK reach for 0 mm planted slide), alternating planted-step `sit`/`stand` transitions, 3-beat gestures (`point`, `wave`, `nod`, `salute`), `push`/`pull`/`sweep`, calm breathing, natural irregular blinking, eye gaze, and syllable lip-sync.

## 5. Physical Interaction Engine (`engine/interaction/`)

- **`InteractionAnchorRegistry` (`anchors.ts`):** Single coordinate authority for floor height, seat anchors, surface anchors, grip anchors, and solid AABB/cylinder colliders shared by rendering, camera avoidance, and QA.
- **7-Stage Interaction State Machine (`state_machine.ts`):** `Approach → Reach → Contact → Grip → Manipulate → Release → Recover` with arm reach validation (`validateArmReach`), elbow joint limits, knee-bend floor squats for low/heavy props, and front-load counterbalance lean.
- **Held Prop Runtime (`prop_runtime.ts`):** Held props derive their world transform directly from solved IK hand grip positions + local grip offsets (`solveAttachedPropTransform`), supporting single-handed and two-handed grips (e.g., 25 kg rice sack) with **0.00 cm floating drift**.
- **Rapier.js Decision:** Evaluated and intentionally omitted. Remotion renders frames in arbitrary random-access order; stateful WASM physics stepping adds initialization overhead, VRAM pressure, and nondeterministic frame drift, whereas analytical 2-bone IK + exact SDF/AABB/capsule collision queries evaluate sub-millisecond and 100% bit-deterministically at any frame.

## 6. Real-Time Cinematic Lighting (`engine/lighting/presets.ts`)

Strictly Three.js real-time lighting (no Blender, no offline baking, no RTGI):
- **One primary shadow-casting `DirectionalLight`** (`PCFShadowMap`, frustum fitted per frame via `kitLight.fit()`).
- `HemisphereLight` + sun-capped PMREM HDRI (`setSky`) with graceful offline fallback.
- Two strategically placed **non-shadow-casting** bounce & cool fill lights.
- Depth-aware additive **volumetric sunlight shafts** streaming through the classroom jalousie windows.
- `THREE.NeutralToneMapping` + scene-specific color grading overlays + `applySiteLight` dynamic character face shading.

## 7. Cinematic Camera Director (`engine/camera/director.ts`)

13 reusable presets (`establishing`, `medium`, `closeup`, `extreme_closeup`, `ots`, `tracking`, `dolly`, `reveal_pan`, `object_insert`, `reaction`, `snap_zoom`, `low_angle`, `rack_focus`), gentle continuous drift (keeping `STILL <= 8%`), Rule 13 turn-rate compliance (`<= 2°/f`), wall/furniture collision avoidance, caption-safe eye-band framing (outside 67–75% y), and 180-degree screen-direction continuity checking.

## 8. Optional Cinematic Effects (`engine/vfx/effects.tsx`)

10 deterministic opt-in effects (`anime_power_up`, `speed_lines`, `impact_burst`, `dust_motes`, `dramatic_face_shadow`, `emotional_glow`, `motion_trail`, `comedic_reaction`, `dramatic_reveal`, `atmospheric_particles`) plus `BrandedTitleCard` for optional 3D-feel motion-graphics intros/outros. All disabled unless explicitly `enabled: true` in `ShotSpec.vfx`.

## 9. Production Sound Intelligence (`engine/audio/sound_intelligence.ts`)

Automatically inspects evaluated frames to emit `cues.json` entries compatible with `audio/sound.py` and `audio/sfxlib.py`: rising-edge foot contacts → stereo-panned footsteps (`footstep_floor` / `footstep_heavy`), chair sit/stand → wood creak/scrape, interaction stages → `prop_contact`, `prop_grip`, `book_open`, `prop_release` / `sack_thud`, alongside asset license attribution reports.
