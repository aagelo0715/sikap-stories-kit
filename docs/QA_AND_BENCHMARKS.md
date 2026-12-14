# Automated QA & Regression Benchmark Suite (`v4.0.0`)

## 1. Unified 21-Point Automated QA (`checkers/film_qa.ts`)

`runFilmQa(film, opts)` measures every frame deterministically and prints explicit `PASS`, `FAIL`, or `NOT_RUN` (never fabricating a pass):

1. `schema_validity` — Validates `FilmSpec` & every `ShotSpec`.
2. `foot_grounding` — Fails floating feet (standing lift ≤ 12 mm; planted span check).
3. `foot_sliding` — Fails planted horizontal slip > 4.0 mm/frame (5 mm ground contact tolerance).
4. `hand_contact` — Verifies hand reaches grip target cleanly during `Contact` stage (≤ 6.0 cm).
5. `grip_alignment` — Verifies solved IK hand aligns with held prop grip anchor (≤ 2.5 cm).
6. `prop_attachment` — Fails any detached or floating held prop.
7. `seat_alignment` — Verifies seated hips align with `SeatAnchor` (≤ 8.0 cm).
8. `character_furniture_collisions` — Two-capsule torso + head (+ ink ring) clearance against characters, walls, and furniture (Mistake #2 guard).
9. `character_identity_continuity` — All cast IDs resolve to registered persistent identities.
10. `wardrobe_continuity` — Flags unmotivated wardrobe swaps across shots.
11. `camera_clipping` — Verifies camera never penetrates solid room walls or blockers.
12. `subject_visibility` — Ensures primary subject remains in front of camera frustum.
13. `camera_path_and_rule13` — Runs `checkCamera` (NaN, cuts, STILL, roll ≤ 18°, FOV ≤ 112°, Rule 13 turn ≤ 2°/f) + 180-degree screen-direction continuity across multi-shot cuts.
14. `lighting_stability` — Validates lighting preset & safe exposure bounds (`0.2 < exposure <= 2.2`).
15. `material_validity` — Verifies all declared asset dependencies exist in `AssetRegistry`.
16. `texture_consistency` — Verifies all shot prop assets resolve cleanly.
17. `animation_continuity` — Detects NaN joints and intra-shot teleportation spikes (> 35 cm/frame).
18. `deterministic_evaluation` — Re-evaluates sampled frames and verifies bit-identical SHA-256 hashes.
19. `cache_frame_integrity` — Verifies PNG signatures, IHDR dimensions, completeness, and hash match when `cacheRootDir` is supplied.
20. `audio_synchronization` — Validates semantic & manual SFX cues lie within timeline bounds.
21. `caption_synchronization` & `final_output_integrity` — Verifies monotonic word timings, caption-safe eye band, and non-empty MP4 output when supplied.

## 2. Negative Test Suite (`tests/qa_negative.test.ts`)

Run via `npm run test:qa-negative`. Deliberately injects 12 defects and asserts the QA & lock validators catch every single one:
1. Invalid shot duration (`durationFrames = 0`)
2. Wardrobe discontinuity across shots
3. Character placed inside desk collider
4. Camera wall clipping with avoidance disabled
5. Primary subject behind camera
6. Frozen camera (fails `STILL` limit)
7. Unregistered asset/material dependency
8. Degenerate lighting exposure (`4.5`)
9. Non-monotonic overlapping caption timings
10. Corrupt PNG frame in cache directory
11. Missing output MP4 file
12. Attempt to silently overwrite a human-approved locked shot without unlocking

## 3. Regression Benchmark Films (`benchmarks/`)

Run all benchmarks via `npm run check:benchmarks` or preview in Remotion Studio via `npm run studio:benchmarks`:

- **Benchmark A (`benchmark_a_classroom.ts`):** Filipino classroom environment realism (narra desks, chalkboard, capiz/jalousie windows, posters, afternoon sunlight shafts & shadows).
- **Benchmark B (`benchmark_b_desk_notebook.ts`):** Grounded walk to desk → planted-step sit on chair anchor → 7-stage notebook pickup, open, read, place back, release & recover.
- **Benchmark C (`benchmark_c_rice_sack.ts`):** Two-handed 25 kg burlap rice sack squat lift, counterbalance lean, weighted carry across room, place down & release.
- **Benchmark D (`benchmark_d_acting.ts`):** Multi-shot dialogue lip-sync, calm breathing, blinking, facial expressions, emotional glow, and 180°-compliant camera cuts.
- **Benchmark E (`benchmark_e_workflow.ts`):** Cold cache → approve shots → caption-only edit (0 3D frames rerendered) → locked shot protection → explicit unlock → selective rerender of ONLY the modified shot (90f rendered, 150f reused from cache).
