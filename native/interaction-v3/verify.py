"""Verify independently observed owned active-window hover, press and hit structure."""
import argparse,collections,gzip,hashlib,json,math,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-owned-hover-v3'
def read(name):
    return [json.loads(s) for s in gzip.decompress((E/(name+'.jsonl.gz')).read_bytes()).splitlines()]
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def active(q):
    assert all(q[k] for k in ['active','key','main','frontmost','visible','occlusionVisible']) and q['scale']==2,q
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def half(x):return struct.unpack('<e',struct.pack('<e',x))[0]
def bits(x):return struct.unpack('<H',struct.pack('<e',x))[0]
def decode(x):return struct.unpack('<e',struct.pack('<H',x))[0]
def mat(bias,alpha):
    return [1,0,0,0,bias,0,1,0,0,bias,0,0,1,0,bias,0,0,0,f(alpha),0]
def matrix_words(m):return struct.pack('<20f',*m).hex()
def hover_step(previous,rect,point):
    x,y,w,h=rect;u,v=point
    p=[u-x,y+h-v] if x<=u<x+w and y<v<=y+h else None
    if p is not None:
        events=[('active',p),('enter',None)] if previous is None else [('active',p)] if previous!=p else []
    else:events=[('exit',None),('ended',None)] if previous is not None else []
    return p,events
def hover_rows():
    rows=[];counts=collections.Counter();static=0
    for name in ['discovery-a','discovery-b','held-a','held-b','control-a','control-b']:
        r=read('boundary-'+name)
        setup=next(q for q in r if q['kind']=='setup')
        active(setup['state']);assert setup['device']=='Apple M2' and r[-1]['kind']=='done'
        assert setup['interactive']==(not name.startswith('control'))
        held=setup['held'];w,h=(110,44) if held else (136,52)
        x,y=(360-w)/2,(220-h)/2
        pointer=setup['state']['pointer']
        assert x<=pointer[0]<x+w and y<pointer[1]<=y+h
        snapshots={q['stage']:q for q in r if q['kind']=='snapshot'}
        deliveries={q['stage']:q for q in r if q['kind']=='delivery'}
        expected_points=[[50,100],[x+.25,y+.25],[x+w/2,y+h/2],[x+w/2,y+h/2],[x+w-.25,y+h-.25],[x-.25,y+h/2],[x,y+h/2],[x+w,y+h/2],[x+w/2,y],[x+w/2,y+h],[x+w/2,y+h-.25],[x+w/2,y-.25],[158.5 if held else 145,108 if held else 110],[201.25 if held else 190,117 if held else 114],[295,110],[180,110]]
        assert set(deliveries)==set(range(8,24)),name
        previous=None;counts['runs']+=1
        base_filter=next(l['filters'] for l in snapshots[0]['layers'] if l['type']=='CABackdropLayer')
        for q in snapshots.values():
            active(q['state']);assert q['state']['pointer']==pointer
            assert next(l['filters'] for l in q['layers'] if l['type']=='CABackdropLayer')==base_filter
            static+=1
        for stage in range(24):
            if stage<8:
                q=snapshots.get(stage)
                offset=q['state']['dx'] if q else 0
                origin=x+math.floor(offset*2+.5)/2
                if q:
                    l=next(l for l in q['layers'] if l['path']=='0.1')
                    assert l['position']==[origin,y] and l['bounds']==[0,0,w,h]
                point=pointer;rect=[origin,y,w,h];event=0
                counts['layoutSteps']+=1
            else:
                e=deliveries[stage]
                point=e['point'];rect=[x,y,w,h];event=e['id']
                assert point==expected_points[stage-8] and e['type']==5 and e['constructed'] and not e['current'] and event==10000+stage-8
                counts['directMoves']+=1
            p,expected=hover_step(previous,rect,point)
            q=[q for q in r if q['kind']=='hover' and q['stage']==stage]
            actual=[(z['phase'],z['point']) for z in q]
            assert actual==expected,(name,stage,actual,expected)
            assert all(z['event']==event and z['name']==('continuous' if z['phase'] in ['active','ended'] else 'discrete') for z in q)
            if stage>=8:assert all(z['time']>=deliveries[stage]['time'] for z in q)
            counts['callbacks']+=len(q)
            counts['coordinates']+=sum(z['phase']=='active' for z in q)*2
            counts['duplicateOrOutsideSilence']+=not q
            rows.append([name,stage,*rect,*point,','.join(z[0] for z in expected) or '-',*(p if p is not None else ['-','-'])])
            previous=p
        assert r[-1]['callbacks']==sum(q['kind']=='hover' for q in r)
    counts['staticBackdropSnapshots']=static
    return rows,dict(counts)
def foreground_layers(s,bias):
    layers=s['layers'];text=[l for l in layers if 'CGDrawingLayer' in l['type'] and l['matrix']]
    assert len(text)==1
    overlay=[l for l in layers if l['type']=='CALayer' and l['matrix'] and struct.unpack('<20f',bytes.fromhex(l['matrix'][0]))[18]==f(.08)]
    assert len(overlay)<=1
    return text[0],overlay[0] if overlay else None
def optical_rows():
    rows=[];counts=collections.Counter()
    rejected=read('optical-tap-b')
    assert not next(q for q in rejected if q['kind']=='setup')['state']['occlusionVisible']
    counts['rejectedOcclusion']=1
    for name in ['discovery-a','discovery-b','held-a','held-b','control-a','control-b','plain-a' ,'plain-b','tap-a','tap-b-retest']:
        r=read('optical-'+name);setup=next(q for q in r if q['kind']=='setup');active(setup['state']);assert r[-1]['kind']=='done'
        bias=-1 if setup['scheme']=='light' else 1;alpha=f(1-.025*(bias+1))
        button=setup['button'];plain=setup['plain'];noevents=setup['noEvents']
        seq=[('move',False),('move',True),('down',True),('move',True),('move',False),('move',True),('up',True),('move',False),('down',True),('up',False),('move',True)]
        deliveries=[q for q in r if q['kind']=='delivery']
        assert len(deliveries)==(0 if noevents else 11)
        assert [q['id'] for q in deliveries]==([] if noevents else list(range(10000,10011)))
        if deliveries:
            assert [q['type'] for q in deliveries]==[5,5,1,6,6,6,2,5,1,2,5]
        tracking=False;pressed=False;clicks=0
        snapshots=[q for q in r if q['kind']=='snapshot']
        assert len(snapshots)==34
        counts['runs']+=1;counts['directEvents']+=len(deliveries)
        previous_stage=-1
        for s in snapshots:
            active(s['state'])
            stage=s['stage'];event,inside=seq[stage-1] if stage else ('move',False)
            if stage!=previous_stage:
                if button and not noevents:
                    if event=='down':tracking=inside;pressed=inside
                    elif event=='move':pressed=tracking and inside
                    else:
                        clicks+=tracking and inside;tracking=False;pressed=False
                previous_stage=stage
            t,o=foreground_layers(s,bias)
            if s['phase'] not in ['baseline','late']:
                # Preserve earlier measurements; do not assume instantaneous native commit.
                counts['earlierSnapshots']+=1
                continue
            assert t['matrix']==[matrix_words(mat(bias,alpha))],(name,stage,t)
            assert t['presentation']['matrix']==t['matrix']
            assert t['opacity']==(.75 if button and plain and pressed else 1)
            assert t['presentation']['opacity']==t['opacity']
            has_overlay=button and not plain and pressed
            assert (o is not None)==has_overlay,(name,stage)
            if o:
                assert o['matrix']==[matrix_words(mat(bias,.08))]
                assert o['presentation']['matrix']==o['matrix'] and o['opacity']==o['presentation']['opacity']==1
                counts['overlayJoins']+=1
            assert s['clicks']==clicks
            counts['settledSnapshots']+=1;counts['textJoins']+=1
            if button and not plain:
                rows.append([name,stage,setup['scheme'],event if not noevents else 'move',int(inside and not noevents),int(pressed),clicks,t['matrix'][0],o['matrix'][0] if o else '-'])
            else:
                counts['comparisonSnapshots']+=1
        actions=[q['event'] for q in r if q['kind']=='action']
        assert actions==([10006] if button and not noevents else [])
        counts['actions']+=len(actions)
    return rows,dict(counts)
def cancel_rows():
    rows=[];counts=collections.Counter()
    seq=[('down',True),('disable',False),('up',True),('enable',False),('down',True),('directEscape',False),('directEscape',False),('up',True),('down',True),('keyLost',False),('keyRestored',False),('up',True),('noop',False),('noop',False),('noop',False),('noop',False),('noop',False),('noop',False),('down',True),('up',True),('down',False),('up',True)]
    for name in ['discovery-a','discovery-b','held-a','held-b']:
        r=read('cancel-'+name);setup=next(q for q in r if q['kind']=='setup');active(setup['state']);assert r[-1]['kind']=='done'
        bias=-1 if setup['scheme']=='light' else 1
        enabled=True;tracking=False;pressed=False;clicks=0
        snapshots=[q for q in r if q['kind']=='snapshot' and q['phase'] in ('baseline','late')]
        assert len(snapshots)==23
        for s in snapshots:
            stage=s['stage'];event,inside=seq[stage-1] if stage else ('noop',False)
            before=clicks
            if event=='disable':enabled=False;tracking=False;pressed=False
            elif event=='enable':enabled=True
            elif enabled:
                if event=='down':tracking=inside;pressed=inside
                elif event=='move':pressed=tracking and inside
                elif event=='up':clicks+=tracking and inside;tracking=False;pressed=False
            t,o=foreground_layers(s,bias)
            assert enabled==s['enabled'] and (o is not None)==pressed and s['clicks']==clicks,(name,stage)
            assert s['state']['key']==(stage!=10)
            if o:assert o['matrix']==[matrix_words(mat(bias,.08))]
            alpha=1-.025*(bias+1) if enabled else (.28 if bias==1 else .3)
            assert t['matrix']==[matrix_words(mat(bias,alpha))]
            rows.append([name,stage,event,int(inside),int(enabled),int(pressed),int(clicks!=before)])
            counts['snapshots']+=1;counts['pressed']+=pressed;counts['actions']+=clicks-before
        assert len([q for q in r if q['kind']=='keyDelivery'])==6
        assert len([q for q in r if q['kind']=='action'])==3
        counts['runs']+=1
    return rows,dict(counts)
def structural():
    import re
    body=(E/'appkit-hit-body.txt').read_text()
    def instructions(s):
        return {int(m[0]):m[1] for m in re.findall(r'<\+(\d+)>:\s+0x([0-9a-f]{8})',s)}
    words=instructions(body)
    assert len(words)==95 and set(words)==set(range(0,380,4))
    # Check the actual native normal-return structural branches, not only labels.
    expected={36:'94550184',40:'340000a0',56:'362805a8',72:'94528cd3',76:'34000500',188:'d1000415',192:'b7f801b5',212:'9454c4f8',220:'d10006b5',224:'b4ffff00',264:'b50000f4',284:'7200011f',288:'9a9f0274',316:'d65f0fff'}
    assert all(words[k]==v for k,v in expected.items())
    helper=(E/'hit-helpers.txt').read_text()
    assert 'CF57A4FC-4BE3-3D95-B543-D744E8718B26' in helper and '90F7FA24-A280-3E8A-A62D-148B11BFC28D' in helper
    assert 'NSMouseInRect' in helper and 'inverseTransformPoint:' in helper and 'objc_msgSend$currentEvent' in helper
    dispatch=(E/'hit-dispatch.txt').read_text()
    assert dispatch.count('187f6c')==3 and '8795ec' in dispatch
    return {'appKitInstructions':len(words),'appKitHitOffset':'187f6c','swiftUIHitThunkOffset':'8795ec','hiddenOverrideAndFallbackFlagsRetained':True,'swiftUIEventDependentOverrideRetained':True}
def tsv(rows):return '\n'.join('\t'.join(map(str,r)) for r in rows)+'\n'
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--write',action='store_true');a=parser.parse_args()
    h,hs=hover_rows();o,os=optical_rows();c,cs=cancel_rows()
    files={'hover.tsv':tsv(h),'optical.tsv':tsv(o),'cancel.tsv':tsv(c)}
    source={p.name:sha(p) for p in sorted(E.iterdir()) if p.is_file() and (p.suffix in ['.swift','.plist','.gz','.txt'] and p.name!='shader-readbacks.json.gz')}
    receipt={'schema':1,'target':'25F80 / Apple M2 / G14G','scope':'Actual owned active SwiftUI rectangular hover, serial direct press and interruption, native foreground layer matrices. No physical pointer injection, private nonzero focus, arbitrary gesture arbitration, or unrestricted hit/press proof. Optical shader handoff separately verified.','hover':hs,'press':os,'interruption':cs,'structure':structural(),'sourceSHA256':source,'replaySHA256':{k:hashlib.sha256(v.encode()).hexdigest() for k,v in files.items()}}
    if a.write:
        for k,v in files.items():(E/k).write_text(v)
        (E/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    else:
        assert all((E/k).read_text()==v for k,v in files.items())
        assert json.loads((E/'receipt.json').read_text())==receipt
    print(json.dumps({k:receipt[k] for k in ['hover','press','interruption','structure']}))
if __name__=='__main__':main()
