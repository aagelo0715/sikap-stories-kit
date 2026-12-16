# Start here · Sikap Stories

Work from the `sikap-storiesv2` project root. In Codex, use `rick-style-short`. Follow [SKILL.md](SKILL.md), [RULES.md](RULES.md) and the [production workflow](references/production_workflow.md). For a new machine, start with [transfer setup](TRANSFER_SETUP.md).

For a new video, supply the story or type `start`. For an existing video, open its production sheet and resume at the current checkpoint. See the [Riles example](shorts/tatlong-segundo-sa-riles/PRODUCTION_SHEET.md#current-checkpoint).

## Local checks in PowerShell

Keep the reusable engine, checkers, episode code, baked motion data, shot manifests and reference material in Git. Keep renders under `out/`, and retain local recordings and approved clip caches outside the commit. A new checkout needs the episode audio for a remix. The standalone Riles thumbnail needs only the engine, downloaded maps and a local Impact font. After installing the dependencies, run `.\.venv\Scripts\python.exe scripts/graphic_textures.py` once to populate the 2K maps and sunset environment. See [thumbnail and post captions](references/production_workflow.md#thumbnail-and-post-captions).

```powershell
$env:Path="$PWD\.venv\Scripts;$PWD\node_modules\.bin;$PWD\node_modules\@remotion\compositor-win32-x64-msvc;$env:Path"
npm.cmd run typecheck
npm.cmd run test:upgrades
```

For a design revision, [package four existing views](references/production_workflow.md#character-review) with `tools/character_review.py`. For a shot revision, [verify its render range](references/production_workflow.md#targeted-revisions) first.

## Legacy Claude Code setup

The following instructions apply only to older Claude Code installations. The current Codex workflow uses the project root and concurrency 1.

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
