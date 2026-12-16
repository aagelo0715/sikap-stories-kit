# Real-Time Cinematic Environment & Volumetric Sunlight Guide (v3.2.0)

**Visual Philosophy:** Stylized flat 2D card characters (`kit/character/`) acting inside semi-realistic, detailed, physically based 3D Three.js environments (`kit/environment/`) with **depth-reconstructed, shadow-map-aware volumetric sunlight, atmospheric dust, and softly shaded cartoon clouds**. Characters remain completely untouched (simple outlines, flat 2D faces, plain-ball hands, `applySiteLight` dynamic face shading), while environments achieve cinematic video-game realism entirely inside real-time WebGL2 Three.js + Remotion.

## Strict Pipeline Boundaries
- **Allowed:** Three.js WebGL2 (`MeshStandardMaterial`, selective `MeshPhysicalMaterial`, deterministic procedural + local Poly Haven PBR textures, `PMREMGenerator` prefiltered HDRIs, 2048×2048 PCF shadows, 3-axis fitted shadow frustum in `kit/light.ts`, localized non-shadow bounce lights, contact shadow decals, `VolumetricSunlightSystem` shadow-aware raymarching with bilateral upsampling, `AtmosphericDustSystem`, `createStylizedCloudMaterial`, `ACESFilmicToneMapping`).
- **Strictly Prohibited:**
  - Blender, Cycles, Eevee, offline lightmap baking, offline 3D rendering, ray tracing / path tracing, expensive multi-bounce real-time GI, or temporal post-processing that flickers under out-of-order Remotion frame evaluation.
  - **Artificial flat transparent sun-ray planes, geometric cones, foreground ground polygon discs (`yardSunPool`), or unshaded flat white cloud `MeshBasicMaterial` blobs.** Never use bloom to hide defective beam geometry.
  - **Offscreen `EffectComposer` + `OutputPass` over `kit/character/paint.ts` & `paintedSky`:** Those custom shaders write display sRGB directly; `VolumetricSunlightSystem` renders the native MSAA base scene straight to screen (`null`) and composites volumetric scattering + transmittance via hardware `CustomBlending(OneFactor, SrcAlphaFactor)` (`scatter + base * transmittance`), guaranteeing zero double-gamma washout.

## Reusable Architecture (`kit/environment/`)
| Module | Role |
|---|---|
| `kit/environment/profiles.ts` | `QualityProfileManager` (`preview`, `production` [default], `cinematic`) + `vertical_short` (`1080×1920`) & `horizontal_doc` (`1920×1080`) format presets |
| `kit/environment/textures.ts` | `TextureManager` + `SurfaceWeatheringSystem` (deterministic Mulberry32 + tileable fBm noise + Sobel height-to-normal generator producing cached `{ map (sRGB), normalMap (Linear), roughnessMap (Linear), metalnessMap? (Linear) }`) |
| `kit/environment/materials.ts` | `PBRMaterialFactory` + `EnvironmentAssetRegistry` (shared material cache + `disposeAll()`) |
| `kit/environment/lighting.ts` | `CinematicLightingManager`, `SimulatedBounceLighting` (non-shadow localized bounce fill), `ContactShadowSystem` (`addContactShadowRect`, `addContactShadowEllipse`, `createCharacterFootShadow`), `ShadowCacheManager` (`tunePrimaryShadowLight`) |
| `kit/environment/volumetric_presets.ts` | **NEW (v3.2.0):** `VolumetricLightingConfig` (all 22 configurable parameters), 3 GPU quality presets (`performance`, `balanced` [default], `cinematic`), `VolumetricDiagnosticMode` (`0..5`), and 8 scene lighting presets (`Dusty Warehouse`, `Morning Classroom`, `Afternoon Filipino Street`, `Golden Hour`, `Indoor Window Sunlight`, `Forest Canopy`, `Overcast Day`, `Cinematic Sunset`) |
| `kit/environment/volumetric_sunlight.ts` | **NEW (v3.2.0):** `createVolumetricSunlightSystem()` — 4-pass WebGL2 pipeline: (1) Native MSAA base scene to screen, (2) Fast opaque depth prepass (`DepthTexture`), (3) Reduced-res GLSL3 raymarch (`textureLod` shadow-map PCF + deterministic IGN + 3D fBm dusty density + localized interior volume + Beer-Lambert transmittance + Henyey-Greenstein phase + edge-preserving scatter blur), (4) 3×3 depth-aware bilateral upsample & physical premultiplied composite + all 6 diagnostic modes |
| `kit/environment/atmospheric_dust.ts` | **NEW (v3.2.0):** `createAtmosphericDustSystem()` — deterministic Mulberry32 GPU point-sprite dust particles sampling `sun.shadow.map` directly so motes illuminate warmly inside sunlit shafts and fade to 7% visibility in shadow, respecting hardware scene depth occlusion |
| `kit/environment/clouds.ts` | **NEW (v3.2.0):** `createStylizedCloudMaterial()` — directional sunlit cloud tops, soft internal puff noise, cool slate-blue undersides, gentle warm rim, soft sky silhouette blend, and strict `<= 0.93` sRGB ceiling so clouds never clip to featureless white |
| `kit/environment/renderer.ts` | `initCinematicEnvironment()` — configures renderer tone mapping, exposure, shadow map type, shader warm-up, and disposal |
| `kit/environment/validator.ts` | `validateEnvironmentScene()` — checks PBR color spaces, shadow-light budget, contact shadows, and cache health |

## Multi-Set Shadow Frustum Alignment (`kit/light.ts`)
When a project places multiple sets along world X (e.g., `X = 0, 200, 400, 600 m`), `fit()` MUST center the directional shadow camera `focus` along all three orthonormal light axes `(ex, ey, ez)` with tight `near = 1, far = 115` (`sun.position = focus + sunDir * 48`). Dropping `ez` shifts distant sets outside `[near, far]`, breaking both directional shadows and volumetric shadow-map visibility.

## Volumetric Quality Presets & Measured RTX 2050 Performance (`1080×1920`, ANGLE, `concurrency=1`)
| Volumetric Preset | Buffer Scale | Raymarch Steps | Shadow PCF Taps | Noise Octaves | RT VRAM (`1080×1920`) | Measured Steady-State (`s/frame`) |
|---|---|---|---|---|---|---|
| **`performance`** | `0.25×` (`270×480`) | `16` | `1` | `1` | `17.80 MiB` | `0.198 s/f` (20f bench) |
| **`balanced` (Default)** | `0.50×` (`540×960`) | `28` | `4` | `2` | `23.73 MiB` | **`0.210 s/f`** (180f / 6 s animated bench: `54.67 s` total incl. ~17 s Chrome/HDRI init) |
| **`cinematic`** | `0.65×` (`702×1248`) | `48` | `9` | `3` | `29.19 MiB` | `0.221 s/f` (20f bench) |

## 6 Built-in Volumetric Diagnostic Modes (`diagMode`)
Pass `diagMode` (`0..5`) to `volSys.render(...)` (or via composition props) to inspect every stage independently:
- `1` — Base scene without atmospheric effects
- `2` — Scene depth buffer
- `3` — Sunlight visibility & directional shadow mask
- `4` — Atmospheric medium density field
- `5` — Isolated volumetric scattering (2.4× inspection gain on black)
- `0` — Final composited render

## Validation & Regression Commands
```bash
# Volumetric Sunlight & Atmospheric Scattering V1.0 automated QA (8/8 checks)
npm run check:volumetric

# Headless environment PBR/profile regression test (17/17 checks)
npm run check:env

# Example scene backward-compatibility check (11/11 checks)
npm run check

# Controlled GPU benchmark (separates warm-up vs steady-state s/frame)
node tools/bench_gpu.mjs --bundle out/bundle --comp MyShortNoCaptions --frames 660-679 --out out/bench_gpu
```
