"""Replay hidden, fixed-graph provider promotion, not active display equivalence."""
import gzip, hashlib, json, runpy, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
E = ROOT / 'evidence/qualification/control-provider-schedule-v2'
old = runpy.run_path(str(ROOT/'native/control-offscreen-clock-provider-v1/verify.py'))
SDF, MASK = old['SDF'], old['MASK']
req, sha = old['req'], old['sha']

def prediction(draws, clock):
    # First actual glass draw, not renderer construction or a sentinel frame.
    # This is an observed finite candidate; near-threshold rounding is not
    # a recovered private timer representation.
    if not draws:
        return None
    eligible = next((i for i, f in enumerate(draws) if clock[f]-clock[draws[0]] >= .334), None)
    if eligible is None:
        return None
    promotion = eligible + (2 if eligible == 1 else 3)
    return draws[promotion] if promotion < len(draws) else None

def inspect(r):
    a = r['result.json']; n = len(a['hashes'])
    req(n == 24 and len(a['requested']) == n and len(a['elapsed']) == n, 'frame lengths')
    req(not any(a[k] for k in ('active','key','visible')) and r['before.json']==r['after.json'], 'owned hidden constant graph')
    req(a['hashes'][0]==sha(bytes.fromhex('5535')*(240*112*4)), 'sentinel')
    if 'actual' in a:
        req(len(a['actual'])==n and all(abs((v-a['actual'][0])-(r-a['requested'][0]))<2e-9 for v,r in zip(a['actual'],a['requested'])), 'supplied clock')
    if 'next' in a:
        req(a['next']==['inf']*n, 'no autonomous deadline')
        req(len(a['updateBounds'])==n and a['updateBounds'][1]==[0,0,240,112] and all(b[2:]==[0,0] for i,b in enumerate(a['updateBounds']) if i!=1), 'natural invalidation')
    if 'events.json' not in r:
        return None
    ev=r['events.json']; programs,joins=old['inspect_events'](ev,n)
    glass=a['kind'] in ('regular','clear','prominent','glass-toggle','glass-segment')
    draws=[i for i,p in enumerate(programs) if p]
    if glass:
        expected=[i for i in range(1,n) if i==1 or a.get('force',[True]*n)[i]]
        req(draws==expected,'actual draw schedule')
    else:
        req(not draws,'ordinary control and no-control negative')
    clock=a.get('actual',a['requested'])
    first=next((i for i in draws if MASK in programs[i]),None)
    req(first==prediction(draws,clock),'promotion candidate residual')
    req(all(programs[i]==({MASK} if first is not None and i>=first else {SDF}) for i in draws),'program identity')
    if glass:
        req(len(set(a['hashes'][1:first]))==1,'initial stable output')
        if first is not None:
            req(len(set(a['hashes'][first:]))==1 and a['hashes'][1]!=a['hashes'][first],'alternate stable output')
            req(len({j['resource'] for j in joins})==1 and len({j['writer'] for j in joins})==1 and min(j['frame'] for j in joins)==first,'one auxiliary resource reused')
            frame=-1;writerframes={}
            for x in ev:
                if x['event']=='frame':frame=x['index']
                writerframes[x['seq']]=frame
            req(writerframes[joins[0]['writer']]==first,'auxiliary production at promotion')
    else:
        req(len(set(a['hashes'][1:]))==1,'ordinary stable output')
    # Backdrop texture slot 3 remains the same across the shader switch.
    enc={};mips=set()
    for x in ev:
        i=x.get('enc')
        if x['event']=='render':enc[i]={'fragment':'','tex':{}}
        elif x['event']=='pipeline' and i in enc:enc[i]['fragment']=(x.get('program') or {}).get('fragment','')
        elif x['event']=='texture' and i in enc:enc[i]['tex'][(x['stage'],x['index'])]=x['texture']['id']
        elif x['event'] in ('draw','indexed') and i in enc and enc[i]['fragment'] in (SDF,MASK):
            mips.add(enc[i]['tex'].get(('fragment',3)))
    if glass:req(len(mips)==1 and None not in mips,'backdrop resource identity')
    return dict(firstMask=first,draws=len(draws),auxiliaryJoins=len(joins))

def main():
    rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()))
    req(len(rows)==203,'case coverage')
    results={};paired=0
    for case,r in rows.items():
        result=inspect(r)
        if result is not None:results[case]=result
        if case.endswith('-baseline'):
            t=rows[case[:-9]+'-trace']
            req(r['before.json']==t['before.json'] and r['result.json']['hashes']==t['result.json']['hashes'],'paired output drift '+case)
            for key in ('kind','scheme','level','strategy','requested','force','originShift'):
                req(r['result.json'].get(key)==t['result.json'].get(key),'paired operand '+case+'/'+key)
            paired+=1
    req(len(results)==130 and paired==73,'trace/pair counts')
    holdout=[v for k,v in results.items() if k.startswith('holdout/')]
    req(len(holdout)==40 and sum(v['firstMask'] is not None for v in holdout)==30,'held-out schedule coverage')
    # Counterfactual clocks and sparse draws discriminate the necessary inputs.
    req(prediction(list(range(1,24)),[0]*24) is None,'frozen')
    req(prediction([1,12,13,14,15],[0]*12+[.34]*12)==14,'sparse')
    req(prediction([1,2,3,4,5],[0]+[.34]*23) is None,'warmup is not anchor')
    paths=[*sorted(E.glob('*.swift')),E/'observations.json.gz',ROOT/'native/compositor-lineage-v1/Trace.m',ROOT/'native/compositor-lineage-v1/Trace.h',ROOT/'native/control-offscreen-clock-provider-v1/verify.py',Path(__file__).resolve()]
    receipt=dict(cases=len(rows),traces=len(results),frameRecords=24*len(rows),pairedCases=paired,pairedFrames=24*paired,heldoutCases=len(holdout),promotions=sum(v['firstMask'] is not None for v in results.values()),auxiliaryJoins=sum(v['auxiliaryJoins'] for v in results.values()),results=results,sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in paths})
    p=E/'receipt.json'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,indent=2,sort_keys=True)+'\n')
    else:req(json.loads(p.read_text())==receipt,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('results','sourceHashes')})
if __name__=='__main__':main()
