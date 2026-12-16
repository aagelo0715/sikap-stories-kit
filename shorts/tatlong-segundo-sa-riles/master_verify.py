"""Decode the two Riles v3 masters, check their edit points, audio and caption clock."""
from master import main,clean,out,root,shots,starts,sha,wav,read,dump,words
from PIL import Image,ImageDraw
import av,numpy as np,soundfile as sf,cv2,zipfile
from scipy import signal
from loudness import integrated,true_peak
from pathlib import Path

here=Path(__file__).resolve().parent
checks=[]
def check(name,ok,detail):
    checks.append(dict(name=name,status='PASS' if ok else 'FAIL',detail=detail))
    print(checks[-1]['status'],name,detail,flush=True)
    dump('verify.json',checks)
def clock(y,ref):
    c=signal.correlate(y,ref,method='fft')
    return int(c.argmax()-len(ref)+1),float(np.corrcoef(y,ref)[0,1])
def decode(p):
    with av.open(str(p)) as reader:
        audio=reader.streams.audio[0]
        assert audio.codec_context.sample_rate==48000 and audio.start_time==0
        return np.concatenate([f.to_ndarray() for f in reader.decode(audio=0)],axis=1)
def summary(p,n):
    with av.open(str(p)) as c:
        v,a=c.streams.video[0],c.streams.audio[0]
        return (v.codec_context.width==1080 and v.codec_context.height==1920 and v.frames==n
                and v.average_rate==30 and a.codec_context.sample_rate==48000 and a.codec_context.channels==2
                and abs(float(a.duration*a.time_base)-n/30)<.001 and abs(float(v.duration*v.time_base)-n/30)<.001
                and v.start_time==a.start_time==0 and v.codec_context.name=='h264' and a.codec_context.name=='aac')

def verify():
    audio=decode(main)
    clean_audio=decode(clean)
    check('Matched audio',audio.shape==(2,1927*1600) and np.array_equal(audio,clean_audio),str(audio.shape))
    lu,pk=integrated(audio,48000),true_peak(audio,48000)
    check('Decoded AAC',abs(lu+14)<.5 and pk<=-1,f'{lu:.2f} LUFS, {pk:.2f} dBTP')
    voice,sr=sf.read(here/'voice_tl.wav')
    assert sr==48000
    spans=[0,118,259,348,444,556,668,751,834,886,1003,1138,1255,1406,1546,1624,1739,1927]
    lags=[]
    for a,b in zip(spans,spans[1:]):
        dry=voice[a*1600:b*1600]
        lags.append(clock(audio[:,a*1600:a*1600+len(dry)].mean(0),dry))
    check('Narration',all(abs(k)<1600 and r>.9 for k,r in lags),f"17 lines, max lag {max(abs(k) for k,r in lags)} samples, minimum correlation {min(r for k,r in lags):.4f}")
    approved,_=sf.read(out.parent/'flip/Vault-audio.wav')
    lag,corr=clock(audio[:,1049*1600:1089*1600].mean(0),approved.mean(1))
    stats=read(out/'sound.json')
    check('Apex whip',lag==0 and corr>.995 and stats['whip']['peakEnvelopeSample']==1068*1600,
          f'Frame 1068, 35.600 s, lag {lag} samples, correlation {corr:.5f}')
    cues=stats['cues']
    marks=[526,556,648,858,886,925,1003,1057,1068,1138,1192,1286,1313,1354,1432,1471,1706]
    check('Effects',all(0<=c['frame']<1927 for c in cues) and all(min(abs(f-c['frame']) for c in cues)<=1 for f in marks),f'{len(cues)} cues, {len(marks)} accents')
    caps=read(out/'captions.json')
    check('Captions',len(words)==len(caps)==188 and all(w['w']==k['word'] and abs(w['a']*30-k['start'])<=.501 and k['center']==[540,1344] and k['width']<=980 and k['end']>k['start'] for w,k in zip(words,caps)),'188 words, centered at (540,1344)')
    cards={k['start'] for k in caps}
    board=Image.new('RGB',(1080,335*5),'#18131e')
    frames=[0,58,154,215,333,428,540,574,620,710,792,858,909,945,1026,1068,1103,1192,1240,1294,1313,1334,1365,1432,1484,1527,1607,1714,1811,1900]
    boxes={}
    for path in [clean,main]:
        check(path.name,summary(path,1927),'1080 × 1920, 30 fps, stereo AAC 48 kHz')
        dups=[];badtime=[];keys=set();prev=None;missing=[]
        with av.open(str(path)) as reader:
            reader.streams.video[0].codec_context.thread_count=3
            for i,f in enumerate(reader.decode(video=0)):
                if abs(f.time-i/30)>1e-6:badtime.append(i)
                if f.key_frame:keys.add(i)
                y=np.frombuffer(f.planes[0],np.uint8).reshape(-1,f.planes[0].line_size)[:1920,:1080]
                if i in cards:
                    if path==clean:boxes[i]=y[1284:1404:2,50:1030:2].copy()
                    elif np.abs(boxes[i].astype('int16')-y[1284:1404:2,50:1030:2]).mean()<1:missing.append(i)
                if prev is not None and np.array_equal(y,prev):dups.append(i)
                prev=y.copy()
                if path==main and i in frames:
                    j=frames.index(i);x=j%6*180;y0=j//6*335
                    im=f.to_image().resize((180,320),Image.Resampling.LANCZOS)
                    board.paste(im,(x,y0))
                    ImageDraw.Draw(board).text((x+6,y0+320),f'F{i}    {i/30:.2f} s',fill='#ffe1ad')
        check('Decode '+path.stem,i+1==1927 and not badtime and not starts-keys and not set(dups)-{1314,1315},f'{i+1} decoded, timing errors {badtime[:10]}, missing keyframes {sorted(starts-keys)}, duplicate luma {dups[:16]}')
        if path==main:
            check('Visible highlights',not missing,f'{len(cards)} onsets inspected, missing {missing}')
    board.save(out/'Review.jpg',quality=94)
    bad=[]
    for s in shots:
        p=out/s['clip']
        if not p.exists() or not summary(p,s['to']-s['from']+1):bad.append(s['id'])
    check('Individual clips',len(shots)==45 and not bad,'Mismatches '+str(bad))
    dump('digests.json',{p.name:sha(p) for p in (main,clean,wav)})
    if any(c['status']=='FAIL' for c in checks):raise SystemExit(1)

if __name__=='__main__':
    verify()
