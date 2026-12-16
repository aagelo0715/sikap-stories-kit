# Tatlong Segundo sa Riles
**Locked Tagalog narration · 17 lines · preview 64.21 s / 1,927 frames · 30 fps · 9:16**

## Current checkpoint

**16 December 2026 · Character design approved.** [Approved four-view sheet](approvals/character-2026-12-16.jpg) · SHA-256 `7C986AF75A4D1510816E5BCB28354A5594075AB05926CEA3FDF28D7697E978B8`.

The user approved Mang Ben’s matte French crop, outlined polo flaps and sealed shoulders, plus the pink crew neck shown with the bob. The v3 cast in `cast.ts` uses the same Ben across the whole episode and gives the mother the pink crew neck and bob. The original cast table describes v2.

The [earlier clean preview](../../out/riles/vault-preview/Vault-clean.mp4) establishes the accepted flip movement. Preserve the apex and whip at frame 1068 and landing at 1084. The four stills establish the updated appearance.

**16 December 2026 · Full episode authorized.** The user requested all 45 shots at 1080 × 1920 with final QA. Use `RilesMaster` at scale 1 with ANGLE, concurrency 1 and CRF 16. Keep the [v3 manifest](../../out/riles/rev3/shots_lock.json) separate from the [vault guard](../../out/riles/flip/shots_lock.json) and previous masters. The vault-only limit and 540p hold applied to the earlier previews. Final approval remains with the user.

[v3 captioned master](../../out/riles/rev3/Tatlong-Segundo-v3.mp4) · [Clean master](../../out/riles/rev3/Tatlong-Segundo-v3-clean.mp4) · [Final QA](../../out/riles/rev3/Final-QA.md)

The full render is complete. Film checks passed 22/22, motion passed 45/45 and decoded audio measured −14.01 LUFS and −2.99 dBTP. The strict R21 look rule and automated temporal scans failed. Review of all 546 distinct flagged regions found no clear unintended animation jumps. Keep these results with the v3 files pending review.

### Thumbnail and handoff

The custom [TatlongSegundoThumbnail](thumbnail.tsx) uses the approved Ben and toddler meshes, a separate two-hand hold and a low 82° camera with 8° roll. The clean PNG contains all artwork. Run [thumbnail.ps1](thumbnail.ps1) for the two local exports and their checks. Use `-TextOnly` with `-Line1` and `-Line2` to change the Impact headline over the clean PNG. The matching Facebook and YouTube drafts, tags, pinned comments and subtitles are in the [local delivery kit](../../out/riles/rev3/Tatlong-Segundo-Social-Kit.zip).

The source checkout excludes local recordings, render caches and delivery files. Retain the source recordings, approved media and locked shot references separately. After the v3 handoff the user requested removal of test clips and frame sequences. The earlier preview sections describe historical runs. The current scope and deliverables are listed above.

## Set Level Spec · one page

**Place and period.** A fictional Metro Manila crossing on the older commuter line. In the [Teresa Street photograph, Sta. Mesa, 2020](https://www.pna.gov.ph/photos/46007), riders and pedestrians collect behind a lowered arm, with utility cables and façades close behind the passing engine. Use that compression. The [Abad Santos crossing, Tondo, 2020](https://commons.wikimedia.org/wiki/File:PNR_DEL_5009_at_Abad_Santos_Crossing.png) gives a second locomotive reference. Keep Ben's silhouette clear against a low, hot strip of sky.

**Measured references.** [JICA, Tutuban–Alabang commuter profile, p. 84](https://openjicareport.jica.go.jp/pdf/12247656_01.pdf#page=84) gives **1,067 mm** track gauge. [PNR crossing works, §§1.2.4–5](https://pnr.gov.ph/images/Infra/BID_DOC_NO_2023_05_Infra_Relocation_of_Automated_Crossing_Barrier.pdf#page=30) specifies FRP booms and lists **8 m** barriers for additional sites. Borrow that length for this composite. All other dimensions, finishes and motion below are art direction.

| Zone | Build in metres · Y up, origin at crossing centre · plan view north ↑ +Z |
|---|---|
| A · Kanto | At Z −9 to −6, 3.1 high storefronts flank the 7.2 road. Sealed shutters, stained plaster behind corrugated yero, backed window recesses with four-sided trim. Sari-sari benches 1.55 × .42, seats .44 high on left and right. Crates, parked tricycle, flickering lamp, tangled drooping wires on 7.5 poles. Paint “LOAD HERE”, “ICE”, “OPEN” on faded boards. |
| B · Harang | Pivot (−4,1,−3.4), 8 × .10 × .06 red/white arm crossing +X. Two alternating red lamps, chipped crossbuck, “MAG-INGAT SA TREN” and “STOP LOOK LISTEN”. Keep +Z exit apron clear. Mother at X +1.8. Stroller has already cleared the arm at descent. |
| C · Riles | Train moves +X. Rusty steel rails along X, gauge faces Z ±.5335, .065 heads centred ±.566, tops Y 0. Flush road panels with .065 flangeway, beyond road dark wooden ties 2.1 × .22 × .14 at .60 centres, chunky .03–.06 ballast. Stroller .56 wide × .78 long, canopy .93 high, folding tubes, hubs and .12 swivels. Front wheel jams at far rail, rear wheels between rails. |
| D · Approach | Original diesel front 2.85 wide × 3.85 high, peeling blue enamel, amber stripe, rivets, grilles, ribbed steel pilot/cowcatcher, warm glazed cab, bright lamp at 2.6. Headlamp shaft via `createVolumetricSunbeams`. Street wires only. Sparks read as stylized wheel contact. |
| E · Far apron | Ben moves +Z along X 0, lands beyond Z +2.6, settles +3.4. Check the whole pair clears the train’s ±1.425 envelope before passage. Reserve negative space behind heads for light streaks. |

**Surface and light.** [Concrete](https://polyhaven.com/a/concrete_wall_004) on curbs, [worn wood](https://polyhaven.com/a/wood_floor_worn) on ties and benches, [oxidized steel](https://polyhaven.com/a/rusty_metal_04) on webs, [plaster](https://polyhaven.com/a/plastered_wall_04) on façades. CC0 2K colour, GL normal, roughness and AO, world tiles 2 / 1.5 / 1 / 2 m respectively. Bright worn rail crowns. Amber sun, violet sunset HDRI with PMREM, cool edge, 2048 soft shadows, brown ink and shadow hatching. Focus eyes, bloom hot lamps and sparks. Preserve violet, blue, red and green against orange.

**Hero load.** A 1.80 bamboo pingga, Ø .045, cord centres ±.84. Dented brushed aluminium pails Ø .36 × .48, lid lips, ladle hook, stacked clear cups, steam. At release keep cords attached, separate lids and maintain two distinct white and amber arcs. Outline hard surfaces, leave steam and glass clear.

**Stop 3 after approval and audio.** A→B vendor approach, B→C gate/wheel sightline, C overhead geography, D approaching nose, E reverse toward backlight. Review at 540 × 960. Check sealed walls, scale, rail readability, shadow detail, silhouettes and caption clearance.

<div style="break-after:page"></div>

## Cast and continuity

| Role | Design for cast.ts | Blocking and silent payoff |
|---|---|---|
| Mang Ben | Warm moreno, smile creases, stubble, short_textured hair, damp faded teal tee, navy cuffed shorts, ivory bimpo with red stripe | Comes up centre from A. The towel barely stirs at first, streams behind on the run and settles on the child's shoulder. |
| Left / right tambay | Spiky_layered, red basketball tee and sand shorts / side_part_neat, faded lilac polo and denim shorts | Sit on opposing benches, feet planted. Left hand mimes a turtle. Right copies him late. At the end both hands stop mid-gesture. |
| Mother | Dark braided_pigtails, dusty rose blouse, olive knee shorts | Follows stroller to B, open hand frozen until she sees the child lift beyond the rail. |
| Toddler | Small soft short_textured curls, mango tee, blue shorts, one yellow sandal with a turtle patch | In C facing Ben at a slight angle, lifts into his arms, stays held in E. Recognizes the turtle gesture and smiles. |

All five use sculpted matte hair, 3D upper sleeves and short legs with cuff rims. Stage contact on solved joints. Retain hands, wheel, lids, spill, empty stroller and child across cuts. Track the empty stroller behind the passing locomotive occlusion, avoid a collision insert. No child in the train envelope on passage.

## Sentence and shot sheet

Read the line number against [voice_tl.txt](voice_tl.txt). Frame ranges include both endpoints. Ranges follow the prepared Pocholo preview. Word boundaries in words_tl.json are estimates from Whisper with script corrections. Check by ear before shot lock. For each listed movement, land the visible verb and its corresponding sound at the named word onset (±1 frame). Reactions follow +3 frames unless specified. Each row opens on a hard cut at its first word, except the 6-frame light dissolve into L5. Arrows denote changes of emphasis within a move. Use the closer view at the midpoint unless a word or frame is specified. Lens values are vertical FOV and camera height in metres. Keep the view on the +X side of Ben’s path, moving into a front three-quarter angle for faces. Neutral overhead inserts re-establish geography.

| L · frames | Anchor and visible action | Scale, move, zone and transition motive | Reaction and world · sound in action order |
|---|---|---|---|
| 1 · 0–117 | **Lagi** Ben smiles in close-up while a finger creeps like a turtle beside his cheek. **pinagtatawanan** two mouths split wide. **bagal** a foot hangs, then lands. | A · 82° / 1.46, moving back from eyes → both benches by f32 → shoe. Plant the loop. | Left snorts f0, right doubles over +5. Cups tremble, steam curls. Snort, laugh, scuff. |
| 2 · 118–258 | **bitbit** shoulder compresses. **dalawang** show both pails, **taho** push to the rising lid, **riles** reveal the parallel lines. | A→B · 88° / .86, full tracking → lid macro → deep wide through handles. Weight explains the pace. | One pail swings against the other’s rhythm. Ladle ticks, steam lifts. Bamboo creak, two clinks, hiss, distant wheel rhythm. |
| 3 · 259–347 | **Usad-pagong** left man walks two fingers along his bench. **Ben** right man copies one step late. | A · 84° / .72, fingers → two-shot → Ben between them. Match the foot rhythm. | Right heel kicks up, crate paper flaps. Two wood taps, laugh, bench squeak. |
| 4 · 348–443 | **Hindi** lips stay closed, **ngumingiti** one cheek rises, **lakad** he steps beyond the pointing finger. | A · 80° / 1.42, face → shoulder → full. Let Ben take the frame. | Right grin falters, towel edge and wires sway. Exhale, pole flex, sandal slap. |
| 5 · 444–555 | **kulay-kahel** sun glances off a lid. **busina** Ben stops, warning lights wake. | B · 95° / 2.6, flare → street crane down → lamp. Dissolve signals later light. | Mother turns, pigeons lift, lamp sputters. Buzz, horn, wing burst, relay click. |
| 6 · 556–667 | **Bumaba** arm falls behind the loose handle. **stroller** empty fingers, **dumulas** wheel rolls and twists into groove at **riles**. | B→C · 90° / .25, wide → through spokes → wheel macro. Follow the diagonal stripe. | Mother reaches, canopy bobs, red reflection alternates. Motor, handle creak, rolling rattle, hard tick. |
| 7 · 668–750 | **Nakatulala** hand still extended, **takot** child's reflection in mother's widened eye. | B · 76° / 1.48, waist → face → reflection. Cut from stuck wheel to frozen wrist. | Child tilts head, ribbon trembles, twin lamps pulse. Gasp, fabric flutter, heartbeat. |
| 8 · 751–833 | **Tatlong segundo** reveal Ben, gate, stroller, far apron and advancing light together. **tren** three reflected pulses converge. | C · 96° / 9, overhead → rail line → headlamp. Establish distance before time stretches. | Ben's eyes shift, rail glints and ballast quivers. Three bass ticks spaced over the line, horn tail. |
| 9 · 834–885 | **Doon** change to anime. **tingin** pupils snap to wheel, brows close. The stripe of light stops at both eyes. | B · 78° / 1.48, head → eyes → reflected rail. Six-frame 2.4× optical punch on a fixed axis, blue rim, edge wedges. | Tambay grin stalls, steam and towel hang. Low-pass street, one glass ping on gaze. |
| 10 · 886–1002 | **Binitawan** fingers release together. **pingga** cords whip, lids lift. **tumilapon** white curds and amber beads separate. | B · 84° / 1, shoulders → arcs → single drop. Follow the drop in slowed time. | Mother blinks, cups fan, ladle spins. Wood knock, lid ring, stretched wet splash. |
| 11 · 1003–1137 | **Tumakbo** first planted push, **bilis** towel streams, **tinalon** knees tuck, **harang** show clearance, **sumugod** land running. | B→C · 97° / .38, shoe → low full body → rail chase. Speed lines stop outside oval. | Lamp sweeps over shorts, dust and paper rise. Foot pair, cloth snap, air swipe, landing grit. |
| 12 · 1138–1254 | **Umuugong** gravel jitters. **liwanag** lamp cone grows around wheel. **lapit** bright rim picks out small fingers. | D→C · 86° / .16, stones → huge nose → hand. Short rumble, hold detail in skin. | Child grips hood, reflections race, grit hops. Sub rumble, horn swell, tiny sleeve rub. |
| 13 · 1255–1405 | **tumalon** horizontal lunge. **niyakap** secure child between arms, two extra held frames. **gumulong** shoulder tuck onto far apron. **palabas** show both clear. | C→E · 91° / .78, full → contact → wide roll. No flash on the child. Follow midpoint throughout. | Mother draws breath, canopy springs empty, gravel and dust arc at ground contact. Air pull, muted thump, cloth roll, grit. |
| 14 · 1406–1545 | **haginit** train wipes behind both. **tilamsik** orange sparks with white cores. **likod** show their silhouettes in front of passing panels. | E · 88° / .55, pair → wheel sparks → wide. Horizontal wind trails, 2-frame edge flash and brief pass shake. | Towel whips over shoulder, dust shears sideways. Train rush, spark crackle, receding rail clacks. |
| 15 · 1546–1623 | **Tahimik** return to benches. **wala** two fingers still raised, both slowly fold. | A · 83° / 1, wide → hands → mouths. Cut motion and noise together. | Left swallows, right drops eyes. Paper settles, streetlamp steadies. Room tone, swallow, board creak. |
| 16 · 1624–1738 | **Pinagpag** Ben supports child with one arm, brushes knee twice. **ngumiti** toddler touches towel and smiles back. | E · 79° / .74, two-shot → dusty knee → paired faces. Match the folded hand. | Mother steps forward, grit falls, towel settles. Two pats, sandal, soft breath. |
| 17 · 1739–1926 | **usad-pagong** patch on sandal. **mas mabilis** child walks two fingers up Ben’s sleeve. **iligtas** Ben smiles into the same framing as f0. | E · 82° / 1.46, patch → two-shot → face. Match f0 centre, face size, rearward speed and finger silhouette, cut on the last word. | Mother relaxes, child giggles, wires sway, lamp halo shimmers. Fabric taps, giggle, distant metal tick into f0. |

## Action clock and approval

The three seconds are story time. Use a common retime curve for actors, train, loose props and FX. At L9/10/11/12/13/14 starts the train nose is provisionally at X −36 / −34.8 / −31.2 / −16.8 / −12 / 0 m, corresponding to 0 / .10 / .40 / 1.60 / 2 / 3 s at 12 m/s. Continue the train through L14. Do not slow particles twice. Apply the L13 pause to the shared action clock only. Audio, captions and overlay use presentation frames. For L14 use a separate cue with hit-stop off. Register the two flash frames and exact rumble windows in flaw metadata once timed.

Follow every eye centre with a 38% protected oval. Keep ordinary reframes ≥16 frames, turns ≤2°/frame and stillness ≤8%. For the first 750 frames plan a visual change at intervals ≤75 frames, including the mid-row object details. Review the 1 fps contact sheet. Captions at (540,1344). Lock only reviewed shots after explicit human approval. Earlier QA records below describe their respective versions.

**Voice intake** · Original MP3 preserved (77.87 s). Preview 64.205 s, 35 gaps tightened, 1.05x tempo. PASS for 48 kHz mono, -18.0 LUFS, -5.18 dBTP, 188 ordered word spans and 17 contiguous ranges. Frame-level sync review NOT RUN.

## Checkpoint 1 · QA record

Engine fixtures and sampled poses only. For texture checks the map gate uses synthetic images. The real downloads were checked separately on disk.

| Check | Status | Evidence |
|---|---|---|
| 1A grip socket single and two hand | PASS | singleErr=0.000mm, twoHandSpan=27.0cm |
| 1B prop ink warm brown | PASS | color=#2B1B12, outlines=1 |
| 1C contacts seated and grip checks | PASS | clearPass=true, clipCaught=true |
| 4 character matte hair ink 34turn | PASS | ink=#2B1B12, matteHairSheen=0, back95deg=0.00, back140deg=1.00 |
| 5A flying cameras rule13 | PASS | STILL: 1.1 % of frames < 0.5 px/f (limit 8 %); median 11.8 px/f, p90 27.7 → PASS  /  TURN (Rule 13): fastest 0.46°/f at f40 (≤ 2°/f) → PASS |
| 5B anime mode flash shake rim | PASS | hit0Flash=0.92, hit2Flash=0.34, afterFlash=0.00, rimBoosted=7.35 |
| 6 shots lock partial rerender | PASS | beforeLock=[reuse_locked,render_shot], afterLock=[reuse_locked,reuse_locked] |
| 7 gltf grounding and ibl | PASS | groundedMinY=0.0000m, metalEnvMapIntensity=0.95 |
| 8 realism gate catches defects | PASS | caughtAll4Defects=true |
| 9 realism gate passes clean cinema setup | PASS | gatePass=true, minAnimeOvalDist=1.040 |
| 10 sleeves attached and shirt inherited | PASS | sleeves=2 |
| 11 sculpted hair 4 presets zero cones | PASS | presets=4, rawCones=0 |
| 12 architectural integrity gate | PASS | sealedPass=true, voidCaught=true |
| 13 staging yaw front target no popin | PASS | badCaught=true, goodPass=true |
| 14 graphic preset | PASS | shader injection, synthetic map gate, shadow and hull |
| 15 eye lock and stop | PASS | 29,30,30,30,31,49 |
| 16 taho | PASS | 48 reproducible instances |
| 16 arnibal | PASS | 48 reproducible instances |
| 16 gravel | PASS | 48 reproducible instances |
| 16 dust | PASS | 48 reproducible instances |
| 16 sparks | PASS | 17 reproducible instances |
| 16 wind | PASS | 17 reproducible instances |
| 17b vault sweep | PASS | foot clearance m=0.08587199999999995 |
| 17 action IK | PASS | 303 poses, slip D=1.1102230246251565e-16, apex ankle m=1.322  |
| 18 pingga | PASS | gap D=5.551115123125783e-17 |
| 19 action costume | PASS | shorts=2, sleeves=2, towel and foot shadow |
| TypeScript | PASS | npm run typecheck |
| Pirate ship regression | PASS | npm run check |
| Showcase regression | PASS | npm run check:showcase |
| 2K source files | PASS | 16/16 Poly Haven checksums and 2048 × 2048 JPEG decodes |
| Script comparison | PASS | 17 lines exact, 182 whitespace-delimited words |
| Timeline and lock initialization | PASS | 17 contiguous ranges covering 0–1919. Empty shot list. |
| Git whitespace | PASS | git diff --check |

### Episode gates · Stop 3

| Check | Status |
|---|---|
| Voice prep and provisional alignment | PASS |
| Frame-accurate voice sync review | NOT RUN |
| In-browser shader compilation and actual map gate | PASS |
| HDRI, lighting and sealed architecture review | PASS |
| Stop 3 stills rendered | PASS |
| Human review of stills | NOT RUN |
| look_check.py including near-black, near-white and contrast | PASS |
| flaw_scan.py including flash metadata | NOT RUN |
| Camera and staging checks on episode frames | NOT RUN |
| Rule 14 contact sheet and silent playback | NOT RUN |
| Solved contacts, barrier clearance, toddler support and train separation in scene | NOT RUN |
| 21-point film QA | NOT RUN |
| Moving previews and human shot approval | NOT RUN |
| Captions, sound mix and sync | NOT RUN |
| 10-frame hardware benchmark and time quote | NOT RUN |
| 1080 × 1920 master and final inspection | NOT RUN |

### Stop 3 · 15 December 2026

Voice and production plan approved. [Review board](../../out/riles/Stop-3.png) · [Nine PNGs](../../out/riles/Tatlong-Segundo-Stop-3.zip) · [Metrics](../../out/riles/qa/look_report.json). Run `./shorts/tatlong-segundo-sa-riles/review.ps1` from the repository root. Remotion composition `RilesStop3` frames 0–8 correspond to A–I and represent independent camera studies. They are not consecutive episode frames. Additional CC0 assets include [Qwantani sunset](https://polyhaven.com/a/qwantani_sunset_puresky) and [asphalt](https://polyhaven.com/a/asphalt_02).

| Check | Result | Evidence |
|---|---|---|
| Render and GPU | PASS | 9 × 540×960. ANGLE D3D11 on Intel UHD 730, concurrency 1, scale 0.5. |
| Architecture | PASS | 32 shutter assemblies checked per view, no reported voids. |
| Materials and sky | PASS | 2K colour, normal, roughness, AO and PMREM. No unlit reflective materials flagged. |
| Geometry and dust | PASS | No banned shapes flagged. Soft sprites present. |
| Grounding fixture | PASS | Contact shadows present for the grounded cast. Grip socket checked on the loaded yoke. |
| Still exposure and colour | PASS | 9 images, 0 warnings. Maximum near-black 0.34%, near-white 0.84%, minimum contrast 24.31. |
| Visual inspection | PASS | A vendor approach, B signage, C overhead, D locomotive, E far apron, F stroller, G sari-sari, H rails, I caster. |
| Archive and dimensions | PASS | All nine labelled PNGs checked. |
| Temporal QA | NOT RUN | These are still studies. Use the moving previews for motion, retiming, clearance, flash metadata and flicker. |

Stop 3 set stills approved. Moving shot approval is separate.

### Moving preview v1 · 15 December 2026

[QA and deviations](../../out/riles/Preview-QA.md) · [Shot list](shots_lock.json). Superseded v1 test renders were cleared.

The first cut uses 45 shots and 1,927 frames. The scene and timing sources are timeline.ts, acting.ts and cast.ts. Run motion.ps1 from the project root to reproduce the 540 × 960 review package. Stop before shot approval or full resolution. The earlier checkpoint tables describe the results at those stages only.
### Moving preview v2 · 15 December 2026

[Corrected preview](../../out/riles/rev2/Tatlong-Segundo-v2.mp4) · [402 detection review](../../out/riles/rev2/402-review.csv) · [QA](../../out/riles/rev2/Preview-QA.md)

The revised 540 × 960 cut adds local reflections, repairs sleeve geometry and smooths the camera, lights and particle motion. All 45 shots passed motion checks. The raw temporal scan still fails with 262 flicker and 90 pop flags. Visual review covered all 352 revised detections. All shots remain unlocked pending review. The full resolution render is on hold.
