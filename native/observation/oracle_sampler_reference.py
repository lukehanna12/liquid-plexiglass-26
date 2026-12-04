"""Finite target-derived BGRA8 normalized clamp-edge bilinear sampler."""
import math,struct
def f32(x):return struct.unpack("<f",struct.pack("<f",x))[0]
def half(x):return struct.unpack("<e",struct.pack("<e",x))[0]
def axis(u,n):
    x=max(0,min(n-1,f32(f32(u)*n)-.5))
    a=math.floor(x)
    return a,min(n-1,a+1),math.floor((x-a)*256+.5)
def sample(src,w,h,u,v,c):
    """Raw BGRA memory lane c; return binary16 value."""
    a,b,p=axis(u,w);d,e,q=axis(v,h)
    at=lambda x,y:src[(y*w+x)*4+c]
    n=at(a,d)*(256-p)*(256-q)+at(b,d)*p*(256-q)+at(a,e)*(256-p)*q+at(b,e)*p*q
    return half(((n+2048)//4096)/(16*255))

def weights_q16(p,q,r):
    """Integer trilinear weights with exact per-column conservation."""
    a=((256-p)*(256-q)*r+32)//64
    b=(p*(256-q)*r+32)//64
    return a,b,(256-p)*r*4-a,p*r*4-b

def weighted_sum(level,u,v,r,c):
    src,w,h=level
    a,b,p=axis(u,w);d,e,q=axis(v,h)
    return sum(src[(y*w+x)*4+c]*weight for (x,y),weight in zip(
        ((a,d),(b,d),(a,e),(b,e)),weights_q16(p,q,r)))

def sample_mips(levels,u,v,lod,c):
    """Finite target-derived explicit-LOD BGRA8 trilinear model."""
    last=len(levels)-1
    l=math.floor(max(0,min(last,half(lod)))*64)
    a=l//64;b=min(last,a+1);p=l%64
    n=weighted_sum(levels[a],u,v,64-p,c)+weighted_sum(levels[b],u,v,p,c)
    return half(((n+2048)//4096)/4080)
