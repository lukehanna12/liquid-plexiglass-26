"""Native resolved HDR default color producer and decoder replay."""
import collections,gzip,hashlib,json,math,struct,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'evidence/qualification/native-hdr-producer'
F=lambda v:struct.unpack('<f',struct.pack('<f',v))[0]
D=lambda w:struct.unpack('<f',bytes.fromhex(w))[0]
W=lambda x:struct.pack('<f',x).hex()
B=lambda x:struct.pack('>d',x).hex()
V=lambda w:struct.unpack('<5f',bytes.fromhex(w))
C=struct.unpack('<14f',bytes.fromhex('b10ed33e3bfd583e174d093f53422e3f09b9523df0f2db3d2d5ca23f8cb15340ab7482404406274062836c3e6ac1ae3e537f89bb3e13343f'))
def encode(a):
    r,g,b,alpha,h=a
    x=F(F(F(r*C[0])+F(g*C[2]))+F(b*C[4]))
    y=F(F(F(r*C[1])+F(g*C[3]))+F(b*C[5]))
    z=F(F(F(r*D('ecd7b43d'))+F(g*D('743d903e')))+F(b*D('4946213f')))
    return [F(F(math.copysign(F(abs(t)**F(1/3)),t)*alpha)*128) for t in [x,y,z]]+[F(alpha*128),0. if h is None else h]
def decode(v):
    a=F(v[3]/128);x,y,z=[F(t/128) for t in v[:3]]
    if a!=0:
        recip=F(1/a);x,y,z=[F(t*recip) for t in (x,y,z)]
    x,y,z=[F(t*F(t*t)) for t in [x,y,z]]
    r=F(F(F(x*C[8])-F(y*C[7]))+F(z*C[10]))
    g=F(F(F(y*C[9])-F(x*C[6]))-F(z*C[11]))
    b=F(F(z*D('1e93da3f'))+F(F(x*C[12])-F(y*C[13])))
    return [r,g,b,a,v[4] if v[4]>0 else None]
def raw(a):return [None if x=='nil' else D(x) for x in a]
def fmt(a):return ','.join('-' if x is None else B(x) for x in a)
def main():
    d=json.loads((P/'receipt.json').read_text());assert d['target']=='25F80 / Apple M2'
    for k,v in d['sourceSHA256'].items():assert hashlib.sha256((P/k).read_bytes()).hexdigest()==v
    for k in ('bodies','conversion','mounted'):assert d[k]['uuid']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
    assert d['constants']['bytes']=='b10ed33e3bfd583e174d093f53422e3f09b9523df0f2db3d2d5ca23f8cb15340ab7482404406274062836c3e6ac1ae3e537f89bb3e13343f'
    words={}
    for r in d['bodies']['rows']+d['conversion']['rows']:
        a,b=int(r['start'],16),int(r['end'],16);data=bytes.fromhex(r['bytes'])
        assert len(data)==b-a==len(r['instructions'])*4
        words.update({a+i:data[i:i+4].hex() for i in range(0,len(data),4)})
    tail=bytes.fromhex(d['constants']['setterTail'])
    assert hashlib.sha256(tail).hexdigest()=='f70fa3a3d0bc0f0f914cad81e17fd0d41208b4fc72f965e24a37c3b7c3a2959b'
    words.update({0x22d36fdf0+i:tail[i:i+4].hex() for i in range(0,len(tail),4)})
    # Pin complete retained byte ranges by digest, including branch selection,
    # premultiplication, unpremultiplication and metadata sentinel instructions.
    for r in d['bodies']['rows']+d['conversion']['rows']:
        assert hashlib.sha256(bytes.fromhex(r['bytes'])).hexdigest()==BODY_HASHES[r['start']]
    counts=collections.Counter();rows=[];max_error=0.
    def check_encode(a,v):
        nonlocal max_error
        out=encode(a)
        for x,y in zip(out,v):
            counts['forwardLanes']+=1;counts['forwardExact']+=W(x)==W(y)
            e=abs(x-y)/max(1.,abs(y));max_error=max(max_error,e)
            assert e<=2e-7
        rows.append('E '+fmt(a)+' '+fmt(v))
    def check_decode(v,a):
        out=decode(v);assert fmt(out)==fmt(a),(v,a,out)
        counts['inverseLanes']+=5;rows.append('D '+fmt(v)+' '+fmt(a))
    for name in ('discovery','heldOut'):
        f=d[name];data=(P/f['path']).read_bytes();assert hashlib.sha256(data).hexdigest()==f['sha256']
        batch=json.loads(gzip.decompress(data))
        assert batch[0]=={'kind':'zero','v':'00'*20,'norm':'00'*8}
        for q in batch[1:]:
            counts['contexts']+=1;a,b=V(q['v']),V(q['w'])
            check_encode(raw(q['a']),a);check_encode(raw(q['b']),b)
            for key,out in [('v','roundtrip'),('sum','sumDecoded'),('diff','diffDecoded'),('scale','scaleDecoded')]:
                check_decode(V(q[key]),raw(q[out]))
            for op in ('sum','diff'):
                z=[F(x+y if op=='sum' else x-y) for x,y in zip(a[:4],b[:4])]+[a[4] if a[4]>b[4] else b[4]]
                assert struct.pack('<5f',*z).hex()==q[op]
                rows.append('A '+str(int(op=='diff'))+' '+fmt(a)+' '+fmt(b)+' '+fmt(z))
                counts['combine']+=1
            factor=struct.unpack('<d',bytes.fromhex(q['factor']))[0]
            z=[F(x*F(factor)) for x in a[:4]]+[a[4]]
            assert struct.pack('<5f',*z).hex()==q['scale']
            rows.append('S '+fmt(a)+' '+B(factor)+' '+fmt(z));counts['scale']+=1
            assert (a==b)==q['equal'];counts['equality']+=1
            t=[F(x*x) for x in a[:4]]
            n=((t[2]+t[3])+t[1])+t[0]
            assert struct.pack('<d',n).hex()==q['norm']
            rows.append('N '+fmt(a)+' '+B(n));counts['norm']+=1
            counts['distinctMetadata']+=a[4]!=b[4]
    for q in d['mounted']['rows']:
        a,b=V(q['input']),V(q['output'])
        if q['kind']=='get':
            a=list(a);a[4]=None if math.isnan(a[4]) else a[4]
            check_encode(a,b);counts['mountedGet']+=1
        else:
            b=list(b);b[4]=None if math.isnan(b[4]) else b[4]
            check_decode(a,b);counts['mountedSet']+=1
    assert not d['mounted']['errors']
    assert counts['forwardExact']>=51000
    assert {k:v for k,v in counts.items() if k!='forwardExact'}=={'contexts':5120,'forwardLanes':51405,'inverseLanes':102565,'combine':10240,'scale':5120,'equality':5120,'norm':5120,'distinctMetadata':4392,'mountedGet':41,'mountedSet':33},counts
    out='\n'.join(rows)+'\n';path=P/'replay.tsv'
    if '--generate' in sys.argv:path.write_text(out)
    else:assert path.read_text()==out
    print(json.dumps(dict(counts),sort_keys=True),max_error)
BODY_HASHES={'0x22d6d0914': 'f4050ba616b6128c112d606947466039f257a328c114b0b016311ce401a4c5f8', '0x22d6d09f4': '706859e4b1205b63baf28d5f40cf5eabdcc977b3ad26c43d5ee1310becb814f2', '0x22d36f8c4': '36c56c296b7e414ec0fd53b608d01b75a8a2627c4e81013ad91a5c43fef18a3c', '0x22d36fba8': '09254e589385ebaef392987d2879eeb34ca149698682ca6d97ee22faf8967b7c'}
if __name__=='__main__':main()
