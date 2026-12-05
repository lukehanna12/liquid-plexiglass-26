"""Independent replay of actual owned renderer CPU stores, logical grid calls and uploads."""
import argparse, collections, hashlib, json, math, pathlib, struct, subprocess, tempfile
from cases import cases
from fractions import Fraction
def fused(a,b,c):
    q=Fraction(a)*Fraction(b)+Fraction(c)
    return float(q) if q else (a*b+c if (a==0 or b==0) and c==0 else 0.)
ROOT=pathlib.Path(__file__).resolve().parents[2]
DIR=ROOT/'evidence/qualification/native-prefix-v1'
BODY=ROOT/'evidence/qualification/native-sdf-joins/emit_sdf_bounds_internal.bin'
SHA='69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42'
UUID='C57B87A6-283C-3588-87EF-145BBEE8E257'
def digest(b):return hashlib.sha256(b).hexdigest()
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def pack(fmt,*x):return struct.pack('<'+fmt,*x).hex()
def unpack(fmt,x):return struct.unpack('<'+fmt,bytes.fromhex(x))
def rect(x):return unpack('4d',x)
def axis(face,shift,scale,h,threshold,i,split):
    a,b=face[i],face[i]+face[i+2]
    lo,hi=f(min(a,shift[i])),f(max(b,shift[i]+shift[i+2]))
    pos=[lo,a];sdf=[f(fused(lo-a,scale,-h)),-h]
    if split:
        cut=f(min(threshold,h));step=f(cut/scale)
        pos.extend([a+step,b-step]);sdf.extend([f(-h+cut),f(h-cut)])
    pos.extend([b,hi]);sdf.extend([h,f(fused(hi-b,scale,h))])
    return pack(str(len(pos))+'d',*pos),pack(str(len(sdf))+'f',*sdf)
def compute():
    body=BODY.read_bytes();assert len(body)==2932 and digest(body)==SHA
    # Source-bound store/call and dispatch words; the complete body digest pins context.
    offsets=[0x7c,0x80,0x124,0x260,0x2ec,0x338,0x340,0x4b0,0x52c,0x5a4,0x5c0,0x5cc,0x5d0,0x5d8,0x5e0,0x5e8,0x5f0,0x5f8,0x5fc,0x600,0x604,0x60c,0x614,0x61c,0x62c,0x630,0x634,0x638,0x644,0x648,0x674,0x7a4,0x7c8,0x7d0,0x7dc,0x7f4,0x800,0x804,0x820,0x824,0x924,0x944,0x948,0x954,0x9f8,0xa14,0xa78,0xac8,0xaec,0xafc,0xb08,0xb20]
    counts=collections.Counter();groups={};lines=[]
    for group,inputs in [('public',list(cases())),('diagnostic',[[],['--asymmetric']])]:
        raw=(DIR/(group+'.jsonl')).read_bytes();rs=[json.loads(x) for x in raw.splitlines()]
        assert len(rs)==2*len(inputs)
        c=collections.Counter()
        for i,inp in enumerate(inputs):
            a,b=rs[2*i:2*i+2];assert a['id']==b['id']==i and a['input']==b['input']==inp and a['repeat']==0 and b['repeat']==1
            assert a['trace']==b['trace'] and a['model']==b['model']
            for run in [a,b]:
                t=run['trace'];assert t['uuid']==UUID and t['state']==10
                c['processes']+=1
                if not t['rows']:c['no_completed_invocation']+=1
                for r in t['rows']:
                    assert r['flagsHigh']==144 and r['clipAccepted'] and not r['backend'] and r['surfacePresent'] and r['shifted']
                    scale=r['areaScale'];assert scale==1
                    face,shift,union=map(rect,[r['faceHex'],r['shiftHex'],r['unionHex']])
                    assert face==tuple(r['source']) and r['outsets']==[0,0]
                    assert shift==(face[0]+r['offset'][0],face[1]+r['offset'][1],face[2],face[3])
                    low=[min(face[j],shift[j]) for j in range(2)]
                    high=[max(face[j]+face[j+2],shift[j]+shift[j+2]) for j in range(2)]
                    assert union==(*low,*(high[j]-low[j] for j in range(2)))
                    s=r['selection'];mode=s['mode'];flags=s['shapeFlags'];assert s['cacheFlagByte']==0 and flags in (0,1)
                    assert r['normalMatrixHex']==pack('4f',1,0,0,1)
                    hw,hh=[f(f(x*scale)*.5) for x in face[2:]]
                    assert r['unInsetHalf']==[hw,hh]
                    assert r['assemblyHex']==r['initialPrefix']
                    if mode==4:
                        radius=max(unpack('f',s['radiusWord'])[0],f(.01));assert radius==s['radius'] and not s['indirectPresent']
                        scaled=radius*scale;extent=scaled*(1.528665 if flags else 1.)
                        lanes=[f(max(0,min(1,f(h+h)*(-1.4457785185174858)/extent+2.8915570370349716))) for h in [hw,hh]] if flags else [1.,1.]
                        # Constants are decoded from the retained exact binary64 words.
                        neg=struct.unpack('>d',bytes.fromhex('bff721e8a7a4b61b'))[0];pos=struct.unpack('>d',bytes.fromhex('400721e8a7a4b61b'))[0]
                        if flags:lanes=[f(max(0,min(1,f(h+h)*neg/extent+pos))) for h in [hw,hh]]
                        lanes += [f(scaled),0.]
                        rawshape=[radius,0,0,0]
                    else:
                        assert mode==5 and group=='diagnostic' and i==1 and s['indirectPresent']
                        rawshape=s['normalized'];lanes=[f(v*scale) for v in rawshape];extent=max(lanes)*(1.528665 if flags else 1.)
                        if flags:lanes=[-v for v in lanes]
                    prefix=pack('12f',hw,hh,mode,0,1,0,0,1,*lanes)
                    assert prefix==r['initialPrefix'],(group,i,prefix,r['initialPrefix'])
                    assert extent==r['extent']==r['threshold'] and r['splitComparator']==[extent,max(hw,hh)]
                    split=extent<max(hw,hh);route='split-shifted' if split else 'whole-shifted';n=6 if split else 4
                    assert len(r['grid'])==1;g=r['grid'][0];assert g['count']==n and g['site']==('0x7a4' if split else '0x924')
                    x,sx=axis(face,shift,scale,hw,extent,0,split);y,sy=axis(face,shift,scale,hh,extent,1,split)
                    assert (x,y,sx,sy)==(g['x'],g['y'],g['sdfX'],g['sdfY']),(group,i,g,(x,y,sx,sy))
                    schedule=[(mode,16,36,'0x7c8'),(-mode,64,36,'0x7f4'),(mode-4,20,36,'0xb20')] if split else [(mode,4,16,'0x944'),(-mode,32,16,'0xb20')]
                    assert len(schedule)==len(r['draw'])==len(r['uploads'])
                    template=r['uploads'][0]['hex'];assert len(template)==528
                    expected=[]
                    for (m,a3,a4,site),d,u in zip(schedule,r['draw'],r['uploads']):
                        p=prefix[:16]+pack('f',m)+prefix[24:];binding=p+template[96:]
                        assert d==dict(site=site,arg3=a3,arg4=a4,prefix=p)
                        assert u==dict(size=264,alignment=16,hex=binding)
                        expected.append(f'{m},{a3},{a4},{binding}')
                        c['upload_bytes']+=264;c['uploads']+=1;c[f'mode_{m}']+=1
                    # Pass input/expected outputs in one portable row for C/JS/Rust.
                    lines.append(' '.join([str(mode),str(flags),str(scale),','.join(map(str,rawshape)),','.join(map(str,face)),','.join(map(str,shift)),','.join(map(str,union)),str(extent),route,prefix,x,y,sx,sy,template,';'.join(expected)]))
                    c['invocations']+=1;c[route]+=1;c['prefix_bytes']+=48;c['grid_double_words']+=2*n;c['grid_float_words']+=2*n
        counts.update(c);groups[group]=dict(sha256=digest(raw),counts=dict(c))
    replay=('\n'.join(lines)+'\n').encode()
    sources=['native/prefix/trace.py','native/prefix/cases.py','native/prefix/verify.py','native/prefix/Probe.c','native/prefix/live.py','native/radius/PublicMaterializer.swift','native/sdf-materializer/Probe.swift','native/sdf-materializer/corners.m','native/sdf-materializer/corners.h']
    rec=dict(schema='lp26-native-prefix-binding-v1',target='25F80 / Apple M2/G14G',function_sha256=SHA,uuid=UUID,checked_instructions={hex(o):hex(struct.unpack_from('<I',body,o)[0]) for o in offsets},groups=groups,counts=dict(counts),replay_sha256=digest(replay),sources={p:digest((ROOT/p).read_bytes()) for p in sources})
    return rec,replay
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--write',action='store_true');args=ap.parse_args()
    rec,replay=compute()
    if args.write:
        (DIR/'receipt.json').write_text(json.dumps(rec,indent=2)+'\n');(DIR/'replay.tsv').write_bytes(replay)
    else:
        assert rec==json.loads((DIR/'receipt.json').read_text()) and replay==(DIR/'replay.tsv').read_bytes()
    with tempfile.TemporaryDirectory(prefix='lp26-prefix-c-') as tmp:
        exe=pathlib.Path(tmp)/'probe';subprocess.run(['cc','-std=c11','-O2','-ffp-contract=off','-fno-fast-math',str(ROOT/'native/prefix/Probe.c'),'-lm','-o',str(exe)],check=True)
        subprocess.run([str(exe),str(DIR/'replay.tsv')],check=True)
    print(json.dumps(rec))
if __name__=='__main__':main()
