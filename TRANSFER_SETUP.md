# `sikap-storiesv2` — New Device Transfer & Setup Guide

This archive contains the complete upgraded **`sikap-storiesv2`** (Three.js + Remotion v4.2 Cinema Realism & Character Upgrade Kit), including all downloaded Poly Haven CC0 PBR textures & HDRI skies (`public/tex/`, `public/sky/`), all engine/kit modules, automated checkers (R1–R20), documentation, and the full `shorts/sikap-v2-showcase/` reference project.

Only machine-specific/regenerable folders (`node_modules/`, `.venv/`, `out/`, and `shorts/*/cache/`) were excluded to keep the transfer archive compact and clean.

---

## Prerequisites on the New Windows PC
- **Node.js 20+** (LTS recommended)
- **Python 3.10–3.14**
- **GPU (Recommended):** NVIDIA RTX 2050 (4 GB VRAM) or better with up-to-date GPU drivers (Remotion uses `--gl=angle --concurrency=1` and ships its own bundled `ffmpeg.exe`/`ffprobe.exe` inside `node_modules/@remotion/compositor-win32-x64-msvc/`).

---

## 1-Minute Setup (PowerShell)

1. **Extract** `sikap-storiesv2-complete-v4.2.0.zip` to your workspace folder (e.g., `C:\projects\sikap-storiesv2\`).
2. **Install Node.js dependencies** (exact lockfile versions):
   ```powershell
   Set-Location C:\projects\sikap-storiesv2
   npm.cmd ci
   ```
   *(If `npm.cmd ci` reports a lockfile mismatch on another OS/arch, run `npm.cmd install`.)*
3. **Create the Python `.venv` for automated vision & audio QA** (`look_check.py`, `flaw_scan.py`, `audio/sound.py`, `tools/composite_captions.py`):
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install --upgrade pip
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```
4. **Verify everything passes on the new device:**
   ```powershell
   npm.cmd run typecheck
   npm.cmd run test:upgrades
   npm.cmd run check
   npm.cmd run check:showcase
   ```
   All four commands should exit `0` with `RESULT: PASS`.

---

## Quick Test Render (540×960 Still on New GPU)

```powershell
npx.cmd remotion still shorts/sikap-v2-showcase/index.ts SikapV2Showcase out/test_f90.png --frame=90 --scale=0.5 --gl=angle --concurrency=1
```

## Installed Permanent Upgrades Included in This Pack (R1–R20)
- **3D Upper-Arm Sleeves** (`kit/character/build.ts`, `kit/character/paint.ts`): auto-inherits plaid/polo/tee shirt pattern + cuffs + `#2B1B12` outline.
- **Snug Sculpted 3D Hairstyles** (`kit/character/hair.ts`): `0 mm` skull gap, matte roughness `>= 0.85`, 4 presets (`short_textured`, `spiky_layered`, `side_part_neat`, `braided_pigtails`).
- **Architectural Integrity Gate** (`kit/builder.ts` `buildSealedWindowUnit`, `checkers/realism_gate.ts`): zero window/wall voids, 4-sided casings + sills, reflective glass panes.
- **Staging, `±55°` Yaw Cap & No Mid-Shot Pop-Ins** (`checkers/contacts.ts` `checkCharacterStaging`).
- **Cinema Lens PostFX + ANGLE D3D11 NaN Guard** (`kit/postfx.ts`: `SanitizeHdrPass`, auto-focused `BokehPass`, selective `UnrealBloomPass`, `ACESFilmicToneMapping`).
- **Real Hand-to-Prop Grip Sockets, Seated Clearance, Edge-Framed Anime Mode, Shot-Locking (`shots_lock.json`) & Centered `y = 70%` Captions.**
