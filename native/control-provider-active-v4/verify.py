"""Owned key/active window, explicit offscreen target; retain feedback divergence."""
import gzip,json,runpy,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-provider-active-v4'
old=runpy.run_path(str(ROOT/'native/control-offscreen-clock-provider-v1/verify.py'))
req,sha=old['req'],old['sha'];SDF,MASK=old['SDF'],old['MASK']
def main():
    rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()))
    req(len(rows)==40,'run coverage')
    cases={};joins=0;matches=0
    for name,r in rows.items():
        a=r['result.json']
        req(len(a['hashes'])==len(a['states'])==20 and all(s==[True,True,True] for s in a['states']),'active/key/visible per frame')
        req(all(a[k] for k in ('visible','key','active')) and a['force']==[True]*20,'active completion')
        req(a['hashes'][0]==sha(bytes.fromhex('5535')*(240*112*4)),'untouched sentinel')
        req(all(abs((x-a['actual'][0])-(y-a['requested'][0]))<2e-9 for x,y in zip(a['actual'],a['requested'])),'logical clock')
        if not name.endswith('-trace'):continue
        b=rows[name[:-6]+'-baseline'];z=b['result.json']
        for key in ('kind','scheme','level','wait','step','requested','force'):
            req(a[key]==z[key],'matched arm '+key)
        p,j=old['inspect_events'](r['events.json'],20)
        req(all(not s or len(s)==1 for s in p),'single provider')
        seq=''.join('.' if not s else 'M' if MASK in s else 'S' for s in p)
        ordinary=a['kind'] in ('slider','toggle','segment','dropdown','none')
        expected='.'*20 if ordinary else '.'+'S'*19 if a['step']==0 else '.'+'S'*5+'M'*14
        if name=='prominent-light-linear-trace':expected='.SSSSSMSSSSMMMMMMMMM'
        req(seq==expected,'observed sequence '+name)
        equal=sum(x==y for x,y in zip(a['hashes'],z['hashes']))
        matches+=equal;joins+=len(j)
        # Distinguish scalar feedback from observed layer topology or geometry.
        def geom(g):return [(l['path'],l['class'],l['bounds'],l['position']) for l in g]
        req(geom(r['before.json'])==geom(r['after.json'])==geom(b['before.json'])==geom(b['after.json']),'geometry stable '+name)
        cases[name]=dict(sequence=seq,auxiliaryJoins=len(j),pairedFrames=equal,pairedBeforeEqual=r['before.json']==b['before.json'],traceGraphStable=r['before.json']==r['after.json'],baselineGraphStable=b['before.json']==b['after.json'])
    req(len(cases)==20 and joins==136 and matches==241,'retained coverage')
    req(all(cases[k]['sequence']=='.SSSSS'+'M'*14 for k in cases if '-settled-' in k),'long-settled promotion')
    req(sum(c['pairedFrames'] for k,c in cases.items() if '-settled-' in k)==62,'settled divergence')
    paths=[*sorted(E.glob('*.swift')),*sorted(E.glob('*.plist')),E/'observations.json.gz',ROOT/'native/compositor-lineage-v1/Trace.m',ROOT/'native/compositor-lineage-v1/Trace.h',ROOT/'native/control-offscreen-clock-provider-v1/verify.py',Path(__file__).resolve()]
    receipt=dict(runs=len(rows),traces=len(cases),frameRecords=800,pairedFrames=400,exactPairFrames=matches,auxiliaryJoins=joins,cases=cases,sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in paths})
    p=E/'receipt.json'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,indent=2,sort_keys=True)+'\n')
    else:req(json.loads(p.read_text())==receipt,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('cases','sourceHashes')})
if __name__=='__main__':main()
