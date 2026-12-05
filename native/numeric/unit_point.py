"""Direct public UnitPoint getter/setter and norm at binary64 boundaries."""
from collections import Counter
import random
from exact import unpack,pack
from corpus import finite_word,bits

def cases():
    rows=[]
    for phase,seed in (("discovery",0x2a8025),("heldout",0x3a8025)):
        r=random.Random(seed)
        edges=[0,1<<63,1,(1<<63)|1,0xfffffffffffff,0x10000000000000,
               0x7fefffffffffffff,0xffefffffffffffff,
               bits(2.**-1070,64),bits(-2.**-1070,64),bits(2.**1016,64),bits(-2.**1016,64)]
        for i,a in enumerate(edges):
            for j,b in enumerate(edges):
                rows.append((phase,a,b,edges[(i+j)%len(edges)],edges[(i-j)%len(edges)]))
        for _ in range(368):
            rows.append((phase,*(finite_word(r,64) for _ in range(4))))
    return rows

def predict(a,b,c,d):
    vals=[unpack(w,64) for w in (a,b,c,d)]
    aw,bw=[pack(x*128,64,s) for x,s in vals[:2]]
    cw,dw=[pack(x/128,64,s) for x,s in vals[2:]]
    squares=[]
    for w in (aw,bw):
        x,_=unpack(w,64)
        squares.append("inf" if x=="inf" else unpack(pack(x*x,64),64)[0])
    norm=0x7ff0000000000000 if "inf" in squares else pack(sum(squares),64)
    return aw,bw,norm,cw,dw

if __name__=="__main__":
    for _,*words in cases():
        print(" ".join(f"{w:016x}" for w in words))
