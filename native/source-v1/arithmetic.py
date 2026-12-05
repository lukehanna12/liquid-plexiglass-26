"""Independent signed integer/rational sampler replay on owned raw resource
operands. Reject competing product and return rounding candidates.
No private source selection, premultiplication or fused mip claim.
"""
import argparse,collections,math,struct,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/"evidence/qualification/native-source-v1"
def f32(x):return struct.unpack("<f",struct.pack("<f",x))[0]
def half(x):return struct.unpack("<e",struct.pack("<e",x))[0]
def bits(x):return struct.pack("<f",x)
def decode(x):
    a=abs(x)
    return math.copysign(a/12.92 if a<=.04045 else ((a+.055)/1.055)**2.4,x)
def half_away(x):
    a=abs(x)
    if not a:return 0.
    q=2**max(-24,math.floor(math.log2(a))-10)
    return math.copysign(math.floor(a/q+.5)*q,x)
def axis(u,n):
    z=max(0,min(n-1,f32(f32(u)*n)-.5))
    a=math.floor(z)
    return a,min(a+1,n-1),math.floor((z-a)*256+.5)
def weights(p,q,r):
    a=((256-p)*(256-q)*r+32)//64
    b=(p*(256-q)*r+32)//64
    return a,b,(256-p)*r*4-a,p*r*4-b
def unpack_levels(w,h,raw,fmt):
    ls=[]
    for i,r in enumerate(raw):
        b=bytes.fromhex(r)
        vals=[x[0]>>6 for x in struct.iter_unpack("<H",b)] if fmt>=552 else list(b)
        ls.append((max(1,w>>i),max(1,h>>i),vals))
    return ls
def products(ls,u,v,z,c,fmt):
    p=math.floor(max(0,min(len(ls)-1,half(f32(z))))*64)
    a,r=divmod(p,64)
    out=[]
    for i,t in [(a,64-r),(min(a+1,len(ls)-1),r)]:
        w,h,src=ls[i]
        x,X,p=axis(u,w);y,Y,q=axis(v,h)
        for xx,yy,weight in zip([x,X,x,X],[y,y,Y,Y],weights(p,q,t)):
            raw=src[(yy*w+xx)*4+c]
            if fmt==81 and c!=3:raw=math.floor(decode(raw/255)*4095+.5)
            elif fmt>=552:
                if c==3:raw=max(384,min(894,raw))
                elif fmt==553:raw=math.floor(decode((raw-384)/510)*8192+.5)
            out.append(raw*weight)
    return out
def value(ps,fmt,c,untruncated=False,xr_alpha_q4=False):
    if fmt>=552 and c==3:
        if xr_alpha_q4:return ((sum(ps)+2048)//4096-6144)/8160
        return ((sum(ps)+4096)//8192-3072)/4080
    if fmt==81 and c!=3:
        shift=0 if untruncated else 4
        return ((sum(p>>shift for p in ps)+(32768>>shift))>>(16-shift))/4095
    if fmt==553:
        shift=0 if untruncated else 7
        return ((sum(p>>shift for p in ps)+(32768>>shift))>>(16-shift))/8192
    if fmt==552:
        shift=0 if untruncated else 3
        return (((sum(p>>shift for p in ps)+(2048>>shift))>>(12-shift))-6144)/8160
    return ((sum(ps)+2048)//4096)/4080
def check():
    stats=collections.defaultdict(collections.Counter)
    for line in (E/"encoded-vectors.txt").read_text().splitlines():
        kind,split,fmt,w,h,n,*v=line.split(" ");fmt,w,h,n=map(int,(fmt,w,h,n))
        if fmt==115:continue # existing independent half arithmetic is in the pinned Oracle replay.
        ls=unpack_levels(w,h,v[:n],fmt)
        ps=struct.iter_unpack("<4f",bytes.fromhex(v[n]))
        fs=struct.iter_unpack("<4f",bytes.fromhex(v[n+1]))
        hs=struct.iter_unpack("<4e",bytes.fromhex(v[n+2]))
        d=stats[f"{split}/{fmt}"]
        for (u,v,z,_),float4,half4 in zip(ps,fs,hs):
            for c,actual_f,actual_h in zip([2,1,0,3],float4,half4):
                p=products(ls,u,v,z,c,fmt)
                val=value(p,fmt,c)
                assert bits(val)==bits(actual_f)
                narrow=half_away(val) if fmt==553 and c!=3 else half(val)
                assert struct.pack("<e",narrow)==struct.pack("<e",actual_h)
                d["exactFloatLanes"]+=1;d["exactHalfLanes"]+=1
                d["untruncatedProductResiduals"]+=bits(value(p,fmt,c,untruncated=True))!=bits(actual_f)
                d["xrAlphaQ4Residuals"]+=bits(value(p,fmt,c,xr_alpha_q4=True))!=bits(actual_f)
                d["nearestEvenHalfResiduals"]+=half(val)!=actual_h
    return dict(stats)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--write",action="store_true");a=p.parse_args()
    result=check();target=E/"arithmetic-receipt.json"
    if a.write:target.write_text(json.dumps(result,indent=2)+"\n")
    else:assert result==json.loads(target.read_text())
    print(json.dumps(result))
