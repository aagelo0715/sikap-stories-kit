"""Create a portable side-by-side inspection sheet at the original detector locations."""
from pathlib import Path
import csv,json,base64
import cv2
from collections import Counter
from review_flags import reviews,base,out
events=json.loads((out/'temporal/flaws.json').read_text())['events']
before=json.loads((base/'temporal/flaws.json').read_text())['events']
for r in reviews:
    x,y,X,Y=json.loads(r['box'])
    exact=[v for v in events if v['f']==r['frame'] and v['kind']==r['type'] and v['box'][0]<=X and x<=v['box'][2] and v['box'][1]<=Y and y<=v['box'][3]]
    r['repeat']='yes' if exact else 'no'
    r['new_severity']=max([v['sev'] for v in exact],default=None)
with (out/'402-review.csv').open('w',encoding='utf-8-sig',newline='') as s:
    w=csv.DictWriter(s,fieldnames=list(reviews[0]))
    w.writeheader()
    w.writerows(reviews)
def compileFrames(src,key):
    video=cv2.VideoCapture(str(src/'clean.mp4'))
    needed={}
    for r in reviews:
        x,y,X,Y=json.loads(r['box'])
        span=min(540,max(192,(max(X-x,Y-y)+4)*30))
        l=max(0,min(540-span,(x+X+1)*15-span//2))
        t=max(0,min(960-span,(y+Y+1)*15-span//2))
        for k in range(4):needed.setdefault(r['frame']+k-1,[]).append((r,l,t,span))
    for i in range(1927):
        ok,img=video.read()
        assert ok
        for r,l,t,w in needed.get(i,[]):
            im=cv2.resize(img[t:t+w,l:l+w],(226,226),interpolation=cv2.INTER_AREA if w>226 else cv2.INTER_LINEAR)
            r.setdefault(key,[]).append(im)
    video.release()
    for r in reviews:
        assert len(r[key])==4
        ok,encoded=cv2.imencode('.jpg',cv2.hconcat(r[key]),[cv2.IMWRITE_JPEG_QUALITY,87])
        assert ok
        r[key]=base64.b64encode(encoded).decode('ascii')
compileFrames(base,'old')
compileFrames(out,'second')
html=Path(__file__).with_name('review.html').read_text(encoding='utf8')
(out/'Compare-402.html').write_text(html.replace('__DATA__',json.dumps(reviews,separators=(',',':'))).replace('__COUNT__',str(len(events))),encoding='utf8')
print('Original events still detected at the same frame, kind and overlapping position',Counter(r['repeat'] for r in reviews))
print('Raw event counts',len(before),len(events))
