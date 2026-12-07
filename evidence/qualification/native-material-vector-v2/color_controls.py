"""Prospectively choose adjacent binary32 values around P3 and LMS cancellation.
No native output is consulted in choosing inputs.
"""
import sys,struct,random
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'native/environment'))
from power_interval import matrix_words,rounded_power,transfer_base,fmul,LMS,P3,key
def word(v):return struct.unpack('>I',struct.pack('>f',v))[0]
def value(w):return struct.unpack('>f',struct.pack('>I',w))[0]
def double(v):return struct.pack('>d',v).hex()
def ordered(w):return ~w&0xffffffff if w&0x80000000 else w^0x80000000
def unorder(i):return i^0x80000000 if i&0x80000000 else ~i&0xffffffff
def transfer(w):
    b=transfer_base(w)
    return fmul(w,0x3d9e8391) if b is None else rounded_power(b,0x4019999a)|(w&0x80000000)
def chain(sp,rgb):
    v=list(map(transfer,rgb))
    if sp==2:v=matrix_words(v,P3)
    return v,matrix_words(v,LMS)
def cases():
    for label,seed in [('discovery',0x23fa),('held',0x23fb)]:
        rng=random.Random(seed)
        for mode in ['p3','srgb-lms','p3-lms']:
            sp=0 if mode=='srgb-lms' else 2
            for lane in range(3):
                for i in range(12):
                    rgb=[word(rng.randrange(-192,193)/128) for _ in range(3)]
                    channel=1 if mode=='p3' and lane<2 else 2
                    def f(w):
                        a=rgb.copy();a[channel]=w
                        z=chain(sp,a)[0 if mode=='p3' else 1]
                        return key(z[lane])
                    lo,hi=ordered(word(-32.)),ordered(word(32.))
                    a,b=f(unorder(lo)),f(unorder(hi))
                    if not (min(a,b)<=0<=max(a,b)):continue
                    rising=b>=a
                    while lo+1<hi:
                        mid=(lo+hi)//2;v=f(unorder(mid))
                        if (v>=0 if rising else v<=0):hi=mid
                        else:lo=mid
                    for delta in (-2,-1,0,1,2):
                        a=rgb.copy();a[channel]=unorder(hi+delta)
                        opacity=[0.125,0.5,0.75,1.][i%4]
                        yield label,mode,lane,sp,[*map(value,a),opacity,1.,1.,float(i%5+1),float((i+lane)%5+1),0.]
if __name__=='__main__':
    for _,_,_,sp,v in cases():print(str(sp)+' '+' '.join(map(double,v)))
