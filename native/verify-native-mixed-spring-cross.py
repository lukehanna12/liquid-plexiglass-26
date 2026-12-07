"""Independent previous evaluator and mixed spring continuation on owned contexts."""
import argparse,collections,gzip,hashlib,importlib.util,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];P=ROOT/'evidence/qualification/native-mixed-spring-v1'
def load(n):
    spec=importlib.util.spec_from_file_location(n,ROOT/('native/verify-native-'+n+'.py'))
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
m=load('mixed-spring');c=load('cubic-timing');a=load('circular-analytic')
sha=lambda b:hashlib.sha256(b).hexdigest()
def prior(q):
    t=m.D(q['time']);name=q['family'];x=m.read(q['oldTarget'])
    if name=='interpolatingSpring':
        w,z,b,end=a.parameters(1.,150.,15.,.2)
        f=1. if t>=end else a.factor(w,z,b,.2,t)
        # The tested times avoid the excluded analytic settling boundary.
        expected_nil=t>=end
        logical=(not expected_nil and t>=2*a.math.pi/a.math.sqrt(150.))
    else:
        tt=t-.05 if name=='delayedLinear' else t*2 if name=='speedLinear' else t
        controls=[.42,0,.58,1] if name=='easeInOut' else [.1,.7,.8,.2] if name=='timingCurve' else [0,0,1,1]
        expected_nil=tt>.5
        f=1. if expected_nil else c.curve(controls,tt/.5)[0]
        logical=False
    assert q['oldNil']==expected_nil
    # Previous samples of analytic animations are sticky after earlier calls.
    # In these schedules any earlier logical completion implies this one.
    assert q['oldComplete']==logical and q['complete']==logical
    p=x if expected_nil else m.scale(x,f)
    assert m.write(p)==q['sample']
    return p,logical
def check(runs):
    counts=collections.Counter();lines=[]
    for q in runs[:-1]:
        p,logical=prior(q);t=m.D(q['time']);x=m.read(q['target']);s=p,m.zero(),m.zero(),t,t,0.,logical
        assert q['merged']
        counts['contexts']+=1;counts['family:'+q['family']]+=1;counts['terminalOld']+=q['oldNil'];counts['logicalOld']+=logical
        lines.append('I '+' '.join([m.vec_text(p),q['time'],str(int(logical))]))
        for row in q['rows']:
            params=(m.D(q['response']),.8,.1)
            s,done,_=m.advance(s,x,params,m.D(row['t']))
            assert row['position']==(None if done else m.write(s[0]))
            assert row['velocity']==m.write(s[1]) and row['complete']==s[-1]
            counts['samples']+=1;counts['terminal']+=done
            lines.append('A '+' '.join([*map(m.W,params),m.vec_text(x),row['t'],str(int(done)),str(int(s[-1])),'-' if done else m.vec_text(s[0]),m.vec_text(s[1])]))
    assert runs[-1]=={'kind':'done','cases':180}
    assert counts['contexts']==180
    return dict(counts),lines
def main():
    p=argparse.ArgumentParser();p.add_argument('--capture',type=Path);args=p.parse_args()
    r=json.loads((P/'receipt.json').read_text());summary={};lines=[]
    if args.capture:
        r['cross']={};r['sources']['CrossMixed.swift']=sha((P/'CrossMixed.swift').read_bytes())
        for name in ('native-cubic-timing','native-circular-analytic'):
            path='evidence/qualification/'+name+'/receipt.json';r['retained'][path]=sha((ROOT/path).read_bytes())
    for mode in ('discovery','held'):
        if args.capture:
            data=(args.capture/('cross-'+mode+'.jsonl')).read_bytes()
            f=P/('cross-'+mode+'.jsonl.gz');f.write_bytes(gzip.compress(data,mtime=0))
            r['cross'][mode]={'path':f.name,'sha256':sha(f.read_bytes()),'rawSHA256':sha(data)}
        b=r['cross'][mode];raw=(P/b['path']).read_bytes();assert sha(raw)==b['sha256']
        data=gzip.decompress(raw);assert sha(data)==b['rawSHA256']
        summary[mode],rows=check(list(map(json.loads,data.splitlines())));lines+=rows
    replay='\n'.join(lines)+'\n'
    if args.capture:
        (P/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        (P/'cross-summary.json').write_text(json.dumps(summary,indent=2)+'\n')
        (P/'cross-replay.tsv').write_text(replay)
    else:
        assert summary==json.loads((P/'cross-summary.json').read_text())
        assert replay==(P/'cross-replay.tsv').read_text()
    print(json.dumps(summary,sort_keys=True))
if __name__=='__main__':main()
