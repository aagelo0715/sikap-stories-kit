"""Restrict this revision to the vault. Leave v2 approval flags and media intact."""
from pathlib import Path
import json,sys,hashlib
import numpy as np
import soundfile as sf
from scipy import signal
here=Path(__file__).resolve().parent
root=here.parents[1]
out=root/'out/riles/flip'
out.mkdir(exist_ok=True,parents=True)
sys.path.insert(0,str(root/'audio'))
from loudness import integrated,true_peak

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
src=here/'shots_lock.json'
plan=json.loads(src.read_text())
assert len(plan['shots'])==45 and plan['fps']==30
plan['sourceDigest']=sha(src)
plan['purpose']='Vault-only reuse guard. This copy records the revision scope. Human approval flags live in the episode manifest.'
for s in plan['shots']:
    old=(here/s['clip']).resolve()
    assert old.is_file()
    s['clip']=old.as_posix()
    s['v2Digest']=sha(old)
    if s['id']=='vault':
        assert (s['from'],s['to'])==(1049,1088) and not s['locked']
    else:
        s['locked']=True
assert [s['id'] for s in plan['shots'] if not s['locked']]==['vault']
manifest=out/'shots_lock.json'
if manifest.exists():
    assert plan==json.loads(manifest.read_text()),'v2 has changed since vault review'
else:
    manifest.write_text(json.dumps(plan,indent=2))
print('PASS 44 protected clips. Vault frames 1049-1088 only.')

if '--audio' in sys.argv:
    # A centre-weighted band sweep over the existing mix. No global normalization.
    mix,sr=sf.read(root/'out/riles/rev2/preview-mix.wav')
    assert sr==48000 and mix.shape==(1927*1600,2)
    apex=1068*1600
    i=np.arange(-6720,8640)
    t=i/sr
    rng=np.random.default_rng(1068)
    air=signal.sosfilt(signal.butter(3,[400,3750],fs=sr,btype='bandpass',output='sos'),rng.normal(size=len(i)))
    sweep=signal.chirp(t+.14,1800,.32,170,method='logarithmic')
    env=np.exp(-.5*(t/np.where(t<0,.036,.054))**2)*np.minimum(1,np.minimum(i-i[0],i[-1]-i)/560)
    mono=(air+.21*sweep)*env
    pan=-.48*np.tanh(t/.06)
    cue=mono[:,None]*np.sqrt(np.stack([1-pan,1+pan],axis=1))
    cue*=10**(-25/20)/np.abs(cue).max()
    stem=np.zeros((40*1600,2))
    stem[i+apex-1049*1600]=cue
    mix[apex+i]+=cue
    sf.write(out/'Vault-whip.wav',stem,sr,subtype='PCM_24')
    sf.write(out/'Vault-audio.wav',mix[1049*1600:1089*1600],sr,subtype='PCM_24')
    lufs,peak=integrated(mix.T,sr),true_peak(mix.T)
    stats=dict(frame=1068,peakEnvelopeSample=apex,start=int(apex+i[0]),end=int(apex+i[-1]),
               lufs=float(lufs),dbtp=float(peak),source=sha(root/'out/riles/rev2/preview-mix.wav'))
    print(stats)
    assert abs(lufs+14)<.05 and peak<=-1
    (out/'audio.json').write_text(json.dumps(stats,indent=2))

if '--sheet' in sys.argv:
    from PIL import Image,ImageDraw,ImageFont
    frames=[(1052,'TAKEOFF'),(1063,'90° TUCK'),(1068,'180° APEX'),(1085,'LANDING')]
    img=Image.new('RGB',(2244,1116),'#151922')
    draw=ImageDraw.Draw(img)
    def label(x,y,text,size,fill='#fff5e4',anchor='lm',bold=False):
        face='segoeuib' if bold else 'segoeui'
        font=ImageFont.truetype('C:/Windows/Fonts/'+face+'.ttf',size)
        draw.text((x,y),text,font=font,fill=fill,anchor=anchor)
    gold='#ffbd59'
    label(24,42,'TATLONG SEGUNDO SA RILES',34,bold=True)
    label(2220,42,'MANG BEN    /    BARRIER FLIP     •     30 FPS',25,gold,'rm',True)
    for i,(f,name) in enumerate(frames):
        tile=Image.open(out/f'{f}.png')
        assert tile.size==(540,960)
        x=24+i*552
        img.paste(tile,(x,82))
        label(x,1077,name,27,gold if f==1068 else '#fff5e4',bold=True)
        label(x+540,1077,f'F{f}    /    {f/30:.2f} s',22,'#c2c8d2','rm')
    img.save(out/'Vault-4-up.png')
    img.thumbnail((1346,670))
    img.save(out/'Vault-review.png')
    g=json.loads((out/'geometry.json').read_text())
    a=json.loads((out/'audio.json').read_text())
    film=json.loads((out/'film_qa.json').read_text())
    assert g['pass'] and film['pass'] and film['passedCount']==20
    assert sha(src)==plan['sourceDigest']
    apex=next(r for r in g['rows'] if r['f']==1068)
    summary=f"""# Mang Ben · Vault silhouette review

[Four stills](Vault-4-up.png) · [Whip with narration](Vault-audio.wav) · [Isolated whip](Vault-whip.wav)

The only editable range is 1049–1088 inclusive. At 30 fps this starts at 34.967 s and ends just before 36.300 s. The four stills omit captions for silhouette review. Frame 1052 is the final crouch. Ben finishes the spin on 1082, plants both feet on 1084 and transfers his weight into the sprint. The landing still on 1085 shows the first dust.

| Test | Result | Evidence |
|---|---|---|
| Revision scope | PASS | [Reuse manifest](shots_lock.json) checked against 45 original clip digests. All 44 other clips protected. Original human approval flags unchanged. |
| TypeScript and film | PASS | npm run typecheck and [20 pre-render checks](film_qa.json) including Rule 13, continuity and caption timing. |
| Forward pitch | PASS | 0° to 360° from frames 1056–1082. The [contact tests](geometry.json) use the solved rotation and keep all floor and obstacle tests active. |
| Gate and hair | PASS | {g['hairCount']} samples spaced 0.25 frame apart. Minimum vertical gap over the gate {100*g['crossing']['above']:.1f} cm. Hair clearance at apex {100*apex['hairAir']:.1f} cm. Closest approach in any direction {100*g['closest']['air']:.1f} cm during the plant. |
| Feet | PASS | Both soles at ground level for frames 1049–1052 and 1084–1085. Lead foot remains planted through 1088. |
| Audio | PASS | [Whip envelope](audio.json) peaks on frame 1068 at 35.600 s. Full uncompressed test mix {a['lufs']:.2f} LUFS, {a['dbtp']:.2f} dBTP. Samples outside the vault are unchanged. |
| Cache and final output integrity | NOT RUN | Awaiting silhouette approval. No 1080p render, moving splice, temporal scan or final AAC test yet. |

Clearance uses the triangle bounds of the rendered body, including sculpted hair and ink geometry, plus a padded towel path. The conservative gate envelope covers the raised lamp across the entire beam. Face decals and floor shadows are excluded. The v2 sources are 540 × 960. A 1080 × 1920 master with only this shot rendered at full resolution would use upscaled material for the remaining 44 shots.
"""
    (out/'Vault-QA.md').write_text(summary,encoding='utf8')
    print(summary)
