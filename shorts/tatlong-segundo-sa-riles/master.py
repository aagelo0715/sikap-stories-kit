"""Riles v3. Assemble full-size PNGs and the approved timeline mix in a new directory."""
import hashlib,json,sys,time,subprocess
from pathlib import Path
import av,cv2,numpy as np,soundfile as sf
from PIL import Image,ImageDraw
from preview import root,words,lines,bounds,find_font
sys.path.insert(0,str(root/'audio'))
from loudness import integrated,true_peak

out=root/'out/riles/rev3'
old=out.parent/'rev2'
flip=out.parent/'flip'
read=lambda p: json.loads(p.read_text(encoding='utf8'))
dump=lambda name,obj: (out/name).write_text(json.dumps(obj,indent=2),encoding='utf8')
sha=lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
shots=read(out/'shots_lock.json')['shots']
starts={s['from'] for s in shots}
assert len(shots)==45 and [f for s in shots for f in range(s['from'],s['to']+1)]==list(range(1927))
clean=out/'Tatlong-Segundo-v3-clean.mp4'
main=out/'Tatlong-Segundo-v3.mp4'
wav=out/'Master.wav'
cv2.setNumThreads(1)

def audio():
    meta=read(flip/'audio.json')
    assert sha(old/'preview-mix.wav')==meta['source']
    x,sr=sf.read(old/'preview-mix.wav')
    cue,cs=sf.read(flip/'Vault-whip.wav')
    original,vs=sf.read(flip/'Vault-audio.wav')
    assert sr==cs==vs==48000 and x.shape==(1927*1600,2) and len(cue)==40*1600
    assert meta['frame']==1068 and meta['peakEnvelopeSample']==1068*1600
    # Apply the approved stem once, at the original timeline gain.
    x[1049*1600:1089*1600]+=cue
    assert np.max(np.abs(x[1049*1600:1089*1600]-original))<=2/2**23
    sf.write(wav,x,sr,subtype='PCM_24')
    lu=float(integrated(x.T,sr))
    pk=float(true_peak(x.T,sr))
    assert abs(lu+14)<.1 and pk<=-1.5
    report=read(old/'sound.json')
    report['cues'].append(dict(frame=1068,event='flip whip',stem='fx'))
    report['cues'].sort(key=lambda c:c['frame'])
    report.update(whip=meta,masterLufs=lu,masterPeak=pk,masterSha256=sha(wav))
    dump('sound.json',report)
    print('Master audio',lu,pk,flush=True)

def stamp(f):
    ms=round(f*1000/30)
    return f'00:{ms//60000:02}:{ms//1000%60:02},{ms%1000:03}'

def captions():
    overlays,meta,subs={},{},[]
    for group in lines:
        text=[words[i]['w'].upper() for i in group]
        gap=34
        for size in range(76,39,-1):
            font=find_font(size)
            boxes=[font.getbbox(t,stroke_width=8) for t in text]
            width=sum(r-l for l,t,r,b in boxes)+(len(text)-1)*gap
            if width<=944:break
        assert width<=944
        subs.append(f"{len(subs)+1}\n{stamp(bounds[group[0]]['start'])} --> {stamp(bounds[group[-1]]['end'])}\n"+' '.join(words[i]['w'] for i in group))
        for j,k in enumerate(group):
            panel=Image.new('RGBA',(1080,192))
            draw=ImageDraw.Draw(panel)
            x=(1080-width)//2
            for num,(word,(l,t,r,b)) in enumerate(zip(text,boxes)):
                y=(192-b+t)//2-t
                draw.text((x-l,y+6),word,font=font,stroke_width=8,fill='#130b0ad8',stroke_fill='#130b0ad8')
                draw.text((x-l,y),word,font=font,stroke_width=8,fill='#ffd23a' if num==j else 'white',stroke_fill='#2b1b12')
                x+=r-l+gap
            tile=panel.crop(panel.getbbox())
            x,y=540-tile.width//2,1344-tile.height//2
            assert tile.width<980 and 0<=x and x+tile.width<=1080
            b=bounds[k]
            meta[k]={**b,'center':[540,1344],'width':tile.width,'height':tile.height,'font':size}
            rgba=np.asarray(tile).astype(np.uint16)
            alpha=rgba[:,:,3:4]
            data=(x,y,rgba[:,:,:3][:,:,::-1]*alpha,255-alpha)
            for f in range(b['start'],b['end']):overlays[f]=data
    assert len(meta)==len(words)==188
    dump('captions.json',[meta[i] for i in range(len(meta))])
    (out/'Tatlong-Segundo-v3.tl.srt').write_text('\n\n'.join(subs)+'\n',encoding='utf8')
    return overlays

def encoder(path):
    c=av.open(str(path),'w')
    s=c.add_stream('libx264',rate=30,options={'crf':'16','preset':'veryfast','bf':'0','forced-idr':'1'})
    s.codec_context.width=1080;s.codec_context.height=1920;s.codec_context.pix_fmt='yuv420p'
    s.codec_context.thread_count=2
    s.codec_context.colorspace=1
    s.codec_context.color_primaries=1
    s.codec_context.color_trc=1
    return c,s

def picture():
    maps=captions()
    encoders=[encoder(out/name) for name in ['clean-video.mp4','caption-video.mp4']]
    for f in range(1927):
        path=out/'motion'/f'element-{f:04}.png'
        deadline=time.monotonic()+300
        while not path.exists() or time.time()-path.stat().st_mtime<.75:
            if time.monotonic()>deadline:raise TimeoutError(path)
            time.sleep(.25)
        img=cv2.imread(str(path))
        assert img is not None and img.shape==(1920,1080,3),path
        for index,(c,s) in enumerate(encoders):
            if index and f in maps:
                x,y,rgb,inv=maps[f]
                h,w=inv.shape[:2]
                roi=img[y:y+h,x:x+w]
                roi[:]=(rgb+roi*inv+127)//255
            fr=av.VideoFrame.from_ndarray(img,format='bgr24').reformat(format='yuv420p',dst_colorspace='ITU709')
            fr.pts=f
            if f in starts:fr.pict_type=av.video.frame.PictureType.I
            for packet in s.encode(fr):c.mux(packet)
        if f%50==0:print('Encoded',f+1,flush=True)
    for c,s in encoders:
        for packet in s.encode():c.mux(packet)
        c.close()

def run(*args):
    subprocess.run(['ffmpeg','-v','error','-y',*map(str,args)],check=True)

def mux():
    run('-i',wav,'-c:a','aac','-b:a','256k','-movie_timescale',48000,'-f','mp4',out/'mix.m4a')
    for silent,final in [('caption-video.mp4',main),('clean-video.mp4',clean)]:
        run('-i',out/silent,'-i',out/'mix.m4a','-map','0:v','-map','1:a','-c','copy',
            '-movflags','+faststart','-movie_timescale',48000,final)
        print(final,final.stat().st_size,flush=True)

def split():
    (out/'shots').mkdir(exist_ok=True)
    for s in shots:
        clip=out/s['clip']
        seek=s['from']/30
        count=s['to']-s['from']+1
        run('-ss',seek,'-i',out/'caption-video.mp4','-ss',seek,'-i',wav,'-t',count/30,
            '-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','256k',
            '-movflags','+faststart','-movie_timescale',48000,clip)
        with av.open(str(clip)) as c:
            assert c.streams.video[0].frames==count,(clip,c.streams.video[0].frames,count)
    print('Saved',len(shots),'clips',flush=True)

if __name__=='__main__':
    if '--mux' not in sys.argv and '--split' not in sys.argv:
        audio()
        picture()
    if '--split' not in sys.argv:mux()
    split()
