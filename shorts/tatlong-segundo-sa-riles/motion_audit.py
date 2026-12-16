"""Check optical flow within each shot. Never compare across a planned cut."""
from pathlib import Path
import sys,json,io,contextlib,time,re
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'checkers'))
import motion_check
import cv2
cv2.setNumThreads(3)
master='--master' in sys.argv
out=root/('out/riles/rev3' if master else 'out/riles/rev2')
shots=json.loads(((out if master else Path(__file__).parent)/'shots_lock.json').read_text())['shots']
reports=out/'flow'
reports.mkdir(exist_ok=True)
flow={}
for s in shots:
    for _ in range(300):
        last=out/'motion'/f"element-{s['to']:04}.png"
        if last.exists() and time.time()-last.stat().st_mtime>1:break
        time.sleep(1)
    else:raise TimeoutError(s['id'])
    text=io.StringIO()
    sys.argv=['motion_check.py',str(out/'motion'),'--fps','30','--start',str(s['from']),'--end',str(s['to'])]
    with contextlib.redirect_stdout(text):rc=motion_check.main()
    log=text.getvalue()
    (reports/(s['id']+'.log')).write_text(log,encoding='utf-8')
    assert 'VERDICT:' in log and ('('+str(s['to']-s['from']+1)+')  fps') in log,log[:204]
    flow[s['id']]=dict(status='FAIL' if rc else 'PASS',issues=[l.strip() for l in log.splitlines() if l.startswith(('  FIX','  check'))])
    (reports/'report.json').write_text(json.dumps(flow,indent=2))
print(len(flow),'shots',sum(v['status']=='PASS' for v in flow.values()),'pass')
