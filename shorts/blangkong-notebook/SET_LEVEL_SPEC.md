# 1-Page Set Level Spec & Philippine Environment Research — `blangkong-notebook`

Real-world Philippine architectural research, surface weathering, 3-plane staging, hero inserts, living motion, and verified CC0 Poly Haven assets for all 4 closed 3D sets (zero bare walls, zero bare floors, zero raw `ConeGeometry`/untextured `BoxGeometry` primitives — `checkers/realism_gate.ts` PASS).

---

## 1. Four Film-Grade Philippine 3D Environments

### Set A — Philippine Public Elementary Classroom (*Golden Morning Sun*)
- **Real-World Research & Proportions:** Classic DepEd Gabaldon/standard public elementary room (`7.6 m W × 3.4 m H × 8.4 m D`). Two-tone painted concrete walls (warm weathered cream `#EDE3CE` upper + sage-green `#6F927C` lower dado with wooden chair-rail trim and subtle baseboard scuffing), varnished worn wood-plank floor (`wood_floor_worn`), sealed plastered ceiling with twin hanging fluorescent tubes, exposed dark timber beams, spinning 3-blade ceiling fan, and colorful paper *banderitas*.
- **Sealed Architecture (R19):** Left wall (`x = -3.8`) features 3 tall recessed **glass jalousie windows** (`buildSealedWindowUnit`: sealed header lintel to ceiling, 4-sided dark narra casings + deep sill, angled translucent reflective glass louver blades) with swaying tropical foliage visible outside. Right wall has a sealed wooden corridor door with brass knob.
- **Dense Lived-In Clutter (Zero Empty Desks):** 3 rows of weathered narra armchairs/desks (scuffed varnish & visible metal corner rivets). **Every desk** holds open spiral notebooks (metal coil + ruled lines), hexagonal yellow Mongol pencils (brass ferrule + pink eraser), yellow plastic rulers, blue/white erasers, zippered pencil cases, plastic lunchboxes, insulated water tumblers, and colorful school backpacks hung on chair backs. Front wall: slate-green chalkboard with chalk-dust smear along the wooden tray, white/colored chalk sticks & felt eraser, Filipino ***Abakada*** strip, framed Tagalog rules, ***"MGA LIKHANG SINING"*** pinboard with kid drawings, `wall_clock`, and `wooden_bookshelf_worn` packed with textbooks (`book_encyclopedia_set_01`).
- **Lighting:** Low-angle golden `#FFE3B3` morning sun (`2048×2048` `PCFSoftShadowMap`) casting sharp diagonal jalousie bands across planks, cool sky fill (`castShadow = false`), warm plank bounce, `spruit_sunrise_2k.hdr` PMREM IBL, and drifting soft chalk/sun dust motes (`createFloatingDustMotes`).

### Set B — Simple Filipino Family Home (*Warm Amber Tungsten Evening*)
- **Real-World Research & Proportions:** Modest working-class *bahay* dining/living nook (`5.8 m W × 3.0 m H × 6.2 m D`). Painted weathered concrete lower walls (`worn_plaster_wall`) with subtle baseboard patina + warm grained `plywood` upper paneling, patterned worn linoleum/tile floor (`old_linoleum_flooring_01`), sealed timber-beamed ceiling.
- **Sealed Architecture (R19):** Back-left wall features a sealed recessed **capiz / wooden shuttered window** (`buildSealedWindowUnit`: 4-sided casing, sill, translucent capiz lattice) opening onto deep `#243B6B` night sky (`rogland_moonlit_night_2k.hdr` PMREM).
- **Dense Lived-In Clutter:** Weathered wooden dining/study table draped with a woven plastic runner, `plastic_monobloc_chair_01` + wooden chairs (clearance-verified by `contacts.ts` `seated[]`), stainless thermos flask, `pot_enamel_01` & enamel mugs, mesh/plastic food cover (*takip*), articulated study lamp (`desk_lamp_arm_01`, glowing in Beat 9), wooden *aparador* cabinet topped with `portable_cassette_player` radio, paper wall calendar, framed father-and-son photo, and a corner wooden bench with a folded striped blanket & rolled woven *banig*.
- **Lighting:** Intimate overhead `2700K` (`#FFB86B`) hanging bare/shaded tungsten bulb with selective bloom halo (`UnrealBloomPass` threshold ≥ `1.15`) + warm shadow falloff into rich deep-brown AO corners (`addRoomCornerAO`), subtle warm shoulder rim light during Tatay's kneel.

### Set C — Philippine Rice Warehouse (*Bodega ng Bigas*) & Truck Bay (*Hero Set — Harsh Dusty Morning Sun*)
- **Real-World Research & Proportions:** High-bay provincial/metro *bodega* (`9.6 m W × 5.4 m H × 11.5 m D`) with tall steel roof trusses, oxidized corrugated galvanized iron (*yero*) roof & upper cladding (`corrugated_iron_02` + `rusty_corrugated_iron`), dusty tire-tracked cracked concrete loading bay (`concrete_floor_worn_001`) dusted with scattered white rice grains, and tall wide open sliding steel doors framing the bright outdoor yard.
- **Hero Props & Warehouse Dressing:**
  - **50 KG Rice Sacks:** Gravity-sagged, pinched-ear organic sculpted sack geometry (NOT stiff boxes!) combining `hessian_230` woven normal/roughness maps with crisp canvas print (`"BIGAS • 50 KG"`, red/blue sack stripes, stitched top seam). Interlocked staggered stacks on chipped wooden pallets (`weathered_planks`), plus 1 open sample sack showing white rice grains & a shiny metal rice scoop (*takal*).
  - **Loading Gear:** Steel 2-wheel hand truck (*kariton/trolley*), hanging analog weighing scale (*kilohan*) on ceiling hook, coiled abaca rope, `plastic_bottle_gallon` water jug on `wooden_crate_01`, weathered signs ***"BODEGA NG BIGAS"*** and ***"BAWAL MANIGARILYO"***.
  - **Philippine 6-Wheeler / Elf Cargo Truck:** Detailed boxy cab, chrome grille, round headlights, side mirrors, dusty treaded rubber tires, and wooden/steel drop-side cargo bed half-stacked with 50 kg sacks — animated with a **2–3 cm suspension dip & rebound** on each sack thud.
  - **Tablang Rampa (Wooden Plank Ramp):** Long thick weathered timber plank (`weathered_planks`) with nailed horizontal anti-slip wooden cleats, pale scuffed rice-dust center path, and subtle structural flex as Tatay climbs up into the truck bed.
- **Lighting:** Blazing high-contrast `#FFF0D4` tropical morning sun punching through high *yero* roof clerestory vents & tall doors; **Fresnel-faded volumetric god-rays** (`createVolumetricSunbeams`) packed with drifting golden dust/chaff motes; cool deep interior shadows (`addRoomCornerAO`).

### Set D — Philippine School Graduation Stage (*Bright Celebratory Daylight*)
- **Real-World Research & Proportions:** Outdoor/covered-court elevated school concrete & wood stage (`8.6 m W × 4.2 m H × 6.8 m D`, `0.85 m` elevated deck with central & side wooden steps) under bright tropical sky (`kloppenheim_06_puresky_2k.hdr`, high-IBL `envMapIntensity: 1.0` for sparkling gold medals).
- **Dense Stage Dressing:** Crisp printed ***"CONGRATULATIONS GRADUATES"*** tarpaulin backdrop with royal blue/gold ribbon border, wooden podium with gooseneck microphone, cloth-draped awards table lined with gleaming gold medals on red/blue ribbons & rolled diplomas/certificates, potted tropical palms (`potted_plant_01`, `fern_02`) & sculpted bougainvillea planters flanking the steps, overhead swaying *banderitas*, folding chairs with clapping parent silhouettes in soft bokeh, and tumbling 3D confetti.

---

## 2. Readable Close-Up Hero Inserts & 7 Authentic Signs
- **Hero Inserts (`kit/prop_ink.ts` `#2B1B12` + `kit/grip.ts`):** (1) **Blank vs. Filled Tagalog Spiral Notebook** (1024×1024 ruled canvas: stark blank → neat handwritten `"Takdang Aralin / Sikap"` notes + gold star), (2) **`"BIGAS • 50 KG"` Woven Rice Sack**, (3) **Gold Medals + Framed `"WITH HONORS"` / `"MOST DILIGENT"` Certificate**.
- **7 Readable Signs:** `1.` `"ABAKADA"` strip (Set A), `2.` `"MGA LIKHANG SINING"` pinboard (Set A), `3.` `"MAG-ARAL NANG MABUTI"` classroom rules frame (Set A), `4.` `"2026"` Filipino wall calendar (Set B), `5.` `"BODEGA NG BIGAS"` weathered wooden fascia sign (Set C), `6.` `"BAWAL MANIGARILYO"` painted warehouse metal sign (Set C), `7.` `"CONGRATULATIONS GRADUATES"` stage tarpaulin (Set D).

---

## 3. Living / Moving Background Elements (20 Total — Exceeds ≥ 18 Target)
1–5 (Set A): Spinning 3-blade ceiling fan, swaying *banderitas*, wall clock moving second hand, 4 writing/blinking classmates, swaying outdoor tropical leaves through jalousie glass + drifting chalk/sun dust motes.
6–9 (Set B): Gently glowing tungsten bulb dust motes, fluttering capiz window curtain edge, breathing warm study desk lamp glow, rising subtle mug steam wisps.
10–16 (Set C): Swirling volumetric god-ray rice chaff & dust motes, gentle Elf truck engine-idle vibration, **2–3 cm truck suspension dip on sack drop**, **white rice-dust impact puff**, wooden ramp subtle step flex, swaying hanging *kilohan* scale, Tatay's animated glistening sweat drops + Migo's glistening tear drop.
17–20 (Set D): Tumbling 3D colorful confetti ribbons, swaying graduation *banderitas*, swaying potted palm fronds, animated golden medal sparkles + Tatay's happy tear + soft-bokeh clapping parents.

---

## 4. Poly Haven CC0 Assets — Awaiting Your Approval Before Download
**Already Local (No Download Needed):**
- `public/sky/`: `spruit_sunrise_2k.hdr` (Classroom & Bodega morning), `rogland_moonlit_night_2k.hdr` (Home evening), `kloppenheim_06_puresky_2k.hdr` (Graduation day).
- `public/tex/` (1k): `wood_floor_worn`, `oak_wood_planks`, `plastered_wall_04`, `rusty_metal_04`, `rough_linen`, `denim_fabric`, `grass_ground`, `dirt_floor`, `bark_brown_02`.

**Proposed New CC0 Downloads via `scripts/polyhaven.py` (Verified IDs & Exact API Sizes):**

| Kind | Poly Haven ID | Resolution | Exact Size | Used On |
|---|---|---|---:|---|
| **2K PBR Tex** | `corrugated_iron_02` | 2k | 14.15 MB | Set C *bodega* corrugated *yero* walls/roof |
| **2K PBR Tex** | `rusty_corrugated_iron` | 2k | 10.85 MB | Set C weathered oxidized *yero* sheets & sliding door |
| **2K PBR Tex** | `concrete_floor_worn_001` | 2k | 4.09 MB | Set C dusty tire-tracked *bodega* loading bay floor |
| **2K PBR Tex** | `hessian_230` | 2k | 20.21 MB | Set C woven 50 KG rice sack bump/normal/roughness |
| **2K PBR Tex** | `plywood` | 2k | 19.47 MB | Set B Filipino home plywood upper walls & cabinet |
| **2K PBR Tex** | `old_linoleum_flooring_01` | 2k | 11.26 MB | Set B Filipino home patterned linoleum floor |
| **2K PBR Tex** | `weathered_planks` | 2k | 12.08 MB | Set C *tablang rampa*, wooden pallets & truck drop-sides |
| **2K PBR Tex** | `worn_plaster_wall` | 2k | 10.75 MB | Set A/B weathered concrete/plaster walls w/ patina |
| **1K GLTF** | `plastic_monobloc_chair_01` | 1k | 1.95 MB | Set B iconic Filipino monobloc chair |
| **1K GLTF** | `wooden_bookshelf_worn` | 1k | 2.78 MB | Set A classroom textbook shelf |
| **1K GLTF** | `wall_clock` | 1k | 1.56 MB | Set A classroom wall clock |
| **1K GLTF** | `book_encyclopedia_set_01` | 1k | 3.26 MB | Set A/B stacked school textbooks |
| **1K GLTF** | `binder_notebook` | 1k | 1.89 MB | Set A/B extra desk clutter notebooks |
| **1K GLTF** | `desk_lamp_arm_01` | 1k | 2.88 MB | Set B warm evening study desk lamp |
| **1K GLTF** | `portable_cassette_player` | 1k | 2.55 MB | Set B vintage home radio on *aparador* |
| **1K GLTF** | `pot_enamel_01` | 1k | 1.74 MB | Set B Filipino enamelware on dining table |
| **1K GLTF** | `plastic_bottle_gallon` | 1k | 1.39 MB | Set C *bodega* water jug on crate |
| **1K GLTF** | `wooden_crate_01` | 1k | 2.28 MB | Set C *bodega* wooden crate |
| **1K GLTF** | `potted_plant_01` + `fern_02` | 1k | 7.48 MB | Set D graduation stage potted palms & classroom plant |

- **Total Proposed Download:** **102.87 MB** (8 × 2K PBR textures) + **29.76 MB** (12 × 1K CC0 GLTF models) = **~132.6 MB** *(or ~65 MB total if you prefer `1k` textures instead of `2k` for faster download/VRAM)*. **Zero files have been downloaded yet — awaiting your go-ahead!**
