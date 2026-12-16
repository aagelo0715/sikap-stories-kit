"""Index every unmodified flaw_scan detection, showing four consecutive frames at the flagged location."""
import cv2,sys,json,csv
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[2]/"out/riles"
folder=root/'rev2'
folder.mkdir(exist_ok=True)
rev=sys.argv[1]
src=root if rev=='v1' else folder
track=json.loads((src/'temporal/flaws.json').read_text())['events']
shots=json.loads((src/'flaw_meta.json').read_text())['shots']
takes=json.loads((folder/'v1-shots.json' if rev=='v1' else Path(__file__).with_name('shots_lock.json')).read_text())['shots']
target=folder/('flags-'+rev)
target.mkdir(exist_ok=True)
pages=[]
frames={}
rows=[]
for j,(idx,e) in enumerate(sorted(enumerate(track),key=lambda p:p[1]['f'])):
    f=e['f']
    take=next(t['id'] for t in takes if t['from']<=f<=t['to'])
    page=j//48
    if page>=len(pages):pages.append(Image.new('RGB',(4*300,12*92),'#11151f'))
    board=pages[page]
    x=j%4*300;y=j%48//4*92
    x0,y0,x1,y1=e['box']
    note=f"{j+1}  f{f}  {take}  {e['kind']}  {e['sev']:.2f}"
    ImageDraw.Draw(board).text((x+3,y+1),note,fill='#ffc489' if e['kind']=='pop' else '#93e9fb')
    span=min(540,max(120,(max(x1-x0,y1-y0)+3)*30))
    l=int(np.clip((x0+x1+1)*15-span/2,0,540-span))
    top=int(np.clip((y0+y1+1)*15-span/2,0,960-span))
    for k in range(4):
        frames.setdefault(f-1+k,[]).append((page,x+1+k*74,y+16,l,top,span))
    rows.append(dict(order=j+1,sourceIndex=idx,shot=take,frame=f,seconds=round(f/30,3),type=e['kind'],severity=e['sev'],blocks=e['blocks'],box=str(e['box']),sheet=f'{page+1:02d}.jpg'))
cap=cv2.VideoCapture(str(src/'clean.mp4'))
for f in range(1927):
    ok,img=cap.read()
    assert ok
    for page,x,y,l,t,span in frames.get(f,[]):
        crop=cv2.resize(img[t:t+span,l:l+span],(73,73),interpolation=cv2.INTER_AREA)
        pages[page].paste(Image.fromarray(cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)),(x,y))
for i,p in enumerate(pages):p.save(target/f'{i+1:02d}.jpg',quality=92)
(target/'events.json').write_text(json.dumps(rows,indent=2))
from itertools import groupby
for shot,group in groupby(rows,lambda r:r['shot']):
    g=list(group);print(shot,g[0]['order'],g[-1]['order'])
