"""Independent declared-geometry and direct owned event replay; no physical input claim."""
import argparse, collections, gzip, hashlib, json, math, struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-owned-active-v2'
F=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def read(path):return [json.loads(x) for x in gzip.decompress(path.read_bytes()).splitlines()]
def inv(p,x,y,deg):
    t=math.radians(deg);c,s=math.cos(t),math.sin(t);u,v=p[0]-x,p[1]-y
    return c*u+s*v,-s*u+c*v
def inside(p,w,h):return 0<=p[0]<w and 0<p[1]<=h
def geometry(p,held,mode):
    o=5.25 if held else 0
    if mode=='direct':
        specs=[('b',85+o,65,110,90,0,0),('a',24+o,30,110,80,0,0)]
    elif mode=='rotated':
        specs=[('b',80+o,65,100,60,0,25 if held else -20),('a',30+o,35,100,70,-35 if held else 30,-35 if held else 30)]
    else:
        assert mode=='glass'
        specs=[('glass-content',80+o,65,100,60,0,0),('a',30+o,35,100,70,0,0)]
    for name,x,y,w,h,hit,local in specs:
        if inside(inv(p,x,y,hit),w,h):return name,inv(p,x,y,local)
    assert inside(p,300,200)
    return 'root',p
def active_state(s,focused=None):
    assert all(s[k] for k in ('active','frontmost','key','main','visible','occlusionVisible'))
    assert s['scale']==2
    # Overlapping external layer is preserved, not treated as unobstructed.
    assert s['coverage']['available']
    if focused is not None:assert s['hostFocused']==focused
def matrix(bias,alpha):
    return (1,0,0,0,bias,0,1,0,0,bias,0,0,1,0,bias,0,0,0,F(alpha),0)
def main(write):
    counts=collections.Counter();hits=[];events=[];appearance=[];maxerr=0.;residuals=[]
    # The earlier probe's state-transition assignment is retained; held-out
    # levels are distinct from the discovery controls.
    import importlib.util
    spec=importlib.util.spec_from_file_location('prior',ROOT/'native/interactive-v1/verify.py')
    prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
    def prior_steps(held,vary):
        a=prior.steps(held,vary)
        if held and vary:
            for i,g in ((4,.1875),(6,.8125),(11,.3125)):
                row=list(a[i]);row[6]=g;a[i]=tuple(row)
        return a
    frames=[]
    kinds={5:'move',1:'down',2:'up',6:'drag',3:'rightDown',4:'rightUp',7:'rightDrag'}
    for path in sorted(E.glob('event-*.gz')):
        suite=path.name.removesuffix('.jsonl.gz');r=read(path);s=r[0];held=s['held']
        assert s['target']=='Apple M2'
        if r[-1]['kind']=='rejected':
            counts['eventRejected']+=1;continue
        counts['eventRuns']+=1
        if s['activeRequested']:active_state(s['state'])
        else:assert not s['state']['active'] and not s['state']['key']
        capture=None;last=None;button=None;last_stamp=-1;next_id=1000
        for a in r[1:]:
            if a['kind']=='hitScene':continue
            p=a['point']
            if a['kind']=='hit':
                target,local=geometry(p,held,a['mode'])
                assert target==a['target'],(suite,a,target,local)
                err=max(abs(x-y) for x,y in zip(local,a['local']));maxerr=max(err,maxerr)
                assert err<=2e-12,(suite,a,local,err)
                hits.append([suite,a['mode'],*p,target,*a['local']]);counts['hitQueries']+=1
                continue
            assert a['kind']=='event'
            assert a['id']==next_id;next_id+=1
            assert a['timestamp']>last_stamp;last_stamp=a['timestamp']
            h,_=geometry(p,held,'direct');assert h==a['geometricHit']
            k=kinds[a['type']];first=a['before']['firstResponder'];n=a['clickCount']
            if k=='move':assert capture is None;target=first if first in ('root','a','b') else None
            elif k in ('down','rightDown'):
                assert capture is None
                target=last if k=='down' and n==2 else h
                assert target is not None;capture=target;button='left' if k=='down' else 'right'
            else:
                assert capture is not None and button==('right' if k.startswith('right') else 'left')
                target=capture
                if k in ('up','rightUp'):
                    if k=='up':last=capture
                    capture=None;button=None
            cb=a['callbacks'];assert len(cb)==int(target is not None),(suite,a,target)
            if target is not None:
                x=cb[0];o=5.25 if held else 0
                origin={'a':(24+o,30),'b':(85+o,65),'root':(0,0)}[target]
                assert (x['id'],x['type'],x['phase'],x['target'],x['flags'])==(a['id'],a['type'],k,target,a['flags'])
                assert x['point']==[p[0]-origin[0],p[1]-origin[1]]
                assert x['active']==a['after']['active'] and x['key']==a['after']['key']
                counts['callbackJoins']+=1
            events.append([suite,a['id'],k,n,*p,h,first if first in ('root','a','b') else '-',target or '-'])
            counts['directEvents']+=1
        assert capture is None and next_id==1014
    for path in sorted(E.glob('interactive-*.gz')):
        suite=path.name.removesuffix('.jsonl.gz');r=read(path);setup=r[0];s=setup['state']
        if r[-1]['kind']=='rejected':counts['interactiveRejected']+=1;continue
        assert len(r)==47 and r[1]['kind']=='baseline'
        b=r[1];active=setup['activeRequested'];control=b['noEvents'];seen=False
        tracking=pressed=False;actions=[];gray=.5;last_stamp=-1
        counts['interactiveRuns']+=1
        assert not b['disabled']
        for i,a in enumerate(r[1:]):
            q=a['snapshot'];w=q['window']
            if active:active_state(w,setup['focusedRequested'])
            else:assert not w['active'] and not w['key'] and not w['hostFocused']
            event='tick';inside=False;activate=False
            if i:
                j,sample=divmod(i-1,3)
                stage,kind,x,y,pressure,click_count,g,inside=prior_steps(b['held'],b['vary'])[j]
                assert (a['id'],a['sample'],a['stage'],a['point'])==(1000+j,sample,stage,[x,y])
                assert a['delay']==(0,.024,.12)[sample] and math.isfinite(a['elapsed']) and a['elapsed']>=0
                if sample==0:
                    if g is not None:gray=g
                    if control or kind is None:assert a['event'] is None
                    else:
                        e=a['event'];assert [e[k] for k in ('id','type','point','pressure','clickCount')]==[a['id'],kind,[x,y],pressure,click_count]
                        assert e['timestamp']>last_stamp;last_stamp=e['timestamp']
                        counts['buttonDirectEvents']+=1
                        event={1:'down',2:'up',5:'move',6:'move'}[kind]
                        if event=='down':tracking=pressed=inside
                        elif event=='move':pressed=tracking and inside
                        elif event=='up':
                            activate=tracking and inside;tracking=pressed=False
                            if activate:actions.append(a['id'])
                else:assert a['event']==r[i+1-sample]['event']
            assert q['gray']==gray and q['actions']==actions and q['clicks']==len(actions)
            counts['buttonStateChecks']+=1
            m=next(x for x in q['matrices'] if x['class'].endswith('CGDrawingLayer'))
            v=struct.unpack('<20f',bytes.fromhex(m['model']));bias,alpha=v[4],v[18]
            overlays=[x for x in q['matrices'] if x['class']=='CALayer'];press=bool(overlays)
            assert pressed==press,(suite,i,pressed,press)
            seen|=press
            if active:
                assert v==matrix(bias,1-.025*(bias+1)),(suite,a['id'] if i else 'baseline')
                if press:
                    assert len(overlays)==1
                    assert struct.unpack('<20f',bytes.fromhex(overlays[0]['model']))==matrix(bias,.08)
                assert m['presentation']==m['model'] and m['animations']==[]
                assert all(x['presentation']==x['model'] and x['animations']==[] for x in overlays)
                assert bias==(1. if b['scheme']=='dark' else -1.)
                appearance.append([suite,b['scheme'],b['style'],i,int(press),bias,alpha])
                # All observed matrices and source states are retained, but
                # render frames use independently advanced button state.
                frames.append([suite,b['scheme'],b['style'],i,event,int(inside),int(press),int(activate),gray,bias,alpha])
                counts['activeMatrices']+=1;counts['activeOverlayMatrices']+=int(press)
            elif b['vary'] and not press:
                dark=q['gray']<7/32;t=.28 if dark else .3;tp=.95 if dark else 1
                original=F(F(.3)+F(F(F(.28)-F(.3))*F(F(bias+1)*.5)))
                predicted=F(F(t)+(1-.025*(bias+1))-F(tp)) if seen else original
                counts['inactiveHeldIdle']+=1;counts['inactiveOriginalResiduals']+=int(original!=alpha)
                if predicted!=alpha:
                    counts['inactiveCandidateResiduals']+=1;residuals.append([suite,i,q['gray'],bias,alpha,predicted])
        assert r[-1]['snapshot']['actions']==([] if control else [1010,1013])
        counts['buttonActions']+=len(r[-1]['snapshot']['actions'])
    manual=read(E/'manual-active-1.jsonl.gz')
    assert manual[-1]['kind']=='manualEnd' and manual[-1]['inputs']==0
    counts['manualDeliveredEvents']=manual[-1]['inputs']
    assert counts['manualDeliveredEvents']==0
    # No replay data depends on a supplied observed target or matrix alpha.
    def tsv(rows):return ''.join('\t'.join(map(str,r))+'\n' for r in rows)
    files={'hits.tsv':tsv(hits),'events.tsv':tsv(events),'appearance.tsv':tsv(appearance),'frames.tsv':tsv(frames)}
    receipt={'target':'25F80 / Apple M2 / G14G','scope':'Direct constructed owned-window delivery only; no physical pointer, unobstructed coverage, gesture/AX, private focus, native draw or clock claim.',
             'sourceSHA256':{p.name:digest(p) for p in sorted(E.iterdir()) if p.suffix in ('.swift','.plist','.gz')},
             'counts':dict(counts),'maximumCoordinateError':maxerr,'coordinateTolerance':2e-12,'inactiveHeldCandidateResiduals':residuals,
             'replaySHA256':{k:hashlib.sha256(v.encode()).hexdigest() for k,v in files.items()}}
    if write:
        for k,v in files.items():(E/k).write_text(v)
        (E/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    else:
        assert receipt==json.loads((E/'receipt.json').read_text())
        for k,v in files.items():assert (E/k).read_text()==v
    print(json.dumps({'counts':dict(counts),'maxCoordinateError':maxerr}))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--write',action='store_true');main(p.parse_args().write)
