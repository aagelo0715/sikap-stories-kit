# rick-style-short v3.0 Migration Notes (Blender → Three.js + Remotion)

This release migrates `rick-style-short` from Blender 5.3 Cycles (6–10 s/frame) to **Three.js + Remotion** (<1 s/frame), unifying:
- **`cartoon-shorts-kit` v1.1** (MIT, by WinkLore / Mr omi) — the Three.js + Remotion engine, 2D-card/3D-skeleton character system, example set, TypeScript camera/contact checkers, and Python audio/flaw tools.
- **WinkLore's workflow video** (`https://www.youtube.com/watch?v=nIvLLNttFuY`) — word-anchored one-table production sheet, 1-page set spec (≥15 moving elements), >35% near-white overexposure check, plain-ball hands, 3-beat gestures, 12-frame freeze cap, one-builds/one-judges reviewer loop, `RULES.md` + automated tests, Rule 13, Rule 14, and Mistake #1/#2 guards.
- **`rick-style-short` core research & tools** — 31-short / 300M-view measured study (`references/research.md`, `docs/Cartoon_Shorts_Research.pdf`, `docs/Cartoon_Shorts_System.pdf`), 813-framing camera study (`references/rick_camera_study.md`), 12 animation principles (`references/animation_principles.md`), Poly Haven search/download catalog (`scripts/polyhaven.py`, `ph_models.json`, `ph_textures.json`), optical-flow `motion_check.py`, `measure_shorts.py`, `cuts.py`, `fetch_freesound.py`, and Windows `stay_awake_while_rendering.ps1`.

## Key Additions on Top of `cartoon-shorts-kit` v1.1
- **`checkers/camera_check.ts`**: Added optional Rule 13 `maxTurnDeg` check (≤ 2°/frame turn rate outside cuts & declared sweeps).
- **`checkers/look_check.py` (30 fps default)**: Automated >35% near-white overexposure gate, CIELAB look & palette balance check, and Rule 14 `retention_1fps.jpg` 1-fps contact sheet flagging consecutive static frames in 0–25 s.
- **`tools/burn_captions.py`**: Optional standalone `.ass` word-by-word caption generator & ffmpeg burner for clean caption-free masters.
- **`package.json`**: Renamed to `rick-style-short` v3.0.0 and added `render:lowvram` (`--gl=angle --concurrency=1`) for 4 GB VRAM GPUs (e.g. RTX 2050) while preserving all pinned Three.js/Remotion versions.
- **`SKILL.md` & `START_HERE.md`**: Unified step-by-step skill instructions preserving `name: rick-style-short` as a drop-in replacement.
