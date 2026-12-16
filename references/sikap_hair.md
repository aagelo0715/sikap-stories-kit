# Classroom hairstyles

Use this collection when casting a new Sikap classroom scene. The 12 original Three.js presets group the silhouettes observed in `style i like.mp4`. The two long cuts include different partings and lengths. The rear view at 46.1 seconds informed the straight cut. Some background angles were obscured, so the unseen geometry is an interpretation. The runtime requires neither the video nor any image from it.

![Front, three-quarter and rear views](sikap_hair.jpg)

| Preset | Source time in seconds | Casting and framing |
|---|---:|---|
| `anime3d_sikap_crest` | 85.5 | Three swept tips. Add the cloth band separately and keep its tails away from the next face. |
| `anime3d_sikap_fan` | 73.6 | Nine tall radial locks. Leave space above the crown during punch-ins. |
| `anime3d_sikap_tuft_fringe` | 53.5 | A central tuft with a split fringe. Check the eyebrow lift in close-ups. |
| `anime3d_sikap_peak_crop` | 73.6 | A V hairline and three short spikes for smaller silhouettes. |
| `anime3d_sikap_buzz` | 69.5 | Close scalloped hairline. No loose locks. |
| `anime3d_sikap_swept_back` | 89.5 | Smooth, high forehead with room for glasses. |
| `anime3d_sikap_side_bob` | 37.5 | A curved part around the brow for two-eye acting. |
| `anime3d_sikap_long_fringe` | 78.1 | The fringe intentionally crosses one eye. Use the bob for a two-eye reaction. |
| `anime3d_sikap_blunt` | 69.5 | A compact rounded cut with level bangs. |
| `anime3d_sikap_twin_tails` | 52.3 | Paired high ties and swinging ends. Allow space on each side. |
| `anime3d_sikap_flower_part` | 51.85 | Chestnut side part with a five-petal clip. |
| `anime3d_sikap_straight` | 46.1 | Long, straight layers for turnarounds. Check the shoulders and collar in motion. |

## Use in a shot

Import `SIKAP_HAIR` for the preset keys or `SIKAP_LOOKS` for rows of preset, display name, reference second and suggested color. Both are exported from `kit/character/hair.ts` and `kit/cinema/hair.ts`. Existing hair catalogs and approved cast entries keep their original values.

```ts
const casting = {
  hat: null,
  hair: {preset: "anime3d_sikap_crest", color: "#382021", swayAmp: 0.85},
} as const;
// Cinema headwear. In the standard builder use {type: "headband_cloth"}.
const headprop = {
  preset: "headband_cloth", color: "#35232a", trim: "#ffc679", tailSide: "left"
} as const;
```

Merge the casting fields into the character style. Omit `hairGlb` when using procedural hair. Use `tieColor` for the ties or petals. Sample the absolute frame through `env.frame` in cinema and `pose.head.hairMotion.frame` in the standard builder. Set `swayAmp: 0` for a static comparison. A solid hat compresses the crown. A cloth band leaves the tips exposed.

## Verify

Run from the kit root. The gallery uses 12 front, 12 three-quarter and 12 rear views in cinema, followed by 12 standard builder checks. The final command rebuilds the guide image. Append a local path to the source MP4 to also create the comparison in `out/hair_study/comparison.jpg`.

```powershell
npm.cmd run typecheck
npm.cmd run test:upgrades
.\node_modules\.bin\remotion.cmd render tests/sikap_hair_preview.tsx SikapHair out/hair_study/portraits --sequence --image-format=png --scale=0.5 --gl=angle --concurrency=1 --overwrite
.\node_modules\.bin\esbuild.cmd tests/sikap_hair_sheet.ts --bundle --platform=node --external:@napi-rs/canvas --outfile=out/hair_study/gallery.cjs
node out/hair_study/gallery.cjs
```

The `HairMotion` composition in `tests/target_motion.tsx` deliberately shows several cuts across four independent acting tests. The `TargetMotion` composition retains the earlier cast.
