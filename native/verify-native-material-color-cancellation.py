"""Independent finite public powf controls and cancellation study, Pass 23.
The retained primitive table is evidence only, never runtime input.
"""
import argparse,collections,gzip,hashlib,importlib.util,json,struct,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];P=ROOT/'evidence/qualification/native-material-vector-v2'
sys.path.insert(0,str(ROOT/'native/environment'));sys.path.insert(0,str(P))
from power_interval import rounded_power,transfer_base,fmul,matrix_words,LMS,P3,color_range,hdr_range,key
from color_controls import cases,word,double
sha=lambda b:hashlib.sha256(b).hexdigest()
def read_json_gz(p):return json.loads(gzip.decompress(p.read_bytes()))
def words(x):return [int(w,16) for w in x]
def le(x):return list(struct.unpack('<'+str(len(x)//8)+'I',bytes.fromhex(x)))
def csv(x):return ','.join(f'{w:08x}' for w in x)
def flat(xs):return csv([v for q in xs for v in q])
def signed(w,exp,powfn):return powfn(w&0x7fffffff,exp)|(w&0x80000000)
def transfer(w,powfn):
    x=transfer_base(w)
    return fmul(w,0x3d9e8391) if x is None else signed(x|(w&0x80000000),0x4019999a,powfn)
def rgb(sp,ws,powfn):
    v=ws[:3] if sp==1 else [transfer(w,powfn) for w in ws[:3]]
    return matrix_words(v,P3) if sp==2 else v
def encode(ws,a,h,powfn):
    roots=[signed(w,0x3eaaaaab,powfn) for w in matrix_words(ws,LMS)]
    return [fmul(fmul(w,a),0x43000000) for w in roots]+[fmul(a,0x43000000),h]
def inside(xs,rs):return all(key(a)<=key(x)<=key(b) for x,(a,b) in zip(xs,rs))
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--capture',type=Path);args=parser.parse_args()
    receipt=json.loads((P/'receipt.json').read_text());r=receipt['colorCancellation']
    assert sha((ROOT/r['source']).read_bytes())==r['sourceSHA256']
    raw=(P/r['path']).read_bytes();assert sha(raw)==r['sha256'];raw=gzip.decompress(raw);assert sha(raw)==r['rawSHA256']
    cs=list(cases());assert len(cs)==1080
    input_bytes=''.join(str(sp)+' '+' '.join(map(double,v))+'\n' for _,_,_,sp,v in cs).encode()
    assert sha(input_bytes)==r['inputSHA256']
    rows=raw.decode().splitlines();assert len(rows)==len(cs)
    oldroot=P.parent/'native-color-resolution';oldchain=[]
    oldreceipt=json.loads((oldroot/'receipt.json').read_text())
    old=(oldroot/oldreceipt['batches']['chain']['path']).read_bytes()
    assert sha(old)==oldreceipt['batches']['chain']['sha256']
    for q in map(json.loads,gzip.decompress(old).splitlines()):
        oldchain.append(({'srgb':0,'linear':1,'p3':2}[q['space']],words(q['input']),words(q['r']),le(q['payload'])))
    assert len(oldchain)==3072
    hdrroot=P.parent/'native-hdr-producer';hr=json.loads((hdrroot/'receipt.json').read_text());oldhdr=[]
    for name in ('discovery','heldOut'):
        v=hr[name];p=hdrroot/v['path'];assert sha(p.read_bytes())==v['sha256']
        for q in read_json_gz(p)[1:]:
            for a,b in [('a','v'),('b','w')]:
                x=q[a];oldhdr.append((le(''.join(x[:4])),0 if x[4]=='nil' else le(x[4])[0],le(q[b])))
    for q in hr['mounted']['rows']:
        if q['kind']=='get':
            x=le(q['input']);h=x[4];oldhdr.append((x[:4],0 if h&0x7f800000==0x7f800000 else h,le(q['output'])))
    assert len(oldhdr)==10281
    table={};used=set()
    def batch(args_set):
        needed=sorted(set(args_set)-table.keys())
        if args.capture and needed:
            inp=''.join(f'{a:08x} {e:08x}\n' for a,e in needed).encode()
            a=subprocess.check_output([str(args.capture)],input=inp);b=subprocess.check_output([str(args.capture)],input=inp)
            assert a==b
            vals=words(a.decode().split());assert len(vals)==len(needed)
            table.update(zip(needed,vals))
        assert set(needed)<=table.keys()
    if not args.capture:
        t=receipt['powControls'];raw2=(P/t['path']).read_bytes();assert sha(raw2)==t['sha256']
        raw2=gzip.decompress(raw2);assert sha(raw2)==t['rawSHA256']
        for l in raw2.decode().splitlines():
            a,e,v=words(l.split());assert (a,e) not in table;table[a,e]=v
        assert sha((ROOT/t['source']).read_bytes())==t['sourceSHA256']
    def power(a,e):
        used.add((a,e));return table[a,e]
    ta=set()
    for sp,ws,_,_ in oldchain:
        if sp!=1:ta.update((b,0x4019999a) for w in ws[:3] if (b:=transfer_base(w)) is not None)
    for _,_,_,sp,v in cs:
        ta.update((b,0x4019999a) for w in map(word,v[:3]) if (b:=transfer_base(w)) is not None)
    batch(ta)
    roots=set()
    def root_args(x):roots.update((w&0x7fffffff,0x3eaaaaab) for w in matrix_words(x,LMS))
    for sp,ws,target,_ in oldchain:
        root_args(rgb(sp,ws,power));root_args(target[:3])
    for ws,_,_ in oldhdr:root_args(ws[:3])
    for _,_,_,sp,v in cs:root_args(rgb(sp,list(map(word,v[:4])),power))
    batch(roots)
    counts=collections.Counter();residuals=[];replay=[]
    def compare(kind,idx,z,target):
        counts[kind+'Fields']+=len(target)
        for i,(x,y) in enumerate(zip(z,target)):
            if x==y:counts[kind+'Exact']+=1
            else:residuals.append([kind,idx,i,f'{x:08x}',f'{y:08x}'])
    for i,(sp,ws,target,hdr) in enumerate(oldchain):
        r=rgb(sp,ws,power)
        compare('retainedColor',i,r+[ws[3]],target)
        compare('retainedChain',i,encode(r,ws[3],0,power),hdr)
        compare('retainedHDRFromNativeColor',i,encode(target[:3],target[3],0,power),hdr)
        compare('mathematicalChain',i,encode(rgb(sp,ws,rounded_power),ws[3],0,rounded_power),hdr)
    for i,(ws,h,target) in enumerate(oldhdr):
        compare('retainedHDR',i,encode(ws[:3],ws[3],h,power),target)
        compare('mathematicalHDR',i,encode(ws[:3],ws[3],h,rounded_power),target)
    for i,((label,mode,lane,sp,v),line) in enumerate(zip(cs,rows)):
        w=list(map(word,v));o=line.split();assert len(o)==28
        target=words(o[:4]);h=words(o[5:10]);correct=words(o[14:17]);lms=words(o[17:20]);roots_actual=words(o[20:23]);native=le(o[10])
        actual_rgb=rgb(sp,w[:4],power)
        assert correct==[transfer(x,power) for x in w[:3]]
        assert target==actual_rgb+[w[3]] and o[4]=='nil'
        assert h==actual_rgb+[fmul(fmul(w[3],w[4]),w[5]),w[7]]
        assert lms==matrix_words(actual_rgb,LMS)
        assert roots_actual==[signed(x,0x3eaaaaab,power) for x in lms]
        assert native==words(o[23:28])==encode(actual_rgb,h[3],h[4],power)
        cr=color_range(sp,w[:4]);direct=hdr_range([(x,x) for x in actual_rgb],h[3]);composed=hdr_range(cr,h[3])
        assert inside(actual_rgb,cr) and inside(native[:3],direct) and inside(native[:3],composed)
        math_rgb=rgb(sp,w[:4],rounded_power)
        compare('newMathematicalColor',i,math_rgb,actual_rgb)
        compare('newMathematicalHDR',i,encode(math_rgb,h[3],h[4],rounded_power),native)
        counts['newContexts']+=1;counts['new:'+label+':'+mode]+=1
        counts['newNativeFieldsExact']+=10
        if mode=='p3':counts['exactCancellation']+=key(actual_rgb[lane])==0
        else:counts['exactCancellation']+=key(lms[lane])==0
        replay.append(' '.join([str(sp),csv(w[:4]),csv(w[4:6]),f'{h[4]:08x}',csv(h[:4]),csv(native),flat(cr),flat(direct),flat(composed),csv(correct)]))
    assert used==set(table)
    # Retain exact finite primitive deviations, not a fitted output table.
    for (a,e),v in sorted(table.items()):
        canonical=rounded_power(a,e);assert abs(canonical-v)<=1,(a,e,v,canonical)
        counts['primitiveArguments']+=1;counts['primitiveNearestEven']+=canonical==v
    assert counts['retainedColorFields']==12288 and counts['retainedHDRFields']==51405 and counts['retainedChainFields']==15360
    report={'counts':dict(sorted(counts.items())),'residuals':residuals}
    out=json.dumps(report,indent=2)+'\n';tsv='\n'.join(replay)+'\n'
    if args.capture:
        table_raw=''.join(f'{a:08x} {e:08x} {v:08x}\n' for (a,e),v in sorted(table.items())).encode()
        f=P/'pow-controls.tsv.gz';f.write_bytes(gzip.compress(table_raw,mtime=0))
        receipt['powControls']={'path':f.name,'sha256':sha(f.read_bytes()),'rawSHA256':sha(table_raw),'replicates':2,'source':'native/environment/OwnedPow.c','sourceSHA256':sha((ROOT/'native/environment/OwnedPow.c').read_bytes())}
        (P/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
        (P/'color-summary.json').write_text(out);(P/'color-replay.tsv').write_text(tsv)
    else:
        assert (P/'color-summary.json').read_text()==out and (P/'color-replay.tsv').read_text()==tsv
    print(json.dumps(report['counts'],sort_keys=True))
    print('residual groups',dict(collections.Counter(q[0] for q in residuals)))
if __name__=='__main__':main()
