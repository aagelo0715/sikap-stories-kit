"""Original temporary foley and score. Frames are absolute 30 fps presentation time."""
from pathlib import Path
import json,sys
import numpy as np
from scipy import signal
import soundfile as sf
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'audio'))
from loudness import integrated,true_peak,normalize
out=root/'out/riles/rev2'
sr=48000
n=1927*1600
v,rate=sf.read(Path(__file__).with_name("voice_tl.wav"))
assert rate==sr and 0<=n-len(v)<1600
v=np.pad(v,(0,n-len(v)))
rng=np.random.default_rng(412)
fx=np.zeros((2,n));score=fx.copy()
cues=[]
def sound(kind,f,dur,db,notes=(),band=None,attack=.005,decay=4,pan=0,bend=0,bed=False):
    i=f*1600
    t=np.arange(min(round(dur*sr),n-i))/sr
    a=t/dur
    y=np.zeros_like(t)
    if band:
        y=signal.sosfilt(signal.butter(2,band,btype='bandpass',fs=sr,output='sos'),rng.normal(size=len(t)))
        y/=np.std(y)+1e-8
    for k,p in enumerate(notes):
        y+=np.sin(2*np.pi*p*t*(1+.5*bend*a))/(1+k*.35)
    y*=np.minimum(t/attack,1)**1.5*np.exp(-decay*a)*np.minimum((dur-t)/min(.14,dur*.2),1)
    y*=10**(db/20)/(np.max(np.abs(y))+1e-8)
    p=pan if type(pan)!=tuple else pan[0]+a*(pan[1]-pan[0])
    buf=score if bed else fx
    buf[:,i:i+len(y)]+=[y*np.sqrt(1-p),y*np.sqrt(1+p)]
    cues.append(dict(frame=f,event=kind,stem='score' if bed else 'fx'))
def beat(f,db=-23):
    sound('pulse',f,.31,db,[111,62,224],bend=-.86,decay=6)
def grit(f,db=-28):
    sound('scuff',f,.19,db,band=[580,3700],decay=5)
    sound('plant',f,.162,db+2,[163,227,91],bend=-.5,decay=6)
def wind(f,d,db):
    sound('air',f,d,db,band=[160,1150],attack=d*.39,decay=3,pan=(-.6,.6))
def ping(f,note,db,pan=0):
    sound('ring',f,.72,db,[note,1.52*note,2.44*note,3.12*note],decay=5,pan=pan)
for f in range(0,445,32):grit(f,-33 if f!=96 else -26)
for i,f in enumerate([22,111,146,174,201,215,239,348,425,490]):
    ping(f,658 if i%2 else 748,-34 if f!=215 else -27,.39*(-1)**i)
for f in [259,270,288,313,328]:sound('wood',f,.15,-32,[406,702],bend=-.14)
sound('street',0,27,-42,band=[210,3100],attack=1,decay=.12)
for f,d,db in [(526,1.06,-23),(818,.81,-29),(1192,1.54,-23),(1406,1.9,-26)]:
    sound('train horn',f,d,db,[288,349,440,574,699,881],attack=.13,decay=1.48,bend=-.118 if f>1300 else -.03)
for f in range(556,834,18):ping(f,879,-30,-.45)
sound('gate motor',556,1,-31,[103,210],bend=.42,decay=.45)
for f in range(595,649,4):grit(f,-39)
grit(648,-24);ping(648,1123,-27)
for f in [689,693,714,718,736,740,751,779,805]:beat(f,-26)
wind(841,.66,-22);ping(858,1194,-23);beat(858,-19)
sound('release',886,.23,-27,[228,368,725])
ping(908,490,-24);ping(918,737,-26)
sound('spill',925,1.66,-24,band=[420,4400],attack=.14,decay=3)
for f in range(927,993,3):sound('drops',f,.09,-35,[rng.uniform(450,1250)],bend=.73,pan=rng.uniform(-.45,.45))
for f in [1003,1026,1047,1089,1113]:grit(f,-24)
for f in [998,1033,1057,1084,1130,1286,1341]:wind(f,.52,-24)
sound('rail vibration',1138,3.9,-20,band=[46,141],attack=2.5,decay=.8)
for f in [1255,1267,1286,1313,1354]:beat(f,-18 if f==1313 else -24)
grit(1354,-25);grit(1372,-28)
sound('train rush',1406,4.6,-15,band=[64,830],attack=.86,decay=2.1,pan=(-.53,.62))
wind(1428,1.46,-19)
sound('pressure',1432,.33,-25,[103,187],bend=-.65,decay=6)
for f in range(1413,1541,8):grit(f,-28)
for f in range(1471,1503,2):sound('spark',f,.079,-29,band=[3300,8100],pan=.45)
for f in [1639,1656,1673]:sound('pat',f,.16,-27,band=[230,1800],decay=5)
ping(1706,587,-36);ping(1900,734,-37)
for f,notes in [(0,[147,220,293,369]),(118,[123,185,246,369]),(259,[98,147,247,294]),(348,[110,165,220,330]),(444,[123,185,246]),(556,[98,147,196]),(668,[82,123,164]),(751,[92,139,185]),(834,[92,138,185,233]),(925,[98,147,196]),(1003,[110,165,220]),(1138,[123,185,246]),(1255,[110,165,220]),(1313,[147,220,294]),(1406,[73,110,147]),(1624,[98,147,247,294]),(1739,[110,165,220,330]),(1859,[147,220,293,369])]:
    for k,p in enumerate(notes):
        sound('felt keys',f+k*4,2.55,-20,[p,2*p,3*p],attack=.043,decay=3.7,pan=(k-2)*.17,bed=True)
def level(x):return round(float(integrated(x,sr)),2)
score=normalize(score,-38)
env=signal.sosfilt(signal.butter(1,4,fs=sr,output='sos'),np.abs(v))
score*=10**(-8*np.clip(env/.021,0,1)/20)
mix=normalize(fx+score+v,-14)
mix=.816*np.tanh(mix/.816)
mix=normalize(mix,-14)
mix[:,-1440:]*=np.linspace(1,0,1440)
stats=dict(voice=level(v),score=level(score),effects=level(fx),mix=level(mix),peak=round(true_peak(mix),2))
print(stats)
sf.write(out/'preview-mix.wav',mix.T,sr,subtype='PCM_24')
(out/'sound.json').write_text(json.dumps(dict(metrics=stats,cues=sorted(cues,key=lambda x:x['frame'])),indent=2))
