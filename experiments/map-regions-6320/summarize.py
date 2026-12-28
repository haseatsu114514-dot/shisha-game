"""Aggregate raw timing, hit targets and camera samples. Assumes bench.cjs has completed."""
from pathlib import Path
import json, statistics, math
base=Path(__file__).parent
def frames(ms):
    flat=sorted(ms)
    if not flat:return None
    return dict(n=len(flat),p95=flat[math.ceil(.95*len(flat))-1],max=max(flat),over50=sum(x>50 for x in flat))
def perf(rows,m):
    sub=[x for x in rows if x['m']==m]
    if not sub:return None
    return dict(fps=statistics.mean(x['fps'] for x in sub),timing=frames([x for f in sub for x in f['frames']]),lights=[x['lights'] for x in sub])
def taps(r):
    if not r:return None
    t=[x['ms'] for x in r if x.get('ok')]
    return dict(passed=len(t),n=len(r),median=statistics.median(t) if t else None,max=max(t) if t else None,camera=frames([v for f in r for v in f.get('frames',[])]))
results={}
for path in sorted((base/'runs').glob('*.json')):
    raw=json.loads(path.read_text())
    if not raw.get('layout') or len(raw['layout'])!=3:continue
    d=results[path.stem]=dict(scene=raw['scene'],errors=raw['errors'],broken=raw.get('broken',[]),requests=[x for x in raw['images'] if x[0].endswith(('-mounted','-water','-fps'))])
    layout=raw['layout']
    d['hits']={}
    for m in 'BC':
        a,b=layout['A'],layout[m]
        assert [p['id'] for p in a['buttons']]==[p['id'] for p in b['buttons']]
        d['hits'][m]={'rectPx':max(abs(x-y) for p,q in zip(a['buttons'],b['buttons']) for k in ['origin','rect'] for x,y in zip(p[k],q[k])),
            'overlapEqual':a['overlaps']==b['overlaps'],'points':sum(len(v['probes']) for v in a['overlaps']),
            'pointerEqual': all((p['pointer'],p['hit'])==('none','auto') for p in b['buttons']+a['buttons'])}
    d['modes']={}
    for m in 'ABCS':
        d['modes'][m]=dict(taps=taps(raw['taps'].get(m)),warm=taps(raw.get('warm',{}).get(m)),overview=perf(raw.get('overview',[]),m),water=perf(raw.get('focus',[]),m))
    a,c=d['modes']['A'],d['modes']['C']
    d['tapDeltaMs']=c['taps']['median']-a['taps']['median']
    if a['overview'] and c['overview']:d['fpsDelta']=c['overview']['fps']-a['overview']['fps']
    print(path.stem, 'medians',*[round(d['modes'][m]['taps']['median'],2) for m in 'ABC'], 'fpsΔ',round(d.get('fpsDelta',0),4),'msΔ',round(d['tapDeltaMs'],2),'max',c['taps']['max'],'bad taps',sum(o['taps']['n']-o['taps']['passed'] for o in d['modes'].values() if o['taps']),'layout',d['hits']['C'],'errs',len(d['errors']),'mount requests',len(d['requests']))
(base/'summary.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
