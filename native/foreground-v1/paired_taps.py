"""Factor the same seven texel-center inputs into separate native observations."""
import collections
import itertools
import json
import pathlib
import struct
import sys
from foreground import DATA, h, f, word, EPS, THIRD, SEVENTH
from taps import cases as tap_cases, source, eval_candidate

D=DATA/'paired-taps'

def cases():
    rows=[]
    for base in tap_cases():
        if not base['name'].startswith('pattern-'):continue
        p=[struct.unpack('<4e',bytes.fromhex(s)) for s in base['pixels']]
        for mode in ('base','base-edr','base-atten','base-both','straight','straight-edr','straight-atten','straight-both','reciprocal','alpha','opaque'):
            c=dict(base)
            edr=base['edr'] if mode.endswith(('-edr','-both')) else 1.
            op=base['op'] if mode.endswith(('-atten','-both')) else 0.
            pixels=p
            if mode.startswith('straight'):
                pixels=[[h(v/max(a,EPS)) for v in (r,g,b)]+[1.] for r,g,b,a in p]
            elif mode=='reciprocal':
                pixels=[[h(v*h(1/max(a,EPS))) for v in (r,g,b)]+[1.] for r,g,b,a in p]
            elif mode=='alpha':
                pixels=[[0.,0.,0.,a] for r,g,b,a in p]
            elif mode=='opaque':
                pixels=[[r,g,b,1.] for r,g,b,a in p]
            u=bytearray.fromhex(c['uniform']);struct.pack_into('<2f',u,104,op,op)
            c.update(name=base['name']+'-'+mode,uniform=u.hex(),edr=edr,op=op,
                     pixels=[struct.pack('<4e',*v).hex() for v in pixels],
                     sourceFiles=[base['name']+'-'+mode+'.bin'])
            rows.append(c)
    return rows

def build():
    D.mkdir(exist_ok=True)
    cs=cases()
    for c in cs:(D/c['sourceFiles'][0]).write_bytes(source(c))
    (D/'cases.json').write_text(json.dumps(cs,indent=2)+'\n')

def capture(a,b):
    rows=[]
    for c in cases():
        x,y=[(pathlib.Path(p)/(c['name']+'.bin')).read_bytes() for p in [a,b]]
        assert len(x)==2048 and x==y and x==x[:8]*256,c['name']
        rows.append(dict(name=c['name'],first=x[:8].hex(),repeat=y[:8].hex()))
    (D/'readbacks.json').write_text(json.dumps(rows,indent=2)+'\n')

def analyze():
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    rows=json.loads((D/'readbacks.json').read_text());assert [r['name'] for r in rows]==[c['name'] for c in cs]
    obs={}
    for c,r in zip(cs,rows):
        assert r['first']==r['repeat'] and (D/c['sourceFiles'][0]).read_bytes()==source(c)
        obs[c['name']]=struct.unpack('<4e',bytes.fromhex(r['first']))
    stats={}
    for c in cs:
        mode=c['name'].split('-',2)[2];group='heldout' if c['heldout'] else 'discovery'
        for key in itertools.product(('half','reciprocal','float'),('float','half'),('half','fused','float'),('float','half'),('air','late','combined')):
            s=stats.setdefault((mode,group,'/'.join(key)),dict(words=0,exact=0))
            want=[word(v) for v in obs[c['name']]]
            got=eval_candidate(c,*key);s['words']+=4;s['exact']+=sum(a==b for a,b in zip(got,want))
    # Interventions compare outputs with no coefficient fitting. For the
    # opaque straight route output before EDR/attenuation is observed.
    interventions=collections.defaultdict(lambda:dict(words=0,exact=0))
    for base in tap_cases():
        if not base['name'].startswith('pattern-'):continue
        p=base['name'];group='heldout' if base['heldout'] else 'discovery'
        a=obs[p+'-alpha'][3];edr=h(base['edr']);att=h(1-base['op'])
        for source_mode in ('straight','reciprocal'):
            v=obs[p+'-'+source_mode]
            for mode,scale in [('base',a),('base-edr',h(a*edr)),('base-atten',h(a*att)),('base-both',h(h(a*edr)*att))]:
                want=obs[p+'-'+mode]
                for label,out in [('scale', [h(x*scale) for x in v[:3]]),('late',[h(h(x*(edr if mode.endswith(('-edr','-both')) else 1))*h(a*(att if mode.endswith(('-atten','-both')) else 1))) for x in v[:3]])]:
                    s=interventions[(group,source_mode,mode,label)];s['words']+=3;s['exact']+=sum(x==y for x,y in zip(out,want))
        for mode,expected in [('base',a),('base-edr',a),('base-atten',h(a*att)),('base-both',h(a*att))]:
            s=interventions[(group,'alpha',mode,'alpha')];s['words']+=1;s['exact']+=expected==obs[p+'-'+mode][3]
    return dict(cases=len(cs),repeatWords=len(cs)*1024,distinctOutputs=len(set(obs.values())),candidates={'/'.join(k):v for k,v in stats.items()},interventions={'/'.join(k):v for k,v in interventions.items()},scope='Same-input seven-tap factorization with native straight, alpha, EDR and attenuation interventions; no source lineage or ISA proof.')

if __name__=='__main__':
    if sys.argv[1:]==['--build']:build()
    elif sys.argv[1:2]==['--capture']:capture(*sys.argv[2:])
    else:
        r=analyze()
        if '--write' in sys.argv:(D/'receipt.json').write_text(json.dumps(r,separators=(',',':'))+'\n')
        else:assert r==json.loads((D/'receipt.json').read_text())
        print({k:v for k,v in r.items() if k not in ('candidates','interventions')})
        for mode in ('base','straight','reciprocal','alpha','opaque','base-edr','base-atten','base-both','straight-edr','straight-atten','straight-both'):
            for group in ('discovery','heldout'):
                k,v=max(((k,v) for k,v in r['candidates'].items() if k.startswith(mode+'/'+group+'/')),key=lambda kv:kv[1]['exact'])
                print(k,v)
        print('paired',json.dumps(r['interventions']))
