"""Check shot boundaries and picture identity, then package the individual captioned clips."""
from master import out,main,shots,sha,dump
from PIL import Image,ImageDraw
import av,zipfile,hashlib

def packets(path):
    with av.open(str(path)) as c:
        return [hashlib.sha256(p).digest() for p in c.demux(video=0) if p.size]

master=packets(main)
assert len(master)==1927
cuts={}
for i,s in enumerate(shots):
    path=out/s['clip']
    assert packets(path)==master[s['from']:s['to']+1],s['id']
    cuts[s['to']]=(2*i,s['id'])
    cuts[(s['to']+1)%1927]=(2*i+1,shots[(i+1)%45]['id'])
pages=[Image.new('RGB',(1100,5*214),'#171922') for _ in range(2)]
with av.open(str(main)) as c:
    c.streams.video[0].codec_context.thread_count=3
    for i,frame in enumerate(c.decode(video=0)):
        if i not in cuts:continue
        j,label=cuts[i]
        page=pages[j//50]
        x=j%10*110;y=j%50//10*214
        page.paste(frame.to_image().resize((107,190),Image.Resampling.LANCZOS),(x,y))
        ImageDraw.Draw(page).text((x+2,y+191),f'{i} {label}',fill='#fce0aa' if j%2 else '#afdcff')
for i,p in enumerate(pages):p.save(out/f'Cuts-{i+1}.jpg',quality=92)
archive=out/'Tatlong-Segundo-v3-shots.zip'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_STORED) as z:
    for rel in ['shots_lock.json','Tatlong-Segundo-v3.tl.srt']+[s['clip'] for s in shots]:
        z.write(out/rel,rel)
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None and len(z.namelist())==47
dump('clips.json',dict(verifiedFrames=len(master),shots={s['id']:sha(out/s['clip']) for s in shots},zipSha256=sha(archive)))
print('PASS',len(shots),'clips,',len(master),'matching video packets. ZIP integrity OK.')
