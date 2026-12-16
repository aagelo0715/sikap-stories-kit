"""Assemble the English-free 540p review copies from the Remotion PNG sequence."""
import sys,subprocess,json,re
from pathlib import Path
from PIL import Image,ImageDraw
from functools import lru_cache
import cv2,numpy as np
root=Path(__file__).resolve().parents[2]
d=Path(__file__).parent
out=root/"out/riles/rev2"
sys.path.insert(0,str(root/'tools'))
from composite_captions import find_font
manifest=json.loads((d/'shots_lock.json').read_text(encoding='utf8'))
shots=manifest["shots"]
assert not any(s['locked'] for s in shots)
words=json.loads((d/'words_tl.json').read_text(encoding="utf8"))
lines=[]
for idx,word in enumerate(words):
    t=word["w"]
    if not lines or len(lines[-1])==2 or re.search('[,.!?!”]$',words[idx-1]["w"]) or word["a"]-words[idx-1]["b"]>.20 or len(t)+len(words[idx-1]["w"])>19:
        lines.append([])
    lines[-1].append(idx)
def frame(i):return int(words[i]['a']*30+.5)
cap={}
bounds=[]
for line in lines:
    texts=[words[i]["w"].upper() for i in line]
    gap=17
    for size in range(38,19,-1):
        font=find_font(size)
        boxes=[font.getbbox(t,stroke_width=4) for t in texts]
        width=sum(r-l for l,t,r,b in boxes)+(len(texts)-1)*gap
        if width<=472:break
    for j,k in enumerate(line):
        overlay=Image.new('RGBA',(540,96))
        draw=ImageDraw.Draw(overlay)
        x=(540-width)//2
        for num,(text,(l,t,r,b)) in enumerate(zip(texts,boxes)):
            y=(96-(b-t))//2-t
            draw.text((x-l,y+3),text,font=font,stroke_width=4,fill='#130b0ad8',stroke_fill='#130b0ad8')
            draw.text((x-l,y),text,font=font,stroke_width=4,fill='#ffd23a' if num==j else 'white',stroke_fill='#2b1b12')
            x+=r-l+gap
        l,t,r,b=overlay.getbbox()
        cut=overlay.crop((l,t,r,b))
        start=frame(k)
        end=min(frame(k+1) if k+1<len(words) else 1927,int(words[k]['b']*30+.5)+5)
        assert end>start and cut.width<490
        for f in range(start,end):cap[f]=cut
        bounds.append(dict(start=start,end=end,center=[270,672],width=cut.width,height=cut.height,word=words[k]['w']))
if __name__=='__main__':
    (out/'captions.json').write_text(json.dumps(bounds,indent=1))
assert len(bounds)==188
def run(*args):
    subprocess.run(['ffmpeg','-v','error','-y',*map(str,args)],check=True)
review=out/'Tatlong-Segundo-v2.mp4'
mix=out/'preview-mix.wav'
video=['-c:v','libx264','-threads','4','-crf','16','-preset','veryfast','-pix_fmt','yuv420p']
audio=['-c:a','aac','-b:a','192k','-movflags','+faststart']
if __name__=='__main__' and '--assemble' in sys.argv:
    keys=','.join(str(s['from']/30) for s in shots)
    import av
    container=av.open(str(out/'captioned.mp4'),'w')
    stream=container.add_stream('libx264',rate=30,options={'preset':'veryfast','crf':'16','bf':'0'})
    stream.codec_context.width=540
    stream.codec_context.height=960
    stream.codec_context.pix_fmt='yuv420p'
    stream.codec_context.thread_count=4
    starts={s['from'] for s in shots}
    for f in range(1927):
        p=out/'motion'/f'element-{f:04d}.png'
        im=Image.open(p).convert('RGB')
        assert im.size==(540,960)
        if f in cap:
            c=cap[f]
            im.paste(c,(270-c.width//2,672-c.height//2),c)
        vf=av.VideoFrame.from_image(im)
        vf.pts=f
        if f in starts:vf.pict_type=av.video.frame.PictureType.I
        for packet in stream.encode(vf):container.mux(packet)
    for packet in stream.encode():container.mux(packet)
    container.close()
    run('-i',out/'captioned.mp4','-i',mix,'-c:v','copy',*audio,review)
    run('-i',out/'clean.mp4','-i',mix,'-c:v','copy',*audio,out/'No-captions-v2.mp4')
    run('-ss',834/30,'-i',review,'-t',(1546-834)/30,*video,*audio,out/'Anime-action-v2.mp4')
if __name__=='__main__' and '--split' in sys.argv:
    (out/'shots').mkdir(exist_ok=True)
    for s in shots:
        file=d/s['clip']
        run('-ss',s['from']/30,'-i',review,'-t',(s['to']-s['from']+1)/30,'-c:v','copy',*audio,file)
        capv=cv2.VideoCapture(str(file))
        cnt=int(capv.get(cv2.CAP_PROP_FRAME_COUNT))
        capv.release()
        if cnt!=s['to']-s['from']+1:
            run('-ss',s['from']/30,'-i',review,'-t',(s['to']-s['from']+1)/30,*video,*audio,file)
    import zipfile
    with zipfile.ZipFile(out/'Shot-previews-v2.zip','w') as z:
        for i,s in enumerate(shots):z.write(d/s['clip'],str(i+1).zfill(2)+'-'+s['id']+'.mp4')
        z.write(d/'shots_lock.json','shots_lock.json')
print("Caption cards",len(lines),"words",len(bounds))
