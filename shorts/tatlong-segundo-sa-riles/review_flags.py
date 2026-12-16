"""Findings from the four-frame v1 crops, keyed by the chronological review index.
Keep the source-index field to join to the original severity-sorted JSON."""
from pathlib import Path
from collections import Counter
import json,csv
base=Path(__file__).resolve().parents[2]/'out/riles'
out=base/'rev2'
read=lambda p: json.loads(p.read_text(encoding='utf8'))
source=read(base/'temporal/flaws.json')['events']
reviews=read(out/'flags-v1/events.json')
assert len(reviews)==len(source)==402
tags={}
def group(indices,observation,action="Retain",note="Continuous movement in the four-frame strip."):
    for i in indices:
        assert i not in tags,i
        tags[i]=(observation,action,note)
def seq(a,b):return range(a,b+1)
def smooth(indices,observation,note):group(indices,observation,"Refine",note)
group([1,3,13],"Cheek or chin moves against shop siding or shirt")
smooth([2],"Thin sleeve outline breaks up against the red shirt","Transport the mesh orientation down the sleeve and multisample the silhouette.")
group([4],"Sandal plants on the center stripe")
group([5,6,7],"Moving shorts cuff and swinging leg")
smooth(seq(8,12),"Rapid narrowing and reopening of the mouth","Ease the jaw near closure while preserving speech rhythm.")
group([14],"Rail hardware crosses the lens during the push")
group([15],"Background post moves past the edge")
group([*seq(16,34),*seq(36,40)],"Striped arm travels across sign, shop or steps")
smooth([35],"Warning lamps exchange brightness in a single frame","Blend independent lamp emission and glow over the handoff.")
group([41,42,43,44,45,47,48,49],"Panel seam or shadow passes under the tracking camera")
group([46],"Window leaves frame behind stroller")
smooth([50,51,*seq(52,63)],"Wheel tracks across panel and rail edges","Match front and rear rolling radii to their tire profiles. Retain the rail wipe.")
group([64,65],"Mother raises her arms across her blouse")
group([66],"Pole passes behind close-up")
group([67,68,69],"Gravel shifts during the approach")
def lines(idx):
    smooth(idx,"Speed-line tip, angle or edge cycles across the image","Replace six-frame angle resets and sawtooth tip jumps with continuous motion.")
lines([70,71,84,85,86,88,89,90,91,92,93])
group(seq(72,83),"Optical punch enlarges eyes, face and shoulders")
group([87,94],"Head and skyline move as zoom eases back")
group([95,96],"Pan from the release across shop and lane marking")
smooth(seq(97,125),"Rising taho and syrup overlap, with the lid and background behind them","Ease particle birth. Preserve the ballistic crossing and lid. Ground pail on rim as it tips.")
smooth(seq(126,156),"Falling liquid crosses the sky, wires, pole or road","Taper late droplets near ground. Rest the pole on the road and ease the cords.")
smooth([157,158,159,160,161,162,163,164,165,166],"Falling droplets overlap the leg at push-off","Ease droplet landing and dust birth. Retain the shoe strike.")
group(seq(167,172),"Arm, planted foot and cuff move across dust")
lines([173,177,180,182,186,189,199,200,201,202,203,204,205,206,207,211,213,216,220,223,254,259,265,267,269,272,280,284,287,291,294,295,298,306,308,313,328,330])
group([174,175,176,178,179,181,183,184,185,187,188,190],"Sprint follow with shoulders, dust and lane paint moving")
smooth(seq(191,196),"Foreground barrier stripe rapidly fills the lower frame","Raise and ease the sprint camera above the arm while maintaining a visible obstacle.")
group([197,198,208,209],"Body and towel clear arm on the vault")
smooth([210,212,214,215,217,218,219,221,222],"Landing, grit and legs move through the frame","Ease dust and gravel in and taper debris at contact.")
smooth([224,225,226,227,229,230,231,232,233,234,235,236,237,238,239,240,241,242],"Rumble shifts the ballast, hood, face, frame or paving","Replace frame noise with two continuous damped oscillations and steady lines.")
group([228],"Child blinks under the stroller hood")
smooth([243,244,245,249,250,253,271,276,281,282,293],"Towel or stripe pivots during the leap, roll and recovery","Align the cuff bands with the changing cloth tangent.")
group([246,247,248,251,252,255,256],"Ben extends his arms toward the stroller")
smooth([257,258],"Child rises in front of the hood, then starts to pass behind it","Cut to the side view at frame 1324, two frames earlier.")
group([260,261,262,263,264,268],"Tracking shot sweeps a paving seam or stroller past the lens")
group([266,275,283,286,292,296,297,299,*seq(300,305),307],"Train light or cab advances behind the rolling pair")
group([270,273,274,277,278,279,285,288,289,290],"Head, child or limbs rotate or rise together")
group([309,311,316,321,322,324,325,326,327,329,331,333,335],"Cab, door, stripe and running gear move behind the pair")
smooth([310,312,314,315,317,318,319,320,323,332,334],"Wind and wheel sparks enter in uneven streaks","Stagger the showers, keep each spark's color attached and fade the start and end.")
group([341,344,347,348,349,350,356,362,363,364,365,366,367,368,370],"Wheel, trim or carriage underbody crosses the trackside lens")
smooth([336,337,338,339,340,342,343,345,346,351,352,353,354,355,357,358,359,360,361,369,371,372],"Orange and white spark streaks cross the running gear","Eliminate the short burst reset. Use overlapping lifetimes, soft tips and stable particle colors.")
smooth([373,375,377,378,379,385,386,387,388,397,399],"Thin wind trails run along the coach windows","Overlap lower-density wind bursts, ease particle birth and stabilize camera roll.")
group([374,376,380,381,382,383,384,389,390,391,392,393,394,395,396,398],"Posts, panels and seams pass behind the stationary pair")
group([400],"Patting hand returns beside the towel")
group([401],"Roofline slides past in the smile close-up")
group([402],"Child waves, passing a hand in front of the shirt")
assert set(tags)==set(range(1,403)),sorted(set(range(1,403))-set(tags))
for e in reviews:
    src=source[e['sourceIndex']]
    assert src['f']==e['frame'] and src['kind']==e['type'] and src['sev']==e['severity']
    e['observation'],e['decision'],e['note']=tags[e['order']]
def save():
    with (out/'402-review.csv').open('w',encoding='utf-8-sig',newline='') as file:
        w=csv.DictWriter(file,fieldnames=list(reviews[0]))
        w.writeheader()
        w.writerows(reviews)
    print(Counter(r['decision'] for r in reviews))
save()
