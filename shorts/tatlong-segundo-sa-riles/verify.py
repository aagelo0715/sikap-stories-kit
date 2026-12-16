"""Post-encode review gates. Run from the repository root after preview.py."""
from pathlib import Path
import json,sys,subprocess,zipfile,hashlib
import cv2,numpy as np,soundfile as sf,av
from scipy import signal
from PIL import Image,ImageDraw
d=Path(__file__).resolve().parent
out=d.parents[1]/"out/riles/rev2"
sys.path.insert(0,str(d.parents[1]/'audio'))
from loudness import integrated,true_peak
read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
shots=read(d/'shots_lock.json')['shots']
caps=read(out/'captions.json')
words=read(d/'words_tl.json')
v,sr=sf.read(d/'voice_tl.wav')
checks=[]
def check(name,ok,metric):
    print('PASS' if ok else 'FAIL',name,metric)
    checks.append(dict(name=name,status='PASS' if ok else 'FAIL',metric=metric))
def track(p):
    with av.open(str(p)) as reader:
        return np.concatenate([f.to_ndarray() for f in reader.decode(audio=0)],axis=1)
def verify(p,n):
    with av.open(str(p)) as reader:
        video=reader.streams.video[0];audio=reader.streams.audio[0]
        return video.codec_context.width==540 and video.codec_context.height==960 and video.frames==n and video.average_rate==30 and audio.codec_context.sample_rate==48000 and abs(float(audio.duration*audio.time_base)-n/30)<.024 and abs(float(audio.start_time*audio.time_base))<.023
files=['Tatlong-Segundo-v2.mp4','No-captions-v2.mp4','Anime-action-v2.mp4']
for name,num in zip(files,[1927,1927,712]):
    p=out/name
    check(name,verify(p,num),str(num)+' frames expected at 540 x 960, 30 fps with 48 kHz audio')
bad=[s["id"] for s in shots if not verify(d/s['clip'],s['to']-s['from']+1)]
with zipfile.ZipFile(out/'Shot-previews-v2.zip') as z:
    check('Shot clips and archive',len(shots)==45 and not bad and z.testzip() is None and len(z.namelist())==46,'45 clips, errors '+str(bad))
check('Lock state',not any(s['locked'] for s in shots) and sum(s['to']-s['from']+1 for s in shots)==1927,'45 unlocked shots')
mix=track(out/files[0])
lu=integrated(mix,48000);pk=true_peak(mix)
check('AAC loudness',abs(lu+14)<.5 and pk<=-1,f'{lu:.2f} LUFS, {pk:.2f} dBTP')
starts=[0,118,259,348,444,556,668,751,834,886,1003,1138,1255,1406,1546,1624,1739,1927]
errors=[];corr=[]
for a,b in zip(starts,starts[1:]):
    dry=v[a*1600:b*1600]
    wet=mix[:,a*1600:a*1600+len(dry)].mean(0)
    r=signal.correlate(wet,dry,mode='full',method='fft')
    errors.append(int(abs(np.argmax(r)-(len(dry)-1))))
    corr.append(np.corrcoef(dry,wet)[0,1])
check('Pocholo timing',max(errors)<1600 and min(corr)>.90,f'17 lines, maximum lag {max(errors)} samples, minimum correlation {min(corr):.4f}')
check('Word timing',len(words)==len(caps)==188 and all(w["w"]==k["word"] and abs(w["a"]*30-k["start"])<=.501 and k['center']==[270,672] for w,k in zip(words,caps)),'188 timed highlights centered at 270 x 672')
cues=read(out/'sound.json')['cues']
marks=[526,556,648,858,886,925,1003,1057,1138,1192,1286,1313,1354,1432,1471,1706]
timing=[(f,min(abs(f-c["frame"]) for c in cues)) for f in marks]
check('Sound cues',all(0<=c['frame']<1927 for c in cues),str(len(cues))+' cues in bounds')
check('Accent timing',all(e<=1 for _,e in timing),'Nearest effect offsets above 1 frame '+str([(f,e) for f,e in timing if e>1]))
c=cv2.VideoCapture(str(out/files[0]))
i=0;previous=None;dup=[];board=Image.new('RGB',(1080,5*335),'#18131e')
frames=[0,58,154,215,333,428,540,574,620,740,792,858,909,945,1026,1067,1103,1192,1240,1294,1313,1334,1365,1432,1484,1527,1607,1714,1811,1900]
while True:
    ok,frame=c.read()
    if not ok:break
    if i in frames:
        j=frames.index(i);x=j%6*180;y=j//6*335
        im=Image.fromarray(cv2.cvtColor(frame,cv2.COLOR_BGR2RGB)).resize((180,320),Image.Resampling.LANCZOS)
        board.paste(im,(x,y))
        ImageDraw.Draw(board).text((x+6,y+320),str(i)+'  /  %.2f s'%(i/30),fill='#ffe1ad')
    if previous is not None and np.array_equal(frame,previous):dup.append(i)
    previous=frame;i+=1
c.release()
board.save(out/'Review.jpg',quality=93)
check('Sequential decode',i==1927 and not set(dup)-{1314,1315},str(i)+' frames decoded. Exact duplicates '+str(dup))
(out/'verify.json').write_text(json.dumps(checks,indent=2))
