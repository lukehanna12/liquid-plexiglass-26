#!/usr/bin/env python3
"""Join observed button CA matrix words to owned target fragment draws."""
import gzip, hashlib, json, pathlib, struct, sys
ROOT=pathlib.Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-owned-hover-v3'
sys.path.insert(0,str(ROOT/'native/appearance-finite-v1'))
from replay import vibrant
def bits(x): return struct.unpack('<H',struct.pack('<e',x))[0]
def dec(x): return struct.unpack('<e',struct.pack('<H',x))[0]
def digest(b): return hashlib.sha256(b).hexdigest()
def canonical(x): return json.dumps(x,sort_keys=True,separators=(',',':')).encode()
def cases():
    result=[]
    for row in (E/'optical.tsv').read_text().splitlines():
        suite,stage,scheme,event,inside,pressed,clicks,text,overlay=row.split('\t')
        n=int(stage)
        def texture(offset):
            values=[]
            for i in range(128):
                a=[.25,.5,.75,1][(i+n+offset)%4]
                values.extend(bits(v) for v in [a*((i+offset+n)%7+1)/8,a*((i*3+offset+2)%7+1)/8,a*((i*5+offset+4)%7+1)/8,a])
            return values
        src,dst=texture(3),texture(0)
        for layer,word in [('text',text),('overlay',overlay),('counter',overlay)]:
            if word=='-': continue
            m=list(struct.unpack('<20f',bytes.fromhex(word)))
            if layer=='counter': m[18]=0
            u=[0]*128
            u[48:68]=[bits(m[r*5+c]) for c in range(5) for r in range(4)]
            u[68:70]=[bits(1 if n%2 else 0),bits(n%2)]
            name=f'{suite}-{stage}-{layer}'
            kind='vibrant' if layer=='text' else 'backdrop'
            result.append((suite,stage,scheme,layer,dict(name=name,kind=kind,uniform=u,color=[0,0,0,bits([.25,.5,.75,1][n%4])],sampled=src,destination=dst)))
    return result
def verify(raw):
    rows=[]; outputs={}; changed=0
    cs=cases()
    assert len(raw)==len(cs)==104
    for suite,stage,scheme,layer,c in cs:
        b=bytes.fromhex(raw[c['name']]); assert len(b)==1024
        words=struct.unpack('<512H',b)
        outputs[c['name']]=words
        for i in range(0,512,4):
            actual=words[i:i+4]; predicted=vibrant(c,i)
            assert actual==predicted,(c['name'],i,actual,predicted)
            src=(c['destination'] if layer=='text' else c['sampled'])[i:i+4]
            dst=c['destination'][i:i+4]
            rows.append('\t'.join(map(str,[suite,stage,scheme,layer,c['color'][3],*c['uniform'][68:70],*src,*dst,*actual])))
        if layer=='counter':
            changed+=sum(a!=b for a,b in zip(words,outputs[c['name'].replace('-counter','-overlay')]))
    assert changed>0
    return ('\n'.join(rows)+'\n').encode(),changed
def main():
    cs=cases()
    if sys.argv[1:2]==['--prepare']:
        pathlib.Path(sys.argv[2]).write_bytes(canonical([c for *_,c in cs]));return
    path=E/'shader-readbacks.json.gz'
    if sys.argv[1:2]==['--capture']:
        a,b=map(pathlib.Path,sys.argv[2:4])
        raw={}
        for *_,c in cs:
            name=c['name']; x=(a/(name+'.bin')).read_bytes();y=(b/(name+'.bin')).read_bytes()
            assert x==y,name
            raw[name]=x.hex()
        runtime,changed=verify(raw)
        path.write_bytes(gzip.compress(canonical(raw),mtime=0))
        (E/'shader-runtime.tsv').write_bytes(runtime)
        receipt=dict(schema=1,build=sys.argv[4],device='Apple M2',metallibSHA256=sys.argv[5],probeSHA256=digest((ROOT/'native/appearance-finite-v1/Probe.swift').read_bytes()),inputSHA256=digest(canonical([c for *_,c in cs])),readbacksSHA256=digest(path.read_bytes()),runtimeSHA256=digest(runtime),opticalTSVSHA256=digest((E/'optical.tsv').read_bytes()),draws=len(cs)*2,cases=len(cs),comparedWords=len(cs)*512,changedCounterfactualWords=changed,scope='Observed CA text/press-overlay matrices transported explicitly to target fixed_frag_lph_cph; authored coverage, source/destination textures and clamp. Not compositor binding or full window output.')
        (E/'shader-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    else:
        raw=json.loads(gzip.decompress(path.read_bytes()))
        runtime,changed=verify(raw)
        receipt=json.loads((E/'shader-receipt.json').read_text())
        assert receipt['build']=='25F80' and receipt['device']=='Apple M2'
        assert receipt['probeSHA256']==digest((ROOT/'native/appearance-finite-v1/Probe.swift').read_bytes())
        assert receipt['inputSHA256']==digest(canonical([c for *_,c in cs]))
        assert receipt['readbacksSHA256']==digest(path.read_bytes())
        assert receipt['runtimeSHA256']==digest(runtime) and runtime==(E/'shader-runtime.tsv').read_bytes()
        assert receipt['opticalTSVSHA256']==digest((E/'optical.tsv').read_bytes())
        assert receipt['comparedWords']==len(cs)*512 and receipt['draws']==len(cs)*2 and receipt['changedCounterfactualWords']==changed
    print('native optical join:',len(cs),'cases',len(cs)*512,'exact words,',changed,'changed counterfactual words')
if __name__=='__main__':main()
