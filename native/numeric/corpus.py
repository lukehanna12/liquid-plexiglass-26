"""Deterministic discovery and held-out controls fixed before target execution."""
import random
import struct
from exact import evaluate

def bits(x,w):
    return int.from_bytes(struct.pack(">f" if w==32 else ">d",x),"big")

def finite_word(r,w):
    while True:
        a=r.getrandbits(w)
        if (a >> (23 if w==32 else 52)) & (255 if w==32 else 2047) != (255 if w==32 else 2047):
            return a

def cases():
    rows=[]
    for phase,seed in (("discovery",0x25f80),("heldout",0x614732)):
        r=random.Random(seed)
        for w,op in ((32,0),(64,1)):
            fb=23 if w==32 else 52
            sign=1<<(w-1)
            maximum=0x7f7fffff if w==32 else 0x7fefffffffffffff
            edge=[0,sign,1,sign|1,(1<<fb)-1,1<<fb,bits(1,w),bits(-1,w),maximum,maximum|sign]
            for a in edge:
                for b in edge:
                    for c in (0,sign,1,sign|1,bits(1,w),bits(-1,w)):
                        rows.append((phase,op,a,b,c))
            for _ in range(700):
                a,b,c=[finite_word(r,w) for _ in range(3)]
                rows.append((phase,op,a,b,c))
            # Exact product cancellation and adjacent addend words.
            for _ in range(400):
                a=bits(r.uniform(-8,8),w); b=bits(r.uniform(-8,8),w)
                av=struct.unpack(">f" if w==32 else ">d",a.to_bytes(w//8,"big"))[0]
                bv=struct.unpack(">f" if w==32 else ">d",b.to_bytes(w//8,"big"))[0]
                c=bits(-av*bv,w)
                for delta in (-1,0,1):
                    rows.append((phase,op,a,b,c+delta))
        # F32 fused overflow midpoint with tiny addend on both sides.
        # (31 * 1082401) * 2^103 == 2^128 - 2^103.
        a=bits(31*2.**50,32); b=bits(1082401*2.**53,32)
        for s in (0,1<<31):
            for c in (0,1,0x80000001,bits(2.**75,32),bits(-2.**75,32)):
                rows.append((phase,0,a^s,b,c))
        for op in (3,4,5,9,10):
            for _ in range(300):
                a,b=finite_word(r,32),finite_word(r,32)
                if op==5 and b&0x7fffffff==0:b=1
                if op==10:a&=0x7fffffff
                rows.append((phase,op,a,b,0))
        for op in (2,6,8):
            for _ in range(300):
                rows.append((phase,op,finite_word(r,64),0,0))
        for _ in range(300):
            rows.append((phase,7,r.getrandbits(32),0,0))
        # Transport thresholds: all half exponent transitions, ties and adjacent doubles.
        for e in range(-25,16):
            mid=2.**e+2.**(max(e,-14)-11) if e>=-24 else 2.**-25
            m=bits(mid,64)
            for delta in (-1,0,1):
                for sign in (0,1<<63):
                    rows.append((phase,8,(m+delta)|sign,0,0))
        for x in (0.,-0.,.5,-.5,1.5,-1.5,65520.,-65520.,2.**-25,-2.**-25):
            for op in (2,6,8):
                rows.append((phase,op,bits(x,64),0,0))
    # Preserve duplicate case identity by phase + ordinal, not deduping observations.
    return rows

if __name__=="__main__":
    for phase,op,a,b,c in cases():
        print(f"{op} {a:016x} {b:016x} {c:016x}")
