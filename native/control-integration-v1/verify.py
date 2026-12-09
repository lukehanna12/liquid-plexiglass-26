"""Owned active control readbacks, local event delivery and resolved material replay.
No framebuffer identity, unrestricted input dispatch or automatic private source claim.
"""
import argparse, collections, gzip, hashlib, importlib.util, json, math, struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-control-integration-v1'
spec=importlib.util.spec_from_file_location('prior_vector',ROOT/'native/interactive-v1/verify-vector.py')
v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
F=v.m.F
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):return [json.loads(l) for l in gzip.decompress(p.read_bytes()).splitlines()]
def state(x,key=True):
    s=x.get('state',x)
    assert s['active'] and s['key']==key and s['scale']==2,(x.get('phase'),s)
    if 'main' in s:assert s['main']==key
    if 'frontmost' in s:assert s['frontmost'] and s['visible'] and s['occlusionVisible']
def rh(x):return math.floor(2*x+.5)/2
def ch(x):return math.ceil(2*x)/2
def C(x,a,b):return max(F(a),min(F(b),F(x)))
def face(q,light):
    return C(q-F(.15),.1,.85),C(q+.45,.45,1.03 if light else .9),C(.75-.5*q,.25,.6) if light else C(.25+F(q*5/14),.25,.5)
def blend(a,b,d):return F(F(a*F(1-d))+F(b*F(d)))
def build():
    c=collections.Counter(); rows=[]; residuals=[]; frames=[]; trace=[]
    def add(case,**x):rows.append(dict(case=case,**x))
    for p in sorted(E.glob('metrics-*.jsonl.gz')):
        a=read(p);head=a[0];state(head);assert head['device']=='Apple M2' and '25F80' in head['os'] and a[-1]['kind']=='done'
        scheme='dark' if head['dark'] else 'light'
        for x in a[1:-1]:
            assert x['mounted'];z=x['size'];h=[24,20,16,28][z];kind=x['kind'];rtl=x['rtl'];items=[];pulls=x.get('pulls',False)
            if kind=='button':
                kind='button';labels=[x['controlMeasure']]
                assert x['controlFont']==[13,11,9,13][z] and x['attributedMeasure']==labels[0]
                fit=[ch(labels[0]+[24,20,16,28][z]),[24,20,13,28][z]]
            elif kind=='segment':
                kind='segmented';labels=x['measure'];n=[max(h,ch(y+[20,18,14,24][z])) for y in labels]
                w=sum(n)+len(n)-1;W=sum(math.ceil(y) for y in n)+len(n)-1;fit=[w,h]
                assert x['bounds']==[0,0,W,h]
                slack=(W-w)/len(n);offset=0
                for i,y in enumerate(n[::-1] if rtl else n):
                    lo=rh(offset+i*slack);offset+=y;hi=rh(offset+(i+1)*slack);offset+=1
                    items.append([lo,0,hi-lo,h])
                if rtl:items.reverse()
                assert items==[y['rect'] for y in x['items']],(p,x,items)
                c['intrinsicItems']+=len(items)
            elif kind=='popup':
                kind='dropdown';labels=x['measure'];fit=[math.floor(2*((labels[0] if pulls else max(labels))+[48,40,32,56][z]))/2,h]
            elif kind=='switch':
                kind='toggle';labels=[];fit=[[54,44,36,64][z],h]
            else:raise AssertionError(kind)
            assert fit==x['fit'],(p,x,fit)
            if 'cellFit' in x:assert x['cellFit']==fit
            frame=[x['bounds'][2],h] if kind=='segmented' else fit
            add('intrinsic',kind=kind,scheme=scheme,rtl=rtl,size=['regular','small','mini','large'][z],pulls=pulls,labels=labels,fit=fit,frame=frame,items=items)
            c['intrinsic:'+kind]+=1
    for p in sorted(E.glob('intrinsic-*.jsonl.gz')):
        a=read(p);state(a[0]);assert a[-1]['kind']=='done';c['preliminaryIntrinsic']+=len(a)-2
    for p in sorted(E.glob('active-*.jsonl.gz')):
        a=read(p);head=a[0];state(head);assert a[-1]['kind']=='done' and '25F80' in head['os'] and head['device']=='Apple M2'
        scheme='dark' if head['dark'] else 'light';rtl=head['held']
        for x in a[1:-1]:
            if x['kind']!='sample':continue
            state(x,x['phase']!='inactive');c['activeGraph' if x['phase']!='inactive' else 'inactiveGraph']+=1;c['focusedGraph']+=x['focused']
            c['publicAnimationDescriptors']+=sum(len(g['animations']) for g in x['graph'])
            if x['phase'] in ('baseline','declare-6','disabled-4','inactive','return'):
                views=[y for y in x['views'] if 'control'in y]
                if views:
                    assert len(views)==1
                    y=views[0];assert y['enabled']==x['enabled']
                    if y['control']=='segment':
                        assert y['selected']==x['selected'];c['pickerDisabledNotTransported']+=y['items'][1]['enabled']
                    elif y['control']=='slider':assert y['value']==x['value']
                    elif y['control']=='switch':assert y['state']==int(x['on'])
                    elif y['control']=='popup':assert y['selected']==(-1 if x['route']=='menu' else x['selected'])
                    c['typedSettled']+=1
                if x['phase']=='baseline':
                    if views:r=views[0]['rect'][2:]
                    else:
                        r=next(g['model']['bounds'][2:] for g in x['graph'] if any(f['type']=='glassBackground' for f in g['filters']))
                    frames.append(dict(scheme=scheme,rtl=rtl,route=x['route'],size=r,count=len(views[0]['items']) if views and views[0]['control']=='segment' else (4 if rtl else 3),gray=x['gray']))
    for p in sorted(E.glob('events-*.jsonl.gz')):
        a=read(p);head=a[0];state(head);assert a[-1]['kind']=='done'
        scheme='dark' if head['dark'] else 'light';rtl=head['held'];prev={}
        for x in a[1:-1]:
            state(x)
            if x['kind']=='menuKey':
                assert not x['consumed'] and not x['items'];c['preopenMenuKeys']+=1;continue
            if x['kind']!='sample':continue
            c['eventGraph']+=1;c['eventPublicAnimationDescriptors']+=sum(len(g['animations']) for g in x['graph'])
            k=x['route'];phase=x['phase']
            if phase=='baseline':prev[k]=x;continue
            if k.startswith('button-') and (phase.endswith('-settled') or phase=='disabled-click'):
                expected=int(phase in ('up-settled','disabled-click'));assert x['actions']==expected
                add('button',kind=k,scheme=scheme,rtl=rtl,phase=phase,actions=expected);c['buttonEndpoints']+=1
            elif k in ('slider','segmented','glass-segmented','toggle','glass-toggle') and (phase.endswith('-settled') or phase=='disabled-key'):
                old=prev[k];key=phase.split('-')[0]
                if key=='disabled':key='right' if k=='slider' or 'segmented'in k else 'space'
                if key=='return':key='enter'
                value=old['value'] if k=='slider' else int(old['on']) if 'toggle'in k else old['selected']
                actual=x['value'] if k=='slider' else int(x['on']) if 'toggle'in k else x['selected']
                expect=value
                if x['enabled']:
                    assert x['focused']
                    if k=='slider' and key in ('right','left'):expect=max(0,min(1,value+(.05 if (key=='right')!=rtl else -.05)))
                    elif 'toggle'in k and key=='space':expect=1-value
                assert abs(expect-actual)<1e-15,(p,k,phase,expect,actual)
                add('key',kind=k,scheme=scheme,rtl=rtl,key=key,enabled=x['enabled'],focused=x['focused'],before=value,after=actual,count=4 if rtl else 3)
                prev[k]=x;c['focusedKey' if x['enabled'] else 'disabledKey']+=1
    for p in sorted([*E.glob('menu-*.jsonl.gz'),*E.glob('placement-*.jsonl.gz')]):
        a=read(p);head=a[0];state(head);assert a[-1]['kind']=='done'
        for x in a[1:-1]:
            k=x['kind']
            if k=='directKey':
                assert x['active'] and x['key'] and x['consumed'] and x['actions']==int(x['itemEnabled'])
                c['directMenuKey']+=1;c['disabledParentDirectAction']+=not x['enabled'] and x['actions']==1
            elif k in ('popup','placement'):
                state(x);b=x['button'];r=x['frame'];s=x['screen'];w,h=r[2:];lo=s[0]+6;hi=s[0]+s[2]-6-w
                left=b[0]-(w if x['rtl'] else 0);below=b[1]+b[3]-h
                out=[max(lo,min(hi,left)),below if below>=s[1]+6 else b[1]+b[3],w,h]
                assert r==out and all(y==int(y) for y in b+r+s),(p,x,out)
                c['placement']+=1;c['placementClamp']+=left!=out[0];c['placementFlip']+=below!=out[1]
                add('placement',rtl=x['rtl'],button=b,frame=r,screen=s)
            elif k=='cancel':
                assert x['opened']==x['closed']==1 and x['captured'] and x['actions']==0
                if 'before'in x:assert x['before']==x['after']
                c['menuCancel']+=1
            else:raise AssertionError(k)
    for p in sorted(E.glob('swiftmenu-*.jsonl.gz')):
        a=read(p);head=a[0];state(head);assert a[-1]['kind']=='done';scheme='dark' if head['dark'] else 'light';rtl=head['held']
        for x in a[1:-1]:
            state(x);k=x['kind']
            if k=='open':
                c['swiftMenuOpen']+=1
                assert x['windows'] and x['items']
                if x['route']=='menu':
                    assert not x['items'][0]['enabled'] and x['items'][1]['enabled'] and not x['items'][2]['enabled']
                    assert x['selected']==(1 if x['mode']=='disabled' else -1)
                    add('command',scheme=scheme,rtl=rtl,count=len(x['items'])-1,mode=x['mode'],actions=x['actions'])
                else:
                    assert all(y['enabled'] for y in x['items']) and x['selected']==0
                    c['dropdownDisabledNotTransported']+=1
            elif k=='direct':
                assert x['consumed']==(x['route']=='menu') and x['actions']==int(x['route']=='menu')
                c['swiftMenuDirect']+=1
            elif k=='sample' and x['phase'].startswith('after-'):
                assert x['actions']==int(x['route']=='menu' and x['phase']!='after-cancel')
                c['swiftMenuAfter']+=1
    for p in sorted(E.glob('toolbar-*.jsonl.gz')):
        a=read(p)
        if a[-1]['stage']=='no-window':c['toolbarNoWindow']+=1;continue
        assert a[-1]['stage']=='done'
        q=[x for x in a if 'nativeSelection'in x]
        assert q
        for x in q:
            assert x['appActive'] and x['key'] and x['main'] and x['frontmost'] and x['occlusionVisible'] and x['visible'] and x['scale']==2
            c['toolbarGraph']+=1
            c['toolbarSelectionMismatch']+=x['selection']!=x['nativeSelection']
        first=q[0];assert first['stage']=='baseline' and first['selection']==first['nativeSelection']==0
        assert q[-1]['selection']==q[-1]['nativeSelection']==0
        frames.append(dict(scheme='dark' if '-dark.'in p.name else 'light',rtl='held'in p.name,route='toolbar-segmented',size=first['box'][2:],count=3,gray=.5))
        c['toolbarMounted']+=1
    for p in sorted(E.glob('trace-marked-*.log.gz')):
        name=p.name.removesuffix('.log.gz');a=read(E/(name+'.jsonl.gz'));head=a[0];assert a[-1]['kind']=='done'
        for x in a[1:-1]:state(x)
        j=json.loads(next(l.split('PASS28C_TRACE ',1)[1] for l in gzip.decompress(p.read_bytes()).decode().splitlines() if 'PASS28C_TRACE {'in l))
        assert j['complete'] and not j['errors'] and (j['swiftUUID'],j['designUUID'])==('A8FC6D2D-DFE9-3557-A734-7F2B231F8C97','4A4E8FA7-6AC3-3D6B-B377-FD39089726BA')
        base=1.;target=None;pending=None;seq_target=None;markers=[];observers=[]
        for r in j['rows']:
            phase=r['phase'];site=r['site']
            if site=='marker':markers.append(phase);continue
            if site=='observer':
                assert pending is None
                if target is not None:base=target
                target=struct.unpack('<f',int(r['word'],16).to_bytes(4,'little'))[0]
                observers.append([phase,target]);sequence=v.mix.state();seq_target=None;seq_keys=None;c['observer']+=1;continue
            if site=='spring':
                assert pending is None and phase in (1,3,5) and len(r['residuals'])==1
                assert struct.unpack('<3d',bytes.fromhex(r['params']))==(.5,1.,0.)
                a0,b,z=map(v.m.snapshot,(r['residuals'][0][k] for k in ('lhs','rhs','out')))
                assert v.m.serialize(v.m.combine(a0,b,True))==v.m.serialize(z)
                keys=list(a0[2]);assert len(keys) in (0,2) and all(set(a[2])<=set(keys) and not a[3] and not any(a[1]) for a in (a0,b,z))
                assert a0[0]==F(target-base)
                t=v.m.D(r['time']);reset=seq_target is None
                if reset:seq_target=v.mk(a0,keys);seq_keys=keys
                assert seq_target==v.mk(a0,keys) and seq_keys==keys
                sequence,done,_=v.mix.advance(sequence,seq_target,(.5,1.,0.),t)
                assert v.position(sequence[0],keys)==v.vec(b,keys)
                q=target if done else F(base+sequence[0][0])
                d=float(target<7/32) if done else float(base<7/32)+(sequence[0][2][next(i for i,k in enumerate(keys) if k.endswith('01'))] if keys else 0)
                pending=(q,d,phase)
                trace.append(dict(run=name,phase=phase,reset=reset,base=base,target=target,keys=keys,delta=a0[0],styles=[a0[2][k] for k in keys],time=t,position=[b[0],*[b[2].get(k,0) for k in keys]],finished=done,q=q,darkWeight=d))
                c['spring']+=1;c['springPressedBackground']+=phase==3;c['springFinished']+=done
            elif site=='descriptor':
                if pending is None:assert target is None;c['initialDescriptor']+=1;continue
                q,d,ph=pending;pending=None;assert ph==phase
                actual=struct.unpack('<8f',bytes.fromhex(r['word'])[:32]);expected=[actual[1],actual[2],actual[7]]
                pred=[blend(a,b,d) for a,b in zip(face(q,True),face(q,False))]
                assert pred[0]==expected[0];c['faceBlack']+=1
                for i,k in enumerate(('black','white','alpha')):
                    c['faceMatch:'+k]+=pred[i]==expected[i]
                if pred!=expected:residuals.append(dict(run=name,phase=phase,time=trace[-1]['time'],q=q,darkWeight=d,expected=expected,predicted=pred))
                trace[-1]['black']=expected[0];trace[-1]['white']=expected[1];trace[-1]['alpha']=expected[2]
            else:raise AssertionError(site)
        assert pending is None and markers==[0,1,2,3,4,5,99]
        assert observers==([[1,.1875],[3,.8125],[5,.3125]] if head['held'] else [[1,.125],[3,.875],[5,.25]])
        c['traceRuns']+=1
    assert c['spring']==c['faceBlack']==35 and c['faceMatch:white']==33 and c['faceMatch:alpha']==28
    assert c['activeGraph']==760 and c['inactiveGraph']==40 and c['intrinsic:button']==192 and c['intrinsic:segmented']==96 and c['intrinsic:dropdown']==192 and c['intrinsic:toggle']==32
    assert c['placement']==88 and c['toolbarMounted']==2 and c['toolbarNoWindow']==2 and c['focusedKey']==72 and c['disabledKey']==20 and c['eventGraph']==528
    return dict(c),rows,trace,frames,residuals

def flatten(rows,trace):
    out=[]
    def emit(*x):out.append(' '.join(map(str,x)))
    for x in rows:
        k=x['case']
        if k=='intrinsic':emit(k,x['kind'],x['scheme'],int(x['rtl']),x['size'],int(x['pulls']),len(x['labels']),*x['labels'],*x['fit'],*x['frame'],*(v for a in x['items'] for v in a))
        elif k=='placement':emit(k,int(x['rtl']),*x['button'],*x['frame'],*x['screen'])
        elif k=='key':emit(k,x['kind'],x['scheme'],int(x['rtl']),x['key'],int(x['enabled']),int(x['focused']),x['count'],x['before'],x['after'])
        elif k=='button':emit(k,x['kind'],x['scheme'],int(x['rtl']),x['phase'],x['actions'])
        elif k=='command':emit(k,x['scheme'],int(x['rtl']),x['count'],x['mode'],x['actions'])
    for x in trace:
        emit('face',int(x['reset']),x['base'],x['target'],x['time'],len(x['keys']),*x['keys'],x['delta'],*x['styles'],*x['position'],int(x['finished']),x['q'],x['darkWeight'],x['black'])
    return '\n'.join(out)+'\n'

def main():
    p=argparse.ArgumentParser();p.add_argument('--write',action='store_true');args=p.parse_args()
    counts,rows,trace,frames,residuals=build()
    sources={x.name:sha(x) for x in sorted(E.iterdir()) if x.suffix in ('.gz','.swift','.m','.py','.sh','.plist')}
    retained={x:sha(ROOT/x) for x in ['native/interactive-v1/verify-vector.py','native/verify-native-material-vector-v2.py','native/verify-native-mixed-spring.py','native/verify-native-mixed-spring-face.py']}
    dump=lambda x:json.dumps(x,separators=(',',':'))+'\n'
    data={'fixtures.json':dump(rows),'fixtures.txt':flatten(rows,trace),'trace.json':dump(trace),'frames.json':dump(frames),'frames.txt':'\n'.join(' '.join(map(str,[x['route'],x['scheme'],int(x['rtl']),*x['size'],x['count'],x['gray']])) for x in frames)+'\n','residuals.json':dump(residuals)}
    receipt=dict(schema=1,parent='6a117cf2fa859e416bfd29c4a305068c9ea9808c',target='25F80 / Apple M2 / G14G / 2x',counts=counts,sourceSHA256=sources,retainedSHA256=retained,derivedSHA256={k:hashlib.sha256(s.encode()).hexdigest() for k,s in data.items()},scope='Owned active graph, mounted text metrics, window-local events, explicit popup placement and material spring/black descriptor. Projection is not native pixels or draw/source identity. White/fill residuals retained; unsupported private solvers not promoted.')
    data['receipt.json']=json.dumps(receipt,indent=2)+'\n'
    for n,s in data.items():
        if args.write:(E/n).write_text(s)
        else:assert (E/n).read_text()==s,n
    physical=json.loads((E/'physical-gpu.json').read_text())
    assert physical['native'] and physical['adapter']['vendor']=='apple' and not physical['adapter']['isFallbackAdapter']
    assert physical['frames']==physical['totalFrames']==203 and physical['channels']==9744 and physical['frameIds']==list(range(203)) and physical['shard'] is None
    assert len(physical['routes'])==12 and physical['distinctFrames']>=50 and physical['maxAbsoluteError']<=2e-4
    def historical_source(path):
        if path=='web/native-controls.mjs':
            return ROOT/'benchmarks/baselines/control-successor/web-native-controls.mjs.prior'
        if path=='web/control-gpu.mjs':
            return ROOT/'benchmarks/baselines/package-performance/web-control-gpu.mjs.prior'
        if path=='web/backdrop-feedback.mjs':
            return ROOT/'benchmarks/baselines/native-output-producer-v1/web-backdrop-feedback.mjs.prior'
        return ROOT/path
    for name,h in physical['sourceSHA256'].items():assert sha(historical_source(name))==h,name
    for name,n,ch in [('physical-original-regression.json',98,72448),('physical-declarations-regression.json',32,1536)]:
        q=json.loads((E/name).read_text())
        assert q['native'] and q['adapter']['vendor']=='apple' and not q['adapter']['isFallbackAdapter'] and q['frames']==n and q['channels']==ch and q['maxAbsoluteError']<=2e-4
        for path,h in q.get('sourceSHA256',{}).items():assert sha(historical_source(path))==h,path
    print(json.dumps(counts,sort_keys=True))
if __name__=='__main__':main()
