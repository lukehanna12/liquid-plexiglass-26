"""Public environment to mounted inactive filter geometry; exact independent replay."""
import collections,gzip,hashlib,json,math,struct,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'evidence/qualification/native-mounted-scale'
F=lambda x:struct.unpack('>f',struct.pack('>f',x))[0]
W=lambda x:struct.pack('>d',x).hex()
fields=['inputInnerRefractionAmount','inputInnerRefractionHeight','inputBleedAmount','inputBleedHeight','inputShadowAmount','inputShadowHeight','inputBlurRadius','inputRefractionDistance0','inputRefractionDistance1']
def snapped(rect,s):
    x,y,w,h=rect
    # Observed positive layout coordinates, nearest with upward ties.
    r=lambda t:math.floor(t)+int(t-math.floor(t)>=.5)
    return [F((r((x+w)*s)-r(x*s))/s),F((r((y+h)*s)-r(y*s))/s)]
def values(style,rect,s):
    d=min(snapped(rect,s))
    regular=style=='regular'
    radius=min(4,max(2,2+((d-48)/112)*2)) if regular else min(10,max(5,5+((d-48)/72)*5))
    return [max(-60,(-.8 if regular else -1)*d),min(20,(.25 if regular else .36)*d),.35*d if regular else 0,.35*d if regular else 0,min(75,.625*d),.4*d,radius,-1,1/s-1]
def main():
    receipt=json.loads((P/'receipt.json').read_text());assert receipt['target']=='25F80 / Apple M2'
    for k,h in receipt['sources'].items():assert hashlib.sha256((P/k).read_bytes()).hexdigest()==h
    counts={};rows=[];env=[]
    for name,batch in receipt['batches'].items():
        b=(P/batch['path']).read_bytes();assert hashlib.sha256(b).hexdigest()==batch['sha256']
        samples=[json.loads(l) for l in gzip.decompress(b).splitlines()];counts[name]=len(samples)
        for q in samples:
            s=q['scale'];style=q['style']
            if name=='env':
                env.append(q);d=48.;w=120.;cx=140.;cy=80.
                fs=[f for x in q['graph'] for f in x['filters'] if f['type']=='glassBackground']
            else:
                d=q['size'];w=q.get('width',d*2.5);cx=q.get('cx',140.);cy=q.get('cy',80.)
                fs=q['filters']
            if name=='active':assert not q['active'] and not q['key']
            assert len(fs)==1
            f=fs[0]['inputs']
            for k in ('inputOuterRefractionAmount','inputOuterRefractionHeight','inputRefractionOpacity','inputShadowOpacity','inputBleedOpacity','inputSDRShadowOpacity','inputSDRGradientDistance0','inputSDRGradientDistance1'):assert f[k]==0,(name,q,k)
            rect=[cx-w/2,cy-d/2,w,d]
            a=values(style,rect,s);b=[f[k] for k in fields]
            assert list(map(W,a))==list(map(W,b)),(name,q,a,b)
            bounds=None
            if name=='offset':
                assert len(q['bounds'])==1
                bounds=q['bounds'][0]['bounds'][2:]
            elif name=='env':
                bounds=next(x['model']['bounds'][2:] for x in q['graph'] if x['class']=='CABackdropLayer')
            if bounds is not None:assert list(map(W,snapped(rect,s)))==list(map(W,bounds))
            rows.append(' '.join([style,W(s),','.join(map(W,rect)),','.join(map(W,b)),','.join(map(W,bounds)) if bounds is not None else '-']))
    assert counts=={'env':64,'scale':52,'held':48,'active':48,'offset':48}
    # Compare full observed graph across one-variable public overrides.
    match={}
    for flag in ('rtl','bold','enabled','scale'):
        groups=collections.defaultdict(list)
        for q in env:groups[tuple(q[k] for k in ('style','dark','rtl','enabled','scale','bold') if k!=flag)].append(q)
        assert len(groups)==32 and all(len(v)==2 for v in groups.values())
        same=sum(a['graph']==b['graph'] for a,b in groups.values())
        match[flag]=same
    assert match=={'rtl':31,'bold':30,'enabled':30,'scale':0},match
    out='\n'.join(rows)+'\n';p=P/'replay.tsv'
    if '--generate' in sys.argv:p.write_text(out)
    else:assert p.read_text()==out
    print(json.dumps({'contexts':counts,'exactFields':len(rows)*len(fields),'exactBoundsFields':224,'identicalGraphPairs':match,'inactiveOnly':True}))
if __name__=='__main__':main()
