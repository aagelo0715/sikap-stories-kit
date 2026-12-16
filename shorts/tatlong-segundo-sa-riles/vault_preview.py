"""Encode the vault review from its one 40-frame sequence. No timeline writes."""
import av
import hashlib, json, subprocess, sys
from PIL import Image
import numpy as np
import soundfile as sf
from scipy import signal
from preview import cap, root, video, audio, run

sys.path.insert(0, str(root/'audio'))
from loudness import integrated, true_peak

out = root/'out/riles/vault-preview'
flip = out.parent/'flip'
mix = out.parent/'rev2/preview-mix.wav'
first, end = 1049, 1089
samples = 1600*(end-first)
start = first*1600
cue = json.loads((flip/'audio.json').read_text())
assert hashlib.sha256(mix.read_bytes()).hexdigest() == cue['source']
assert cue['frame'] == 1068 and cue['peakEnvelopeSample']-start == 30400
x, sr = sf.read(flip/'Vault-audio.wav')
whip, ws = sf.read(flip/'Vault-whip.wav')
base, bs = sf.read(mix, start=start, frames=samples)
assert sr == ws == bs == 48000 and x.shape == whip.shape == (samples, 2)
residual = float(np.max(np.abs(x-base-whip)))
assert residual <= 2/2**23 and np.max(np.abs(whip)) > .05
gain = min(-14-integrated(x.T,sr), -1.5-true_peak(x.T,sr))
names = [f'element-{f:04}.png' for f in range(first,end)]
(out/'captioned').mkdir(exist_ok=True)
assert sorted(p.name for p in (out/'motion').glob('*.png')) == names
for f,name in enumerate(names,first):
    im = Image.open(out/'motion'/name).convert('RGB')
    assert im.size == (540,960)
    if f in cap:
        c = cap[f]
        im.paste(c,(270-c.width//2,672-c.height//2),c)
    im.save(out/'captioned'/name,compress_level=2)

def encode(folder,filename):
    assert sorted(p.name for p in (out/folder).glob('*.png')) == names
    clip = out/filename
    run('-framerate',30,'-start_number',first,'-i',out/folder/'element-%04d.png',
        '-i',out/'audio.wav','-map','0:v','-map','1:a',*video,*audio,'-movie_timescale',48000,clip)
    streams = json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames',
                        '-show_streams','-of','json',str(clip)]))['streams']
    v,a = streams
    assert (v['width'],v['height'],v['r_frame_rate'],v['nb_read_frames']) == (540,960,'30/1','40')
    assert int(a['sample_rate']) == sr and int(a['channels']) == 2
    assert all(abs(float(s['duration'])-40/30) < .001 and float(s['start_time'])==0 for s in streams)
    with av.open(str(clip)) as container:
        y = np.concatenate([frame.to_ndarray().T for frame in container.decode(audio=0)])[:samples]
    assert y.shape == x.shape
    offset = int(np.argmax(signal.correlate(y.mean(1),x.mean(1),method='fft')))-(samples-1)
    info = dict(file=filename,frames=40,fps=30,size=[540,960],audioSeconds=a['duration'],
                lagSamples=offset,lufs=float(integrated(y.T,sr)),dbtp=true_peak(y.T,sr))
    print(info)
    assert offset == 0 and info['dbtp'] <= -1
    return info

for attempt in range(3):
    sf.write(out/'audio.wav',x*10**(gain/20),sr,subtype='PCM_24')
    main = encode('captioned','Mang-Ben-Vault.mp4')
    if abs(main['lufs']+14) < .05:
        break
    gain += -14-main['lufs']
else:
    raise RuntimeError('Review loudness outside tolerance')
clean = encode('motion','Vault-clean.mp4')
assert abs(clean['lufs']+14)<.05
report = dict(apex=1068,localSample=30400,whipResidual=residual,reviewGainDb=float(gain),clips=[main,clean])
(out/'verify.json').write_text(json.dumps(report,indent=2))
