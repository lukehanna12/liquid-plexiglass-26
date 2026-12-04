"""Replay native public spring constructor parameters, including nonfinite rejection."""
import hashlib,json,math,struct,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'evidence/qualification/native-spring-parameters'
D=lambda x:struct.unpack('>d',bytes.fromhex(x))[0]
W=lambda x:struct.pack('>d',x).hex()
def main():
    d=json.loads((P/'receipt.json').read_text())
    assert d['target']=='25F80 / Apple M2'
    assert hashlib.sha256((P/'Parameters.swift').read_bytes()).hexdigest()==d['sourceSHA256']
    fixture=[];valid=invalid=0
    for r in d['runs']:
        b=D(r['bounce'])+(.15 if r['interactive'] else 0.)
        fraction=math.inf if b<=-1 else 1/(b+1) if b<0 else 1-min(b,1.)
        assert r['fields']=={'response':r['duration'],'blendDuration':r['blend'],'dampingFraction':W(fraction)}
        fixture.append(' '.join([r['duration'],r['bounce'],r['blend'],str(int(r['interactive'])),W(fraction) if math.isfinite(fraction) else '-']))
        if math.isfinite(fraction):valid+=1
        else:invalid+=1
    assert (valid,invalid)==(1224,144)
    fixture='\n'.join(fixture)+'\n'
    if '--generate' in sys.argv:(P/'replay.tsv').write_text(fixture)
    else:assert (P/'replay.tsv').read_text()==fixture
    print('1368 native parameter triples: 1224 finite, 144 nonfinite damping rejections')
if __name__=='__main__':main()
