"""Replay owned generic SwiftUI spring calls with independent typed arithmetic.
This is not the private DesignLibrary producer, allocator or finish delegate.
"""
import argparse,collections,gzip,hashlib,json,math,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'evidence/qualification/native-mixed-spring-v1'
D=lambda s:struct.unpack('>d',bytes.fromhex(s))[0]
W=lambda x:struct.pack('>d',x).hex()
F=lambda x:struct.unpack('>f',struct.pack('>f',x))[0]
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def read(v):
    s,p,k,t=v
    return D(s),tuple(map(D,p)),tuple(map(D,k)),tuple(None if x is None else tuple(map(D,x)) for x in t)
def write(v):
    s,p,k,t=v
    return [W(s),list(map(W,p)),list(map(W,k)),[None if x is None else list(map(W,x)) for x in t]]
def zero():return (0.,(0.,0.),(0.,0.),(None,None))
def combine(l,r,sub=False):
    s,p,k,t=l;u,q,j,z=r
    op=lambda a,b:a-b if sub else a+b
    colors=[]
    for a,b in zip(t,z):
        if b is None:colors.append(a);continue
        a=a or (0.,)*5
        colors.append(tuple(F(op(x,y)) for x,y in zip(a[:4],b[:4]))+(a[4] if a[4]>b[4] else b[4],))
    return F(op(s,u)),tuple(op(x,y) for x,y in zip(p,q)),tuple(op(x,y) or 0. for x,y in zip(k,j)),tuple(colors)
def scale(v,h):
    s,p,k,t=v
    return F(s*F(h)),tuple(x*h for x in p),tuple(x*h or 0. for x in k),tuple(None if x is None else tuple(F(a*F(h)) for a in x[:4])+(x[4],) for x in t)
def norm(v):
    s,p,k,t=v
    n=F(s*s)
    for x in k:
        if x:n+=x*x
    n+=p[0]*p[0]+p[1]*p[1]
    extra=0.
    for x in t:
        if x is not None:
            a=[F(y*y) for y in x[:4]]
            extra+=((a[2]+a[3])+a[1])+a[0]
    return n+extra
def state():return zero(),zero(),zero(),0.,0.,0.,False
def advance(s,x,params,elapsed):
    p,v,a,t,start,bd,logical=s
    r,d,b=params
    eff=r
    if b>0 and bd!=0:
        u=max(0.,min(1.,(elapsed-start)/b))
        eff=r+bd*(1-u*u*(3-(u+u)))
    omega=2*math.pi/eff if eff>0 else math.inf
    k=min(omega*omega,44999.99999999999);c=-d*(2*math.sqrt(k))
    if elapsed-t>1:t=elapsed-1/60
    ops=[]
    def add(l,r,sub=False):
        z=combine(l,r,sub);ops.append({'op':'sub' if sub else 'add','a':write(l),'b':write(r),'out':write(z)});return z
    def mul(l,f):
        z=scale(l,f);ops.append({'op':'scale','a':write(l),'factor':W(f),'out':write(z)});return z
    def mag(l):
        z=norm(l);ops.append({'op':'norm','a':write(l),'out':W(z)});return z
    while t<elapsed:
        mid=add(mul(a,1/600),v)
        p=add(p,mul(mid,1/300))
        damping=mul(mid,c)
        force=mul(add(x,p,True),k)
        a=add(damping,force)
        v=add(mul(a,1/600),mid)
        t+=1/300
    residual=add(x,p,True);vn=mag(v);an=mag(a);done=False
    if max(vn,an)<=.0036:
        tn=mag(mul(x,.01))
        done=tn<=0 or mag(residual)<=tn
    return (p,v,a,t,start,bd,logical or elapsed-start>=eff),done,ops
def merge(s,x,old,new,t):
    sampled,done,ops=advance(s,x,old,t)
    return (x if done else sampled[0],s[1],s[2],t,t,old[0]-new[0],sampled[-1]),ops
def vec_text(x):
    s,p,k,t=x
    return ','.join([W(s),*map(W,p),*map(W,k),*[w for v in t for w in (map(W,v) if v is not None else ['-']*5)]])
def checks(runs,mode):
    c=collections.Counter();lines=[];fail=[]
    for ci,run in enumerate(runs):
        if run['kind']=='done':assert run['cases']==ci;continue
        c['contexts']+=1;s=state();lines.append('Z')
        for i,stage in enumerate(run['stages']):
            params=tuple(D(stage[k]) for k in ('response','damping','blend'))
            x=read(stage['target'])
            if i:
                assert stage['merged']
                t=D(stage['rows'][0]['t']);s,ops=merge(s,oldx,oldparams,params,t)
                if stage['mergeOps']:
                    if ops!=stage['mergeOps']:fail.append(('merge-ops',ci,i,len(ops),len(stage['mergeOps']),next(((j,a['op'],b['op']) for j,(a,b) in enumerate(zip(ops,stage['mergeOps'])) if a!=b),None)))
                    c['mergeWitnessOps']+=len(ops)
                lines.append('R '+' '.join([*map(W,params),W(t)]));c['merges']+=1
            for j,row in enumerate(stage['rows']):
                t=D(row['t']);s,done,ops=advance(s,x,params,t)
                target=None if done else write(s[0])
                if target!=row['position'] or write(s[1])!=row['velocity'] or s[-1]!=row['complete']:
                    fail.append(('sample',ci,i,j,W(t),done,row['position'] is None,s[-1],row['complete'],target==row['position'],write(s[1])==row['velocity']))
                if row['ops']:
                    if ops!=row['ops']:
                        fail.append(('ops',ci,i,j,len(ops),len(row['ops']),next(((j,a['op'],b['op'],a==b) for j,(a,b) in enumerate(zip(ops,row['ops'])) if a!=b),None)))
                    c['witnessOps']+=len(ops)
                    for o in ops:c['op:'+o['op']]+=1
                c['samples']+=1;c['terminal']+=done;c['logical']+=s[-1]
                lines.append('A '+' '.join([*map(W,params),vec_text(x),W(t),str(int(done)),str(int(s[-1])),'-' if done else vec_text(s[0]),vec_text(s[1])]))
            oldx=x;oldparams=params
    print(mode,dict(c),'fail',len(fail),fail[:20])
    assert not fail
    return dict(c),lines
def main():
    p=argparse.ArgumentParser();p.add_argument('--capture',type=Path);a=p.parse_args()
    receipt={'target':'25F80 / Apple M2','scope':'Owned public custom mixed vector arithmetic callbacks to native generic solver; no private material producer or hash allocator, no early-finish context assertion.','sources':{'MixedSpring.swift':sha(P/'MixedSpring.swift')},'retained':{},'batches':{}}
    for n in ['native-spring-state','native-spring-batch','native-vector-merge','native-cross-merge','native-material-vector-v2']:
        path=f'evidence/qualification/{n}/receipt.json';receipt['retained'][path]=sha(ROOT/path)
    all_rows=[];summary={}
    if not a.capture:receipt=json.loads((P/'receipt.json').read_text())
    for n,h in receipt['retained'].items():assert sha(ROOT/n)==h
    for n,h in receipt['sources'].items():assert sha(P/n)==h
    for mode in ['discovery','held']:
        if a.capture:
            raw=(a.capture/(mode+'.jsonl')).read_bytes()
            f=P/(mode+'.jsonl.gz');f.write_bytes(gzip.compress(raw,mtime=0))
            receipt['batches'][mode]={'path':f.name,'sha256':sha(f),'rawSHA256':hashlib.sha256(raw).hexdigest()}
        else:
            b=receipt['batches'][mode];f=P/b['path'];assert sha(f)==b['sha256']
            raw=gzip.decompress(f.read_bytes());assert hashlib.sha256(raw).hexdigest()==b['rawSHA256']
        runs=list(map(json.loads,raw.splitlines()))
        assert len(runs)==76 and runs[-1]['kind']=='done'
        summary[mode],rows=checks(runs,mode);all_rows+=rows
    text='\n'.join(all_rows)+'\n'
    if a.capture:
        (P/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
        (P/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
        (P/'replay.tsv').write_text(text)
    else:
        assert json.loads((P/'summary.json').read_text())==summary
        assert (P/'replay.tsv').read_text()==text
if __name__=='__main__':main()
