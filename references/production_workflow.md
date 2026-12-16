# Sikap Stories production workflow

Use the current episode’s `RULES.md`, [production sheet](production_sheet.md), approved references and lock files to resume at the last confirmed step. Follow the user’s scope and requested stops. An approval applies to the named version and aspect. Keep visual approval, automated QA and permission to render separate.

## New episodes

1. **Story and voice.** Accept a supplied script or recording. Use the episode’s language for transcription, captions and signage. Preserve the source recording and document any timing changes. Align the word file to the working WAV, check names and action words by ear, then derive frame ranges from that audio.
2. **Plan and cast.** Fill the production sheet with shot IDs, inclusive frame ranges, word anchors, camera, action, contact, wardrobe, props and sound cues. Link existing approved looks. For a new or changed design, include a character review with the stills or present it earlier if requested.
3. **Stop 3.** Check the actual lit set through `runRealismGate` from `checkers/realism_gate.ts`. Inspect scale, sealed openings, reflections, foot shadows, faces and caption clearance. Show the 540 × 960 stills and respect the set review stop before motion.
4. **Moving review.** Render only the authorized range, with synchronized narration and effects. Run the motion and flicker checks below. Show the clean and captioned versions when both are in scope. Record the decision on that exact preview.
5. **Delivery.** After authorization, use verified full-resolution assets, inspect transitions and remeasure the decoded audio. Keep previous masters versioned. Report PASS, FAIL and NOT RUN separately.

## Thumbnail and post captions

1. Compose an independent Remotion Still at 1080 × 1920. Direct a new pose around the emotional decision, with the approved cast, wardrobe, lighting and real props. Keep the point of danger legible at phone size. See [the Riles still](../shorts/tatlong-segundo-sa-riles/thumbnail.tsx) for camera setup, grip targets, subject projection and the shared `ThumbnailFocusPass`.
2. Use a clear oval around eyes, secondary faces and the story prop. Check the actual projection. Use restrained rays, rim light and a curved accent for action scenes. Light for strong separation. Preserve the look of the episode.
3. Render a clean PNG first. Reuse it with Remotion HTML/CSS for a short, high-contrast hook in the story language. Keep the lettering inside y = 420–1500 and away from faces and the narrative prop. Inspect the 1:1 grid and 9:16 crop. Check the two PNGs with `.venv` and `checkers/look_check.py`, including the 35% near-white and 3% near-black limits. Inspect solid black blocks separately. Record PASS, FAIL and NOT RUN. CTR requires real audience data.
4. For Facebook, write a story-led post, short Reel caption, relevant hashtags and one pinned question. For YouTube, provide a title, description, Shorts caption, hashtags, comma-separated search tags and a distinct pinned question. Avoid spoilers and invented claims. Supply timed subtitles from the approved narration and verify text, order and runtime. Keep the copy and exports in the episode's local delivery folder. Never auto-post.

From the workspace root on Windows with Impact installed, use the following example. The second command replaces the titled PNG and retains the clean scene.

```powershell
& ./shorts/tatlong-segundo-sa-riles/thumbnail.ps1
& ./shorts/tatlong-segundo-sa-riles/thumbnail.ps1 -TextOnly -Line1 'USAD-PAGONG' -Line2 'DAW?!'
```

## Notes for the next production

From [Tatlong Segundo v3](../out/riles/rev3/Final-QA.md), 16 December 2026. Keep the delivered cut unchanged. Use these findings when setting up the next episode.

- Check the darkest close-up and the warmest exterior side by side at Stop 3. Eleven sampled frames had low contrast and 16 had too much orange/brown. Try cooler shadow fill, clearer separation between faces and backgrounds, and a neutral reference in the lighting test. Check the histogram again before applying the grade to the whole sequence.
- Preview the fastest camera move with fine highlights, particles, moving edges and captions. Run clean and captioned scans separately. Check the four adjacent frames around each flagged region for single-frame highlights, edge shimmer or missing poses. Try wider, softer lines or smoother particle fades on confirmed issues. Keep raw detections distinct from the visual verdict.
- The last clean scan returned 438 detections, the captioned scan 508 and the timing-aware clean scan 411. They overlapped across 546 distinct regions. Use that comparison when judging new results. Keep the strict R21 result visible even when the general look checker passes.

## Character review

Use the actual character builder, approved palette, light and silhouette. Retain the same camera, lighting, expression and frames between revisions where possible. [Mang Ben and the bob](../shorts/tatlong-segundo-sa-riles/approvals/character-2026-12-16.jpg) illustrate the approved treatment. Choose the wardrobe and action appropriate to each story.

| View | Inspect at full size |
| --- | --- |
| Front | Forehead and eyebrows, visible flap tips above the first button, clear placket, matching shoulders |
| 35° | Temple taper, crown fit, single silhouette, raised collar edges, sleeve cap and cuff placement |
| Most demanding action pose | Hair and towel clearance, face occlusion, folded limbs and clothing intersections in the real shot |
| Cast pairing | Relative scale, distinct silhouettes, complementary wardrobe and a smooth rib on crew necks |

Use [R17, R18 and R27](../RULES.md) and the shared character modules. For generated cuts keep blade depth at 25–35% of width, short crown lift at most 8% including ink, one #1A110E contour, fine comb marks and a soft base-colour sheen capped at 11%. Hair uses roughness 0.92, metalness 0 and environment intensity 0.20. Keep hair highlights independent of the warm rim on the set.

For polos use compact flaps with #1E1410 ink, a contact shadow and a 9% lighter fabric colour. Keep the 15 mm sleeve root inset at the kit’s 0.5 m scale. The cuff texture belongs at the distal end. The crew rib replaces the painted V. Check both shoulders and the exposed seam in a turned pose. For folded poses consider `surfaceFace` and `shorts.trimToCuff` if the artwork crosses nearer fabric.

Run `npm.cmd run typecheck` and `npm.cmd run test:upgrades` for shared kit changes. The [portrait setup](../shorts/tatlong-segundo-sa-riles/hair_review.tsx) demonstrates three posed views. Use the actual composition for the action still. Render 540 × 960 PNGs under a versioned review folder with ANGLE, scale 0.5 for a 1080 × 1920 composition and concurrency 1.

Package the existing PNGs in display order. This example reuses the four Riles stills if available. Choose a fresh destination for each revision.

```powershell
$views = 'out/hair-review/views'
.\.venv\Scripts\python.exe tools/character_review.py "$views/f_00.png" "$views/f_01.png" "$views/f_02.png" "$views/f_03.png" --out out/riles/character-review-r3 --labels "Front   /   0°" "Three-quarter   /   35°" "Flip apex   /   F1068" "French crop   +   Bob"
```

The tool saves the originals, a 540 × 960 four-up, image hashes and the look report. It checks all four PNGs and treats look warnings as failures. Inspect them visually too. After approval, preserve the sheet under the short’s `approvals/` folder and record its digest, date and scope in the production sheet. Leave shot locks unchanged for design-only approval.

## Targeted revisions

1. Resolve the applicable manifest. `film_lock.json` records engine approvals. `shots_lock.json` lists clips and their inclusive ranges. Some projects also have a separate revision guard. Compare the open IDs with the request and verify the protected files against their saved hashes. Stop a broad render if the requested range cannot be isolated.
2. Keep edits and review output scoped to the authorized shot. A shared kit change can invalidate other caches. Preserve their approved clips and flag possible continuity differences for review. Audio-only or caption-only edits can reuse clean picture.
3. Recheck the actual shot’s camera path, contacts and mesh clearance, including hair, cloth and carried props. For fast turns sample between frames. Synchronize physics, action effects and camera cues to the presentation clock. Record global frame, local frame and audio sample for each critical cue. At 48 kHz and 30 fps use 1,600 samples per frame.
4. Run the motion checker on the clean PNG sequence. Scan the decoded clean and captioned clips separately when available. Run an unfiltered scan first. Inspect each flagged region with its neighboring frames, including any motion advisories. Keep raw failures and visual findings separate. Correct genuine defects and repeat the checks. Record any intended events with frame numbers and reasons. Never mask the entire action to clear a failure.
5. Check the decoded frame count, dimensions, rate, sync, −14 LUFS target and ≤ −1 dBTP. If a short review excerpt needs its own gain, keep the original mix and document the review adjustment. Recheck the protected hashes. Present the preview and pause at the requested review point.

Example commands from the workspace root, with `$review` set to the revision directory. Supply the actual clip names and frame rate. Set `--sheets` high enough to cover all reported detections.

```powershell
$py = '.\.venv\Scripts\python.exe'
& $py checkers/look_check.py "$review/motion" --fps 30 --max-black 0.03 --out "$review/look"
& $py checkers/motion_check.py "$review/motion" --fps 30
& $py checkers/flaw_scan.py "$review/clean.mp4" "$review/scan-clean" --sheets 500
& $py checkers/flaw_scan.py "$review/captioned.mp4" "$review/scan-captioned" --sheets 500
```

For an approved 1080p splice, verify the reused clips’ resolution, frame rate, timing, codecs and audio layout first. If only 540p clips exist, disclose that limitation and seek direction before expanding render scope. Preserve the requested encoder settings. Check both edit points and the assembled master before reporting delivery.
