# 1-Page Set Level Spec — `sikap-v2-showcase`

## 1. Two Connected 3D Environments (Closed Sets — Zero Empty Rooms)

### Place A — Sunlit Summer Meadow (Beat 1, 0–7.7 s & Open-Door Backdrop in Beat 6)
- **Footprint:** 24 m × 24 m gently rolling meadow clearing ringed by stylized low-poly pine silhouettes & warm golden distant hills (haze fades horizon cleanly).
- **Ground & Props:** Textured meadow grass + packed dirt footpath (`grass_ground` / `grass_path_2` PBR), mossy boulder foreground frame-edge blocker, split-rail wooden fence, wooden signpost (`"V2 ENGINE"`), wildflowers.
- **Lighting:** `THREE.ACESFilmicToneMapping`, warm golden-hour sun (`#FFE2B0`, intensity `3.3`, `2048×2048` `PCFSoftShadowMap`), sky/ground bounce `HemisphereLight` (`#CFE4FF` / `#D8B884`), `kloppenheim_06_puresky_2k.hdr` PMREM environment (sun disc capped), floating pollen motes, subtle edge bokeh (`strength: 0.22`).

### Place B — Sunlit Timber Craftsman Workshop / Cabin (Beats 2–6, 7.7–62.0 s)
- **Footprint:** Closed 6.8 m (W) × 3.4 m (H) × 7.2 m (D) timber cabin interior (every wall, beam, ceiling, and floor modeled — zero sky leaks or cut walls along the entire flying-camera path!).
- **Materials (No Flat Grey Tiles!):**
  - **Floor:** Warm weathered oak wood planks (`wood_floor_worn` PBR + plank joints, nail dots & subtle sheen).
  - **Walls:** Timber plank wainscoting (`oak_wood_planks`) + warm cream hand-troweled plaster upper walls (`plastered_wall_04`) + exposed dark timber ceiling beams (`#5B3720`).
  - **Hardware:** Weathered iron brackets, chest bands, axe head & padlock (`rusty_metal_04`).
- **Hero Architecture & Mandatory Lived-In Clutter (`kit/room_builder.ts`):**
  1. **Left Wall (`x = -3.4`):** Two tall timber-framed slatted windows with wooden mullions & fluttering cream curtains casting razor-sharp golden window-slat shadows right across the wood-plank floor.
  2. **Center Hero Zone:** Heavy iron-banded 3D **Timber Chest** with hinged lid (`buildHingedChest`), solid timber **Workbench** + **Wooden Stool/Chair** (strictly clearance-verified by `contacts.ts` `seated[]`), and suspended **Split-able `"OLD KIT v1.0"` Sign** on twin ropes.
  3. **Back & Right Walls:** Two stacked **Cluttered Timber Shelves** (`buildClutteredShelf` — colorful books, jars, tool boxes, brass lantern), hanging olive **Canvas Satchel** on wall peg (`buildHangingBag`), pegboard with hanging saws/hammers, wooden wall clock, `"SHOT LOCKED"` wall switchboard with brass lever & padlock, potted fern by window sill, stacked firewood logs, and an open timber back doorway looking out onto the sunlit meadow in Beat 6.
- **Lighting & Atmosphere:** Single primary shadow-casting golden-hour directional sun (`#FFE2B0`, `2048×2048` `PCFSoftShadowMap`, tight per-frame frustum fit for crisp slat shadows), warm timber floor bounce `PointLight` (`castShadow = false`), cool sky window fill (`castShadow = false`), volumetric window sunbeams, instanced golden floating dust motes (`createFloatingDustMotes`), and lightweight edge bokeh (`kit/dof_bokeh.tsx`). During Beat 4 climax, `kit/anime_mode.ts` shifts rim light fiery crimson-gold and fires radial speed lines + 3-frame impact flash.

## 2. Hero Held 3D Props (`kit/grip.ts` + `kit/prop_ink.ts` `#2B1B12`)
1. **Outlined Brass Lantern** (single-hand right socket grip, warm flickering inner flame).
2. **Outlined Craftsman Axe** (two-handed `attachPropTwoHands` hickory handle + weathered iron head with gleaming bevel).
3. **Split-able `"OLD KIT v1.0"` Wooden Sign** (two rigid halves pivoted clean at center fracture seam).

## 3. Six Readable Painted English Signs (Emissive-Tinted, Bold)
1. `"V2 ENGINE"` (meadow wooden signpost)
2. `"WORKSHOP"` (framed timber header over workbench)
3. `"OLD KIT v1.0"` (suspended target sign sliced in half!)
4. `"0 MM DRIFT"` (wooden workbench calibration tag)
5. `"RULE 13"` (framed wooden wall plaque)
6. `"SHOT LOCKED"` (wall switchboard header with brass padlock)

## 4. Living / Moving Elements (18 Total — Exceeds ≥ 15 Minimum)
1–3. Meadow clouds, swaying daisy tufts, fluttering butterfly (Beat 1).
4–6. Drifting golden sunbeam dust motes (44 instanced particles), swaying window curtains (×2).
7–9. Hanging canvas satchel sway, wall clock moving second hand, workbench mug hop on impact beat.
10–12. Brass lantern dancing inner flame, flickering warm lantern cheek bounce, chest dust puff on lid flip.
13–15. Hanging `"OLD KIT v1.0"` sign pendulum swing on twin ropes, flying wood splinters & tumbling sign halves.
16–18. Hanging workshop saws/tools micro-sway, `"SHOT LOCKED"` brass padlock latch & indicator glow, potted fern leaves swaying in window breeze.

## 5. Poly Haven CC0 PBR Textures Requested (Awaiting User Approval Before Download)
Verified in local `scripts/ph_textures.json` (~12–16 MB total at 1k JPG via `python scripts/polyhaven.py download`):
- `wood_floor_worn` (warm plank floor)
- `oak_wood_planks` (cabin timber walls, beams & chest)
- `plastered_wall_04` (warm interior plaster upper walls)
- `rusty_metal_04` (iron chest bands, brackets & axe head)
- `grass_ground` (sunlit summer meadow ground)
