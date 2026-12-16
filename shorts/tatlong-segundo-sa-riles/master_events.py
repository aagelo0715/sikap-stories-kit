"""Build indexed four-frame crops for every detection on the two final encodes."""
from master import out,main,clean,shots,read
from PIL import Image,ImageDraw
from collections import defaultdict,Counter
import cv2,json,csv
import numpy as np

target=out/'events'
target.mkdir(exist_ok=True)
groups=defaultdict(list)
for suffix,label in [('raw','V'),('capscan','C'),('temporal','T')]:
    scan=read(out/suffix/'flaws.json')
    assert scan['frames']==1927
    print(suffix,Counter(e['kind'] for e in scan['events']))
    for index,e in enumerate(scan['events']):
        groups[e['f'],tuple(e['box'])].append(dict(report=label,index=index,**e))
pages=[]
requests=defaultdict(lambda:defaultdict(list))
rows=[]
for j,((f,box),events) in enumerate(sorted(groups.items())):
    take=next(t['id'] for t in shots if t['from']<=f<=t['to'])
    page=j//60
    if page>=len(pages):pages.append(Image.new('RGB',(4*252,15*80),'#131621'))
    x=j%4*252;y=j%60//4*80
    labels=''.join(sorted({e['report'] for e in events}))
    kind=''.join(sorted({e['kind'][0] for e in events}))
    src=clean if 'V' in labels or 'T' in labels else main
    x0,y0,x1,y1=box
    span=min(1080,max(240,(max(x1-x0,y1-y0)+3)*60))
    l=int(np.clip((x0+x1+1)*30-span/2,0,1080-span))
    t=int(np.clip((y0+y1+1)*30-span/2,0,1920-span))
    note=f"{j+1}  f{f}  {take}  {kind.upper()}  {labels}"
    ImageDraw.Draw(pages[page]).text((x+3,y+1),note,fill='#ffc489' if 'p' in kind else '#93e9fb')
    for k in range(4):
        requests[src][min(1926,max(0,f-1+k))].append((page,x+1+k*62,y+16,l,t,span))
    rows.append(dict(order=j+1,shot=take,frame=f,seconds=round(f/30,3),source=src.name,box=box,sheet=f'{page+1:02d}.jpg',detections=events))
for src,frames in requests.items():
    cap=cv2.VideoCapture(str(src))
    for f in range(1927):
        assert cap.grab(),(src,f)
        if f not in frames:continue
        ok,img=cap.retrieve()
        assert ok
        for page,x,y,l,t,span in frames[f]:
            crop=cv2.resize(img[t:t+span,l:l+span],(61,61),interpolation=cv2.INTER_AREA)
            pages[page].paste(Image.fromarray(cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)),(x,y))
    cap.release()
for i,p in enumerate(pages):p.save(target/f'{i+1:02d}.jpg',quality=94)
(target/'events.json').write_text(json.dumps(rows,indent=2))
print(len(rows),'distinct frame / region pairs on',len(pages),'sheets')
