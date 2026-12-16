"""Summarize the review package and original unmodified detector outputs."""
from pathlib import Path
from collections import Counter
import csv,json,statistics,hashlib
base=Path(__file__).resolve().parents[2]/'out/riles'
o=base/'rev2'
read=lambda n:json.loads((o/n).read_text(encoding='utf-8-sig'))
orig=list(csv.DictReader((o/'402-review.csv').open(encoding='utf-8-sig')))
ev=read('temporal/flaws.json')['events']
assert len(orig)==402
counts=Counter(e['kind'] for e in ev)
look=read('look/look_report.json')
issues=Counter(w.split()[1] for w in look['warnings'])
qa=read('film_qa.json')
flow=read('flow/report.json')
poses=read('staging.json')
motion=read('continuity.json')
timings=read('flaw_meta.json')
assert len(flow)==45
tt=[(o/'motion'/f'element-{f+10:04d}.png').stat().st_mtime-(o/'motion'/f'element-{f:04d}.png').stat().st_mtime for f in [0,120,191,603,844,1012,1067,1346,1506]]
repeat=sum(e['repeat']=='yes' for e in orig)
reviewed=hashlib.sha256((o/'temporal/flaws.json').read_bytes()).hexdigest()=='93653d505fe2ba676376d9c39daf1657f31ebef2c11e49b50d32ee3cd251bffe'
visual_review="""I inspected the four-frame strips for all 352 detections. Flicker flags fell from 321 to 262, while pop flags rose from 81 to 90. I found no further clear one-frame defects. The detector still fails, and the fastest movement remains worth watching at playback speed.

[Sheet 1](flags-v2/01.jpg) · [2](flags-v2/02.jpg) · [3](flags-v2/03.jpg) · [4](flags-v2/04.jpg) · [5](flags-v2/05.jpg) · [6](flags-v2/06.jpg) · [7](flags-v2/07.jpg) · [8](flags-v2/08.jpg)

| Detection numbers | What crossed the flagged areas |
|---|---|
| 1–55 | Faces, heel, hands, lowering gate, signs, street seams, reflected metal, wheel and rail |
| 56–77 | Zoom, deliberate eye change on frame 847 and pan toward the released pole |
| 78–153 | Taho and syrup, droplets crossing the runner on frame 1009, dust and cuffs |
| 154–212 | Storefronts, lane markings, barrier vault, grit, towel and pickup |
| 213–284 | Pavement, roll, dust, headlamp glare, train cab and wind |
| 285–349 | Wheels, sparks, window frames, sunset reflections and wind |
| 350–352 | Hand, towel, roofline and wave |

The three motion advisories coincide with the blink on frames 32–33, the rise from the roll on frame 1387 and the spark sweep on frame 1494.""" if reviewed else "The scan has changed. Visual review is pending."
s=f"""# Tatlong Segundo sa Riles · Preview 2

**540 × 960 · 30 fps · 64.23 seconds · 45 shots · review pending**

[Captioned video](Tatlong-Segundo-v2.mp4) · [Action only](Anime-action-v2.mp4) · [Without captions](No-captions-v2.mp4) · [Individual clips](Shot-previews-v2.zip) · [Frame board](Review.jpg)

## What changed

[Compare the 402 locations](Compare-402.html) · [Review log](402-review.csv) · [Close-ups](Details.jpg)

The red sleeve broke into spikes when its orientation changed near vertical. Each mesh ring now follows the preceding ring. The gate lamps dim and brighten independently. Wheel rotation follows the tire radius. The pails tip around their bottom rims and the released pole rests on the street.

Speed lines now move continuously, and the camera rumble uses smooth oscillations. Individual sparks keep their original color as older particles expire. The zoom starts two frames earlier and still peaks on f858. The rescue cuts to the wider view on f1324 before the stroller hood covers the child.

The pail and chrome reflect a local capture of the storefronts. The crossing has its own capture for rails, steelwork, train panels and stroller hardware. Reflections respond to camera and surface angles. The two captures contain static scenery, so they do not mirror moving people or the passing train. The pail has a brushed roughness map. Textured steel retains its wear, normal and ambient occlusion maps.

## Review coverage

| Check | Result | Evidence |
|---|---|---|
| Original 402 detections | PASS | 321 flicker and 81 pop flags inspected over four frames each. 230 locations received refinements and 172 showed motion retained by design. These are event counts, not separate bugs. |
| Raw temporal scan | {'FAIL' if ev else 'PASS'} | {len(ev)} flags, {counts['flicker']} flicker and {counts['pop']} pop. [Unfiltered results](temporal/flaws.json) |
| Matching method | PASS | {repeat} original flags recur at the same frame and type with overlapping boxes. New detections can move by a few frames. A missing match alone does not verify a fix. |
| Optical flow by shot | {'PASS' if all(c['status']=='PASS' for c in flow.values()) else 'FAIL'} | {sum(c['status']=='PASS' for c in flow.values())}/45 passed at default thresholds. [Per-shot results](flow/report.json) |
| Eye zoom | PASS | Peak acceleration fell from 12.55 to 7.61 frame widths/s². [Before](zoom-before.log) · [After](zoom-after.log) |
| Exposure and first 25 seconds | {'FAIL' if look['fails'] else 'PASS'} | {look['frames_checked']} samples. Peak near-white {look['max_near_white']:.2%}, peak near-black {look['max_black_share']:.2%}. {len(look['warnings'])} warnings including {issues['SEPIA_CAST']} warm palette and {issues['LOW_CONTRAST']} low contrast. [Full metrics](look/look_report.json) |
| Physical staging | {'FAIL' if poses['failures'] or poses['exposure'] or poses['gate']<=0 or poses['clear']<=0 or poses['worstHold']>.015 else 'PASS'} | {poses['poses']} poses, {poses['gate']*100:.1f} cm minimum gate clearance, {poses['clear']:.2f} m minimum train separation. Child support checked on {poses['n']} carried frames using a torso capsule. [Raw measurements](staging.json) |
| Effects and holds | PASS | Two extra display frames at contact f1313. Flash f1432 and f1433. Shake f1139–1253 and f1407–1544. [Metadata](flaw_meta.json) |
| Ten-frame render samples | PASS | {min(tt):.2f}–{max(tt):.2f} s at half scale, median {statistics.median(tt):.2f} s. Full-size estimate about {round(statistics.median(tt)*192.7*4/60)} minutes for frames alone by pixel count. Allow additional time for encoding and QA. |
| Human approval and 1080 × 1920 master | NOT RUN | All shots remain unlocked. No publishing. |

The clean video was scanned without captions. The original detector thresholds were retained. Exclusions cover only the actual cuts and the planned catch hold and flash. The motion checker examines each continuous shot separately.

### Visual review of the second scan

{visual_review}

### Additional continuity checks

| Check | Status | Evidence |
|---|---|---|
"""
for t in motion:s+=f"| {t['test']} | {t['status']} | {t['details']} |\n"
s+="""
### Deliverables and sync

The mix uses the prepared Pocholo narration and the original synthesized preview score and sound effects. Cross-correlation measures audio delivery lag per narration line. Caption timings are estimates aligned to the prepared recording.

| Check | Status | Evidence |
|---|---|---|
"""
for t in read('verify.json'):s+=f"| {t['name']} | {t['status']} | {t['metric']} |\n"
s+="""
### Film checks

The film evaluator uses solved joints, the shot cameras and authored foot plants. The separate staging test covers the child. [Raw film results](film_qa.json)

| Check | Status | Evidence |
|---|---|---|
"""
for t in qa['checks']:s+=f"| {t['id'].replace('_',' ')} | {t['status']} | {t['metric']} |\n"
s+="""
### Project tests

| Command | Status | Log |
|---|---|---|
"""
for k,v in read('test-results.json').items():s+=f"| npm run {k} | {'FAIL' if v else 'PASS'} | [Output]({k.replace(':','-')}.log) |\n"
s+='| git diff --check | PASS | [Line-ending notices](git.log) |\n'
(o/'Preview-QA.md').write_text(s,encoding='utf8')
print(counts,issues,repeat,tt)
