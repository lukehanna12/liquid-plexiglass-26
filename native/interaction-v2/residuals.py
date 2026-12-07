"""Re-examine retained discrepancies without fitting or altering admitted laws.

Candidates are fixed arithmetic rearrangements of previously identified
constants, not regressions on target outputs. Keep all failed candidates and
distinguish discovery from held-out counts.
"""
import argparse, collections, gzip, hashlib, importlib.util, json, struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-owned-active-v2'
V=ROOT/'evidence/qualification/native-interactive-vector-v1'
S=ROOT/'evidence/qualification/native-interactive-style-v1'
I=ROOT/'evidence/qualification/native-interactive-v1'
def load(name,path):
    spec=importlib.util.spec_from_file_location(name,path)
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
p=load('previous',ROOT/'native/interactive-v1/verify-style-face.py')
F=p.F;W=p.W
def idle(path,held):
    rows=[json.loads(x) for x in gzip.decompress(path.read_bytes()).splitlines()]
    if rows[0]['kind']=='activeSetup':rows=rows[1:]
    seen=False;c=collections.Counter();res=[]
    for i,r in enumerate(rows):
        q=r['snapshot'];press=any(x['class']=='CALayer' for x in q['matrices']);seen|=press
        if press:continue
        bias,alpha=(lambda m:(m[4],m[18]))(struct.unpack('<20f',bytes.fromhex(next(x for x in q['matrices'] if x['class'].endswith('CGDrawingLayer'))['model'])))
        original=F(F(.3)+F(F(F(.28)-F(.3))*F(F(bias+1)*.5)))
        dark=q['gray']<7/32
        # Existing scheme endpoints, current resolved pressed law, and
        # translated endpoint difference. No newly fitted constant.
        candidate=F(F(.28 if dark else .3)+(1-.025*(bias+1))-F(.95 if dark else 1)) if seen else original
        c['rows']+=1;c['original']+=W(original)!=W(alpha);c['translated']+=W(candidate)!=W(alpha)
        if W(candidate)!=W(alpha):
            res.append({'sample':i,'gray':q['gray'],'bias':W(bias),'actual':W(alpha),'candidate':W(candidate)})
    return {'counts':dict(c),'residuals':res}
def trace(path,name):
    j=json.loads(gzip.decompress((path/(name+'.json.gz')).read_bytes()))
    assert j['complete'] and not j['errors']
    target=None;base=1.;pending=None
    for r in j['rows']:
        if r['site']=='observer':
            if target is not None:base=target
            target=struct.unpack('<f',int(r['word'],16).to_bytes(4,'little'))[0];seq=p.v.mix.state()
        elif r['site']=='spring':
            a,b,z=map(p.v.m.snapshot,(r['residuals'][0][k] for k in ('lhs','rhs','out')))
            assert p.v.m.serialize(p.v.m.combine(a,b,True))==p.v.m.serialize(z)
            keys=list(a[2]);mixed=bool(keys)
            x=p.v.mk(a,keys);seq,done,_=p.v.mix.advance(seq,x,(.5,1.,0.),p.v.m.D(r['time']))
            assert p.v.position(seq[0],keys)==p.v.vec(b,keys)
            qwide=target if done else base+seq[0][0]
            q=F(qwide)
            w=float(target<7/32) if done else float(base<7/32)+(seq[0][2][keys.index(p.DARK)] if mixed else 0.)
            pending=(q,qwide,w,mixed,r['stage'],p.v.mix.W(p.v.m.D(r['time'])))
        elif r['site']=='descriptor' and pending is not None:
            q,qwide,w,mixed,stage,t=pending;pending=None
            a=struct.unpack('<8f',bytes.fromhex(r['word'])[:32])
            yield q,qwide,w,mixed,stage,t,(a[1],a[2],a[7])
def face(q,light,variant):
    if variant=='reviewed':return p.v.face.face(q,light,True)
    def cl(x,a,b):return F(max(a,min(b,x)))
    black=cl(q-(.2 if light else .1),.1,.8)
    white=cl(q+(.4 if light else .5),.5,.97 if light else .9)
    if variant=='float-alpha':
        alpha=cl(F(F(.75)-F(.5*q)) if light else F(F(.25)+F(F(q*5)/14)),.25,.6 if light else .5)
    else:alpha=cl(.75-.5*q if light else .25+q*5/14,.25,.6 if light else .5)
    return [black,white,alpha]
def blend(a,b,w,mode):
    if mode=='wide-sum':return F(a*(1-w)+b*w)
    if mode=='wide-products':return F(F(a*(1-w))+F(b*w))
    if mode=='difference':return F(a+(b-a)*w)
    return p.blend(a,b,w)
def describe(path,name):
    counts=collections.Counter();res=[];candidates=('reviewed','wide-sum','wide-products','difference','wide-luminance','double-constants','float-alpha')
    for q,qwide,w,mixed,stage,t,actual in trace(path,name):
        counts['rows']+=1
        for candidate in candidates:
            variant=candidate if candidate in ('double-constants','float-alpha') else 'reviewed'
            z=qwide if candidate=='wide-luminance' else q
            l=face(z,True,variant);d=face(z,False,variant)
            for i,field in enumerate(('black','white','alpha')):
                predicted=blend(l[i],d[i],w,candidate)
                if W(predicted)!=W(actual[i]):
                    counts[candidate+':'+field]+=1
                    if candidate=='reviewed':res.append({'stage':stage,'time':t,'mixed':mixed,'field':field,'actual':W(actual[i]),'predicted':W(predicted),'absolute':abs(predicted-actual[i])})
    return {'counts':dict(counts),'reviewedResiduals':res}
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def main(write):
    old={n:idle(I/(n+'.jsonl.gz'),False) for n in ('vary-a','vary-b','vary-control-a','vary-control-b')}
    new={n:idle(E/(n+'.jsonl.gz'),True) for n in ('interactive-inactive-vary-1','interactive-inactive-vary-2','interactive-inactive-vary-control-1','interactive-inactive-vary-control-2')}
    faces={n:describe(path,n) for path,n in ((V,'trace'),(V,'trace-control'),(S,'held-event'),(S,'held-control'))}
    def totals(r):
        c=collections.Counter()
        for v in r.values():c.update(v['counts'])
        return dict(c)
    receipt={'schema':1,'scope':'Candidate diagnostics only; no runtime admission. Exact word comparisons; all prior evidence preserved.',
        'retained':{str(x.relative_to(ROOT)):sha(x) for x in [I/'receipt.json',S/'receipt.json',V/'receipt.json',ROOT/'native/interactive-v1/verify-style-face.py']},
        'idleDiscovery':old,'idleHeldOut':new,'idleTotals':{'discovery':totals(old),'heldOut':totals(new)},
        'faces':faces,'faceTotals':{'discovery':totals({k:v for k,v in faces.items() if k.startswith('trace')}),'heldOut':totals({k:v for k,v in faces.items() if k.startswith('held')})}}
    assert receipt['idleTotals']['discovery']['original']==34
    assert sum(len(x['reviewedResiduals']) for x in faces.values())==48
    f=E/'residual-review.json'
    if write:f.write_text(json.dumps(receipt,indent=2)+'\n')
    else:assert json.loads(f.read_text())==receipt
    print(json.dumps({'idle':receipt['idleTotals'],'face':receipt['faceTotals']}))
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--write',action='store_true');main(a.parse_args().write)
