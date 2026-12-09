"""Verify clock interventions and counterexamples, not an exact private cache threshold."""
import gzip,hashlib,json,copy,math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-offscreen-clock-provider-v1'
SDF='glass_background_sdf_no_bleed_lph';MASK='glass_background_no_bleed_lph'
def req(v,m):
    if not v:raise ValueError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def inspect_events(ev,n):
    req([x['seq'] for x in ev]==list(range(len(ev))) and len({x['thread'] for x in ev})==1,'event order')
    target=ev[0]['texture']['id'];enc={};writers={};frame=-1;frames=[];commands=set();commits=set();complete=set();programs=[set() for _ in range(n)];joins=[]
    for x in ev:
        e=x['event'];i=x.get('enc');seq=x['seq']
        if e=='frame':frame=x['index'];frames.append(frame)
        elif e=='command':commands.add(x['cb'])
        elif e=='commit':commits.add(x['cb'])
        elif e=='status' and x['status']==4:complete.add(x['cb'])
        elif e=='render':enc[i]=dict(dest=next((a['texture']['id'] for a in x['attachments'] if a['slot']==0),None),fragment='',tex={},draws=[])
        elif e=='compute' or e=='blit':enc[i]=dict(dest=None,fragment='',tex={},draws=[])
        elif e=='pipeline':enc[i]['fragment']=(x.get('program') or {}).get('fragment','')
        elif e=='texture':enc[i]['tex'][(x['stage'],x['index'])]=x['texture']['id']
        elif e in ('draw','indexed'):
            s=enc[i];f=s['fragment'];s['draws'].append(f)
            if f in (SDF,MASK):
                req(s['dest']==target,'glass target')
                programs[frame].add(f)
                if f==MASK:
                    aux=s['tex'].get(('fragment',4));w=writers.get(aux)
                    req(w is not None and w['seq']<seq,'unjoined alternate provider')
                    req({'TimgA2Xhfcu_Iscd','TimgA2Xhfcu_Irsd'}<=set(w['draws']),'alternate provider programs')
                    joins.append(dict(frame=frame,seq=seq,resource=aux,writer=w['seq']))
        elif e=='end':
            s=enc[i]
            if s['dest'] is not None:writers[s['dest']]=dict(seq=seq,draws=s['draws'][:])
    req(frames==list(range(n)) and commands==commits==complete,'commands/frame count')
    return programs,joins
def inspect(r):
    k=r['kind'];name=r['case']
    if k=='intervention':
        a=r['phases'];req(len(a)==5 and [x['phase'] for x in a]==['initial','background','intervention','hold','restore'],name+' phase coverage')
        req(all(x['graph']==a[0]['graph'] and not any(x[t] for t in ('visible','key','active')) for x in a),name+' graph/window')
        arm=name.rsplit('-',1)[0]
        req([x['level'] for x in a]==[.125,.875,.5 if arm=='repeat-backdrop' else .875,.5 if arm=='repeat-backdrop' else .875,.125],name+' source')
        req(all(x['value']==(.83 if arm=='unrelated' and i in (2,3) else .37) for i,x in enumerate(a)),name+' value intervention')
        p,j=inspect_events(r['events'],15)
        req(all(len(s)==1 for s in p) and all(s=={MASK} for s in p[6:]),name+' promotion')
        req(a[0]['hashes'][-1]!=a[-1]['hashes'][-1],name+' restoration counterexample')
        req(all(len(set(x['hashes']))==1 for x in a),name+' phase stable')
        # Check actual stored target and auxiliary attachment bytes.
        frame=-1;final={};aux=[]
        for x in r['events']:
            if x['event']=='frame':frame=x['index']
            elif x['event']=='snapshot':
                data=bytes.fromhex(r['words'][x['file']]);req(len(data)==x['width']*x['height']*8,'readback length')
                if x['texture']['label']=='owned-hidden-control':final[frame]=sha(data)
                elif x['texture']['label']=='com.apple.coreanimation.surface' and x['kind']=='attachment':aux.append(sha(data))
        req(len(final)==15 and all(h==a[f//3]['hashes'][f%3] for f,h in final.items()),name+' target words')
        req(len(aux)==1,name+' auxiliary writer count')
        return dict(case=name,kind=k,frames=15,firstMask=next(i for i,s in enumerate(p) if MASK in s),auxiliaryJoins=len(j),initial=a[0]['hashes'][-1],restored=a[-1]['hashes'][-1],auxHash=aux[0])
    a=r['result.json'];n=len(a['hashes'])
    req(n==(40 if k=='sweep' else 24) and len(a['elapsed'])==n and 0<=a['elapsed'][0]<0.01 and all(x<y for x,y in zip(a['elapsed'],a['elapsed'][1:])),name+' timings')
    req(not any(a[t] for t in ('visible','key','active')) and r['before.json']==r['after.json'],name+' graph/window')
    req(a['kind']=='regular' and a['level']==.125,name+' route')
    p,j=inspect_events(r['events.json'],n)
    req(p[0]==set() and a['hashes'][0]==sha(bytes.fromhex('5535')*(240*112*4)),name+' warmup')
    first=next((i for i,s in enumerate(p) if MASK in s),None)
    req(all(s=={SDF} for s in p[1:first]) and (first is None or all(s=={MASK} for s in p[first:])),name+' monotonic promotion')
    if first is None:req(all(s=={SDF} for s in p[1:]),name+' frozen program')
    req(len(set(a['hashes'][1:first]))==1 and (first is None or len(set(a['hashes'][first:]))==1),name+' stable within program')
    if first is not None:req(a['hashes'][1]!=a['hashes'][first],name+' program output')
    clock=None
    if k=='sweep':
        s=a['step'];st=a['strategy']
        req(st in ('linear','jump','plateau'),name+' clock strategy')
        requested=[(0 if i<12 else s) if st=='jump' else min(i*s,.6) if st=='plateau' else i*s for i in range(n)]
        req(a['requested']==requested,name+' requested clock schedule')
        if first is not None:clock=requested[first]
    elif k=='clock' and first is not None:clock=first*a['step']
    return dict(case=name,kind=k,frames=n,firstMask=first,clockAtMask=clock,wallAtMaskOrLast=a['elapsed'][first if first is not None else -1],auxiliaryJoins=len(j),initial=a['hashes'][1],final=a['hashes'][-1])
def main():
    rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()))
    req(len(rows)==25 and len({r['case'] for r in rows})==25,'coverage')
    out=[inspect(r) for r in rows];o={r['case']:r for r in out}
    req(len({r['initial'] for r in out})==1,'initial output class')
    req(len({r['restored'] for r in out if r['kind']=='intervention'})==1 and len({r['auxHash'] for r in out if r['kind']=='intervention'})==1,'stable auxiliary')
    req(all(o['sweep-'+d+'-0-linear']['firstMask'] is None for d in ('0.005','0.04')),'frozen clock')
    req(o['sweep-0.04-0-linear']['wallAtMaskOrLast']>3,'long wall control')
    req([o['sweep-0.005-'+s+'-linear']['firstMask'] for s in ('0.0166666666666667','0.05','0.1','0.2','0.5')]==[25,11,8,6,4],'clock sweep')
    req(o['sweep-0.005-1-jump']['firstMask']==15 and o['sweep-0.005-0.2-plateau']['firstMask']==6,'nonlinear clock')
    req(len({r['final'] for r in out if r['kind']!='intervention' and r['firstMask'] is not None})==1,'alternate output class')
    bad=copy.deepcopy(next(r for r in rows if r['case']=='sweep-0.005-1-jump'));bad['result.json']['requested'][12]=0.0
    try:inspect(bad)
    except ValueError:pass
    else:raise ValueError('corrupted clock schedule accepted')
    receipt=dict(cases=len(out),frames=sum(r['frames'] for r in out),auxiliaryJoins=sum(r['auxiliaryJoins'] for r in out),details=out,sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in [*sorted(E.glob('*.swift')),E/'observations.json.gz',ROOT/'native/compositor-lineage-v1/Trace.m',ROOT/'native/compositor-lineage-v1/Trace.h']})
    import sys
    p=E/'receipt.json'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    else:req(json.loads(p.read_text())==receipt,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('details','sourceHashes')})
if __name__=='__main__':main()
