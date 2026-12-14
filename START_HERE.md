# Start Here — `rick-style-short` v3.0 (Three.js + Remotion)

Your `rick-style-short` skill has been migrated from Blender Cycles to **Three.js + Remotion** (<1 s/frame), combining `cartoon-shorts-kit` v1.1's code-driven 3D engine with `rick-style-short`'s 31-short measured research, 813-framing camera study, Poly Haven search catalog, and WinkLore's production workflow.

## What you need
- **Claude Code** on a Windows 11 PC (macOS/Linux should work but are untested).
- **Node.js 18+** (`node -v`).
- **Python 3.10+** with `pip install numpy scipy pillow opencv-python soundfile faster-whisper requests` and **ffmpeg** on PATH.
- **GPU note (RTX 2050 / 4 GB VRAM):** Use `--gl=angle --concurrency=2` for previews; if VRAM gets tight on heavy 1080p sets, switch to `--concurrency=1` (`npm run render:lowvram`). For long renders, run `tools/stay_awake_while_rendering.ps1`.

## Install & test in 3 steps (Windows PowerShell)

1. **Unzip** and move the `rick-style-short` folder into your skills folder (`%USERPROFILE%\.claude\skills\rick-style-short\`, with `SKILL.md` directly inside).
2. **Create a working copy and verify setup** (use `npm.cmd` if PowerShell blocks `npm`):
   ```powershell
   Copy-Item -Recurse "$HOME\.claude\skills\rick-style-short" "$HOME\my-rick-shorts"
   cd "$HOME\my-rick-shorts"
   npm.cmd install
   npm.cmd run fetch-assets
   npm.cmd run typecheck
   npm.cmd run check
   npm.cmd run still
   ```
   You should see `0` TypeScript errors, `RESULT: PASS` from the camera/contact checkers, and `out/test.png` rendered via Remotion.
3. **Start Claude Code** in `$HOME\my-rick-shorts` and say:
   ```
   Use the rick-style-short skill. I want to make a 60-second true-story cartoon short. Start with Step 1.
   ```

See `UPGRADE_NOTES.md` for the full migration changelog and `README.md` for troubleshooting.
