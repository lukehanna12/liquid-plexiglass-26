"""Independent public UnitPoint native coordinate and vector replay."""
import gzip,hashlib,json,struct,sys,importlib.util
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'evidence/qualification/native-focus-coordinate'
D=lambda x:struct.unpack('>d',bytes.fromhex(x))[0]
W=lambda x:struct.pack('>d',x).hex()
def main():
    d=json.loads((P/'receipt.json').read_text())
    assert d['target']=='25F80 / Apple M2'
    for k,v in d['sources'].items():assert hashlib.sha256((P/k).read_bytes()).hexdigest()==v
    link=d['privateLink'];data=(ROOT/link['path']).read_bytes();assert hashlib.sha256(data).hexdigest()==link['sha256']
    q=json.loads(data);assert q['pairDispatch'][0]['target']=='0x22d7eedf4' and q['pairDispatch'][1]['target']=='0x22d7eee08'
    assert all('UnitPoint.animatableData' in x['symbol'] for x in q['pairDispatch'])
    rows=[];counts=[]
    for batch in d['batches']:
        data=(P/batch['path']).read_bytes();assert hashlib.sha256(data).hexdigest()==batch['sha256']
        n=0
        for l in gzip.decompress(data).splitlines():
            r=json.loads(l);assert r['id']==n;n+=1
            a,b=list(map(D,r['a'])),list(map(D,r['b']));k=D(r['factor'])
            assert [W(D(x)*128) for x in r['p']]==r['a']
            assert [W(D(x)*128) for x in r['q']]==r['b']
            assert [W(a[i]+b[i]) for i in range(2)]==r['sum']
            assert [W(a[i]-b[i]) for i in range(2)]==r['diff']
            assert [W(D(x)/128) for x in r['diff']]==r['decoded']
            assert [W(x*k) for x in a]==r['scale']
            assert W(a[0]*a[0]+a[1]*a[1])==r['norm']
            rows.append(' '.join([','.join(r[k]) for k in ('p','q','a','b','sum','diff','scale','decoded')]+[r['factor'],r['norm']]))
        counts.append(n)
    assert counts==[4096,6144]
    out='\n'.join(rows)+'\n'
    if '--generate' in sys.argv:(P/'replay.tsv').write_text(out)
    else:assert (P/'replay.tsv').read_text()==out
    ref=d['springReference'];file=ROOT/ref['path'];assert hashlib.sha256(file.read_bytes()).hexdigest()==ref['sha256']
    spec=importlib.util.spec_from_file_location('focus_spring_reference',file);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    rec=d['spring'];data=(P/rec['path']).read_bytes();assert hashlib.sha256(data).hexdigest()==rec['sha256']
    samples=[json.loads(l) for l in gzip.decompress(data).splitlines()]
    assert samples[-1]=={'kind':'done','cases':512}
    fixture=[];frames=fields=terminal=0
    for c in samples[:-1]:
        assert c['kind']=='focus'
        a=[D(x)*128 for x in c['a']];b=[D(x)*128 for x in c['b']]
        target=[b[i]-a[i] for i in range(2)];assert list(map(W,target))==c['delta'];target+=[0.,0.]
        s=mod.zero(4);params=(D(c['response']),D(c['damping']),0.)
        fixture.append('Z '+' '.join([c['response'],c['damping'],','.join(c['a']),','.join(c['b']),','.join(c['delta'])]))
        for r in c['rows']:
            s,done=mod.advance(s,target,*params,D(r['t']),'pair')
            assert (None if done else list(map(W,s[0][:2])))==r['position']
            assert list(map(W,s[1][:2]))==r['velocity']
            assert s[-1]==r['complete']
            assert [W((a[i]+(target if done else s[0])[i])/128) for i in range(2)]==r['point']
            fixture.append('A '+' '.join([r['t'],str(int(done)),str(int(s[-1])),','.join(r['position']) if r['position'] is not None else '-',','.join(r['velocity']),','.join(r['point'])]))
            frames+=1;fields+=(0 if done else 2)+2+2+1+1;terminal+=done
    assert (len(samples)-1,frames,fields,terminal)==(512,7853,62170,327)
    out='\n'.join(fixture)+'\n';f=P/'spring.tsv'
    if '--generate' in sys.argv:f.write_text(out)
    else:assert f.read_text()==out
    print(json.dumps({'contexts':sum(counts),'heldOut':counts[1],'exactFields':sum(counts)*13,'springContexts':512,'springFrames':frames,'springFields':fields,'terminal':terminal}))
if __name__=='__main__':main()
