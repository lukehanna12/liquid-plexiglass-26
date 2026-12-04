"""Verify native family merge dispatch and explicit previous-position handoff."""
import collections, hashlib, importlib.util, json, struct, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'evidence/qualification/native-cross-merge'
spec=importlib.util.spec_from_file_location('spring_batch',ROOT/'native/verify-native-spring-batch.py')
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
def decode(w,kind):
    if kind=='pair':return list(map(base.D,w))
    if kind=='float':return [struct.unpack('>f',bytes.fromhex(w))[0]]
    return [base.D(w)]
def main():
    d=json.loads((P/'receipt.json').read_text())
    assert d['target']=='25F80 / Apple M2'
    for path,h in d['sourceSHA256'].items():assert hashlib.sha256((P/path).read_bytes()).hexdigest()==h
    families={'spring','springDuration','linear','easeIn','easeOut','easeInOut','timingCurve','interpolatingSpring'}
    fluid={'spring','springDuration'}
    policy=collections.Counter()
    for row in d['policy']:
        assert row['old'] in families and row['new'] in families
        assert row['merged']==(row['new'] in fluid)
        policy[row['old'],row['new']]+=1
    assert len(policy)==64 and set(policy.values())=={15}
    kinds={'double':'scalar64','float':'scalar32','pair':'pair64'}
    counts=collections.Counter();fixture=[]
    for q in d['runs']:
        kind=q['kind'];p=decode(q['sample'],kind);n=len(p);t=base.D(q['time']);x=q['target']
        target=list(map(base.D,x)) if kind=='pair' else [base.F(base.D(x)) if kind=='float' else base.D(x)]
        assert q['old'] in families-fluid and q['merged']
        s=(p,[0.]*n,[0.]*n,t,t,0.,q['complete'])
        fixture.append('Z '+kinds[kind])
        fixture.append('I '+base.csv(q['sample'])+' '+q['time']+' '+str(int(q['complete'])))
        params=(base.D(q['response']),.8,.1)
        counts['contexts']+=1
        for row in q['after']:
            s,done=base.advance(s,target,*params,base.D(row['t']),kind)
            assert row['position']==(None if done else base.words(s[0],kind))
            assert row['velocity']==base.words(s[1],kind)
            assert row['complete']==s[-1]
            fixture.append('A '+' '.join([*map(base.W,params),base.csv(x),row['t'],str(int(done)),str(int(s[-1])),base.csv(row['position']) if row['position'] is not None else '-',base.csv(row['velocity'])]))
            counts[kind]+=1
    assert counts=={'contexts':810,'double':1866,'float':1866,'pair':1980},counts
    fixture='\n'.join(fixture)+'\n'
    if '--generate' in sys.argv:(P/'replay.tsv').write_text(fixture)
    else:assert (P/'replay.tsv').read_text()==fixture
    print(json.dumps(dict(counts),sort_keys=True),'; 960 native family dispatch decisions')
if __name__=='__main__':main()
