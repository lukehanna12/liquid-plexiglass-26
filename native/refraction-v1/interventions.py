"""Paired same-texture and same-coordinate native interventions, no image fitting."""
import argparse
import gzip
import hashlib
import json
import pathlib
import struct
from cases import DATA, cases

D=DATA/'interventions'
def generate():
    originals={c['name']:c for c in cases()}
    result=[]
    for profile in ['inner','outer','threshold','normal','reverse','held']:
        for seed in [0,2]:
            orig=originals[f'{profile}-{seed}']
            for intervention in ['base','zero-inner','zero-outer','zero-opacity','simple']:
                c=dict(orig)
                b=bytearray.fromhex(c['uniform'])
                if intervention=='zero-inner':struct.pack_into('<f',b,64,0)
                if intervention=='zero-outer':struct.pack_into('<f',b,72,0)
                if intervention=='zero-opacity':struct.pack_into('<e',b,240,0)
                if intervention=='simple':struct.pack_into('<e',b,256,0)
                c['uniform']=b.hex();c['name']=f'{profile}-{seed}-{intervention}'
                result.append(c)
    return result

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--generate',action='store_true')
    p.add_argument('--capture',nargs=2,type=pathlib.Path)
    a=p.parse_args()
    cs=generate()
    if a.generate:
        D.mkdir(exist_ok=True)
        (D/'cases.json').write_text(json.dumps(cs,indent=2)+'\n')
        return
    assert json.loads((D/'cases.json').read_text())==cs
    if a.capture:
        rows=[]
        for c in cs:
            name=c['name'];x,y=[(d/(name+'.bin')).read_bytes() for d in a.capture]
            assert len(x)==2048 and x==y
            rows.append(dict(name=name,hex=x.hex(),repeat=y.hex()))
        (D/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
    rows=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()))
    assert [r['name'] for r in rows]==[c['name'] for c in cs]
    assert all(r['hex']==r['repeat'] and len(bytes.fromhex(r['hex']))==2048 for r in rows)
    old={r['name']:r['first'] for r in json.loads(gzip.decompress((DATA/'readbacks.json.gz').read_bytes()))}
    byname={r['name']:r['hex'] for r in rows}
    report={}
    for profile in ['inner','outer','threshold','normal','reverse','held']:
        for seed in [0,2]:
            group=f'{profile}-{seed}'
            assert byname[group+'-base']==old[group]
            baseline=struct.unpack('<1024H',bytes.fromhex(byname[group+'-base']))
            out={}
            for intervention in ['zero-inner','zero-outer','zero-opacity','simple']:
                current=struct.unpack('<1024H',bytes.fromhex(byname[group+'-'+intervention]))
                diff=[i for i,(x,y) in enumerate(zip(baseline,current)) if x!=y]
                out[intervention]={'words':len(diff),'pixels':len(set(i//4 for i in diff))}
            if profile=='inner':
                assert out['zero-outer']['words']==out['zero-opacity']['words']==0
                assert out['zero-inner']['words']>0
            elif profile=='outer':
                assert out['zero-inner']['words']==0
                assert out['zero-outer']['words']>0 and out['zero-opacity']['words']>0
            else:
                assert all(out[k]['words']>0 for k in ('zero-inner','zero-outer','zero-opacity'))
            report[group]=out
    receipt={'cases':len(cs),'repeats':2,'wordsPerRun':len(cs)*1024,'pairedChanges':report,'source':'same original owned texture bytes and vertex operands; one uniform field changed','sha256':hashlib.sha256((D/'readbacks.json.gz').read_bytes()).hexdigest()}
    if a.capture:(D/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    else:assert receipt==json.loads((D/'receipt.json').read_text())
    print(json.dumps(receipt))
if __name__=='__main__':main()
