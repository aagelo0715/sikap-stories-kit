# Start here · Sikap Stories

Work from the `sikap-storiesv2` project root. In Codex, use `sikap-storiesv2`. Follow [SKILL.md](SKILL.md), [RULES.md](RULES.md) and the [production workflow](references/production_workflow.md). For a fresh checkout, follow the setup below.

For a new video, supply the story or type `start`. For an existing video, open its production sheet and resume at the current checkpoint. See the [Riles example](shorts/tatlong-segundo-sa-riles/PRODUCTION_SHEET.md#current-checkpoint).

## Local checks in PowerShell

Keep the reusable engine, checkers, episode code, baked motion data, shot manifests and reference material in Git. Keep renders under `out/`, and retain local recordings and approved clip caches outside the commit. A new checkout needs the episode audio for a remix. The Riles example includes source and timing data. Its original narration and finished renders are external. The standalone Riles thumbnail needs only the engine, downloaded maps and a local Impact font. The graphics installer checks both 1K showcase maps and 2K cinema maps. See [thumbnail and post captions](references/production_workflow.md#thumbnail-and-post-captions).

On this machine, run these commands from the production folder. The setup script adjusts only the current PowerShell session.

```powershell
. .\scripts\production.ps1
npm.cmd run typecheck
npm.cmd run test:upgrades
```

## Fresh checkout

Use Node 20 or newer, Python 3.12 and FFmpeg. Keep the local `public/audio/showcase_voice_en.mp3` with the showcase. To install in a fresh directory, run the following commands.

```powershell
npm.cmd ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd run fetch-assets
.\.venv\Scripts\python.exe scripts/graphic_textures.py
```

## Choosing the renderer

Older projects default to `kit/character/build.ts` and their original physics files. For the graphic look use `renderer: "cinema"` in the character registry or import `kit/cinema/build.ts` in a set. Use the paired bake and playback files from the same directory. See [the six-view study](shorts/sync-check/index.tsx) and [cinema rules](RULES.md#cinema-profile).

For a design revision, [package four existing views](references/production_workflow.md#character-review) with `tools/character_review.py`. For a shot revision, [verify its render range](references/production_workflow.md#targeted-revisions) first.
